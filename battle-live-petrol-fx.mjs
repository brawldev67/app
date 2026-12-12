// Amber's oil puddle, libg 70.757. The ulti's area (AreaEffect Type 0x13 PetrolDistribution) leaves petrol
// on tiles; the view draws it as short effects replayed on each oiled tile.
//
// Wire: 0xfdd3b4 -> 0xfee7ac decodes the whole petrol list in every frame (entries past the count are
// switched off): tile x/y (tag 0x13c), team (0x13d), hypercharged (0x13f) and the skin (0x140, table 29).
// The server sends it as frame.petrolTiles; a complete frame without it has no petrol.
// View: 0x862a48 counts a timer down from 0.3 s. When it runs out it is set back to 0.3 s and every listed
// tile inside the camera's tile rectangle (0xc4dd9c) plays once per tile and side, at the tile centre
// (x*300+150, y*300+150, z 0), in the enemy version when the entry's team is not the viewed team
// (0x862638 -> 0x84aa6c w5). The effect is
// - amber_hc_ulti_oil when hypercharged (0xf4030c),
// - else the skin's SkinConf PetrolEffect (+0x630, read at 0xf842b0),
// - else amber_def_ulti_oil (0xf40300).
// Not done: the camera-rectangle cull (every listed tile plays). Provisional: the timer starts at the first
// frame (0x862a40 zeroes it, so it fires on the first update) and runs on received frame times.
import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';

const PERIOD_MS = 300;
const UNITS_PER_TILE = 300;
const DEFAULT_EFFECT = 'amber_def_ulti_oil';
const HYPERCHARGED_EFFECT = 'amber_hc_ulti_oil';
// csv_logic/skin_confs.csv PetrolEffect (70.820.1) for the skins whose value is not amber_def_ulti_oil.
const SKIN_EFFECTS = {
  29000597: 'amber_003_ulti_oil',  // FireDudeFrost
  29000911: 'amber_004_ulti_oil',  // FireDudeMake
  29001220: 'amber_005_ulti_oil',  // FireDudeFantasy
  29001609: 'amber_006_ulti_oil',  // FireDudeStarrGirls
  29001618: 'amber_006_ulti_oil',  // FireDudeStarrGirlsChroma1
  29001648: 'amber_006_ulti_oil',  // TempBrawlerFireDudeStarrGirlsDefault
};

/** The effect one petrol entry plays (a default-appearance match uses the default skin). */
export function petrolEffectName(scene, entry) {
  if (entry?.hypercharged === true) return HYPERCHARGED_EFFECT;
  if (scene?.defaultAppearance === true) return DEFAULT_EFFECT;
  return SKIN_EFFECTS[entry?.skinId] ?? DEFAULT_EFFECT;
}

function validEntry(entry) {
  return Number.isInteger(entry?.x) && Number.isInteger(entry?.y) && entry.x >= 0 && entry.y >= 0;
}

function viewTeam(frame) {
  const context = frame.projectileOwnerContext ?? frame.projectileContext;
  return Number.isInteger(context?.viewTeam) ? context.viewTeam : null;
}

export class LivePetrolFx {
  constructor(plans) {
    this.plans = plans;
    this.tiles = [];        // the last received list
    this.nextMs = null;     // next timer expiry (frame time)
    this.diagnostics = {plays: 0, fires: 0, maxTiles: 0, pending: 0, failed: {}};
  }

  supported() {
    return this.plans.scene?.assetVersion === '70.820.1';
  }

  effectNames(frames) {
    const names = new Set();
    if (!this.supported()) return names;
    for (const frame of frames) for (const entry of frame.petrolTiles ?? []) names.add(petrolEffectName(this.plans.scene, entry));
    return names;
  }

  play(frame, entry, blue, timeMs, index) {
    const plans = this.plans, name = petrolEffectName(plans.scene, entry), definition = plans.profile.effects[name];
    if (!definition) {this.diagnostics.pending++; return;}  // closure still loading: this round is skipped
    const effectName = blue ? name : definition['Enemy Version']?.name || name;
    const position = {x: entry.x * UNITS_PER_TILE + UNITS_PER_TILE / 2, y: entry.y * UNITS_PER_TILE + UNITS_PER_TILE / 2, z: 0};
    const event = {eventId: `live-petrol:${plans.scene.generation}:${frame.tick}:${timeMs}:${index}`, eventKind: 'petrol',
      objectId: 0, resourceId: 0, effectName, blue,
      firstTick: frame.tick, startTimeMs: timeMs, initialCatchupMs: 0, initialUpdateChunksMs: [],
      nativeInitialAngleDegrees: 0, initialParentAlpha: 1, initialParentScale: 1, defaultExtraScale: 1, bonusScale: 1,
      sourceSkinScaleApplied: false, forceFollowParent: false, effectiveLoop: false, removalTimeMs: null,
      observations: [{tick: frame.tick, timeMs, position}]};
    try {
      const instance = buildCompiledAreaReference(event, plans.profile, plans.manifest, {environmentFlip: false, incremental: true});
      plans.running.set(event.eventId, {event, instance}); plans.instances.push(instance);
      this.diagnostics.plays++;
    } catch (error) {
      this.diagnostics.failed[error.message] = (this.diagnostics.failed[error.message] ?? 0) + 1;
    }
  }

  fire(frame, timeMs) {
    this.diagnostics.fires++;
    const team = viewTeam(frame), seen = new Set();
    this.tiles.forEach((entry, index) => {
      if (!validEntry(entry)) return;
      const blue = team === null || entry.team === team;
      const key = `${entry.x},${entry.y},${blue}`;
      if (seen.has(key)) return;
      seen.add(key);
      this.play(frame, entry, blue, timeMs, index);
    });
  }

  /** Every received frame, in order. */
  append(frame) {
    if (!this.supported() || !Number.isFinite(frame?.timeMs)) return;
    // An incomplete frame keeps the last list; a complete one carries the whole list.
    if (frame.complete !== false) this.tiles = Array.isArray(frame.petrolTiles) ? frame.petrolTiles : [];
    this.diagnostics.maxTiles = Math.max(this.diagnostics.maxTiles, this.tiles.length);
    // A long gap or a clock that went back restarts the timer at this frame.
    if (this.nextMs === null || Math.abs(frame.timeMs - this.nextMs) > PERIOD_MS) this.nextMs = frame.timeMs;
    while (this.nextMs <= frame.timeMs) {
      if (this.tiles.length) this.fire(frame, this.nextMs);
      this.nextMs += PERIOD_MS;
    }
  }
}
