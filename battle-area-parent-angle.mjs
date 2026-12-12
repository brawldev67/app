// LogicBattleModeClient::update 10ac718 matches the same object in both snapshots.
// 10ac6f0/10ac704 writes the result of LogicGamePlayUtil::lerpAngle into area+c8.
export const AREA_PARENT_ANGLE_POLICY = 'interpolated area snapshots';

export function areaWireAngle(wire) {
  if (wire?.hasField_c4 === false) return 0;
  return wire?.hasField_c4 === true && Number.isInteger(wire.field_c4) &&
    wire.field_c4 >= 0 && wire.field_c4 <= 511 ? wire.field_c4 : null;
}

function normalized(degrees) {
  return ((degrees % 360) + 360) % 360;
}

export function interpolateAreaAngle(first, last, permille) {
  const a = normalized(first), b = normalized(last), delta = a - b;
  const aligned = delta < -180 ? a + 360 : delta > 180 ? a - 360 : a;
  return normalized(Math.trunc((aligned * (1000 - permille) + b * permille) / 1000));
}

export function sampleAreaParentAngle(observations, timeMs) {
  const first = observations[0], last = observations[1];
  // The rendered client object begins with c8=0 (f9935c). A missing counterpart
  // skips the assignment. A continuing parent retains its last completed value.
  if (!last || timeMs < first.timeMs) return first.parentAngleDegrees;
  if (timeMs >= last.timeMs || last.timeMs <= first.timeMs) return last.parentAngleDegrees;
  const fraction = Math.trunc(1000 * (timeMs - first.timeMs) / (last.timeMs - first.timeMs));
  return interpolateAreaAngle(first.areaWireAngle, last.areaWireAngle, fraction);
}
