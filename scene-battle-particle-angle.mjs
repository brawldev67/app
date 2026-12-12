// Current6efbec changes the first Planar/Cone/Velocity parameter at t0.
// It does not rotate gravity, spawn location, jitter or existing particles.
import {nativeFxScalar,nativeFxVector3} from './scene-battle-particle-curves.mjs';
const f=Math.fround,degreeFactor=f(.017453279346227646); //current0x3c8efa2e
export function nativeMutateParticleAngle(components,delta){
  if(!Array.isArray(components)||!Number.isInteger(delta)||delta< -0x80000000||delta>0x7fffffff)
    throw Error('Explicit current particle components and integer angle difference required');
  const radians=f(f(delta)*degreeFactor),s=f(Math.sin(radians)),c=f(Math.cos(radians));
  const rotate=value=>{const [x,y,z]=nativeFxVector3(value,0);return [f(x*c-f(y*s)),f(y*c+f(x*s)),z];};
  const planar=components.find(x=>x.__class==='SpawnPlanar');
  if(planar){planar.minAngle=f(nativeFxScalar(planar.minAngle,0)+f(delta));planar.maxAngle=f(nativeFxScalar(planar.maxAngle,0)+f(delta));}
  const cone=components.find(x=>x.__class==='SpawnCone');if(cone)cone.direction=rotate(cone.direction);
  const velocity=components.find(x=>x.__class==='SpawnVelocityComponent');if(velocity)velocity.velocity=rotate(velocity.velocity);
}
export function nativeParticleDataAtInitialAngle(data,angle){
  const copy=structuredClone(data);nativeMutateParticleAngle(copy.emitter.components,angle);return copy;
}
