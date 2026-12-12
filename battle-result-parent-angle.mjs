import {nativeParticleDataAtInitialAngle} from './scene-battle-particle-angle.mjs';

// Mode 5 creates its model with yaw 360 (8d2944, 8cb900). The actor parent
// callback at 8d0db0 returns 180 minus model yaw. Its named bone supplies
// position and scale separately, before the emitter angle setter (84ecd4..84ed98).
export const resultActorAngle = 180 - 360;

export function resultBoneEmitterData(data) {
  return nativeParticleDataAtInitialAngle(data, resultActorAngle);
}
