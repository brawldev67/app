// Forced spectator camera for a Brawl Ball goal (native camera type 3) and a destroyed
// Heist safe (type 2), v70.757 (mailbox 0464/0465, private/score-camera-0461/RESULTS.md).
//
// - Goal: while world.flag_175 (ball present) is false, world.field_176 picks the goal end.
//   On a map without the sideways setting the SC target is (trunc(W/2) * 0.16, 48 * 0.12) for
//   end 0 and (trunc(W/2) * 0.16, (H - 48) * 0.12) for end 1, W/H in logic units (0.16 and 0.12
//   are the 48 and 36 SC units per 300-unit tile), so the logic target is (trunc(W/2), 48 | H - 48).
// - Safe: a character of CharacterData type 6 with HP <= 0; its draw XY at height 0.
// - Motion: each camera update moves to target + (previous - target) * 0.93
//   (updateFollowSpectate false branch). Sampled at 60 Hz presentation steps.
// - Zoom: base - 0.1 while the ball is missing after a goal or once the round result is received
//   (isGameOverOrRoundResetting); the shared filter steps (prev * (k - 1) + target) / k, k = 12.
// The viewer additionally ignores drags, zoom and free-camera input while a target is held
// (user request; native only rejects new presses after the result).
const BALL_MODE = 5, HEIST_MODE = 2, SAFE_TYPE = 6;
const WEIGHT = .93, ZOOM_K = 12, STEP_MS = 1000 / 60, SETTLE_TILES = .02;

export function eventCameraTarget(scene, frame, map, memory = {}) {
  if (!scene || !frame || frame.preview === true || !map?.width || !map?.height || !(map.unitsPerTile > 0)) return null;
  if (scene.gameMode === BALL_MODE) {
    let world = frame.hudState?.world;
    if (world && typeof world.flag_175 === 'boolean') {memory.world = world; memory.worldTick = frame.tick;}
    else if (memory.world && frame.tick >= memory.worldTick && frame.tick - memory.worldTick <= 5) world = memory.world;
    // Sideways maps use another formula (Y = H/2, X = W or 0); not applied until a sideways map is observed.
    if (world?.flag_175 !== false || (world.field_176 !== 0 && world.field_176 !== 1) || map.width > map.height) return null;
    const width = map.width * map.unitsPerTile, height = map.height * map.unitsPerTile;
    return {kind: 'goal', end: world.field_176, position: {x: Math.trunc(width / 2), y: world.field_176 === 0 ? 48 : height - 48},
      zoomDrop: true};
  }
  if (scene.gameMode === HEIST_MODE) {
    const safe = frame.objects?.find(object => object.kind === 'character' && object.renderState?.characterType === SAFE_TYPE
      && Number.isFinite(object.health) && object.health <= 0 && Number.isFinite(object.position?.x) && Number.isFinite(object.position?.y));
    if (safe) {
      const target = {kind: 'safe', objectId: safe.objectId, position: {x: safe.position.x, y: safe.position.y}, zoomDrop: false};
      memory.safe = {target, tick: frame.tick, generation: frame.generation};
      return target;
    }
    // c3ba98..c3bbc0 keeps the last valid saved coordinate for camera type 2: the destroyed
    // safe leaves the object list a few ticks later, but the camera stays on it.
    const kept = memory.safe;
    if (kept && kept.generation === frame.generation && frame.tick >= kept.tick) return kept.target;
    if (kept && (kept.generation !== frame.generation || frame.tick < kept.tick)) memory.safe = null;
    return null;
  }
  return null;
}

export class EventCamera {
  constructor() {this.reset();}
  reset() {this.center = null; this.zoom = null; this.lastMs = null; this.tick = null; this.generation = null; this.target = null; this.memory = {};}
  get locked() {return Boolean(this.target);}
  // follow/target: [x, z] tile offsets from the map centre. Returns the centre and zoom to use.
  step({nowMs, tick, generation, follow, target, targetInfo = null, baseZoom, resultReceived = false}) {
    const jump = this.tick === null || generation !== this.generation || tick < this.tick || tick - this.tick > 40;
    const steps = jump || this.lastMs === null ? 0 : Math.min(30, Math.max(0, (nowMs - this.lastMs) / STEP_MS));
    this.lastMs = nowMs; this.tick = tick; this.generation = generation; this.target = target ? targetInfo ?? {} : null;
    const zoomTarget = baseZoom - (targetInfo?.zoomDrop || resultReceived ? .1 : 0);
    if (jump || this.zoom === null) this.zoom = zoomTarget;
    else {
      this.zoom = zoomTarget + (this.zoom - zoomTarget) * ((ZOOM_K - 1) / ZOOM_K) ** steps;
      if (Math.abs(this.zoom - zoomTarget) <= .0002) this.zoom = zoomTarget;
    }
    const desired = target ?? follow;
    if (jump) this.center = target ? [...target] : null;
    else if (target || this.center) {
      this.center ??= [...follow];
      const keep = WEIGHT ** steps;
      this.center = [desired[0] + (this.center[0] - desired[0]) * keep, desired[1] + (this.center[1] - desired[1]) * keep];
      // Back on the followed actor: hand the camera back to the ordinary follow path.
      if (!target && Math.abs(this.center[0] - desired[0]) < SETTLE_TILES && Math.abs(this.center[1] - desired[1]) < SETTLE_TILES) this.center = null;
    }
    return {center: this.center, zoom: this.zoom, zoomTarget, locked: this.locked};
  }
}
