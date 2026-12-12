// Ordinary primary source layers. Selection/current remain owned by the existing selector.
// Exact bindings use native70.757 evidence and asset70.820.1 source rows.
import {ORDINARY_PRIMARY_SOURCES as SOURCES} from './scene-ordinary-primary-sources.mjs';
import {characterFxRenderState} from './battle-character-fx-state.mjs';
import {nativeCharacterImmediateEffectGate} from './scene-battle-character-effects.mjs';
import {nativeCharacterField424Observation} from './scene-mortis-animation.mjs';
import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationFade,nativeCharacterAnimationStep,
  nativeCharacterPrimaryRecoilStart,nativeCharacterRecoilClockStep,nativeCharacterRecoilEdge} from './scene-character-animation.mjs';

const clipKeys=['file','source','sourceSha256','sha256','csvName','sourceColumn','startFrame','endFrame','speed','looping','priority'];
// view+b64 (the firing side) is written only at 8741a4 (constructor, 0), 880ef8 (actor state 0/4, 0) and
// 87f210..87f21c (flip). 87ef04 reaches the flip only on its two-gun path: the skill's TwoGuns argument, or
// CharacterType 1/16 (f0e2a0) with +328. A CharacterType-0 hero whose skills all have TwoGuns=false therefore
// fires from side 0 for the whole life of the view. Heroes owning a TwoGuns skill (skills.csv 70.820.1):
const TWO_GUN_HEROES=new Set([16000001,16000010,16000018,16000023,16000024,16000041,16000043,16000045,16000049,16000060,16000105,16000207]);
function source(object,model,assetVersion){
  const b=SOURCES[object?.resourceId],s=object?.renderState;
  if(assetVersion!=='70.820.1'||!b||object.kind!=='character'||object.heroForm||object.shadowClone||
      object.skinOverride?.id!==b.skinId||model?.skinId!==b.skinId||model.brawlerId!==b.resourceId||model.confName!==b.confName||
      s?.characterType!==0||!Object.keys(b.context).every(k=>model.animationContext?.[k]===b.context[k])||
      !Object.keys(b.geo).every(k=>model.geo?.[k]===b.geo[k]))return null;
  for(const [role,c] of Object.entries(b.clips)){
    const a=model.clips?.[role];
    if(!a||!clipKeys.every(k=>a[k]===c[k])||!Object.keys(c.animation).every(k=>a.animation?.[k]===c.animation[k]))return null;
  }
  return b;
}
function ordinaryContext(object,b,data,gadgetMain){
  const s=object.renderState,skills=s.skills,weapon=skills?.[0];
  const ids=weapon?.skillDataCandidates??(Number.isInteger(weapon?.skillDataId)?[weapon.skillDataId]:[]);
  const noOverlay=s.hasFlags_240===false?s.flag_2df!==true&&s.flag_2de!==true:
    s.hasFlags_240===true&&s.flag_2df===false&&s.flag_2de===false;
  if(gadgetMain||!noOverlay||s.flag_240!==false||s.flag_241!==false||s.flag_346!==false||
      (s.field_394!==undefined&&(!Number.isInteger(s.field_394)||s.field_394!==0))||
      nativeCharacterField424Observation({hasField424:s.hasField_424,field424:s.field_424})!==0||
      !Array.isArray(skills)||!Array.isArray(ids)||!ids.length||ids.some(id=>id!==b.weaponSkillId)||
      !Number.isInteger(weapon.field_10)||weapon.field_10<0||!Number.isInteger(weapon.field_14)||weapon.field_14<0||
      weapon.flag_21!==false||weapon.flag_22!==false||typeof weapon.flag_26!=='boolean'||
      skills.some((skill,index)=>skill&&(skill.flag_21!==false||index!==0&&skill.field_10!==0)))return null;
  for(const [id,row] of Object.entries(b.skills))if(!data?.[id]||!Object.keys(row).every(k=>data[id][k]===row[k]))return null;
  return {primary:[2,3].includes(s.field_a8)&&weapon.field_10>0,
    quiet:[0,1,4].includes(s.field_a8)&&weapon.field_10===0};
}
function advanceLayer(layer,seconds){
  if(!layer)return null;
  let next={...layer},remaining=seconds;
  while(remaining>1e-12){const dt=Math.min(1/60,remaining);next=nativeCharacterAnimationStep(next,dt);remaining-=dt;}
  return next.fadeTo===0&&next.weight===0?null:next;
}
function mainReference(b,selection,context,previous,dt,tick){
  const selected=selection?.nativeMainId??selection?.nativeId;
  const requested=context?.primary&&selection?.role==='attack'&&selected===8?8:
    context?.quiet&&['idle','walk'].includes(selection?.role)&&selected===1?1:null;
  if(requested===null)return {mainKnown:false,mainRequest:null,mainLayer:null,mainTransitionTick:null};
  let layer=advanceLayer(previous?.mainLayer,dt),transitionTick=previous?.mainTransitionTick??null;
  if(requested===1){
    if(previous?.mainRequest===8&&layer)layer=nativeCharacterAnimationFade(layer,'out',-1);
    return {mainKnown:true,mainRequest:1,mainLayer:layer,mainTransitionTick:transitionTick};
  }
  if(previous?.mainKnown!==true)return {mainKnown:false,mainRequest:8,mainLayer:null,mainTransitionTick:null};
  if(previous.mainRequest!==8){
    // c0be24 starts layer8 only on a changed main. Both recorded controls give
    // duration0/elapsed0/speed1; this is an observed source-reference start.
    layer=nativeCharacterAnimationFade(nativeNewCharacterAnimationLayer({animation:b.clips.attack.animation,csv:b.csv.attack}),'in',-1);
    transitionTick=tick;
  }
  return {mainKnown:true,mainRequest:8,mainLayer:layer,mainTransitionTick:transitionTick};
}
const identity=o=>[o.objectId,o.resourceId,o.playerIndex,o.teamIndex,o.skinOverride.id].join(':');
export function advanceOrdinaryPrimaryAnimation({frame,object,model,selection,previous,assetVersion,generation,spectator,skillData,gadgetMain=null}){
  const b=source(object,model,assetVersion),raw=characterFxRenderState(object),status=object?.statusEffectState;
  if(!b||spectator!==true||frame?.complete!==true||frame.preview===true||!Number.isSafeInteger(frame.tick)||
      !Number.isFinite(frame.timeMs)||frame.timeMs<0||!([object.objectId,object.playerIndex,object.teamIndex].every(Number.isSafeInteger))||
      !Number.isInteger(object.health)||object.health<=0||object.bodyComplete===false||typeof object.isMoving!=='boolean'||
      !((typeof generation==='number'&&Number.isFinite(generation))||(typeof generation==='string'&&generation.length>0))||
      !raw||!Number.isInteger(raw.field_d0)||raw.field_d0<0||raw.field_d0>63||raw.field_a8!==object.renderState.field_a8||
      !Number.isInteger(raw.field_a8)||typeof status?.stasis!=='boolean'||typeof status.stasisUpdateAnimation!=='boolean')return null;
  const key=identity(object),continuous=previous?.complete===true&&previous.tick===frame.tick-1&&previous.generation===generation&&previous.identity===key&&
    Number.isFinite(previous.timeMs)&&frame.timeMs>=previous.timeMs&&frame.timeMs-previous.timeMs<=1000;
  const old=continuous?previous:null,frozen=status.stasis===true&&status.stasisUpdateAnimation===false;
  const common={resourceId:b.resourceId,skinId:b.skinId,identity:key,generation,tick:frame.tick,timeMs:frame.timeMs,complete:true,frozen};
  if(frozen)return old?{...old,...common,fired:false,hand:undefined,handResetTick:null,
    mainLayer:old.mainLayer?{...old.mainLayer}:null,recoilLayer:old.recoilLayer?{...old.recoilLayer}:null}:null;
  const context=ordinaryContext(object,b,skillData,gadgetMain);
  // A known main transition alone does not prove this source reference across
  // an unsupported charge/overlay. Lose its side, layers and clock together.
  if(!context)return null;
  const dt=old&&!old.frozen?(frame.timeMs-old.timeMs)/1000:0;
  const main=mainReference(b,selection,context,old,dt,frame.tick);
  let recoilLayer=advanceLayer(old?.recoilLayer,dt),latch=old?.latch,viewMs=old?.viewMs??-1,modelMs=old?.modelMs??1000000;
  let hand=old?.hand,handResetTick=old?.handResetTick??null,observedShotTick=old?.observedShotTick??null,observedShotTimeMs=old?.observedShotTimeMs??null;
  let fired=false,starts=old?.starts??0;
  // Alive, unfrozen state0/4 reaches the actual view+b64 reset. TwoGuns=false
  // does not toggle it, but first sight and d0=0 alone do not establish side0.
  if(raw.field_a8===0||raw.field_a8===4){hand=0;handResetTick=frame.tick;}
  const oneSide=!TWO_GUN_HEROES.has(b.resourceId);
  if(oneSide)hand=0;
  if(latch===undefined&&raw.field_d0>=1)latch=false;
  if(latch!==undefined){
    const gate=nativeCharacterImmediateEffectGate({visualReady:true,health:object.health,actorState:raw.field_a8,rawFieldD0:raw.field_d0,
      alreadyTriggered:latch,scheduledEffectMode:false,stasis:status.stasis,stasisUpdateAnimation:status.stasisUpdateAnimation});
    latch=gate.triggeredAfter;
    viewMs=nativeCharacterRecoilClockStep({previousElapsedMs:viewMs,immediateFire:gate.immediateEffectRequested,deltaSeconds:dt}).elapsedMs;
    const edge=nativeCharacterRecoilEdge({viewElapsedMs:viewMs,previousModelElapsedMs:modelMs,controllerAvailable:true});modelMs=edge.modelElapsedAfter;
    if(gate.immediateEffectRequested&&!context?.primary){if(!oneSide){hand=undefined;handResetTick=null;}recoilLayer=null;}
    if(gate.immediateEffectRequested&&edge.recoilDue&&context?.primary&&hand===0){
      recoilLayer=nativeCharacterPrimaryRecoilStart(nativeNewCharacterAnimationLayer({animation:b.clips.recoil.animation,csv:b.csv.recoil}),
        {attackLocksAttackAngle:b.attackLocksAttackAngle,previousAimReference:[0,0]}).state;
      observedShotTick=frame.tick;observedShotTimeMs=frame.timeMs;starts++;fired=true;
    }
  }
  return {...common,...main,latch,viewMs,modelMs,hand,handResetTick,oneSide,recoilLayer,observedShotTick,observedShotTimeMs,starts,fired};
}
export function ordinaryPrimaryAnimationPayload(clock){
  if(!clock||!(clock.mainKnown&&clock.mainRequest===8||clock.mainLayer||clock.recoilLayer))return null;
  return {resourceId:clock.resourceId,skinId:clock.skinId,frozen:clock.frozen,mainReferenceKnown:clock.mainKnown,
    mainLayer:clock.mainLayer?{...clock.mainLayer}:null,recoilLayer:clock.recoilLayer?{...clock.recoilLayer}:null,
    observedMainTransitionTick:clock.mainTransitionTick,observedShotTick:clock.observedShotTick,observedShotTimeMs:clock.observedShotTimeMs,
    recoilSideBasis:clock.oneSide?'single-side-hero-view-b64-constant-0':'observed-actor-state-reset',recoilSideResetTick:clock.handResetTick,
    basicSourceClipReference:true,originalDispatchHistoryRecovered:false,originalPhaseRecovered:false,
    phase:'received-ordinary-primary-source-reference',aimPolicy:'existing-orientation-reference; native snap/blend not reconstructed'};
}
export function sampleOrdinaryPrimaryAnimation(payload,extraSeconds=0){
  const b=SOURCES[payload?.resourceId];
  if(!b||payload.skinId!==b.skinId||!Number.isFinite(extraSeconds)||extraSeconds<0||extraSeconds>60)return null;
  const dt=payload.frozen?0:extraSeconds;
  return {mainReferenceKnown:payload.mainReferenceKnown,mainLayer:advanceLayer(payload.mainLayer,dt),recoilLayer:advanceLayer(payload.recoilLayer,dt)};
}
