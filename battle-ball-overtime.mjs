import {nativeCountdownTextGeometry} from './battle-native-goal.mjs';
import {nativeTextRasterScale} from './battle-native-text-raster.mjs';

const f = Math.fround;
const durationMs = 3000; // CombatHUD constructor, 8dc170 / 8dc1b4.

export function ballOvertimeStep(previous, previousClock, clock, timeMs) {
  const transition = clock?.known === true && clock.overtimeTransition === true;
  let startMs = previous?.startMs ?? null;
  // 8fcc18..30 / 8fcf8c..8fd004 arms the three-second hold on an observed 1 -> 0.
  if (transition && clock.targetSeconds - clock.elapsedSeconds === 0 &&
      previousClock?.targetSeconds - previousClock?.elapsedSeconds === 1) startMs = timeMs;
  if (startMs !== null && timeMs >= startMs + durationMs) startMs = null;
  // 8ff6d0 / 8ff6d8 check both the live transition flag and the hold timer.
  return transition || startMs !== null ? {startMs, frameMs:timeMs, transition} : null;
}

export function ballOvertimeAt(cue, timeMs) {
  if (!cue || !Number.isFinite(timeMs) || timeMs < cue.frameMs) return null;
  const age = cue.startMs === null ? null : timeMs - cue.startMs;
  if (age !== null && (age < 0 || age >= durationMs)) return null;
  // 8fcdb0..8fce44 pulses countdown_cont on the last tick. 8fe030..0a0 reuses
  // that scale plus .18 for the centre label; the hold uses its settled size.
  const pulse = age !== null && age < 500 ? f(2 ** (-20 * age / 1000)) : 0;
  return {ageMs:age, scale:f(f(1 + f(f(1.2) * pulse)) + f(.18)), transition:cue.transition};
}

export function drawBallOvertime(host, cue) {
  const source = host.goalSource, stage = host.diagnostics.stage;
  if (!source || !stage || !cue) return null;
  const s = stage.cssScale, g = nativeCountdownTextGeometry(source, cue.scale, [s, 0, 0, s, host.surface.clientWidth/2, 0]);
  const japanese = (document.documentElement.lang || navigator.language).toLowerCase().startsWith('ja');
  const label = japanese ? '延長タイム！' : 'Overtime!';
  // BrawlBall.OvertimeText (+250) -> 8ff8ac. Root frame 109 / timer TextField 23820.
  const ctx = host.ctx;
  ctx.save();ctx.transform(...g.matrix);
  host.text.draw(ctx, label, g.textX, g.textY, {fontSize:g.fontSize, rasterScale:nativeTextRasterScale(stage.pointSize),
    color:g.color, fillAlpha:g.fillAlpha, outline:true, outlineColor:g.outlineColor, outlineAlpha:g.outlineAlpha});
  ctx.restore();
  return {...cue, label, tid:'TID_OVERTIME', field:g.sourceTextId};
}
