import {nativeMutateParticleAngle} from './scene-battle-particle-angle.mjs';
import {nativeParticleFollowAngle,nativeParticleSpawnOffsetAtAngle} from './scene-battle-character-effects.mjs';

// Native root order: position, parent-angle setter, then the leaf/core update.
// Parent position/angle are explicitly supplied reference observations here.
export function updateParticleParent(leaf,{followPosition,origin,followAngle,parentAngleDegrees,rotateSpawnOffset},trace){
  if(followPosition){
    if(!Array.isArray(origin)||origin.length!==3||!origin.every(Number.isFinite))throw Error('Explicit followed particle origin required');
    leaf.origin=[...origin];trace?.({kind:'position',xyz:[...leaf.origin]});
  }
  if(followAngle){
    const angle=nativeParticleFollowAngle({parentAngle:parentAngleDegrees,previousIntegerAngle:leaf.previousIntegerAngle});
    nativeMutateParticleAngle(leaf.data.emitter.components,angle.deltaDegrees);
    leaf.currentAngleDegrees=angle.angleDegrees;leaf.previousIntegerAngle=angle.integerAngle;
    trace?.({kind:'followAngleMutation',deltaDegrees:angle.deltaDegrees});
  }
  if(rotateSpawnOffset){
    const [x,y,z]=nativeParticleSpawnOffsetAtAngle(leaf.originalSpawnOffset,leaf.currentAngleDegrees);
    Object.assign(leaf.data.emitter.spawnPointOffset,{x,y,z});
  }
}
