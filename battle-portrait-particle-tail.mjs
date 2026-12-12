import {nativeParticleTailWorld} from './battle-otis-liquid-tail.mjs';
import {nativeParticleCameraBasis,PARTICLE_GROUND_BASIS} from './battle-particle-placement.mjs';
import {nativeParticleStep} from './scene-battle-particle-core.mjs';

// Width returned by the original SC clip getter on each prepared source graph.
const widths=new Map([
  ['sc/effects_brawler.sc#particle_stickyBubble_002',56.875],
  ['sc/effects_brawler.sc#janet_def_lose_rocket_smoke',77.7734375],
]);

export function supportsPortraitTail(data){
  return !data.render.orientToDirection&&data.movieclip.length>0&&data.movieclip.every(clip=>widths.has(clip.swf+'#'+clip.name));
}

export function portraitTailWorld(leaf,particle,state,parentScale,camera){
  const m=camera.matrixWorld.elements;
  const basis=leaf.component['Ground Basis']?PARTICLE_GROUND_BASIS:
    nativeParticleCameraBasis([m[0],-m[2],m[1]],[m[4],-m[6],m[5]]);
  return nativeParticleTailWorld(basis,{
    scaledEffectPosition:state.position,parentScale,extraScale:1,particleScale:state.scale,
    liquidTail:{position:particle.current,anchor:leaf.render.states.get(particle).anchor,
      delta:particle.current.map((v,i)=>Math.fround(v-particle.previous[i])),step:nativeParticleStep,
      age:particle.age,length:state.tailLength,spriteWidth:widths.get(state.spriteKey)}
  });
}
