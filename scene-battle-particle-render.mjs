// Current70.757 particle-side scalar render state. Placement/geometry/history
// remain caller responsibilities, with an explicit recording reference seed.
import {NativeParticlePcg} from './scene-battle-particle-core.mjs';
import {nativeFxScalar as scalar,nativeFxVector3 as vector} from './scene-battle-particle-curves.mjs';
const f=Math.fround;
export function nativeParticleBasisOffset(groundBasis){
  if(typeof groundBasis!=='boolean')throw Error('Explicit compiled Ground Basis flag required');
  return groundBasis?0xf0:0x108;
}
export function nativeParticleBlendFlags(mode,childStageFlags){
  if(![0,1,2].includes(mode)||!Number.isInteger(childStageFlags)||childStageFlags<0||childStageFlags>0xffffffff)
    throw Error('Explicit current emitter blend enum and child stage flags required');
  return mode===0?childStageFlags:((childStageFlags&~0x380)|((mode-1)<<7))>>>0;
}
export function nativeParticleRootFrame(age,lifetime,frames){
  if(!Number.isFinite(age)||age<0||!Number.isFinite(lifetime)||lifetime<=0||!Number.isInteger(frames)||frames<1||frames>65535)
    throw Error('Explicit particle age/lifetime and SC frame count required');
  return Math.max(0,Math.min(frames-1,Math.trunc(f(frames*Math.min(1,f(age/lifetime))))));
}

export function nativeParticleDirection({angle,orientToDirection,velocityXY,previousDirection,packetAngle,packetXY}){
  if(typeof orientToDirection!=='boolean'||![angle,previousDirection,packetAngle,...(velocityXY??[]),...(packetXY??[])].every(Number.isFinite)||
      velocityXY?.length!==2||packetXY?.length!==2)throw Error('Explicit native particle direction/packet inputs required');
  if(!orientToDirection)return {angle:f(angle),cachedDirection:f(previousDirection)};
  const [x,y]=velocityXY.map(f);let direction=f(previousDirection);
  if(f(f(x*x)+f(y*y))>0)direction=f(Math.atan2(y,x));
  const radiansToDegrees=f(f(packetXY[0])*f(packetXY[1]))<0?f(57.2957763671875):f(-57.2957763671875);
  return {angle:f(direction*radiansToDegrees+f(f(angle)+f(packetAngle))),cachedDirection:direction};
}

export class NativeBattleParticleRender {
  constructor(data,{seed,fixedXY=false,verifiedSourceStretch=null}={}){
    if(!data?.movieclip?.length||data.render.enable_gradient||data.render.billboardAlign!==0&&!(fixedXY&&data.render.billboardAlign===2&&!data.render.billboardInheritScale)||data.render.trailReference||data.render.trailImage)
      throw Error('Unsupported current particle render definition');
    const stretch=data.render.stretch;
    // 71d12c..71d534 multiplies each particle axis by Stretch for every emitter (nativeParticleLocalMatrix).
    // It was opt-in per source; Chester's box slow area (chester_def_gadget1_slow) never drew (user 11/29).
    void verifiedSourceStretch;
    if(!Array.isArray(stretch)||stretch.length!==2||!stretch.every(value=>Number.isFinite(value)&&value>0))
      throw Error('Unverified particle stretch');
    this.stretch=stretch.map(f);
    this.data=data;this.random=new NativeParticlePcg(seed);this.index=0;this.states=new WeakMap();
  }
  born(particle,{initialAngle,directionAngle,anchor}={}){
    if(!Number.isFinite(initialAngle)||!Number.isFinite(directionAngle)||!Array.isArray(anchor)||anchor.length!==3||!anchor.every(Number.isFinite))
      throw Error('Explicit particle birth angle/direction/anchor required');
    const state={index:this.index++>>>0,angle:f(initialAngle),directionAngle:f(directionAngle),anchor:anchor.map(f),
      random:[this.random.signed(),this.random.signed(),this.random.signed(),this.random.signed()],spriteRandom:this.random.uint32()};
    this.states.set(particle,state);return state;
  }
  update(particle,delta){
    const state=this.states.get(particle);
    if(!state||particle.lifetime<=0||!Number.isFinite(delta)||delta<0)throw Error('Invalid particle render update');
    const r=this.data.render,t=Math.min(1,f(particle.age/particle.lifetime));
    const speed=f(scalar(r.rotationSpeed,t)+f(state.random[2]*scalar(r.rotationSpeedJitter,t)));
    state.angle=f(speed*f(delta)+state.angle);return state.angle;
  }
  frame(particle,{parentScale,parentAlpha}={}){
    const state=this.states.get(particle),r=this.data.render;
    if(!state||particle.lifetime<=0||!Number.isFinite(parentScale)||parentScale<0||!Number.isFinite(parentAlpha)||parentAlpha<0||parentAlpha>1)
      throw Error('Explicit particle scale/alpha context required');
    const t=Math.min(1,f(particle.age/particle.lifetime)),sample=k=>scalar(r[k],t);
    const scale=f(r.globalScale*f(sample('scale')+f(state.random[0]*sample('scaleJitter'))));
    const angle=f(f(state.angle+sample('angle'))+f(state.random[1]*sample('angleJitter')));
    const fade=r.alphaFadeout>0?Math.max(0,f(1-Math.max(0,f(f(f(r.alphaFadeout-particle.lifetime)+Math.min(particle.age,particle.lifetime))/r.alphaFadeout)))):1;
    const alphaByte=Math.trunc(f(f(f(fade*255)*f(parentAlpha))*Math.max(0,Math.min(1,sample('alpha')))));
    const colorBytes=[...vector(r.color,t).map(x=>Math.trunc(f(Math.max(0,Math.min(1,x))*255))),alphaByte];
    const movieclipIndex=state.spriteRandom%this.data.movieclip.length,movieclip=this.data.movieclip[movieclipIndex];
    return {index:state.index,age:t,position:particle.current.map((x,i)=>f(f(x-state.anchor[i])*f(parentScale)+state.anchor[i])),
      scale,angle,directionAngle:state.directionAngle,colorBytes,color:colorBytes.map(x=>x/255),movieclipIndex,
      spriteKey:movieclip.swf+'#'+movieclip.name,loopMovieClip:r.loopMovieClip,stretch:[...this.stretch],
      tailLength:Math.max(0,f(sample('tailLength')+f(state.random[3]*sample('tailLengthJitter')))),
      blendMode:r.blendMode,blendOverrideStageBits:r.blendMode===0?null:nativeParticleBlendFlags(r.blendMode,0),
      billboardAlign:r.billboardAlign,billboardInheritScale:r.billboardInheritScale,
      orientToDirection:r.orientToDirection,trailEnabled:r.trailEnabled,trailDuration:r.trailDuration,
      visible:particle.age<=particle.lifetime&&scale>0&&alphaByte>0,
      provenance:{nativeScalarRenderValuesVerified:true,nativePlacementVerified:false,originalSeedRecovered:false,
        nativeSpriteRouteVerified:true,trailGeometry:'not-selected-by-source-empty-reference'}};
  }
}
