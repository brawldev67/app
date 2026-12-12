// Damian's arena walls (items_logic Type EdgePushbackWallSegment, item type 0x46), libg 70.757.
//
// 0x869cac..0x869e00 turns the wall to -wire+d4 and, when the speaker state (wire +c4) is
// not negative and differs from the last one the view saw (view +0x274, -1 at creation,
// 0x865904), stores it and shows that speaker group. 0x86b1a4..0x86b5f4 then plays:
// - state 0: the row's SpawnEffect twice, once on the item view (0x8517b8: team version,
//   loop off) and once at the item position with no parent and no enemy version (0x84aab8,
//   w5=0, w6=1);
// - state n = 1..count: Effects[n-1] at the item position (0x84aab8, same arguments).
// The generic item SpawnEffect (0x8689b4, battle-live-items.mjs) needs the item to move,
// and the walls never move.
// Rows from csv_logic/items_skin.csv (70.820.1); a default-appearance match uses the
// default row (EdgePushbackWallSegment), like the wall model (battle-initial-item-poses.mjs).
import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';

export const WALL_ROWS = {
  18000191: {spawn: 'damian_def_ulti_spawn',
    effects: ['damian_super_hit', 'damian_super_destroyed', 'damian_super_destroyed']},
  18000196: {spawn: 'damian_def_ulti_spawn',
    effects: ['damian_super_hit_astronaut', 'damian_super_destroyed_astronaut', 'damian_super_destroyed_astronaut']},
};
const DEFAULT_WALL = 18000191;

export function wallRow(scene, object) {
  if (object?.kind !== 'item' || !WALL_ROWS[object.resourceId] || scene?.assetVersion !== '70.820.1') return null;
  return WALL_ROWS[scene.defaultAppearance === true ? DEFAULT_WALL : object.resourceId];
}

/** The effects a wall plays on a change to speaker state `state` (empty when none). */
export function wallStateEffects(row, state) {
  if (state === 0) return row.spawn ? [{name: row.spawn, team: true}, {name: row.spawn, team: false}] : [];
  const name = state >= 1 && state <= row.effects.length ? row.effects[state - 1] : null;
  return name ? [{name, team: false}] : [];
}

function blueSide(frame, object) {
  const context = frame.projectileOwnerContext ?? frame.projectileContext;
  if (!Number.isInteger(context?.viewTeam)) return true;
  const signed = context.playerTeamOverrides?.[object.playerIndex];
  const team = Number.isInteger(signed) && signed !== -1 ? signed : object.teamIndex;
  return team === context.viewTeam;
}

export class LiveWallFx {
  constructor(plans) {
    this.plans = plans;
    this.states = new Map();   // objectId -> last speaker state (view +0x274)
    this.pending = [];         // effects whose closure is still loading
    this.diagnostics = {spawns: 0, stateEffects: 0, failed: {}};
  }

  effectNames(frames) {
    const names = new Set();
    for (const frame of frames) for (const object of frame.objects ?? []) {
      const row = wallRow(this.plans.scene, object);
      if (!row) continue;
      if (row.spawn) names.add(row.spawn);
      for (const name of row.effects) names.add(name);
    }
    return names;
  }

  start(play) {
    const plans = this.plans, definition = plans.profile.effects[play.name];
    if (!definition) return false;  // closure still loading
    const effectName = play.team && !play.blue ? definition['Enemy Version']?.name || play.name : play.name;
    const event = {eventId: `live-item-wall:${plans.scene.generation}:${play.objectId}:${play.tick}:${play.index}`,
      eventKind: play.state === 0 ? 'item-wall-spawn' : 'item-wall-state',
      objectId: play.objectId, resourceId: play.resourceId, effectName, blue: play.team ? play.blue : true,
      firstTick: play.tick, startTimeMs: play.timeMs, initialCatchupMs: 0, initialUpdateChunksMs: [],
      nativeInitialAngleDegrees: 0, initialParentAlpha: 1, initialParentScale: 1, defaultExtraScale: 1, bonusScale: 1,
      sourceSkinScaleApplied: false, forceFollowParent: false, effectiveLoop: false, removalTimeMs: null,
      observations: [{tick: play.tick, timeMs: play.timeMs, position: {...play.position}}]};
    try {
      const instance = buildCompiledAreaReference(event, plans.profile, plans.manifest, {environmentFlip: false, incremental: true});
      plans.running.set(event.eventId, {event, instance}); plans.instances.push(instance);
      if (play.state === 0) this.diagnostics.spawns++; else this.diagnostics.stateEffects++;
    } catch (error) {
      this.diagnostics.failed[error.message] = (this.diagnostics.failed[error.message] ?? 0) + 1;
    }
    return true;
  }

  /** Every item of a complete frame; returns true when the object is a wall. */
  observe(frame, object) {
    const row = wallRow(this.plans.scene, object);
    if (!row) return false;
    const state = object.fxState?.wire?.field_c4;
    if (Number.isInteger(state) && state >= 0 && this.states.get(object.objectId) !== state) {
      this.states.set(object.objectId, state);
      const blue = blueSide(frame, object);
      wallStateEffects(row, state).forEach((effect, index) => this.pending.push({...effect, index, state, blue,
        objectId: object.objectId, resourceId: object.resourceId, tick: frame.tick, timeMs: frame.timeMs, position: object.position}));
    }
    return true;
  }

  /** Starts what is due and forgets walls missing from a complete frame. */
  flush(present) {
    this.pending = this.pending.filter(play => this.start(play) === false);
    for (const id of this.states.keys()) if (!present.has(id)) this.states.delete(id);
  }
}
