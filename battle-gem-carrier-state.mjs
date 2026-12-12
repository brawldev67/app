const modes = new Set([0, 33, 46]);
const noTokenTypes = new Set([13, 17, 25]);
// CharacterData.UniqueProperty == IS_COCOON (20). fa3770 resolves the actual linked object.
const linkedScoreCharacters = new Set([16000235, 16000352]);

export function hasGemCarrierBadges(mode) { return modes.has(mode); }

export function gemCarrierBadge(object, frame, scene, shifted) {
  const state = object?.renderState;
  if (!hasGemCarrierBadges(scene.gameMode) || !Number.isInteger(scene.loadingBattleType) || scene.loadingBattleType === 5 || object?.kind !== 'character' ||
      !Number.isInteger(state?.characterType) || noTokenTypes.has(state.characterType) || !(object.health > 0)) return null;
  let scorer = object;
  if (linkedScoreCharacters.has(object.resourceId) && Number.isInteger(state.field_3f0) && state.field_3f0 >= 0) {
    scorer = frame.objects.find(other => other.kind === 'character' && other.objectId % 1000000 === state.field_3f0) ?? object;
  }
  const count = scorer.renderState?.field_274;
  if (!Number.isInteger(count) || count < 1 || count > 255) return null;
  const modifierSlot = shifted && Number.isInteger(object.playerIndex) && object.playerIndex >= 0;
  if (modifierSlot && !Number.isInteger(state.field_2e4)) return null;
  const alternate = modifierSlot && state.field_2e4 > 0;
  // 87e1b4 writes the complete number, then selects exactly one glow for 2, 3, or 4+.
  const tier = Math.min(count - 1, 3);
  return {count, tier, child: alternate ? 'stars_mod' : 'stars', scorerId: scorer.objectId};
}

// The source pulse is a display reference clock, not a received native phase.
// Bound interpolation at known discontinuities. An open live edge or the
// post-result held frame keeps the existing source loop; no new native phase is inferred.
export function gemCarrierPresentationAge(mark, frame) {
  if (!mark || !frame || frame.preview || frame.complete === false ||
      !Number.isFinite(mark.ageMs) || !Number.isFinite(mark.timeMs) ||
      (mark.presentationEndMs !== null && !Number.isFinite(mark.presentationEndMs))) return null;
  const timeMs = frame.presentationTimeMs ?? frame.timeMs;
  if (!Number.isFinite(timeMs)) return null;
  const elapsed = Math.max(0, timeMs - mark.timeMs);
  const extra = mark.presentationEndMs === null ? elapsed : Math.min(elapsed, Math.max(0, mark.presentationEndMs - mark.timeMs));
  return mark.ageMs + extra;
}

export class GemCarrierHistory {
  constructor(scene, capacity) {
    this.scene = scene;
    this.capacity = capacity;
    this.shifted = scene.eventModifiers?.some(id => id === 21 || id === 39 || id === 42) === true;
    this.clocks = new Map();
    this.frames = new Map();
    this.lastTick = null;
    this.lastMs = null;
  }

  append(frames) {
    for (const frame of frames) {
      if (frame.generation !== this.scene.generation || !Number.isInteger(frame.tick) || !Number.isFinite(frame.timeMs) ||
          (this.lastTick !== null && frame.tick <= this.lastTick)) continue;
      const complete = frame.complete !== false && !frame.preview;
      const span = this.lastMs === null ? null : frame.timeMs - this.lastMs;
      const continuous = complete && frame.tick === this.lastTick + 1 && span !== null && span >= 0 && span <= 150;
      const elapsed = continuous ? span : 0;
      for (const mark of this.frames.get(this.lastTick)?.values() ?? []) {
        mark.presentationEndMs = continuous ? frame.timeMs : mark.timeMs;
      }
      if (!continuous) this.clocks.clear();
      this.lastTick = frame.tick;
      this.lastMs = complete ? frame.timeMs : null;
      this.frames.set(frame.tick, null);
      if (this.frames.size > this.capacity) this.frames.delete(this.frames.keys().next().value);
      if (!complete) continue;
      const next = new Map(), marks = new Map();
      for (const object of frame.objects) {
        if (object.kind !== 'character' || !(object.health > 0)) continue;
        const old = this.clocks.get(object.objectId);
        const phases = old?.resourceId === object.resourceId ? old.phases : [];
        if (old?.resourceId === object.resourceId && old.key !== null) phases[old.key] = (phases[old.key] ?? 0) + elapsed;
        const mark = gemCarrierBadge(object, frame, this.scene, this.shifted);
        const key = mark?.tier ? mark.tier - 1 + (mark.child === 'stars_mod' ? 3 : 0) : null;
        if (mark) marks.set(object.objectId, {...mark, ageMs: key === null ? 0 : phases[key] ?? 0, timeMs: frame.timeMs, presentationEndMs: null});
        next.set(object.objectId, {phases, key, resourceId: object.resourceId});
      }
      this.clocks = next;
      if (marks.size) this.frames.set(frame.tick, marks);
    }
  }
}
