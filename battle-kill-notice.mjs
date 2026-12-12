import {NativeHudText} from './battle-native-text.mjs';

// In-battle kill notice: ui.sc 'notification' (24478 blue / 24505 red) under the top score panels
// (score_1_bh etc. of ingame_hud_top_left / ingame_top_right). Native builder 90bce0..90c944, queue 90bd10..90bf2c.
// A kill by the viewer's team goes to the left (blue) queue, a kill by the other team to the right (red) one.
// Killer: death state reference_3c8 (killer skin) + field_3d0 (killer team), matched to the roster player with
// that team and the skin's character (provisional: the killer player index is not read from the packet).

// Per-side queue as the native timing: each entry waits for the previous one; life 3.3 s; once the entry has
// slid in (progress >= 0.99, 4 per second) and another entry is queued, its remaining life drops by 1.8 s once
// (not below 0.5 s). 90bde8..90bed8: the slide-in position uses easeOutBack (e3f228: t-1, 2.70158, 1.70158; at least
// 0.001), so it arrives quickly and overshoots a little; in the last 0.5 s of its life the alpha is 2 x remaining seconds.
export const KILL_NOTICE_FADE_OUT_MS = 500;
export const killNoticeEase = progress => {
  const t = progress - 1;
  return Math.max(0.001, 1 + t * t * (t * 2.70158 + 1.70158));
};
export function killNoticeSchedule(kills, timing) {
  const life = timing.lifeSeconds * 1000, cut = timing.queuedCutSeconds * 1000, floor = timing.minimumSeconds * 1000;
  const slid = 0.99 / timing.slidePerSecond * 1000;
  const out = [];
  let previousEnd = -Infinity;
  kills.forEach((kill, index) => {
    const start = Math.max(kill.timeMs, previousEnd);
    let end = start + life;
    const next = kills[index + 1];
    if (next && next.timeMs < end) {
      const at = Math.max(start + slid, next.timeMs), remaining = start + life - at;
      if (at < end && remaining > 501) end = at + Math.max(remaining - cut, floor);
    }
    out.push({...kill, start, end});
    previousEnd = end;
  });
  return out;
}

export class BattleKillNotice {
  constructor(base = new URL('./top-hud/kill-notice/', import.meta.url)) {
    this.base = base;
    this.images = new Map();
    this.text = new NativeHudText({fontFamily: 'BSInfoHealthLilita, BSInfoGameFallback, sans-serif', maxEntries: 40});
    this.diagnostics = {status: 'idle', kills: 0, unresolvedKillers: 0, visible: null};
  }
  image(file) {
    if (!this.images.has(file)) {
      const img = new Image();
      img.decoding = 'async';
      const entry = {img, ready: false};
      img.onload = () => { entry.ready = true; };
      img.src = new URL(file, this.base).href;
      this.images.set(file, entry);
    }
    return this.images.get(file);
  }
  async prepare(scene) {
    this.scene = scene;
    this.kills = { blue: [], red: [] };
    this.schedule = null;
    this.health = new Map();
    this.skins = new Map();
    this.lastTick = null;
    this.roster = scene.roster ?? [];
    this.diagnostics = {status: 'loading', kills: 0, unresolvedKillers: 0, visible: null,
      source: 'ui.sc 24478/24505; killer = roster player with death-state killer skin and team (provisional)'};
    try {
      this.manifest ??= await fetch(new URL('manifest.json', this.base)).then(r => {
        if (!r.ok) throw Error('Kill notice HTTP ' + r.status);
        return r.json();
      });
      if (this.manifest.assetVersion !== scene.assetVersion) { this.diagnostics.status = 'asset-version-differs'; this.manifest = null; return; }
      this.tinted = null;
      this.diagnostics.status = 'ready';
    } catch (error) {
      this.diagnostics.status = 'error';
      this.diagnostics.error = error.message;
    }
  }
  append(frames, ownTeam) {
    if (!this.manifest || ![0, 1].includes(ownTeam)) return;
    for (const frame of frames) {
      if (frame.generation !== undefined && frame.generation !== this.scene.generation) continue;
      if (this.lastTick !== null && frame.tick <= this.lastTick) continue;
      this.lastTick = frame.tick;
      // The drawn skin is the object's skin override (the roster skin only with default appearance).
      const heroes = (frame.objects ?? []).filter(object => object.kind === 'character' && Number.isInteger(object.playerIndex) && object.playerIndex >= 0
        && this.roster.some(row => row.playerIndex === object.playerIndex && row.brawlerId === object.resourceId));
      for (const object of heroes) {
        const skin = this.scene.defaultAppearance === true ? this.roster.find(row => row.playerIndex === object.playerIndex).skinId : object.skinOverride?.id;
        if (Number.isInteger(skin)) this.skins.set(object.playerIndex, skin);
      }
      for (const object of heroes) {
        const victim = this.roster.find(row => row.playerIndex === object.playerIndex);
        if (!Number.isInteger(object.health)) continue;
        const before = this.health.get(object.playerIndex);
        this.health.set(object.playerIndex, object.health);
        if (!(before > 0 && object.health <= 0)) continue;
        const state = object.deathState, skin = state?.reference_3c8?.id, team = state?.field_3d0;
        if (!Number.isInteger(skin) || !Number.isInteger(team) || team < 0 || team === victim.teamIndex) continue;
        // reference_3c8 is the killer's equipped skin (it differs from the drawn one with default appearance);
        // its character and team identify the killer. The icons follow the drawn skins.
        const brawler = this.manifest.skinBrawlers[String(skin)];
        const killers = this.roster.filter(row => row.teamIndex === team && row.brawlerId === brawler);
        if (killers.length !== 1) this.diagnostics.unresolvedKillers++;
        const killer = killers.length === 1 ? killers[0] : null;
        const side = team === ownTeam ? 'blue' : 'red', victimSkin = this.skins.get(victim.playerIndex);
        const killerSkin = killer && this.skins.has(killer.playerIndex) ? this.skins.get(killer.playerIndex) : skin;
        this.kills[side].push({timeMs: frame.timeMs, tick: frame.tick, killer, killerSkin, victim, victimSkin});
        this.diagnostics.kills++;
        this.schedule = null;
        for (const id of [killerSkin, victimSkin]) {
          const icon = this.manifest.icons[this.manifest.skinIcons[String(id)]];
          if (icon) this.image('icons/' + icon);
        }
      }
    }
  }
  tintedFrames() {
    const frame = this.image(this.manifest.frame.file);
    if (!frame.ready) return null;
    if (this.tinted) return this.tinted;
    this.tinted = {};
    for (const [team, color] of Object.entries(this.manifest.frameColors)) {
      const canvas = document.createElement('canvas');
      canvas.width = frame.img.naturalWidth; canvas.height = frame.img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(frame.img, 0, 0);
      // The white kill_bg takes the team colour; the black shadow stays black.
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = color; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(frame.img, 0, 0);
      this.tinted[team] = canvas;
    }
    return this.tinted;
  }
  // origins: screen position of each score panel's origin; scale: Stage css scale.
  draw(ctx, timeMs, {origins, scale, ratio, preview = false}) {
    this.diagnostics.visible = null;
    if (!this.manifest || preview || !origins) return;
    this.schedule ??= Object.fromEntries(Object.entries(this.kills).map(([side, kills]) => [side, killNoticeSchedule(kills, this.manifest.timing)]));
    const frames = this.tintedFrames();
    const visible = [];
    for (const side of ['blue', 'red']) {
      const entry = this.schedule[side].find(row => row.start <= timeMs && timeMs < row.end);
      const origin = origins[side];
      if (!entry || !origin) continue;
      const layout = this.manifest.sides[side], timing = this.manifest.timing;
      const progress = Math.min(1, (timeMs - entry.start) / 1000 * timing.slidePerSecond);
      const offset = (1 - killNoticeEase(progress)) * timing.slideOffset * (side === 'blue' ? -1 : 1);
      const nx = origin.x + (layout.notification[4] + offset) * scale, ny = origin.y + layout.notification[5] * scale;
      const fade = Math.max(0, Math.min(1, (entry.end - timeMs) / KILL_NOTICE_FADE_OUT_MS));
      ctx.save(); ctx.globalAlpha *= fade;
      const place = (spec, dx = 0, dy = 0) => {
        const image = this.image(spec.file);
        if (!image.ready) return;
        const [l, t, r, b] = spec.bounds;
        ctx.drawImage(image.img, nx + (dx + l) * scale, ny + (dy + t) * scale, (r - l) * scale, (b - t) * scale);
      };
      place(layout.base);
      const teams = side === 'blue' ? {killer: 'blue', killed: 'red'} : {killer: 'red', killed: 'blue'};
      for (const role of ['killed', 'killer']) {
        const [, , , , cx, cy] = layout[role];
        if (frames) {
          const [l, t, r, b] = this.manifest.frame.bounds;
          ctx.drawImage(frames[teams[role]], nx + (cx + l) * scale, ny + (cy + t) * scale, (r - l) * scale, (b - t) * scale);
        }
        const skin = role === 'killer' ? entry.killerSkin : entry.victimSkin;
        const icon = this.manifest.icons[this.manifest.skinIcons[String(skin)]];
        const image = icon ? this.image('icons/' + icon) : null;
        if (image?.ready) {
          const [a, , , d, tx, ty] = this.manifest.char, [l, t, r, b] = this.manifest.iconBox;
          ctx.drawImage(image.img, nx + (cx + tx + l * a) * scale, ny + (cy + ty + t * d) * scale, (r - l) * a * scale, (b - t) * d * scale);
        }
        if (role === 'killed') place(layout.badge);
        const player = role === 'killer' ? entry.killer : entry.victim;
        const name = player?.name ?? player?.playerName ?? '';
        if (name) {
          const text = layout.text, [, , , , tx, ty] = layout[role + 'Text'];
          const [x0, y0, x1] = text.bounds, available = (x1 - x0) * scale;
          let size = text.size * scale;
          const metrics = this.text.raster(name, {fontSize: size, rasterScale: ratio, outline: text.outline});
          if (available > 0 && metrics.textWidth / ratio > available) size *= available / (metrics.textWidth / ratio);
          this.text.draw(ctx, name, nx + (tx + (x0 + x1) / 2) * scale, ny + (ty + y0) * scale, {fontSize: size, rasterScale: ratio, outline: text.outline, color: '#ffffff'});
        }
      }
      ctx.restore();
      visible.push({side, killer: entry.killer?.playerIndex ?? null, victim: entry.victim.playerIndex, tick: entry.tick, progress, fade});
    }
    this.diagnostics.visible = visible;
  }
  dispose() { this.text.dispose(); this.images.clear(); }
}
