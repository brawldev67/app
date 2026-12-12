// Per-shot recoil layers for every Hero that no source-bound recoil module covers (Colt, Darryl, ...).
// Native inputs, libg 70.757:
//  - The shot edge is the immediate-effect gate on view field d0 (nativeCharacterImmediateEffectGate) and the
//    recoil clock/edge (87f4c4 / 882c6c), as in the source-bound modules.
//  - view+b64 (firing side) is reset to 0 by actor states 0/4 (880ef8) and flipped per shot at 87f210, before
//    c08be8 chooses the layer, only for a hero owning a TwoGuns skill (87ef04; TWO_GUN_HEROES).
//  - c08be8: primary weapon -> 16 (PrimarySkillRecoilAnim) on side 0, 24 (PrimarySkillRecoilAnim2) on side 1;
//    otherwise c0ae70 -> 27 (SecondarySkillRecoilAnim) on side 0, c0b4f8 -> 28 (SecondarySkillRecoilAnim2) on side 1.
//  - The layer starts at StartFrame with a fade in over the clip's FadingTimeMs (nativeCharacterPrimaryRecoilStart).
// 暫定: the ultimate is told from the primary by the received flag_2de, not by the native +0x330 skill pointer;
// a missing side-1 clip falls back to the side-0 clip.
import {characterFxRenderState} from './battle-character-fx-state.mjs';
import {nativeCharacterImmediateEffectGate} from './scene-battle-character-effects.mjs';
import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationStep,nativeCharacterPrimaryRecoilStart,
  nativeCharacterRecoilClockStep,nativeCharacterRecoilEdge} from './scene-character-animation.mjs';
import {RECOIL_FADE_TIMES_MS} from './battle-attack-fade-times.mjs';

// Heroes owning a TwoGuns skill (skills.csv 70.820.1), as in scene-ordinary-primary-animation.mjs.
const TWO_GUN_HEROES=new Set([16000001,16000010,16000018,16000023,16000024,16000041,16000043,16000045,16000049,16000060,16000105,16000207]);
const ROLES={16:['recoil','PrimarySkillRecoilAnim'],24:['recoil2','PrimarySkillRecoilAnim2'],
  27:['superRecoil','SecondarySkillRecoilAnim'],28:['superRecoil2','SecondarySkillRecoilAnim2']};

function boundClip(model,id){
  const [role,column]=ROLES[id]??[];
  const clip=model?.clips?.[role];
  // Darryl's recoil clips are static poses (no keyframes): no layer clock, so they are not bound (it threw before).
  const keyed=clip?.animation&&clip.animation.staticPose!==true&&Number.isInteger(clip.animation.keyframeCount)&&clip.animation.keyframeCount>0;
  return keyed&&clip.sourceColumn===column&&Object.hasOwn(RECOIL_FADE_TIMES_MS,clip.csvName)?{role,clip}:null;
}
function newLayer(clip){
  return nativeNewCharacterAnimationLayer({animation:clip.animation,csv:{StartFrame:clip.startFrame,EndFrame:clip.endFrame,
    Looping:clip.looping,Speed:Math.round(clip.speed*100),FadingTimeMs:RECOIL_FADE_TIMES_MS[clip.csvName]}});
}
export function advanceRecoilLayer(layer,seconds){
  if(!layer)return null;
  let next=layer,remaining=Math.min(2,Math.max(0,seconds));
  while(remaining>1e-12){const dt=Math.min(1/60,remaining);next=nativeCharacterAnimationStep(next,dt);remaining-=dt;}
  return next.fadeTo===0&&next.weight===0?null:next;
}

/** One observed tick of one character. Returns null when the character is not eligible. */
export function advanceGenericRecoil({frame,object,model,previous,spectator}){
  const raw=characterFxRenderState(object),status=object?.statusEffectState;
  if(spectator!==true||object?.kind!=='character'||object.heroForm||object.shadowClone||model?.brawlerId!==object.resourceId||
      object.skinOverride?.id!==model.skinId||object.renderState?.characterType!==0||!raw||!Number.isFinite(frame?.timeMs)||frame.preview===true||
      !boundClip(model,16)&&!boundClip(model,27)||!Number.isInteger(raw.field_d0)||!Number.isInteger(raw.field_a8)||
      !Number.isInteger(object.health)||typeof status?.stasis!=='boolean'||typeof status.stasisUpdateAnimation!=='boolean')return null;
  const key=[object.objectId,object.resourceId,model.skinId].join(':');
  const old=previous?.key===key&&Number.isSafeInteger(frame.tick)&&previous.tick===frame.tick-1?previous:null;
  const frozen=status.stasis===true&&status.stasisUpdateAnimation===false;
  const dt=old&&!old.frozen&&!frozen?Math.max(0,(frame.timeMs-old.timeMs)/1000):0;
  const layers={};
  for(const [id,layer] of Object.entries(old?.layers??{})){const next=advanceRecoilLayer(layer,dt);if(next)layers[id]=next;}
  let latch=old?.latch,viewMs=old?.viewMs??-1,modelMs=old?.modelMs??1000000,hand=old?.hand;
  const twoGuns=TWO_GUN_HEROES.has(object.resourceId);
  if(!frozen&&(raw.field_a8===0||raw.field_a8===4))hand=0;
  if(latch===undefined&&raw.field_d0>=1&&!frozen)latch=false;
  if(latch!==undefined&&!frozen){
    const gate=nativeCharacterImmediateEffectGate({visualReady:true,health:object.health,actorState:raw.field_a8,rawFieldD0:raw.field_d0,
      alreadyTriggered:latch,scheduledEffectMode:false,stasis:status.stasis,stasisUpdateAnimation:status.stasisUpdateAnimation});
    latch=gate.triggeredAfter;
    const fired=gate.immediateEffectRequested;
    viewMs=nativeCharacterRecoilClockStep({previousElapsedMs:viewMs,immediateFire:fired,deltaSeconds:Math.min(dt,1)}).elapsedMs;
    const edge=nativeCharacterRecoilEdge({viewElapsedMs:viewMs,previousModelElapsedMs:modelMs,controllerAvailable:true});
    modelMs=edge.modelElapsedAfter;
    const attacking=(raw.field_a8&~1)===2;    if(fired){
      // An unbound shot (outside the attack states) may have changed the side; wait for the next 0/4 reset.
      if(twoGuns)hand=attacking&&hand!==undefined?1-hand:undefined;
      else hand=0;
      if(edge.recoilDue&&attacking&&hand!==undefined){
        const ulti=object.renderState?.flag_2de===true;
        const want=ulti?(hand===1?28:27):(hand===1?24:16);
        const base=ulti?27:16;
        const id=boundClip(model,want)?want:boundClip(model,base)?base:null;
        if(id!==null)layers[id]=nativeCharacterPrimaryRecoilStart(newLayer(boundClip(model,id).clip),
          {attackLocksAttackAngle:false,previousAimReference:[0,0]}).state;
      }
    }
  }
  return {key,tick:frame.tick,timeMs:frame.timeMs,frozen,latch,viewMs,modelMs,hand,layers};
}

/** Recoil poses to add over the main layers at the presentation time: [{role, elapsedSeconds, weight}]. */
export function sampleGenericRecoil(clock,model,extraSeconds=0){
  if(!clock?.layers)return [];
  const out=[];
  for(const [id,layer] of Object.entries(clock.layers)){
    const next=advanceRecoilLayer(layer,clock.frozen?0:extraSeconds),bound=boundClip(model,Number(id));
    if(next?.weight>0&&bound)out.push({role:bound.role,elapsedSeconds:(next.frame-next.startFrame)/(next.fps*next.speed),weight:next.weight,layer:next});
  }
  return out;
}
