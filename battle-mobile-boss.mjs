import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationFade,nativeCharacterAnimationStep,
  nativeCharacterRecoilClockStep,nativeCharacterRecoilEdge,nativeCharacterPrimaryRecoilStart} from './scene-character-animation.mjs';
import {nativeCharacterWalkVelocityStep,nativeCharacterWalkLayerUpdate,nativeCharacterWalkBaseScale} from './scene-character-walk.mjs';
import {nativeCharacterImmediateEffectGate} from './scene-battle-character-effects.mjs';

const f=Math.fround;
const primary=id=>id>=8&&id<=15;

// fa2f78 inspects +10 of each skill in order. An ambiguous Manual replacement
// can still determine the facing if every possible data row supplies the same one.
export function mobileBossFacing(object,source){
  for(const skill of object.renderState.skills){
    if(!skill||!(skill.field_10>0))continue;
    const ids=skill.skillDataCandidates??(Number.isInteger(skill.skillDataId)?[skill.skillDataId]:[]);
    const rows=ids.map(id=>source.skillFacing[id]);
    if(!rows.length||rows.some(value=>typeof value!=='string'||value!==rows[0]))return undefined;
    return rows[0];
  }
  return null;
}

export function mobileBossObservation(object,source){
  const raw=object.renderState;
  if(!Number.isInteger(raw.field_454)||Math.abs(raw.field_454)>7||typeof raw.flag_240!=='boolean'
      ||typeof raw.abilityFlag_240!=='boolean'||raw.abilityFlag_240&&(!Number.isInteger(raw.field_2e8_wire)||raw.field_2e8_wire<0||raw.field_2e8_wire>255)
      ||typeof raw.flag_241!=='boolean'||typeof raw.flag_27e!=='boolean'||!Number.isInteger(object.health)
      ||!Number.isInteger(object.movementSpeed)||object.movementSpeed<0)return 'boss-motion-context-unavailable';
  if(!Array.isArray(raw.skills)||mobileBossFacing(object,source)===undefined)return 'boss-active-skill-facing-unavailable';
  for(const skill of raw.skills){
    if(!skill?.flag_21)continue;
    const ids=skill.skillDataCandidates??[skill.skillDataId];
    if(!ids.length||ids.some(id=>typeof source.skillFacing[id]!=='string'))return 'boss-casting-source-unavailable';
  }
  if(source.recoilCount&&(!Number.isInteger(object.characterFx?.raw?.field_d0??raw.field_d0)
    ||typeof object.statusEffectState?.stasisUpdateAnimation!=='boolean'))return 'boss-recoil-input-unavailable';
  return null;
}

function newClock(source,position){
  const layers=Object.fromEntries(Object.entries(source.layers).map(([id,s])=>[id,nativeNewCharacterAnimationLayer(s)]));
  layers[1]=nativeCharacterAnimationFade(layers[1],'in',0);
  return {layers,main:1,previousPosition:position,speeds:[0,0,0,0],viewElapsed:-1,modelElapsed:1000000,
    fireLatch:false,stampedObject:null,aimReference:null};
}

function requestedMain(object,source){
  const raw=object.renderState,slot=raw.field_454;
  if(object.health<=0)return 40;
  if(raw.flag_241)return 4;
  if(raw.flag_240){
    if(slot<0||slot>=source.skillCount)return 1;
    return 8+(slot<source.primaryCount?slot:0);
  }
  if(raw.field_a8===2||raw.field_a8===3)return 8+(slot>=0&&slot<source.primaryCount?slot:0);
  return raw.field_a8===4?5:1;
}

// The Animator scans every positively weighted source before advancing it (86d0c8).
// A shorter idle or walk clip can release the queued loss loop before layer 40 ends.
export function applyMobileBossQueuedLoop(layers,dt){
  const ready=Object.values(layers).some(layer=>{
    if(layer.weight<=0)return false;
    if(layer.endFrame<=layer.startFrame||layer.fps<=0)return true;
    const remaining=f(f(layer.endFrame+(layer.looping?1:0)-layer.frame)/f(layer.speed*layer.fps));
    return remaining<=dt;
  });
  if(!ready)return false;
  for(const [id,value] of Object.entries(layers)){
    let layer=value;
    if(id==='41'&&layer.weight===0)layer={...layer,frame:layer.startFrame};
    layers[id]=nativeCharacterAnimationFade(layer,id==='41'?'in':'out',0);
  }
  return true;
}

export function mobileBossStep(life,object,source,scale,deltaSeconds){
  const dt=f(deltaSeconds),raw=object.renderState,pos=[object.position.x,object.position.y,object.position.z];
  const clock=life.mobileBossClock??=newClock(source,pos);
  const layers=clock.layers;
  if(dt>0){
    const step=nativeCharacterWalkVelocityStep({previousPosition:clock.previousPosition,previousSamples:clock.speeds,logicPosition:pos,deltaSeconds:dt});
    clock.speeds=step.speedSamples;clock.previousPosition=step.positionAfter;
  }
  layers[2]=nativeCharacterWalkLayerUpdate(layers[2],{speedSamples:clock.speeds,model244:0,currentScale1f0:scale,
    baseScale1f4:nativeCharacterWalkBaseScale(source.scalePercent),actorSpeed248:object.movementSpeed,actorState:raw.field_a8,
    uniqueProperty:source.uniqueProperty,chargeUpType:0,chargeUpCounter358:0,model1e1:true,flag27e:raw.flag_27e,
    componentType3Value:null},source.layers[2]);
  const next=requestedMain(object,source),slot=raw.field_454;
  let startedRecoil=false;
  if(source.recoilCount){
    // The constructor clears view+c05. The only true setter c456b4 belongs to
    // the local attack path, which requires a non-null CharacterData.WeaponSkill.
    let fired=false;
    if(clock.stampedObject!==object){
      const gate=nativeCharacterImmediateEffectGate({visualReady:true,health:object.health,actorState:raw.field_a8,
        rawFieldD0:object.characterFx?.raw?.field_d0??raw.field_d0,alreadyTriggered:clock.fireLatch,scheduledEffectMode:false,
        stasis:object.statusEffectState.stasis,stasisUpdateAnimation:object.statusEffectState.stasisUpdateAnimation});
      clock.fireLatch=gate.triggeredAfter;fired=gate.immediateEffectRequested;clock.stampedObject=object;
    }
    clock.viewElapsed=nativeCharacterRecoilClockStep({previousElapsedMs:clock.viewElapsed,immediateFire:fired,deltaSeconds:dt}).elapsedMs;
    const edge=nativeCharacterRecoilEdge({viewElapsedMs:clock.viewElapsed,previousModelElapsedMs:clock.modelElapsed,controllerAvailable:true});
    clock.modelElapsed=edge.modelElapsedAfter;
    if(edge.recoilDue){
      const index=slot>=0&&slot<source.recoilCount?slot:0,main=8+index,recoil=16+index;
      // c09004..c0911c fades the matching boss primary before restarting recoil.
      layers[main]=nativeCharacterAnimationFade(layers[main],'out',-1);
      const event=nativeCharacterPrimaryRecoilStart(layers[recoil],{attackLocksAttackAngle:true,previousAimReference:[0,0]});
      layers[recoil]=event.state;
      clock.aimReference={primary:main,recoil};startedRecoil=true;
    }
  }
  if(next!==clock.main){
    // c0be24 leaves idle/walk independent; the death entry starts 40, and
    // does not clear it merely because a subsequent observation requests 1.
    if((primary(clock.main)||clock.main===4)&&layers[clock.main])layers[clock.main]=nativeCharacterAnimationFade(layers[clock.main],'out',-1);
    if(layers[next]&&(primary(next)||next===4||next===40)){
      let layer={...layers[next],frame:layers[next].startFrame};
      layer=nativeCharacterAnimationFade(layer,'in',-1);
      if(primary(next)&&raw.flag_240&&raw.abilityFlag_240&&raw.field_2e8_wire>0)
        layer=nativeCharacterAnimationStep(layer,f(f(raw.field_2e8_wire*50)*f(.001)));
      layers[next]=layer;
    }
    if(next===40&&layers[41]){clock.deathLoopQueued=true;clock.deathLoopPlaying=false;}
    clock.main=next;
  }
  if(clock.aimReference&&next!==1&&next!==2&&next!==clock.aimReference.primary)clock.aimReference=null;
  const aim=clock.aimReference?{referenceAnimationIndex:clock.aimReference.recoil,currentClipId:next,
    referenceClipId:clock.aimReference.primary,clipAvailable:true,weight:layers[clock.aimReference.recoil].weight}:null;
  if(clock.deathLoopQueued&&applyMobileBossQueuedLoop(layers,dt)){
    clock.deathLoopQueued=false;clock.deathLoopPlaying=true;
  }
  for(const key of Object.keys(layers))layers[key]=nativeCharacterAnimationStep(layers[key],dt);
  const poses=[];
  for(const [id,layer] of Object.entries(layers)){
    if(layer.weight>0||id==='1'||Number(id)===next)
      poses.push({role:source.layers[id].role,frame:layer.frame,weight:layer.weight});
  }
  const mainRole=next===40&&clock.deathLoopPlaying?source.layers[41].role:layers[next]&&next!==1?source.layers[next].role:layers[2].weight>0?'walk':'idle';
  return {motionRole:mainRole,bossMainLayer:next,bossLayerPoses:poses,startedRecoil,bossRecoilAim:aim};
}
