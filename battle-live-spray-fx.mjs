// Spray item (Item 18000098, items_logic Type 37) particles and sound, libg 70.757.
//
// Deploy, 0x8698a4..0x869b50: when the received item +b4 is 1 and the view latch (+1dc) is
// still clear, the view sets the latch and resolves SprayData (table 68) from +d8. With a
// row, it starts spray_2x2_deploy on the item (0x8517b8), turns its loop off, replaces the
// first emitter's colour with EffectColorR/G/B * float32(1/255), and plays Spray_Activate
// (0x869b50 -> 0xdf82cc, no position). The own player's extra spray_def_atk (0x850d1c
// owner == own player index) never runs for a spectator.
// Shine, 0x867ce4..0x867d20: the view setup starts spray_sparkle_premium when the row has
// UseShineVFX. Its spray_sparkle emitter spawns forever; removing the item stops spawning
// and the particles run out. The start at the first observation with a row is provisional.
//
// Saves show +b4 = 1 for the first 5 ticks of each spray, then 0 (2 on its last tick
// before a newer spray of the same player replaces it).
import SPRAY_ROWS from './battle-live-spray-rows.mjs';
import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';

export const SPRAY_ITEM = 18000098;
export const SPRAY_DEPLOY_EFFECT = 'spray_2x2_deploy';
export const SPRAY_PREMIUM_EFFECT = 'spray_sparkle_premium';

// sounds.csv row and the bank file already served from /spray-fx-ui/ (audio-profile.json).
export const SPRAY_ACTIVATE_SOUND = {
  name: 'Spray_Activate', base: '/spray-fx-ui/',
  rows: [{Name: 'Spray_Activate', FileNames: 'sfx/brawl_spray_01.ogg', MinVolume: '70', MaxVolume: '70', MinPitch: '95', MaxPitch: '105',
    Priority: '1', MaximumByType: '3', MaxRepeatMs: '200', Loop: '', PlayOutsideOfView: ''}],
  files: [{file: 'ogg/brawl_spray_01-88e479f3e55697da.ogg', bytes: 5420,
    sha256: '88e479f3e55697daa540f3bb41c82bad7a37818ee879c8e7f8066987b7eb0d02'}],
};

const f = Math.fround;
const COLOR_UNIT = new Float32Array(new Uint32Array([0x3b808081]).buffer)[0];

export function isSprayItem(object) {
  return object?.kind === 'item' && object.resourceId === SPRAY_ITEM;
}

/** [R, G, B, shine] of the item's SprayData row, or null when +d8 is missing or unknown. */
export function sprayRow(scene, object) {
  if (scene?.assetVersion !== SPRAY_ROWS.assetVersion) return null;
  const index = object.fxState?.wire?.field_d8;
  return Number.isInteger(index) ? SPRAY_ROWS.rows[index] ?? null : null;
}

export function sprayDeployColor(row) {
  return row.slice(0, 3).map(value => f(f(value) * COLOR_UNIT));
}

export class LiveSprayFx {
  constructor(plans) {
    this.plans = plans;
    this.latched = new Set();     // view +1dc: one deploy per item life
    this.pending = new Map();     // deploy whose effect closure is still loading
    this.premium = new Map();     // objectId -> running shine entry (or null when it failed)
    this.cues = [];
    this.diagnostics = {deploys: 0, premiums: 0, premiumStops: 0, sounds: 0, withoutRow: 0, failed: {}};
  }

  /** Effect names whose closures must be loaded before these frames' sprays start. */
  effectNames(frames) {
    for (const frame of frames) for (const object of frame.objects ?? [])
      if (isSprayItem(object)) return [SPRAY_DEPLOY_EFFECT, SPRAY_PREMIUM_EFFECT];
    return [];
  }

  start(frame, object, start, name, kind, color) {
    const plans = this.plans, definition = plans.profile.effects[name];
    if (!definition) return false;  // closure still loading
    const context = frame.projectileContext;
    const event = {eventId: `live-${kind}:${plans.scene.generation}:${object.objectId}:${start.tick}`, eventKind: kind,
      objectId: object.objectId, resourceId: object.resourceId, effectName: name,
      // Neither effect nor its emitters have an Enemy Version.
      blue: !Number.isInteger(context?.viewTeam) || object.teamIndex === context.viewTeam,
      firstTick: start.tick, startTimeMs: start.timeMs, initialCatchupMs: 0, initialUpdateChunksMs: [],
      nativeInitialAngleDegrees: 0, initialParentAlpha: 1, initialParentScale: 1, defaultExtraScale: 1, bonusScale: 1,
      sourceSkinScaleApplied: false, forceFollowParent: false, effectiveLoop: false, removalTimeMs: null,
      ...(color ? {emitterColorOverride: color} : {}),
      observations: [{tick: start.tick, timeMs: start.timeMs, position: {...start.position}}]};
    try {
      const instance = buildCompiledAreaReference(event, plans.profile, plans.manifest, {environmentFlip: false, incremental: true});
      const entry = {event, instance};
      plans.running.set(event.eventId, entry); plans.instances.push(instance);
      return entry;
    } catch (error) {
      this.diagnostics.failed[error.message] = (this.diagnostics.failed[error.message] ?? 0) + 1;
      return null;
    }
  }

  observe(frame, object) {
    const row = sprayRow(this.plans.scene, object), id = object.objectId;
    if (!row) {this.diagnostics.withoutRow++; return;}
    if (row[3] && !this.premium.has(id)) {
      const start = {tick: frame.tick, timeMs: frame.timeMs, position: object.position};
      const entry = this.start(frame, object, start, SPRAY_PREMIUM_EFFECT, 'item-spray-premium', null);
      if (entry !== false) {this.premium.set(id, entry); if (entry) this.diagnostics.premiums++;}
    }
    if (object.fxState?.wire?.field_b4 === 1 && !this.latched.has(id)) {
      this.latched.add(id);
      this.pending.set(id, {tick: frame.tick, timeMs: frame.timeMs, position: {...object.position}, color: sprayDeployColor(row)});
      this.cues.push({id: `spray-activate:${this.plans.scene.generation}:${id}:${frame.tick}`, timeMs: frame.timeMs,
        soundName: SPRAY_ACTIVATE_SOUND.name, global: true});
      this.diagnostics.sounds++;
    }
    const deploy = this.pending.get(id);
    if (deploy) {
      const entry = this.start(frame, object, deploy, SPRAY_DEPLOY_EFFECT, 'item-spray-deploy', deploy.color);
      if (entry !== false) {this.pending.delete(id); if (entry) this.diagnostics.deploys++;}
    }
  }

  /** Items gone from a complete frame: the shine stops spawning, its particles run out. */
  release(present, frame) {
    for (const [id, entry] of this.premium) {
      if (present.has(id)) continue;
      if (entry && entry.event.removalTimeMs === null) {
        entry.event.removalTimeMs = frame.timeMs; entry.event.stopEmittingTimeMs = frame.timeMs;
        if (!entry.instance.finished) entry.instance.advanceTo(frame.timeMs);
        this.diagnostics.premiumStops++;
      }
      this.premium.delete(id);
    }
    for (const id of this.latched) if (!present.has(id)) {this.latched.delete(id); this.pending.delete(id);}
    const oldest = frame.timeMs - 60000;
    if (this.cues.length && this.cues[0].timeMs < oldest) this.cues = this.cues.filter(cue => cue.timeMs >= oldest);
  }
}
