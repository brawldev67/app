// Gem pickup: libg 70.757 0x87b780..0x87b7c4. CharacterView keeps the last carried count
// (Character+0x274, view+0xae8; -1 until its first update). When the count rises, the view
// spawns collect_plasmoid on the character (0x8517b8, no loop). That effect holds the Orb_get
// sound, point_collect_emitter and the collect_glow1 clip. Only the sound plays here: the
// collect_glow1 export of the FX library is still pending (SC conversion failed).
// The lower-count branch (claim_stars_fx behind 0x1107920) is not reproduced.

const RETAIN_MS = 60000;

export class LiveCarryCollect {
  constructor(generation) {
    this.generation = generation;
    this.previous = new Map();
    this.sourceEvents = [];
    this.lastTick = null;
    this.diagnostics = {events: 0, source: 'renderState.field_274 rise between consecutive frames'};
  }

  append(frames) {
    for (const frame of frames) {
      if (frame.generation !== undefined && frame.generation !== this.generation) continue;
      if (this.lastTick !== null && frame.tick <= this.lastTick) continue;
      // A gap or partial frame hides what changed in between; start over from the next full frame.
      const continuous = this.lastTick !== null && frame.tick === this.lastTick + 1;
      this.lastTick = frame.tick;
      if (frame.complete === false) {
        this.previous.clear();
        continue;
      }
      const next = new Map();
      for (const object of frame.objects ?? []) {
        if (object.kind !== 'character') continue;
        const value = object.renderState?.field_274;
        if (!Number.isInteger(value)) continue;
        const key = `${object.objectId}:${object.resourceId}`;
        next.set(key, value);
        const old = continuous ? this.previous.get(key) : undefined;
        if (old === undefined || value <= old) continue;
        this.sourceEvents.push({
          eventId: `carry-collect:${this.generation}:${object.objectId}:${frame.tick}`,
          eventKind: 'character-carry-collect', effectName: 'collect_plasmoid',
          objectId: object.objectId, resourceId: object.resourceId, playerIndex: object.playerIndex,
          firstTick: frame.tick, startTimeMs: frame.timeMs, initialCatchupMs: 0, removalTimeMs: null,
          observations: [{tick: frame.tick, timeMs: frame.timeMs, position: {...object.position}}],
          carried: {previous: old, current: value},
        });
        this.diagnostics.events++;
      }
      this.previous = next;
      const oldest = frame.timeMs - RETAIN_MS;
      if (this.sourceEvents.length && this.sourceEvents[0].startTimeMs < oldest)
        this.sourceEvents = this.sourceEvents.filter(event => event.startTimeMs >= oldest);
    }
  }
}
