import * as THREE from '/assets/vendor/three/build/three.module.js';
import {NativeBattleParticleCore} from './scene-battle-particle-core.mjs';
import {NativeBattleParticleRender,nativeParticleRootFrame,nativeParticleDirection} from './scene-battle-particle-render.mjs';
import {NativeBattleDirectClipClock} from './scene-battle-direct-clip.mjs';
import {nativeParticleLocalMatrix,nativeParticleLoopFrame,PARTICLE_PACKET_ANGLE,PARTICLE_PACKET_POSITION_SCALE} from './battle-particle-placement.mjs';
import {referenceEffectSeed} from './battle-compiled-timeline.mjs';
import {BattleScSprites,applyNativeScBlend} from './battle-sc-sprites.mjs';
import {versionFxLibrary} from './battle-fx-library.mjs';
import {withFxLibrary} from './battle-fx-library-bank.mjs';
import {animationSample} from './battle-timeline.mjs';
import {portraitEffectLayers,resultBackLayerEffects} from './battle-portrait-effect-passes.mjs';
import {resultActorAngle,resultBoneEmitterData} from './battle-result-parent-angle.mjs';
import {resultComponentGate,scheduleResultClip} from './battle-result-clip-delay.mjs';
import {supportsPortraitTail,portraitTailWorld} from './battle-portrait-particle-tail.mjs';
import {resultActorFollowOrigin} from './battle-result-actor-origin.mjs';

const sources=new Map([
  [29000207,'amber_def_lobby_fire'],[29001400,'glowbert_def_lobby'],[29001510,'najia_def_lobby'],
  [29001620,'bolt_def_lobby'],[29001648,'lobby_starnova_rotate'],[29001653,'wendy_def_lobby'],[29001884,'rey_def_lobby'],
]);
const resultSources=new Set([...sources.values(),
  'bonnie_def_lobby','chester_def_lobby_lose','ziggy_def_lobby','cosmo_def_lobby',
  'tank_def_lobby','willow_def_lobby_lose','maisie_def_lobby_lose','doug_def_lobby_lose',
  ...resultBackLayerEffects,
  'maisie_def_lobby','pearl_def_lobby','alli_def_lobby','nori_def_lobby',
  'buster_def_lobby','buster_def_lobby_lose',
  'janet_def_lobby','janet_def_lose',
  'stu_def_lobby','chuck_def_lobby','charlie_def_lobby',
  'mico_def_lobby_lose','twin_def_lobby','angelo_def_lobby',
  'lily_def_lobby_lose','berry_def_lobby','clancy_def_lobby',
  'shade_def_happy','meeple_def_lobby','kaze_def_lobby',
  'mina_def_lobby','gigi_def_lobby','damian_def_lobby',
  'stella_def_lobby','vince_def_lobby','frogs_def_lobby',
  'ruby_def_lobby','chester_def_lobby_win','lumi_def_lobby','samurai_def_lobby',
  'griff_def_lobby_sad_tears','bronson_def_lobby_win','mandy_def_lobby_win',
  'mandy_def_lobby_lose','pearl_def_lobby_lose','mico_def_lobby',
  'amber_def_lose','tank_def_lobby_lose','cordelius_def_lobby','doug_def_lobby',
  'kit_def_lobby','lily_def_lobby','trunk_def_lobby',
  'flea_def_lobby','cordelius_def_lobby_lose',
  'willow_def_lobby',
]);
export const hasPreparedResultEffect=name=>resultSources.has(name);
const f=Math.fround,zero=[0,0,0],modelUnit=f(34.4),drawScale=f(6.25);
const packetXY=PARTICLE_PACKET_POSITION_SCALE.slice(0,2);
// 8c6c20..8c6c3c writes the signed scale and angle into the card's own FX packet.
function portraitDirection(particle,previousDirection,angle){
  const velocityXY=[f(particle.current[0]-particle.previous[0]),f(particle.current[1]-particle.previous[1])];
  return nativeParticleDirection({angle,orientToDirection:true,velocityXY,previousDirection,packetAngle:PARTICLE_PACKET_ANGLE,packetXY});
}
const zeroCurve=value=>value===0||Array.isArray(value)&&[2,6].includes(value.length)&&value.slice(-2).every(v=>v===0);
const msFor=seconds=>Math.trunc(f(f(seconds)*1000));
export function hasPortraitLobbyEffect(spec,skinId){
  return spec?.nativeAnimationId===45&&spec.battleIntroVFX===true&&sources.has(skinId)&&sources.get(skinId)===spec.lobbyEffect;
}

/** The card's 8d2614 basis maps native XYZ back to the converted Y-up GLB. */
export function cardEffectPosition(point){
  return [f(point[0]*300)/modelUnit,f(point[2]*180)/modelUnit,f(point[1]*300)/modelUnit];
}

function leavesOf(closure,name,path='',bone=null,loop=closure.effects[name]?.Loop,resultPose=false,parentFollows=false,delays=[]){
  const effect=closure.effects[name];
  const followedAngle=effect?.['Follow Parent Angle']===true;
  const follows=Boolean(effect?.['Follow Parent']||resultPose&&parentFollows);
  if(!effect||effect['Effect Space']!==0||effect['Use Forced Z']||effect['Effect Z']!==0||
      effect['Angle To Spawn Offset']||followedAngle&&!(resultPose&&follows&&!effect['Ignore Initial Angle']))throw Error('Unsupported portrait effect transform: '+name);
  // 84f8a4 forwards the parent's follow bit when constructing a nested effect.
  // 84e5c4 skips bone lookup if effective follow is off, even for a named bone.
  const follow=resultPose&&!follows?null:effect['Follow Bone']||bone;
  const actorFollow=resultPose&&follows&&!follow;
  if(!resultPose&&follows!==Boolean(follow))throw Error('Unsupported portrait effect parent: '+name);
  return effect.components.flatMap((component,index)=>{
    const id=path+index;
    if(!Number.isInteger(component.Delay)||component.Delay<0||component.Delay>60000||component.Delay!==0&&!resultPose)throw Error('Unsupported portrait component delay: '+name);
    const schedule=component.Delay?delays.concat(component.Delay):delays;
    if(component.__class==='Sound')return [];
    if(component.__class==='Effect')return leavesOf(closure,component.Effect.name,id+'/',follow,loop,resultPose,follows,schedule);
    if(!portraitEffectLayers.includes(component.Layer)||component['Ground Basis']&&component.__class!=='Emitter'||component['Fake Object 3D'])throw Error('Unsupported portrait layer: '+name);
    if(component.__class==='MovieClip'){
      if(actorFollow||followedAngle&&!(resultPose&&follow&&schedule.length)||component['Targeted Animation']||component['Target Offset Z'])throw Error('Unsupported portrait direct clip');
      return [{id,component,bone:follow,loop,delays:schedule,angle:followedAngle?resultActorAngle:0,key:component.SC.name+'#'+component.MovieClip.name}];
    }
    const data=closure.emitters[component.Emitter?.name],r=data?.render;
    const fixedXY=resultPose&&!follow&&component.Emitter?.name==='janet_def_ulti_explosion'&&r?.billboardAlign===2&&
      !r.orientToDirection&&zeroCurve(r.tailLength)&&zeroCurve(r.tailLengthJitter);
    if(component.__class!=='Emitter'||component['Use Parent Space']||component['Use Parent Angle']||!r||
        r.billboardAlign!==0&&!fixedXY||r.billboardInheritScale||!(zeroCurve(r.tailLength)&&zeroCurve(r.tailLengthJitter)||supportsPortraitTail(data))||
        ![0,1,2].includes(r.blendMode)||r.trailReference||r.trailImage)
      throw Error('Unsupported portrait emitter: '+component.Emitter?.name);
    return [{id,component,bone:follow,actorFollow,loop,delays:schedule,data:followedAngle?resultBoneEmitterData(data):data}];
  });
}

export class PortraitLobbyLibrary{
  constructor(version){
    this.library=versionFxLibrary(version);
    this.bank=withFxLibrary(new BattleScSprites({assetVersion:version,exports:{}}),this.library);
    this.sources=new Map();
  }
  async prepare(entry,name=entry.spec.lobbyEffect){
    if(!this.sources.has(name))this.sources.set(name,this.library.effectClosure([name]).then(async closure=>{
      const leaves=leavesOf(closure,name,'',null,closure.effects[name]?.Loop,Boolean(entry.sampleResultPose));
      await Promise.all(Object.keys(closure.exports).map(key=>this.bank.prepare(key)));
      return {leaves,exports:closure.exports};
    }).catch(error=>{this.sources.delete(name);throw error;}));
    return new CardLobbyEffect(this.bank,await this.sources.get(name),entry);
  }
  dispose(){this.bank.dispose();this.sources.clear();}
}

class CardLobbyEffect{
  constructor(bank,source,entry){
    this.bank=bank;this.source=source;this.entry=entry;this.sprites=new Map();this.tick=0;
    const k=entry.placement.scale;
    this.controllerScale=f(f(f(k+k)+k)*f(1/3));
    this.layers=new Map(portraitEffectLayers.map(layer=>[layer,new THREE.Scene()]));
    this.nodes=new Map();this.placements=new Map();
    this.actorOrigin=source.leaves.some(leaf=>leaf.actorFollow)?resultActorFollowOrigin(entry.placement):null;
    const names=new Set(source.leaves.map(leaf=>leaf.bone).filter(Boolean));
    (entry.sampleResultPose?entry.root:entry.pose).traverse(node=>{if(names.has(node.name)){if(this.nodes.has(node.name))throw Error('Ambiguous portrait bone '+node.name);this.nodes.set(node.name,node);}});
    for(const name of names)if(!this.nodes.has(name)){
      if(!entry.sampleResultPose||entry.skinId!==29000586||name!=='Projector_tip_s')throw Error('Missing authored portrait bone '+name);
      // Buster's source model has only lowercase projector_tip_s. On this exact miss
      // 84e9a0 follows the actor origin. Saved menus use the normal camera environment.
      const position=resultActorFollowOrigin(entry.placement);
      this.placements.set(name,{position,scale:1});
    }
    this.reset();
  }
  reset(){
    this.tick=0;
    // The team result starts the result pose (and its effect) after the 0.5 s entry.
    const entry=this.entry.resultEntryDelayMs,delaysOf=leaf=>entry>0?[entry,...leaf.delays]:leaf.delays;
    this.leaves=this.source.leaves.map(leaf=>{
      if(leaf.key){
        const s=this.source.exports[leaf.key];return {...leaf,clock:scheduleResultClip(new NativeBattleDirectClipClock({frames:s.frames,fps:s.fps,loop:leaf.loop}),delaysOf(leaf))};
      }
      const gate=resultComponentGate(delaysOf(leaf));
      return gate?{...leaf,gate}:this.startEmitter({...leaf});
    });
    // 9741f0 advances the clocks before the card offsets are assigned at 97424c.
    this.advance(this.entry.phaseSeconds,this.entry.phaseSeconds,true);
  }
  startEmitter(leaf){
    const seedKind=this.entry.skinId+'/'+this.entry.key+'/'+leaf.id;
    const render=new NativeBattleParticleRender(leaf.data,{seed:referenceEffectSeed(seedKind,0,1),fixedXY:leaf.data.render.billboardAlign===2});
    const core=new NativeBattleParticleCore(leaf.data,{seed:referenceEffectSeed(seedKind,0,0),effectiveLoop:leaf.loop,
      onBorn:(p,progress,context)=>render.born(p,context),
      onStep:(particles,delta)=>{for(const p of particles){
        if(p.age>p.lifetime)continue;
        render.update(p,delta);
        if(leaf.data.render.orientToDirection){
          // Retain the last nonzero direction even when seek skips drawing this step.
          const state=render.states.get(p);
          state.directionAngle=portraitDirection(p,state.directionAngle,0).cachedDirection;
        }
      }}});
    leaf.core=core;leaf.render=render;return leaf;
  }
  poseAt(age,beforeOffset=false){
    if(!this.nodes.size)return;
    const e=this.entry;
    if(e.sampleResultPose)e.sampleResultPose(age);
    else{
      const sample=animationSample(e.spec.clip,age);
      if(!sample)throw Error('Missing portrait pose for the effect bone');
      if(e.action){e.action.enabled=true;e.action.paused=false;e.mixer.setTime(Math.min(sample.seconds,e.clip.duration));}
      e.pose.updateMatrixWorld(true);
    }
    for(const [name,node]of this.nodes){
      // 8ccc54 returns palette[index+1] and palette[0]. The latter carries the
      // card actor conversion and scale, independently of the animated Root bone.
      const m=e.resultBoneMatrix?e.resultBoneMatrix(node).elements:node.matrixWorld.elements,k=e.placement.scale,t=beforeOffset?zero:e.placement.position;
      const xyz=[f(f(m[12]*k+t[0])*modelUnit/300),f(f(m[14]*k+t[2])*modelUnit/300),f(f(m[13]*k+t[1])*modelUnit/180)];
      const lengths=[0,4,8].map(i=>f(Math.hypot(m[i],m[i+1],m[i+2])));
      this.placements.set(name,{position:xyz,scale:f(Math.cbrt(f(f(lengths[0]*lengths[1])*lengths[2])))});
    }
  }
  advance(delta,age,beforeOffset=false){
    this.poseAt(age,beforeOffset);const ms=msFor(delta);
    for(const leaf of this.leaves){
      if(leaf.clock){leaf.clock.update(ms);continue;}
      if(leaf.finished)continue;
      if(leaf.gate){
        if(!leaf.gate(ms))continue;
        leaf.gate=null;this.startEmitter(leaf);
      }
      const anchor=leaf.actorFollow?this.actorOrigin:this.placements.get(leaf.bone)?.position??zero;
      leaf.core.advance(f(ms*f(.001)),()=>({rateMultiplier:1,spawningEnabled:true,transformPoint:p=>p.map((v,i)=>f(v+anchor[i]))}));
      if(!leaf.loop&&leaf.core.progress()>=1&&!leaf.core.particles.length)leaf.finished=true;
    }
  }
  seek(seconds){
    // A saved frame has no original menu update cadence. Reconstruct the same
    // source clock on every seek at a 60 Hz reference, including native ms truncation.
    const target=Math.floor(seconds*60+1e-7);
    if(target<this.tick)this.reset();
    while(this.tick<target){
      if(this.leaves.every(l=>l.finished)){this.tick=target;break;}
      this.tick++;this.advance(1/60,this.entry.phaseSeconds+this.tick/60);
    }
    this.poseAt(this.entry.phaseSeconds+seconds);
  }
  place(leaf,slot,key,point,scaleXY,angle,frame,seconds,color,camera,blendOverrideStageBits=null,tail=null,fixedScale=null){
    const id=leaf.id+'#'+slot+'#'+key;let sprite=this.sprites.get(id);const layer=leaf.component.Layer;
    if(!sprite){sprite=this.bank.createPrepared(key);sprite.root.matrixAutoUpdate=false;
      this.layers.get(layer).add(sprite.root);this.sprites.set(id,sprite);}
    const rotation=nativeParticleLocalMatrix({particleScale:1,angleDegrees:angle,stretch:scaleXY}),factor=drawScale/modelUnit;
    const e=camera.matrixWorld.elements;
    const world=tail?[tail[12]/modelUnit,tail[14]/modelUnit,-tail[13]/modelUnit]:cardEffectPosition(point);
    // The card's ground packet is +X/-Y in game space. Its model basis
    // maps these axes to +X/+Z independently of the portrait camera.
    let axis;
    if(tail)axis=(a,b)=>[(tail[0]*a+tail[4]*b)/modelUnit,(tail[2]*a+tail[6]*b)/modelUnit,-(tail[1]*a+tail[5]*b)/modelUnit];
    // 71c8e0 -> 71c9d0: align 2 without inherited scale uses unit game X/-Y axes.
    else if(fixedScale!==null)axis=(a,b)=>[a*fixedScale/modelUnit,0,b*fixedScale/modelUnit];
    else if(leaf.component['Ground Basis'])axis=(a,b)=>[a*factor,0,b*factor];
    else axis=(a,b)=>[0,1,2].map(i=>(e[i]*a-e[4+i]*b)*factor);
    const x=axis(rotation[0],rotation[1]),y=axis(rotation[2],rotation[3]);
    sprite.root.matrix.set(x[0],y[0],0,world[0],x[1],y[1],fixedScale===null?0:fixedScale/modelUnit,world[1],
      x[2],y[2],fixedScale===null?1:0,world[2],0,0,0,1);
    sprite.root.matrixWorldNeedsUpdate=true;sprite.root.visible=true;sprite.root.renderOrder=this.order++;
    const sampled=sprite.sampleReference(seconds,{frames:{'':frame},tints:{'':[...color,0,0,0]}});
    for(const mesh of sprite.root.children)if(mesh.isMesh&&mesh.visible){
      const material=mesh.material;
      material.depthTest=layer===4;material.depthFunc=THREE.LessEqualDepth;material.depthWrite=false;
      // 71a6cc applies the emitter override after the SC child has set its own colour and blend.
      if(blendOverrideStageBits===0x80)applyNativeScBlend(material,8);
      else if(blendOverrideStageBits===0)applyNativeScBlend(material,0);
    }
    this.draws[layer]+=sampled.draws;
  }
  update(camera){
    for(const sprite of this.sprites.values())sprite.root.visible=false;
    this.order=0;this.draws={0:0,1:0,3:0,4:0,5:0};camera.updateMatrixWorld();
    for(const leaf of this.leaves){
      const bone=this.placements.get(leaf.bone),k=f(this.controllerScale*(bone?.scale??1)),c=leaf.component;
      if(leaf.clock){
        if(leaf.clock.started!==false&&!leaf.clock.finished)this.place(leaf,0,leaf.key,bone?.position??zero,c.Scale.map(s=>f(k*s)),leaf.angle,leaf.clock.frame,leaf.clock.elapsedMilliseconds/1000,[1,1,1,leaf.clock.alpha],camera);
        continue;
      }
      if(leaf.gate)continue;
      const scale=f(k*c.Scale);let slot=0;
      for(const p of leaf.core.particles){
        // A birth can already be expired when lifetime jitter exceeds its base.
        // The original draw skips it before curve sampling (71cc50..71cc54).
        if(p.age>p.lifetime)continue;
        const state=leaf.render.frame(p,{parentScale:scale,parentAlpha:1});if(!state.visible)continue;
        const spec=this.source.exports[state.spriteKey],frame=state.loopMovieClip?nativeParticleLoopFrame(p.age,spec.fps,spec.frames):nativeParticleRootFrame(p.age,p.lifetime,spec.frames);
        const tail=state.tailLength>0?portraitTailWorld(leaf,p,state,scale,camera):null;
        const fixedScale=state.billboardAlign===2?scale:null;
        const s=tail||fixedScale!==null?state.scale:f(scale*state.scale);
        const angle=state.orientToDirection?portraitDirection(p,state.directionAngle,state.angle).angle:state.angle;
        this.place(leaf,slot++,state.spriteKey,state.position,[s,s],angle,frame,p.age,state.color,camera,state.blendOverrideStageBits,tail,fixedScale);
      }
    }
    return this.draws;
  }
  renderLayer(renderer,camera,layer){if(this.draws[layer])renderer.render(this.layers.get(layer),camera);}
  dispose(){for(const sprite of this.sprites.values())sprite.dispose();this.sprites.clear();this.nodes.clear();this.placements.clear();}
}

// Menu layer 4 reads the original model depth. Reusing the model shaders
// retains skinning and alpha discard while leaving the composited colour alone.
export function portraitModelDepth(renderer,entry){
  const changed=new Set();
  try{
    entry.root.traverse(node=>{if(node.isMesh)for(const mat of Array.isArray(node.material)?node.material:[node.material])
      if(mat.colorWrite){changed.add(mat);mat.colorWrite=false;}});
    renderer.clearDepth();renderer.render(entry.scene,entry.camera);
  }finally{for(const mat of changed)mat.colorWrite=true;}
}

