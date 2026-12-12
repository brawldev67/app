import {nativeParticleWorldMatrix,PARTICLE_PACKET_POSITION_SCALE} from './battle-particle-placement.mjs';

const f=Math.fround;
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]].map(f);
const normalize=v=>{const n2=v[0]*v[0]+v[1]*v[1]+v[2]*v[2];return n2>1e-10?v.map(x=>f(x/Math.sqrt(n2))):v;};

export function isOtisLiquidTail(event,emitter){
  return event.eventKind==='projectile-trail'&&event.resourceId===6001274&&
    emitter===(event.blue?'otis_def_oc_ulti_liquid_trail':'otis_def_oc_ulti_liquid_trail_red');
}

// The positive-tail branch calls the selected SC's cached frame-zero width
// (71d204 -> virtual +18, 71ab48). These are the original 70.820.1 clips.
const piperTrailLines={widths:{
  'sc/effects_brawler.sc#particle_dashline_01':89.59375,
  'sc/effects_brawler.sc#particle_dashline_02':76.78125,
  'sc/effects_brawler.sc#particle_dashline_03':76.78125,
  'sc/effects_brawler.sc#particle_dashline_04':76.83125305175781,
  'sc/effects_brawler.sc#particle_dashline_05':76.78125,
}};

export function projectileParticleTailSource(event,emitter){
  if(event.eventKind==='projectile-trail'&&event.sourceRole==='TrailEffect'){
    const effect=event.blue?'piper_def_atk_trail':'piper_def_atk_trail_red';
    if(event.effectName===effect){
      const suffix=event.blue?'':'_red';
      if(emitter==='piper_def_atk_trail_smoke'+suffix)return {key:'sc/effects_brawler.sc#amber_002_smoke_se',width:220.85000610351562};
      if(emitter==='piper_def_atk_trail_line'+suffix)return piperTrailLines;
    }
  }
  if(isOtisLiquidTail(event,emitter))return {key:'sc/effects_brawler.sc#particle_circle',width:30};
  if(event.eventKind==='projectile-terminal'&&['charlie_def_hit','charlie_def_hit_red'].includes(event.effectName)&&
      ['charlie_def_atk_hit_particle','charlie_def_atk_hit_particle_red'].includes(emitter))
    return {key:'sc/effects_brawler.sc#particle_diamond_spread_glow_2',width:15.107345581054688};
  if(event.eventKind==='projectile-trail'&&['charlie_ulti_prj_trail','charlie_ulti_prj_trail_red'].includes(event.effectName)&&
      ['charlie_def_ulti_prj_particle','charlie_def_ulti_prj_particle_red'].includes(emitter)){
    const suffix=emitter.endsWith('_red')?'_red':'';
    return {key:'sc/effects_brawler.sc#mecha_002_atk1_trail_sparks'+suffix,width:19.03125};
  }
  return null;
}

// 71d204..71d794 stretches the source clip along the particle's reverse velocity.
export function nativeParticleTailWorld(basis,plan){
  const {position,anchor,delta,step,age,length,spriteWidth}=plan.liquidTail;
  if(!delta.some(v=>v!==0))return nativeParticleWorldMatrix({basis,scaledEffectPosition:plan.scaledEffectPosition,
    parentScale:plan.parentScale,extraScale:plan.extraScale});
  const axisScale=f(Math.hypot(...basis.slice(0,3))),parent=f(plan.parentScale*plan.extraScale);
  const factor=step>0?f(Math.min(age,length)*f(1/step)):0;
  const shift=delta.map(v=>f(v*factor)),packet=PARTICLE_PACKET_POSITION_SCALE;
  const backward=normalize(delta.map((v,i)=>f(-v*packet[i])));
  const normal=cross(basis.slice(0,3),basis.slice(3,6)),side=normalize(cross(normal,backward));
  const size=f(f(spriteWidth*plan.particleScale)*f(1/axisScale)),width=f(parent*axisScale);
  const long=f(f(f(Math.hypot(...shift))*axisScale+size)*width/size);
  const center=position.map((v,i)=>f(f(f(f(v-.5*shift[i])-anchor[i])*plan.parentScale+anchor[i])*packet[i]));
  return [...backward.map(v=>f(v*long)),0,...side.map(v=>f(v*width)),0,...normal.map(v=>f(v*parent)),0,...center,1];
}

// Retain the original Otis reference entry point for its recorded 30-unit clip.
export const otisLiquidTailWorld=(basis,plan)=>nativeParticleTailWorld(basis,{...plan,liquidTail:{spriteWidth:30,...plan.liquidTail}});
