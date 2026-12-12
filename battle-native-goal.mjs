// Current CombatHUD mode-5 scorer display, separate from ingame_announcement.
import {multiplyScMatrix} from './battle-native-hud-state.mjs';
const f = Math.fround;

export function nativeGoalBackOut(value) {
  const q = f(f(value) - 1), squared = f(q * q);
  const slope = f(q * f(2.70158) + f(1.70158));
  return f(squared * slope + 1);
}

/** Input is native queue field+c38, not time since an invented four-second UI. */
export function nativeGoalScaleFromQueueAge(ageSeconds, timerBaselineScale6a0 = 1) {
  const age = f(ageSeconds), base = f(f(timerBaselineScale6a0) + f(.18));
  if (age < f(.333)) return f(base * nativeGoalBackOut(f(age * 3)));
  if (age < f(3.1666)) return base;
  return f(base * nativeGoalBackOut(f(age * -3 + 10.5)));
}

/** Exact source parent chain, with the runtime timer-container scale override.
 * Root HUD placement/safe area is supplied by the parent UI renderer. */
export function nativeCountdownTextGeometry(source, scale, parentMatrix = [1, 0, 0, 1, 0, 0]) {
  let matrix = parentMatrix;
  for (const entry of source.parentChain) {
    const local = entry.matrix.slice();
    if (entry.runtimeTimerScale) {local[0] = scale; local[3] = scale;}
    matrix = multiplyScMatrix(matrix, local);
  }
  const bounds = source.textField.bounds;
  return {matrix, bounds, fontSize: source.textField.size, font: source.textField.font,
    textX: (bounds[0] + bounds[2]) / 2, textY: bounds[1], scale,
    color: '#ffffff', fillAlpha: source.authoredFillAlpha, outline: true, outlineColor: '#000000', outlineAlpha: .6,
    sourceTextId: source.textField.id, sourcePath: source.sourcePath};
}

export function nativeGoalTextLayout(source, queueAgeSeconds, parentMatrix) {
  const scale = nativeGoalScaleFromQueueAge(queueAgeSeconds, source.timerBaselineScale6a0);
  return {...nativeCountdownTextGeometry(source, scale, parentMatrix),
    visible: queueAgeSeconds > 0 && queueAgeSeconds < 3.5,
    controllerEvidence: 'current 0x8fdd74/0x8fee60 + 0x90599c; source matrices retained'};
}

/** Replay onset is a declared reference: queue creation initializes +c38=.01.
 * Original render cadence is unavailable; callers may supply an exact queue age. */
export function nativeGoalPresentation(source, text, ageMs, {parentMatrix, queueAgeSeconds} = {}) {
  const age = queueAgeSeconds ?? f(.01 + ageMs / 1000);
  return {...nativeGoalTextLayout(source, age, parentMatrix), text: String(text).replaceAll('\\n', '\n'),
    queueAgeSeconds: age, originalOnsetRecovered: false, originalRenderCadenceRecovered: false};
}
