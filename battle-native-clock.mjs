// Ball (variation 5) source-frame clock arithmetic, current libg 70.757.
// Rendering cadence, intro motion, pulse state and post-BattleEnd UI are separate.
const integer = (value, name, minimum = 0) => {
  if (!Number.isSafeInteger(value) || value < minimum || value > 0x7fffffff)
    throw new TypeError(`Explicit native ${name} is required`);
  return value;
};
const boolean = (value, name) => {
  if (typeof value !== 'boolean') throw new TypeError(`Explicit native ${name} is required`);
  return value;
};

// The running clock selects its deadline before the tied-score overtime cue.
export function nativeActiveClockTarget(elapsedSeconds, introTicks, regulationTicks, battleSeconds, hasOvertime) {
  const regulationEndSeconds = Math.trunc((introTicks + regulationTicks) / 20);
  const totalEndSeconds = Math.trunc((introTicks + battleSeconds * 20) / 20);
  const selectedTarget = hasOvertime && elapsedSeconds <= regulationEndSeconds ? regulationEndSeconds : totalEndSeconds;
  return {selectedTarget, regulationEndSeconds, totalEndSeconds};
}

/** 8f5608..5634 and 8f6a6c..6b80. This returns target selection only.
 * A nonnegative gameOverCode may separately freeze elapsed at field174;
 * this helper does not claim the post-game elapsed field was reconstructed. */
export function nativeBattleClockTargets(input) {
  const {snapshotTick, introTicks, regulationTicks, battleSeconds,
    hasOvertime, gameOverCode, previousTargetSeconds, ownScore, otherScore} = input;
  for (const key of ['snapshotTick', 'introTicks', 'regulationTicks', 'battleSeconds',
    'previousTargetSeconds', 'ownScore', 'otherScore']) integer(input[key], key);
  integer(gameOverCode, 'gameOverCode', -1);
  boolean(hasOvertime, 'hasOvertime');
  if (snapshotTick * 50 > 0x7fffffff || battleSeconds * 20 + introTicks > 0x7fffffff)
    throw new RangeError('Native clock integer range exceeded');
  const elapsedSeconds = Math.trunc(snapshotTick * 50 / 1000);
  const {selectedTarget, regulationEndSeconds, totalEndSeconds} =
    nativeActiveClockTarget(elapsedSeconds, introTicks, regulationTicks, battleSeconds, hasOvertime);
  const targetSeconds = gameOverCode === -1 || previousTargetSeconds === 0
    ? selectedTarget : previousTargetSeconds;
  return {elapsedSeconds, targetSeconds, regulationEndSeconds, totalEndSeconds,
    overtimeTransition: hasOvertime && elapsedSeconds === regulationEndSeconds
      && ownScore === otherScore && gameOverCode === -1};
}

/** 8fca3c..8fcad4; source gate is HasDownwardsTickingClock (+30c).
 * Minute and second conversion truncates signed integers toward zero. */
export function nativeTopClockText({targetSeconds, elapsedSeconds, battleSeconds,
  introTicks, hasTimer}) {
  for (const [name, value] of Object.entries({targetSeconds, elapsedSeconds, battleSeconds, introTicks}))
    integer(value, name);
  boolean(hasTimer, 'hasTimer');
  const remainingSeconds = Math.max(0, targetSeconds - elapsedSeconds);
  if (!hasTimer) return {remainingSeconds, hasTimer, minutes: null, seconds: null,
    displaySeconds: null, text: null};
  const displayLimit = Math.trunc((battleSeconds * 20 + introTicks) / 20) + Math.trunc(-introTicks / 20);
  const displaySeconds = Math.min(displayLimit, remainingSeconds);
  const minutes = Math.trunc(displaySeconds / 60), seconds = displaySeconds - minutes * 60;
  return {remainingSeconds, hasTimer, minutes, seconds, displaySeconds,
    text: `${minutes}:${String(seconds).padStart(2, '0')}`};
}

/** Separate 8fdbb4 timer uses mode+120 and predictedTick (+4c).
 * Native mode-5 fdbbb8 returns +120=0, so this branch is absent in this Ball recording. */
export function nativeModeCountdown(endTick120, predictedTick4c) {
  integer(endTick120, 'endTick120');
  integer(predictedTick4c, 'predictedTick4c');
  const millis = Math.max(100, (endTick120 - predictedTick4c) * 50) - 100;
  const tenths = Math.trunc(millis / 100) % 10;
  return {endTick120, predictedTick4c, wholeSeconds: Math.trunc(millis / 1000) + Number(tenths !== 0), tenths};
}

/** A source frame projection, not an emulation of an unknown original draw cadence.
 * Missing fields and post-game freeze state remain unknown. */
export function nativeBallSnapshotClock(source, frame, {ownScore, otherScore, previousTargetSeconds = 0} = {}) {
  if (source?.format !== 'bsinfo-native-ball-clock-source' || source.mode !== 5)
    throw new TypeError('Bound native Ball clock source is required');
  const world = frame?.raw?.world, prelude = frame?.raw?.worldPrelude;
  const unknown = reason => ({known: false, tick: frame?.tick ?? null, text: null, reason});
  if (!world || !prelude || !Number.isInteger(prelude.field_136)) return unknown('native game-over source missing');
  if (prelude.field_136 !== -1) return unknown('post-game elapsed freeze and HUD history not supplied');
  if (!Number.isInteger(world.field_174) || world.field_174 < 0) return unknown('native freeze-tick source missing');
  if (typeof world.flag_175 !== 'boolean') return unknown('objective-presence source missing');
  if (!Number.isInteger(ownScore) || !Number.isInteger(otherScore)) return unknown('source team score missing');
  const input = {...source.clock, snapshotTick: frame.tick, gameOverCode: prelude.field_136,
    previousTargetSeconds, ownScore, otherScore};
  const targets = nativeBattleClockTargets(input);
  const text = nativeTopClockText({...input, ...targets});
  const phase = frame.tick < source.clock.introTicks ? 'intro'
    : !world.flag_175 ? 'goal-wait'
    : targets.elapsedSeconds > targets.regulationEndSeconds ? 'overtime' : 'regulation';
  return {known: true, tick: frame.tick, ...targets, ...text, phase,
    objectivePresent: world.flag_175, freezeTick174: world.field_174, freezeApplied: false,
    clockBasis: 'source-frame-tick',
    originalRenderCadenceRecovered: false, originalRuntimeOverridesRecovered: false};
}
