// Equivalent primary source layers. Native side, scheduled mode and dispatch history stay unknown.
// Stu source16/source24 have identical data and clocks; selection/current remain owned by the existing selector.
// Exact binding: native70.757 branch controls and asset70.820.1 authored source rows.
import {EQUIVALENT_PRIMARY_SOURCES as SOURCES} from './scene-equivalent-primary-sources.mjs';
import {characterFxRenderState} from './battle-character-fx-state.mjs';
import {nativeCharacterImmediateEffectGate} from './scene-battle-character-effects.mjs';
import {nativeCharacterField424Observation} from './scene-mortis-animation.mjs';
import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationFade,nativeCharacterAnimationStep,
  nativeCharacterPrimaryRecoilStart,nativeCharacterRecoilClockStep,nativeCharacterRecoilEdge} from './scene-character-animation.mjs';

const clipKeys=['file','source','sourceSha256','sha256','csvName','sourceColumn','startFrame','endFrame','speed','looping','priority'];
const equivalentKeys=['source','sourceSha256','sha256','csvName','startFrame','endFrame','speed','looping','priority','animation'];
function equivalentRecoil(b){
  return b?.recoilSourcesEquivalent===true&&b.equivalentRecoilSources?.length===2&&b.equivalentRecoilSources[0]===16&&b.equivalentRecoilSources[1]===24&&
    b.clips?.recoil&&b.clips?.recoil2&&equivalentKeys.every(k=>JSON.stringify(b.clips.recoil[k])===JSON.stringify(b.clips.recoil2[k]))&&
    JSON.stringify(b.csv?.recoil)===JSON.stringify(b.csv?.recoil2);
}
function source(object,model,assetVersion){
  const b=SOURCES[object?.resourceId],s=object?.renderState;
  if(assetVersion!=='70.820.1'||!equivalentRecoil(b)||object.kind!=='character'||object.heroForm||object.shadowClone||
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
export function advanceEquivalentPrimaryAnimation({frame,object,model,selection,previous,assetVersion,generation,spectator,skillData,gadgetMain=null}){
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
  if(frozen)return old?{...old,...common,fired:false,resetTick:null,
    mainLayer:old.mainLayer?{...old.mainLayer}:null,recoilLayer:old.recoilLayer?{...old.recoilLayer}:null}:null;
  const context=ordinaryContext(object,b,skillData,gadgetMain);
  // A known main transition alone does not prove this source reference across
  // an unsupported charge/overlay. Lose its reset witness, layers and clock together.
  if(!context)return null;
  const dt=old&&!old.frozen?(frame.timeMs-old.timeMs)/1000:0;
  const main=mainReference(b,selection,context,old,dt,frame.tick);
  let recoilLayer=advanceLayer(old?.recoilLayer,dt),latch=old?.latch,viewMs=old?.viewMs??-1,modelMs=old?.modelMs??1000000;
  let resetTick=old?.resetTick??null,observedShotTick=old?.observedShotTick??null,observedShotTimeMs=old?.observedShotTimeMs??null;
  let fired=false,starts=old?.starts??0;
  // Require a continuous received reset witness; do not store a native hand value.
  // Subsequent TwoGuns dispatch may toggle b64, but either side selects this same source.
  if(raw.field_a8===0||raw.field_a8===4)resetTick=frame.tick;
  if(latch===undefined&&raw.field_d0>=1)latch=false;
  if(latch!==undefined){
    // Evaluate the immediate branch as a source-reference clock only. The received
    // actor does not expose c05/c48/count, so this false parameter is not native state.
    const gate=nativeCharacterImmediateEffectGate({visualReady:true,health:object.health,actorState:raw.field_a8,rawFieldD0:raw.field_d0,
      alreadyTriggered:latch,scheduledEffectMode:false,stasis:status.stasis,stasisUpdateAnimation:status.stasisUpdateAnimation});
    latch=gate.triggeredAfter;
    viewMs=nativeCharacterRecoilClockStep({previousElapsedMs:viewMs,immediateFire:gate.immediateEffectRequested,deltaSeconds:dt}).elapsedMs;
    const edge=nativeCharacterRecoilEdge({viewElapsedMs:viewMs,previousModelElapsedMs:modelMs,controllerAvailable:true});modelMs=edge.modelElapsedAfter;
    if(gate.immediateEffectRequested&&!context?.primary){resetTick=null;recoilLayer=null;}
    if(gate.immediateEffectRequested&&edge.recoilDue&&context?.primary&&resetTick!==null){
      recoilLayer=nativeCharacterPrimaryRecoilStart(nativeNewCharacterAnimationLayer({animation:b.clips.recoil.animation,csv:b.csv.recoil}),
        {attackLocksAttackAngle:b.attackLocksAttackAngle,previousAimReference:[0,0]}).state;
      observedShotTick=frame.tick;observedShotTimeMs=frame.timeMs;starts++;fired=true;
    }
  }
  return {...common,...main,latch,viewMs,modelMs,resetTick,recoilLayer,observedShotTick,observedShotTimeMs,starts,fired};
}
export function equivalentPrimaryAnimationPayload(clock){
  if(!clock||!(clock.mainKnown&&clock.mainRequest===8||clock.mainLayer||clock.recoilLayer))return null;
  return {resourceId:clock.resourceId,skinId:clock.skinId,frozen:clock.frozen,mainReferenceKnown:clock.mainKnown,
    mainLayer:clock.mainLayer?{...clock.mainLayer}:null,recoilLayer:clock.recoilLayer?{...clock.recoilLayer}:null,
    observedMainTransitionTick:clock.mainTransitionTick,observedShotTick:clock.observedShotTick,observedShotTimeMs:clock.observedShotTimeMs,
    recoilSideBasis:'source16-and-source24-equivalent',recoilSourceResetTick:clock.resetTick,
    equivalentRecoilSources:[16,24],nativeRecoilSide:null,originalRecoilSideRecovered:false,nativeScheduledEffectMode:null,
    sourceGateBasis:'received-ordinary-weapon-edge; immediate-branch-reference',
    basicSourceClipReference:true,originalDispatchHistoryRecovered:false,originalPhaseRecovered:false,
    phase:'received-equivalent-primary-source-reference',aimPolicy:'existing-orientation-reference; native snap/blend not reconstructed'};
}
export function sampleEquivalentPrimaryAnimation(payload,extraSeconds=0){
  const b=SOURCES[payload?.resourceId];
  if(!equivalentRecoil(b)||payload.skinId!==b.skinId||payload.nativeRecoilSide!==null||payload.originalRecoilSideRecovered!==false||
      payload.equivalentRecoilSources?.length!==2||payload.equivalentRecoilSources[0]!==16||payload.equivalentRecoilSources[1]!==24||!Number.isFinite(extraSeconds)||extraSeconds<0||extraSeconds>60)return null;
  const dt=payload.frozen?0:extraSeconds;
  return {mainReferenceKnown:payload.mainReferenceKnown,mainLayer:advanceLayer(payload.mainLayer,dt),recoilLayer:advanceLayer(payload.recoilLayer,dt)};
}
