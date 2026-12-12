// Shield gear bar/icon and Lou's frost stack on the HP badge.
// Source art: health-ui/status/ (tools/prepare-health-status-ui.py, sc/ui.sc 70.820.1).
// Rules from libg 70.757 (Astra 0267/0268, private/hud-shield-frost-20261118/native-verification.json):
//   shield frame = 99 - trunc(current*99/max), icon while frame < 99, HP number = body HP + shield current;
//   frost frame trunc(95*v/100) for v < 100, frames 100..114 played once when v reaches 100;
//   a jump of more than 10 (or a reset to 0) starts a 0.3 s pulse: scale 1+t while v > 0, t/0.3 while v == 0.

import {drawHealthFillCaps} from './battle-bar-slices.mjs';

const FROST_PULSE_SECONDS = 0.3;
const FROST_PLAY_FIRST = 100;
const HEALTH_GHOST_DELAY_SECONDS = 0.35;

export function shieldGearState(object) {
  const gear = object?.healthState?.shieldGear;
  if (!gear || !Number.isInteger(gear.currentHP) || !Number.isInteger(gear.maxHP) || gear.maxHP <= 0) return null;
  const current = Math.max(0, Math.min(gear.currentHP, gear.maxHP));
  const frame = 99 - Math.trunc(current * 99 / gear.maxHP);
  return {current, maximum: gear.maxHP, frame, icon: frame < 99};
}

export function frostFrame(value) {
  if (value >= FROST_PLAY_FIRST) return FROST_PLAY_FIRST;
  return (value & 0xfffe) === 0 ? 0 : Math.trunc(value * 95 / 100);
}

/** One step of the native frost badge controller (0x87ca50..0x87cb1c). */
export function stepFrost(state, value, timeMs, fps = 60, lastFrame = 114) {
  const dt = state ? (timeMs - state.timeMs) / 1000 : 0;
  // A seek or a long gap restarts from the current value without replaying pulses.
  if (!state || dt < 0 || dt > 1) {
    const frame = value >= FROST_PLAY_FIRST ? lastFrame : value > 0 ? frostFrame(value) : 0;
    return {before: value, timer: 0, frame, playStartMs: null, visible: value > 0, scale: 1, timeMs};
  }
  const next = {...state, timeMs};
  if (value >= 1) {
    next.visible = true;
    if (value >= FROST_PLAY_FIRST) {
      if (state.before <= 99 || state.playStartMs == null) next.playStartMs = timeMs;
      next.frame = Math.min(lastFrame, FROST_PLAY_FIRST + Math.floor((timeMs - next.playStartMs) * fps / 1000 + 1e-6));
    } else {
      next.frame = frostFrame(value);
      next.playStartMs = null;
    }
  }
  if (state.before + 10 < value || (value === 0 && state.before !== 0)) next.timer = FROST_PULSE_SECONDS;
  if (next.timer > 0) {
    next.scale = value !== 0 ? 1 + next.timer : next.timer / FROST_PULSE_SECONDS;
    next.timer -= dt;
  } else {
    next.scale = 1;
    if (value <= 0) next.visible = false;
  }
  next.before = value;
  return next;
}

/** bar2, the damage bar left behind by bar1 (CharacterView 0x87cdd8..0x87ceb4). Frames run 0 (full) to 99 (empty):
 * a hit from rest waits 0.35 s, then bar2 moves 100 frames per second; healing snaps it to the new value. */
export function stepHealthGhost(state, target, timeMs, frameCount = 100) {
  const dt = state ? (timeMs - state.timeMs) / 1000 : 0;
  if (!state || dt < 0 || dt > 1) return {bar: target, ghost: target, position: target, timer: 0, timeMs};
  const next = {...state, bar: target, timeMs, timer: state.timer - dt};
  if (target < state.ghost) {
    next.ghost = target;
    next.position = target;
  } else if (state.bar === state.ghost && target > state.ghost) {
    next.timer = HEALTH_GHOST_DELAY_SECONDS;
    return next;
  }
  if (!(next.timer > 0) && target > next.ghost) {
    next.position += frameCount * dt;
    next.ghost = Math.min(Math.trunc(next.position), target);
  }
  return next;
}

/** shield_stack (0x87cb38..0x87cd5c): in_vfx on any gain, out_vfx when it reaches 0, otherwise the
 * ring frame follows the remaining share from full_stack to the frame before out_vfx. */
export function stepSpecialShield(state, current, maximum, timeMs, {fps = 60, inFrame = 0, fullFrame = 14, outFrame = 115, lastFrame = 124} = {}) {
  const held = () => fullFrame + Math.trunc((outFrame - 1 - fullFrame) * (1000 - Math.trunc(current * 1000 / maximum)) / 1000);
  const dt = state ? (timeMs - state.timeMs) / 1000 : 0;
  if (!state || dt < 0 || dt > 1) {
    const shown = current > 0 && maximum > 0;
    return {previous: current, frame: shown ? held() : inFrame, visible: shown, playFrom: null, playStartMs: null, textVisible: shown, timeMs};
  }
  const next = {...state, previous: current, timeMs};
  if (state.playStartMs != null) {
    next.frame = Math.min(lastFrame, state.playFrom + Math.floor((timeMs - state.playStartMs) * fps / 1000 + 1e-6));
  }
  const play = from => { next.visible = true; next.frame = from; next.playFrom = from; next.playStartMs = timeMs; };
  if (current > state.previous) play(inFrame);
  else if (current < state.previous && current <= 0 && state.visible) play(outFrame);
  const animating = next.playStartMs != null
    && (next.frame < fullFrame || (next.frame >= outFrame && next.frame < lastFrame));
  next.textVisible = !animating;
  if (!animating) {
    next.playFrom = next.playStartMs = null;
    if (current >= 1 && maximum > 0) { next.visible = true; next.frame = held(); }
    else { next.visible = false; next.frame = inFrame; next.textVisible = false; }
  }
  return next;
}

/** surge_upgrade_level / ash_upgrade_level (update 0x87ab98..0x87adfc). level = character field_358.
 * The first update, or a lower level, stops on level_<n+1>; a higher level plays level_<n> to level_<n+1>
 * (0x6412d4) and holds there. A seek shows the level settled. */
export function stepUpgradeLevel(state, level, timeMs, labels, fps = 60) {
  const frameOf = name => labels[name];
  const stopAt = frameOf('level_' + (level + 1));
  const settled = {level, frame: stopAt, from: null, to: null, playStartMs: null, timeMs};
  const dt = state ? timeMs - state.timeMs : 0;
  if (!state || dt < 0 || dt > 1000 || state.level < 0 || level < 1 || level < state.level) return settled;
  if (level === state.level) {
    if (state.playStartMs == null) return {...state, timeMs};
    const frame = Math.min(state.to, state.from + Math.floor((timeMs - state.playStartMs) * fps / 1000 + 1e-6));
    return frame >= state.to ? {...settled, frame: state.to} : {...state, frame, timeMs};
  }
  const from = frameOf('level_' + level), to = stopAt;
  if (!Number.isInteger(from) || !Number.isInteger(to) || to <= from) return settled;
  return {level, frame: from, from, to, playStartMs: timeMs, timeMs};
}

const STACKER_VIEWER_RELOAD_Y = -5.6 - 1.7; // follows battle-reload-ui RELOAD_LIFT
const STACKER_BELOW_RELOAD = -7.2 - -19.65;

/** Vince's three moth gauges (0x88e5f8..0x88e7fc): each gauge frame 0..5 for v moths against
 * SuperPowerThreshold1..3 of the Stacker component. */
export function stackerGaugeFrames(value, [first, second, third]) {
  const share = (amount, span) => {
    const step = Math.trunc(span / 5);
    return step > 0 ? Math.max(0, Math.min(5, Math.trunc(amount / step))) : 0;
  };
  if (value > third) return [5, 5, 5];
  if (value - second > 0) return [5, 5, share(value - second, third - second)];
  if (value - first > 0) return [5, share(value - first, second - first), 0];
  return [share(value, first), 0, 0];
}

/** The marks over this character, in the order libg fills the slots (0x889a98..0x889ea4). */
export function activeSkillIcons(object, statusMarks) {
  const entries = (object?.statusEffectEntries ?? []).filter(entry => entry.flag_10 === true);
  const has = name => entries.some(entry => statusMarks[name]?.includes(entry.statusEffectIndex));
  const active = [];
  if (object?.renderState?.flag_366 === true) active.push('silenced');
  if (has('taunted')) active.push('taunted');
  if (has('feared')) active.push('feared');
  if (object?.statusEffectState?.stasis === true) active.push('stasis');
  return active;
}

/** A mark plays its intro once when it appears and is forgotten when it goes. A seek shows it settled. */
export function stepSkillIcons(state, active, timeMs) {
  const dt = state ? timeMs - state.timeMs : 0;
  const jumped = !state || dt < 0 || dt > 1000;
  const started = new Map();
  for (const name of active) {
    const known = state?.started.get(name);
    started.set(name, known ?? (jumped ? -Infinity : timeMs));
  }
  return {started, timeMs};
}

export class BattleHealthStatus {
  constructor(base, {redraw = null} = {}) {
    this.base = base;
    this.redraw = redraw;
    this.images = new Map();
    this.frost = new Map();
    this.ghosts = new Map();
    this.shields = new Map();
    this.skillIcons = new Map();
    this.upgradeLevels = new Map();
    this.stackerMoths = new Map();
    this.diagnostics = {status: 'loading'};
    this.ready = this.load().catch(error => {
      this.diagnostics = {status: 'error', error: error.message};
      return false;
    });
  }

  async load() {
    const response = await fetch(new URL('status.json', this.base));
    if (!response.ok) throw Error('Health status badge HTTP ' + response.status);
    const status = await response.json();
    if (status.format !== 'bsinfo-health-status-badges' || status.assetVersion !== '70.820.1') throw Error('Unknown health status badge bank');
    this.status = status;
    this.diagnostics = {status: 'ready', assetVersion: status.assetVersion};
    // The bars work without the marks, so their art failing stays local.
    this.skillArt = await fetch(new URL('skill-icons.json', this.base))
      .then(result => result.ok ? result.json() : null).catch(() => null);
    this.diagnostics.skillIcons = Boolean(this.skillArt);
    this.upgradeArt = await fetch(new URL('upgrade-levels.json', this.base))
      .then(result => result.ok ? result.json() : null).catch(() => null);
    if (this.upgradeArt?.format !== 'bsinfo-health-upgrade-levels') this.upgradeArt = null;
    this.diagnostics.upgradeLevels = Boolean(this.upgradeArt);
    return true;
  }

  // Images load on first use; the frost sheet is only needed when someone is frozen.
  image(file) {
    let entry = this.images.get(file);
    if (!entry) {
      const image = new Image();
      entry = {image, loaded: false};
      // A paused view has no next frame, so repaint once the art arrives.
      image.onload = () => { entry.loaded = true; if (!this.disposed) this.redraw?.(); };
      image.src = new URL(file, this.base).href;
      this.images.set(file, entry);
    }
    return entry.loaded ? entry.image : null;
  }

  /** Draws in source badge units (the caller has applied the badge transform). Returns the shield amount for the HP number. */
  drawShield(c, variant, object) {
    const shield = shieldGearState(object), spec = this.status?.variants[variant];
    if (!shield || !spec || !shield.icon) return shield ? {...shield, drawn: false} : null;
    const sheet = this.image(spec.shield.sheet), rect = spec.shield.rects[shield.frame];
    if (sheet && rect) {
      const box = spec.shield.box;
      c.drawImage(sheet, rect[0], rect[1], rect[2], rect[3], box[0], box[1], rect[2] / spec.shield.scale, rect[3] / spec.shield.scale);
    }
    const icon = this.image(spec.icon.image);
    if (icon) {
      const box = spec.icon.box;
      c.drawImage(icon, box[0], box[1], icon.width / spec.icon.scale, icon.height / spec.icon.scale);
    }
    return {...shield, drawn: Boolean(sheet && rect)};
  }

  drawFrost(c, variant, object, timeMs) {
    const value = object?.healthState?.frostPercent, spec = this.status?.variants[variant], frost = this.status?.frost;
    if (!Number.isInteger(value) || !spec || !frost || !Number.isFinite(timeMs)) return null;
    const state = stepFrost(this.frost.get(object.objectId), value, timeMs, frost.fps, frost.frameCount - 1);
    this.frost.set(object.objectId, state);
    if (!state.visible || !(state.scale > 0)) return {value, visible: false};
    const frame = frost.frames[state.frame], sheet = this.image(frost.sheet);
    if (!frame || !sheet) return {value, frame: state.frame, visible: false, reason: sheet ? 'empty-frame' : 'loading'};
    const [x, y, w, h] = frame.rect, box = frame.box;
    c.save();
    c.transform(...spec.frostMatrix);
    c.scale(state.scale, state.scale);
    c.drawImage(sheet, x, y, w, h, box[0], box[1], box[2] - box[0], box[3] - box[1]);
    c.restore();
    return {value, frame: state.frame, scale: state.scale, visible: true};
  }

  /** Surge's and Ash's level badge beside the HP bar (setup 0x872cf4 / 0x873234: PowerLevelsType 1 heroes,
   * UniqueProperty RAGE_FROM_DAMAGE). Draws in source badge units. */
  drawUpgradeLevel(c, variant, object, timeMs) {
    const art = this.upgradeArt, rule = art?.characters[object?.resourceId];
    if (!rule || !Number.isFinite(timeMs)) return null;
    const type = object.renderState?.characterType ?? object.characterType;
    if (rule.heroOnly && type !== 0 && type !== 26) return null;
    const clip = art.clips[rule.clip], placement = clip?.placements[variant], level = object.renderState?.field_358;
    if (!placement || !Number.isInteger(level) || level < 0) return null;
    const labels = Object.fromEntries(Object.entries(clip.labels).map(([frame, name]) => [name, Number(frame)]));
    const state = stepUpgradeLevel(this.upgradeLevels.get(object.objectId), level, timeMs, labels, clip.fps);
    this.upgradeLevels.set(object.objectId, state);
    const frame = clip.frames[state.frame], sheet = this.image(clip.sheet);
    if (!frame || !sheet) return {clip: rule.clip, level, frame: state.frame, drawn: false, reason: frame ? 'loading' : 'no-frame'};
    const [x, y, w, h] = frame.rect, box = frame.box;
    c.save();
    c.transform(...placement);
    c.drawImage(sheet, x, y, w, h, box[0], box[1], box[2] - box[0], box[3] - box[1]);
    c.restore();
    return {clip: rule.clip, level, frame: state.frame, drawn: true};
  }

  /** stacker_moth_counter (setup 0x872fc4: UniqueProperty IS_STACKER heroes). The moth number is
   * kept only on the own badge (+0x760); here that is the focused badge (暫定). A frame without a
   * component update keeps the last received count. */
  drawStackerCounter(c, variant, object, drawText, {ammoBarsUnderBadges = false} = {}) {
    const spec = this.upgradeArt?.stacker;
    if (!spec?.characters.includes(String(object?.resourceId))) return null;
    const type = object.renderState?.characterType ?? object.characterType;
    if (type !== 0 && type !== 26) return null;
    const received = object.renderState?.stackerMoths;
    if (Number.isInteger(received)) this.stackerMoths.set(object.objectId, received);
    const value = this.stackerMoths.get(object.objectId) ?? 0;
    let placement = spec.placements[variant];
    if (!placement) return null;
    // Native shows the reload bar only on the own badge, so the ally/enemy counter sits where
    // that bar would be. The viewer draws everyone's bar at enemy_info_badge's reload child
    // (y -5.6, battle-reload-ui.mjs); there the counter keeps the own badge's spacing below
    // the bar (player_info_badge: reload y -19.65, stacker_moth_counter y -7.2). Viewer policy.
    if (ammoBarsUnderBadges) placement = [...placement.slice(0, 5), STACKER_VIEWER_RELOAD_Y + STACKER_BELOW_RELOAD];
    const frames = stackerGaugeFrames(value, spec.thresholds), sheet = this.image(spec.sheet);
    c.save();
    c.transform(...placement);
    if (sheet) {
      ['ulti1', 'ulti2', 'ulti3'].forEach((name, index) => {
        const frame = spec.frames[frames[index]];
        if (!frame) return;
        const [x, y, w, h] = frame.rect, box = frame.box;
        c.save();
        c.transform(...spec.gauges[name]);
        c.drawImage(sheet, x, y, w, h, box[0], box[1], box[2] - box[0], box[3] - box[1]);
        c.restore();
      });
    }
    const number = variant === 'focused';
    if (number) {
      const {matrix, bounds, size, color, align} = spec.number;
      c.transform(...matrix);
      drawText(String(value), align === 0 ? bounds[0] : (bounds[0] + bounds[2]) / 2, bounds[1], size, color, align);
    }
    c.restore();
    return {value, received: Number.isInteger(received), frames, number, drawn: Boolean(sheet)};
  }

  /** Draws bar2 under the HP fill. Call between the bar background and bar1. */
  drawHealthGhost(c, variant, object, health, timeMs) {
    const spec = this.status?.variants[variant]?.ghost;
    if (!spec || !Number.isFinite(timeMs) || !(health.maximum > 0)) return null;
    const target = 99 - Math.trunc(99 * Math.max(0, Math.min(health.current, health.maximum)) / health.maximum);
    const state = stepHealthGhost(this.ghosts.get(object.objectId), target, timeMs);
    this.ghosts.set(object.objectId, state);
    // Frame 0 is a full bar, so bar2 shows only while it is behind (below) bar1's frame.
    if (state.ghost >= state.bar) return {frame: state.ghost, drawn: false};
    const image = this.image(spec.image);
    if (image) drawHealthFillCaps(c, image, spec.bounds, spec.fillBounds, (99 - state.ghost) / 99);
    return {frame: state.ghost, bar: state.bar, drawn: Boolean(image)};
  }

  drawSpecialShield(c, variant, object, timeMs, drawText) {
    const spec = this.status?.variants[variant]?.specialShield, clip = this.status?.specialShield;
    if (!spec || !clip || !Number.isFinite(timeMs)) return null;
    const shield = object?.healthState?.specialShield;
    const current = Number.isInteger(shield?.currentHP) ? Math.max(0, shield.currentHP) : 0;
    const maximum = Number.isInteger(shield?.maxHP) ? shield.maxHP : 0;
    const labels = Object.fromEntries(Object.entries(clip.labels).map(([frame, name]) => [name, Number(frame)]));
    const state = stepSpecialShield(this.shields.get(object.objectId), current, maximum, timeMs,
      {fps: clip.fps, inFrame: labels.in_vfx, fullFrame: labels.full_stack, outFrame: labels.out_vfx, lastFrame: clip.frameCount - 1});
    this.shields.set(object.objectId, state);
    if (!state.visible) return current || maximum ? {current, maximum, visible: false} : null;
    const frame = clip.frames[state.frame], sheet = this.image(clip.sheet);
    c.save();
    c.transform(...spec.matrix);
    if (frame && sheet) {
      const [x, y, w, h] = frame.rect, box = frame.box;
      c.drawImage(sheet, x, y, w, h, box[0], box[1], box[2] - box[0], box[3] - box[1]);
    }
    if (state.textVisible && current > 0) {
      const {matrix, bounds, size} = spec.text;
      c.transform(...matrix);
      drawText(String(current), (bounds[0] + bounds[2]) / 2, bounds[1], size);
    }
    c.restore();
    return {current, maximum, frame: state.frame, visible: true, text: state.textVisible};
  }

  /** brawler_skill_effects: up to four marks above the badge, spaced by how many are shown. */
  drawSkillIcons(c, variant, object, timeMs) {
    const art = this.skillArt, parent = art?.variants[variant];
    if (!parent || !Number.isFinite(timeMs)) return null;
    const active = activeSkillIcons(object, art.statusMarks);
    const state = stepSkillIcons(this.skillIcons.get(object.objectId), active, timeMs);
    this.skillIcons.set(object.objectId, state);
    if (!active.length) return null;
    const shown = active.slice(0, 4), slots = art.slots[shown.length - 1], sheet = this.image(art.sheet);
    c.save();
    c.transform(...parent);
    shown.forEach((name, index) => {
      const frames = art.icons[name], last = frames.length - 1, start = state.started.get(name);
      const frame = start === -Infinity ? last : Math.min(last, Math.floor((timeMs - start) * art.fps / 1000 + 1e-6));
      const entry = frames[frame];
      if (!sheet || !entry) return;
      const [x, y, w, h] = entry.rect, box = entry.box;
      c.save();
      c.transform(...slots[index]);
      c.drawImage(sheet, x, y, w, h, box[0], box[1], box[2] - box[0], box[3] - box[1]);
      c.restore();
    });
    c.restore();
    return {shown, drawn: Boolean(sheet)};
  }

  forget(objectIds) {
    for (const map of [this.frost, this.ghosts, this.shields, this.skillIcons, this.upgradeLevels, this.stackerMoths])
      for (const id of map.keys()) if (!objectIds.has(id)) map.delete(id);
  }

  dispose() {
    this.disposed = true;
    this.images.clear();
    this.frost.clear();
    this.ghosts.clear();
    this.shields.clear();
    this.skillIcons.clear();
    this.upgradeLevels.clear();
    this.stackerMoths.clear();
  }
}
