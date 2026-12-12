import {loadKnockoutVariants} from './battle-knockout-power.mjs';

import {isKnockoutMode} from './battle-round-end-clock.mjs';
export {isKnockoutMode};

const atlasFile = 'knockout/portraits.png';

function lastResolvedWinner(winners) {
  let winner = -1;
  for (const value of winners) {
    if (!Number.isInteger(value) || value < 0) break;
    winner = value;
  }
  return winner;
}

/** The ordinary live battle's native round controller, without client replay overrides. */
export function knockoutRoundState(scene, frame, receivedGameOver = null) {
  const mode = frame?.hudState?.mode;
  if (!isKnockoutMode(scene?.gameMode) || mode?.family !== 'rounds' || !Array.isArray(mode.entries_134)) return null;
  const observer = scene.observerContext?.loadingOwnPlayerTeam;
  const own = observer === 1 ? 1 : 0;
  // Vision and the ordered 23456 both write the original battle mode's +11c.
  const gameOver = Number.isSafeInteger(receivedGameOver) && receivedGameOver !== -1
    ? receivedGameOver : frame.hudState.prelude?.field_136;
  const ended = Number.isInteger(gameOver) && gameOver !== -1;
  const intermission = mode.field_130 === true;
  const round = mode.field_132;
  const winner = lastResolvedWinner(mode.entries_134);
  const markers = mode.entries_134.slice(0, 3).map((value, index) => {
    if (value === 100) return 'draw';
    if (value === 0 || value === 1) return value === own ? 'blue_won' : 'red_won';
    if (value !== -1) return null;
    // 8f6138 calls 10adaac. Knockout has no objective ball and reads the
    // round-over byte, after checking game-over and local replay overrides.
    return index === round && gameOver === -1 && mode.field_130 === false ? 'in_dispute' : 'not_played_yet';
  });
  let caption = null;
  if (intermission && Number.isInteger(gameOver)) {
    if (mode.field_133 === true) caption = (winner === own ? 'won' : 'lost') + (ended ? 'Match' : '');
    else if (mode.field_133 === false) caption = ended ? 'end' : 'round';
  } else if (ended) caption = 'end';
  return {phase: ended ? 'match-over' : intermission ? 'round-over' : 'in-round', round, markers, caption,
    showMarkers: !scene.eventModifiers?.includes(37), marksEnabled: mode.field_131, own};
}

const drawRegion = (ctx, image, rectangle, [left, top, right, bottom]) =>
  ctx.drawImage(image, ...rectangle, left, top, right - left, bottom - top);

export class BattleKnockoutHUD {
  constructor(host) { this.host = host; }

  bind(scene, capacity = 24000) {
    this.scene = scene;
    this.capacity = capacity;
    this.crossTimes = new Map();
    this.timesByTick = new Map();
    // 8f7a38 iterates the battle player array, counting members on each team.
    const players = [...(scene.roster ?? [])].sort((a, b) => a.playerIndex - b.playerIndex);
    this.teams = [0, 1].map(team => players.filter(p => p.teamIndex === team));
  }

  async load(base) {
    if (!this.art) {
      const response = await fetch(new URL('knockout/manifest.json', base));
      if (!response.ok) throw Error('Knockout HUD artwork HTTP ' + response.status);
      this.art = await response.json();
    }
    if (this.art.assetVersion !== this.scene.assetVersion) throw Error('Knockout HUD artwork version differs');
    const variants = this.scene.gameMode === 35 || this.teams.some(players => players.length < 3);
    const [, extra] = await Promise.all([this.host.image(atlasFile), variants ? loadKnockoutVariants() : null,
      this.scene.defaultAppearance === true ? this.loadSmallPortraits(base) : null]);
    this.extra = extra;
  }

  async loadSmallPortraits(base) {
    const response = await fetch(new URL('knockout/small-portraits.json', base));
    if (!response.ok) throw Error('Knockout small portraits HTTP ' + response.status);
    const small = await response.json();
    if (small.assetVersion !== this.scene.assetVersion) throw Error('Knockout small portrait version differs');
    const files = new Set(this.scene.roster.map(p => small.pictures[small.sources[p.brawlerId] ?? small.fallback].file));
    await Promise.all([...files].map(file => this.host.image(file)));
    this.smallPortraits = small;
  }

  append(frames) {
    if (!this.scene || !isKnockoutMode(this.scene.gameMode)) return;
    for (const frame of frames) {
      if (!Number.isInteger(frame?.tick) || this.timesByTick.has(frame.tick)) continue;
      const hud = frame.hudState;
      if (hud?.mode?.field_131 === true) {
        let next = this.crossTimes;
        for (const player of hud.playerState ?? []) {
          const id = player.playerIndex;
          const eliminated = player.flag_150 === false;
          if (typeof player.flag_150 !== 'boolean' || next.has(id) === eliminated) continue;
          if (next === this.crossTimes) next = new Map(next);
          if (eliminated) next.set(id, frame.timeMs);
          else next.delete(id);
        }
        this.crossTimes = next;
      }
      this.timesByTick.set(frame.tick, this.crossTimes);
      if (this.timesByTick.size > this.capacity) this.timesByTick.delete(this.timesByTick.keys().next().value);
    }
  }

  draw(ctx, frame, width, scale, ratio, receivedGameOver = null) {
    const state = knockoutRoundState(this.scene, frame, receivedGameOver);
    const atlas = this.host.images.get(atlasFile);
    if (!state || !atlas) return null;
    const art = this.art;
    const count = this.scene.gameMode === 35 ? 5 : 3;
    const crosses = this.timesByTick.get(frame.tick) ?? new Map();
    const time = frame.presentationTimeMs ?? frame.timeMs;
    const crossFrames = [];
    let portraitCount = 0;
    for (const [side, team] of [['blue', state.own], ['red', 1 - state.own]]) {
      const present = Math.min(this.teams[team].length, count);
      portraitCount += present;
      const shortPanel = present < count;
      const panel = shortPanel ? this.extra.panels[`${side}-${count}-${present}`] : art.panels[side + '-' + count];
      ctx.save();
      ctx.translate(side === 'blue' ? 0 : width, 0);
      ctx.scale(scale, scale);
      ctx.transform(...panel.anchor);
      drawRegion(ctx, shortPanel ? this.extra.image : atlas, panel.rect, panel.bounds);
      this.teams[team].slice(0, count).forEach((player, i) => {
        const slot = panel.slots[i];
        const small = this.scene.defaultAppearance === true ? this.smallPortraits : null;
        const portrait = small?.pictures[small.sources[player.brawlerId] ?? small.fallback];
        const icon = this.host.images.get(portrait?.file ?? this.host.manifest.icons[player.brawlerId]);
        const [left, top, right, bottom] = portrait?.bounds ?? slot.portrait;
        ctx.save();
        // 8e471c replaces the named char MovieClip. 641cd4 copies the slot's
        // transform; the portrait's own SC mask determines its visible extent.
        if (portrait) ctx.transform(...small.slotTransforms[side + '-' + count][i]);
        if (icon) ctx.drawImage(icon, left, top, right - left, bottom - top);
        ctx.restore();
        if (!crosses.has(player.playerIndex)) return;
        const n = Math.max(0, Math.min(art.cross.count - 1, Math.floor((time - crosses.get(player.playerIndex)) * art.cross.fps / 1000)));
        ctx.save();
        ctx.transform(...slot.cross);
        drawRegion(ctx, atlas, art.cross.rects[n], art.cross.bounds);
        ctx.restore();
        crossFrames.push({playerIndex: player.playerIndex, frame: n});
      });
      ctx.restore();
    }
    if (state.showMarkers) {
      ctx.save();
      ctx.translate(width / 2, 0);
      ctx.scale(scale, scale);
      state.markers.forEach((mark, i) => {
        if (!mark) return;
        ctx.save();
        ctx.transform(...art.rounds[i]);
        this.host.paint(ctx, 'round-' + mark, {originX: 0, originY: 0, scale: 1});
        ctx.restore();
      });
      ctx.restore();
    }
    let highlight = null;
    if (state.caption) {
      const language = (document.documentElement.lang || navigator.language).startsWith('ja') ? 'ja' : 'en';
      const text = art.labels[language][state.caption];
      // 8fe0a4 selects the final authored pose of ingame_countdown. 8ffef4
      // scales knockout win/loss text by .7 after the common 1 + .18 scale.
      const factor = 1.18 * (['round', 'end'].includes(state.caption) ? 1 : .7);
      const {anchor, textMatrix, bounds, fontSize} = art.announcement;
      const size = fontSize * factor * scale;
      const center = width / 2 + (anchor[4] + (textMatrix[4] + (bounds[0] + bounds[2]) / 2) * factor) * scale;
      const top = (anchor[5] + (textMatrix[5] + bounds[1]) * factor) * scale;
      text.split('\n').forEach((line, i) => this.host.text.draw(ctx, line, center, top + i * size,
        {fontSize: size, rasterScale: ratio, color: '#ffffff', outline: true, outlineAlpha: .6}));
      highlight = {label: state.caption, text};
    }
    return {...state, tick: frame.tick, highlight, portraits: portraitCount, crossFrames};
  }
}
