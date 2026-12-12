// Stacker's moth addon (UniqueProperty IS_STACKER, v70.757).
//
// c04750 (Character3D setup): for UniqueProperty 89 the view builds a second
// renderer from CharacterData StackerMoth with the skin "<hero skin>AddonMoth"
// (StackerDefaultAddonMoth for the default skin), registers animation 71 =
// StackerMothIdle, plays it, and keeps the renderer in Character3D+0x320.
// No game object carries it; the wire has no 16000461 objects.
//
// c07638 (0xc09718): every frame the renderer is shown only while the hero has
// a component of type 0x28 (Brawler_Stacker) for which 100fbd0 holds: the
// component's moth count (+0x30) is at least the component's
// SuperPowerThreshold3 value (components_logic.csv 70.820.1: 20). The received
// count is component update type 40, field_30 (state.stackerMoths).
//
// c0ca84 (per-frame addon update): position and scale are copied from the
// hero's main renderer; the yaw moves toward the hero's yaw by
// wrap(target - current) * dt * 5 each frame. The moth keeps its own Idle loop.

export const stackerMothPair = '16000461:29001849';
export const STACKER_MOTH_MIN_MOTHS = 20;
export const STACKER_MOTH_YAW_RATE = 5;

export function stackerMothFor(parent, manifest) {
  if (parent?.brawlerId !== 16000110 || parent.sourceName !== 'StackerDefault' ||
      manifest?.assetVersion !== '70.820.1') return null;
  const moth = manifest.npcModels?.[stackerMothPair];
  if (moth?.skinId !== 29001849 || moth.sourceName !== parent.sourceName + 'AddonMoth' ||
      !moth.confCharacters?.includes('StackerMoth') || moth.clips?.idle?.csvName !== 'StackerMothIdle' ||
      moth.clips.idle.looping !== true || moth.geo?.source !== 'sc3d/vince_moth_geo.glb') return null;
  return moth;
}

export function stackerMothShown(moths) {
  return Number.isInteger(moths) && moths >= STACKER_MOTH_MIN_MOTHS;
}

const wrapPi = angle => {
  let value = angle % (2 * Math.PI);
  if (value > Math.PI) value -= 2 * Math.PI;
  if (value < -Math.PI) value += 2 * Math.PI;
  return value;
};

/** One c0ca84 step. Angles in radians; a missing or non-continuous clock snaps to the target. */
export function stackerMothYawStep(current, target, deltaSeconds) {
  if (!Number.isFinite(target)) return null;
  if (!Number.isFinite(current) || !Number.isFinite(deltaSeconds) || deltaSeconds < 0 || deltaSeconds > 0.5) return target;
  const factor = Math.min(1, deltaSeconds * STACKER_MOTH_YAW_RATE);
  return wrapPi(current + wrapPi(target - current) * factor);
}
