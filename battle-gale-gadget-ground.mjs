// Gale's gadget wall (BlowerGadget1WallArea / BlowerGadget1WallAreaBuddy). The area skin's Components
// (ProjectileDeflector / ProjectileDeflectorBuddy) create the client visual 0x44 (factory 0x88acac ->
// constructor 0x88dc5c, vtable 0x13ca380). Assets 70.820.1 / libg 70.757.1.

// Area resource -> components_client.csv Effects of its skin Components.
export const GALE_GROUND_AREAS = Object.freeze({
  17001273: 'gale_def_gadget1_ground',
  17001274: 'gale_def_buddy_gadget1_ground',
});

// 0x60c8b0 reads round(sin(degree)*1024) for 0..90 from the table at 0x23647e.
// (The same table as battle-character-recoil-kick.mjs, which is not a live module.)
const QUARTER = Object.freeze([
  0, 18, 36, 54, 71, 89, 107, 125, 143, 160, 178, 195, 213, 230, 248, 265, 282, 299, 316, 333, 350,
  367, 384, 400, 416, 433, 449, 465, 481, 496, 512, 527, 543, 558, 573, 587, 602, 616, 630, 644, 658,
  672, 685, 698, 711, 724, 737, 749, 761, 773, 784, 796, 807, 818, 828, 839, 849, 859, 868, 878, 887,
  896, 904, 912, 920, 928, 935, 943, 949, 956, 962, 968, 974, 979, 984, 989, 994, 998, 1002, 1005, 1008,
  1011, 1014, 1016, 1018, 1020, 1022, 1023, 1023, 1024, 1024,
]);

function sine1024(degrees) {
  let m = degrees % 360;
  if (m < 0) m += 360;
  let q = m > 179 ? m - 180 : m;
  if (q > 90) q = 180 - q;
  return m > 179 ? -QUARTER[q] : QUARTER[q];
}

// 0x1102584 -> 0x1101b28: shape type 2 is a rectangle. field_22a is its angle (0x60c83c takes it mod 360);
// field_22b and field_22c are the half extents along and across it. An extent outside 1..0x4000 clears
// the shape, and the visual then creates nothing.
export function galeGroundRectangle(object) {
  const shape = object?.fxState?.wire?.shape;
  if (shape?.type !== 2) return null;
  const {field_22a: angle, field_22b: half, field_22c: width} = shape;
  if (![angle, half, width].every(Number.isInteger) || angle < 0) return null;
  if (half < 1 || width < 1 || half > 0x4000 || width > 0x4000) return null;
  return {angle: angle % 360, half, width};
}

// 0x88dd08 creates the effects once: count = 22b / 22c, at most 16 and at least 1.
// 0x88e1f4 then places them every update on the line through the area centre at the rectangle's
// angle, spaced trunc(2 * 22b / count) apart, and sets each effect's angle to the rectangle's angle.
export function galeGroundPoints(rectangle, position) {
  if (!rectangle || ![position?.x, position?.y].every(Number.isInteger)) return [];
  const {angle, half, width} = rectangle;
  let count = Math.trunc(half / width);
  if (count > 15) count = 16;
  if (count < 2) count = 1;
  const step = Math.trunc(2 * half / count);
  const cos = sine1024(angle + 90), sin = sine1024(angle);
  const z = Number.isInteger(position.z) ? position.z : 0;
  const points = [];
  for (let i = 0, offset = Math.trunc(step / 2) - half; i < count; i++, offset += step) {
    // (value + 0x3ff) >> 10 for negative values: division by 1024 rounded toward zero.
    points.push({
      x: position.x + Math.trunc(cos * offset / 1024),
      y: position.y + Math.trunc(sin * offset / 1024),
      z,
    });
  }
  return points;
}
