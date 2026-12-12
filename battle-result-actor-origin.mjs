import {nativeEffectFollowPosition} from './scene-battle-area-effects.mjs';

// These mode-5 model placements have no paired translation. Without a bone,
// 8d0d5c/78/94 read the actor origin; the normal effect pass adds 0.01 to Y.
export function resultActorFollowOrigin(placement) {
  if (placement.position.some(value => value !== 0)) throw Error('Result actor follow requires an unshifted portrait');
  return nativeEffectFollowPosition([0,0,0], {'Effect Z':0,'Use Forced Z':false}, false);
}
