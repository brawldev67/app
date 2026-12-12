import {characterFxRenderState} from './battle-character-fx-state.mjs';
import {nativeCharacterImmediateEffectGate} from './scene-battle-character-effects.mjs';
import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationStep,nativeCharacterAnimationFade,nativeCharacterPrimaryRecoilStart,
  nativeCharacterRecoilClockStep,nativeCharacterRecoilEdge} from './scene-character-animation.mjs';

const sourceTimes=new Map([[16,200],[17,50]]);
export function primaryRecoilLayerAt(layer,deltaSeconds){
  if(!layer)return null;
  let remaining=Math.min(2,Math.max(0,deltaSeconds));
  while(remaining>0){
    const step=Math.min(1/60,remaining);
    layer=nativeCharacterAnimationStep(layer,step);
    if(!layer.fadeTo&&!layer.weight)return null;
    remaining-=step;
  }
  return layer;
}
export const noriRecoilLayerAt=primaryRecoilLayerAt;
export function isInitialLuchador(object,model){
  return object?.resourceId===16000010&&object.skinOverride?.id===29000007&&model?.brawlerId===16000010&&model.skinId===29000007
    &&model.confName==='LuchadorDefault'&&model.animationContext?.uniqueProperty===91&&model.clips.attack?.csvName==='LouchadorPrimary';
}
export function primaryRecoilRole(model,id){
  if(model.skinId===29000007)return Number(id)===16?'recoil':Number(id)===24?'recoil2':null;
  return model.animationVariantContext?.nativeIdToRole?.[id];
}
function sourceLayer(clip,fadeMs){
  return nativeNewCharacterAnimationLayer({animation:clip.animation,csv:{StartFrame:clip.startFrame,EndFrame:clip.endFrame,
    Looping:clip.looping,Speed:Math.round(clip.speed*100),FadingTimeMs:fadeMs}});
}
function luchadorMain(clip,active,wasActive,previous,dt){
  const layer=primaryRecoilLayerAt(previous,dt);
  if(active===wasActive)return layer;
  if(!active)return layer&&nativeCharacterAnimationFade(layer,'out',-1);
  const start=layer??sourceLayer(clip,100);
  return nativeCharacterAnimationFade({...start,frame:start.startFrame},'in',-1);
}
function recoilId(selection,alternator){
  if(alternator){
    if(selection?.reason!=='native-active-weapon-variant'||!selection.effectiveSkillIds?.length)return null;
    const id=selection.nativeId,weapon=id===8?20000306:id===9?20000305:null;
    return weapon!==null&&selection.effectiveSkillIds.every(value=>value===weapon)?id+8:null;
  }
  if(selection?.reason!=='native-katana-kid-primary')return null;
  const ids=selection.effectiveSkillIds;
  if(!ids?.length)return null;
  // c0ba68 compares the effective primary pointer with the default weapon.
  if(ids.every(id=>id===20000640))return 16;
  return ids.every(id=>id===20000641||id===20000642)?17:null;
}
export function advanceObservedPrimaryRecoil(object,model,selection,prior,timeMs,spectator,complete=true){
  const nori=object?.resourceId===16000107&&model?.skinId===29001640&&model.confName==='KatanaKidDefault';
  const alternator=object?.resourceId===16000093&&model?.skinId===29001155&&model.confName==='AlternatorDefault';
  const luchador=isInitialLuchador(object,model);
  if(!spectator||!(nori||alternator||luchador)||luchador&&!complete||object.skinOverride?.id!==model.skinId||object.renderState?.characterType!==0||!Number.isFinite(timeMs))return null;
  let latch=prior?.latch,viewMs=prior?.viewMs??-1,modelMs=prior?.modelMs??1000000;
  const raw=characterFxRenderState(object),status=object.statusEffectState,previous=prior?.layers??{};
  const frozen=status?.stasis===true&&status.stasisUpdateAnimation===false;
  const dt=prior&&!prior.frozen&&!frozen?Math.max(0,(timeMs-prior.timeMs)/1000):0,layers={};
  for(const [id,value]of Object.entries(previous)){
    const next=primaryRecoilLayerAt(value,dt);
    if(next)layers[id]=next;
  }
  const active=selection?.reason==='native-luchador-primary';
  let startId=null,hand=prior?.hand;
  if(raw&&Number.isInteger(raw.field_d0)&&Number.isInteger(raw.field_a8)&&Number.isInteger(object.health)
      &&typeof status?.stasis==='boolean'&&typeof status.stasisUpdateAnimation==='boolean'){
    if(luchador&&!frozen&&(raw.field_a8===0||raw.field_a8===4))hand=0;
    if(latch===undefined&&raw.field_d0>=1&&!frozen)latch=false;
    if(luchador&&latch===undefined&&!frozen&&object.health>0&&(raw.field_a8===2||raw.field_a8===3))hand=undefined;
    if(latch!==undefined){
      const gate=nativeCharacterImmediateEffectGate({visualReady:true,health:object.health,actorState:raw.field_a8,
        rawFieldD0:raw.field_d0,alreadyTriggered:latch,scheduledEffectMode:false,stasis:status.stasis,stasisUpdateAnimation:status.stasisUpdateAnimation});
      latch=gate.triggeredAfter;
      // Spectator shots reset view+b1c once, with a null parent skill.
      // An ambiguous pointer still resets the clock; it cannot choose a clip.
      const fired=gate.immediateEffectRequested;
      viewMs=nativeCharacterRecoilClockStep({previousElapsedMs:viewMs,immediateFire:fired,deltaSeconds:Math.min(dt,1)}).elapsedMs;
      const edge=nativeCharacterRecoilEdge({viewElapsedMs:viewMs,previousModelElapsedMs:modelMs,controllerAvailable:true});
      modelMs=edge.modelElapsedAfter;
      if(luchador&&fired){
        // 87f210 flips the two-gun side before c08be8 chooses recoil 24 or 16.
        // An unbound shot may have changed the side; wait for the next 0/4 reset.
        hand=active&&hand!==undefined?1-hand:undefined;
        if(edge.recoilDue&&hand!==undefined)startId=hand===1?24:16;
      }else if(fired&&edge.recoilDue)startId=recoilId(selection,alternator);
    }
  }else{latch=undefined;hand=undefined;}
  if(startId!==null){
    const clip=model.clips[primaryRecoilRole(model,startId)];
    const bound=luchador?clip?.csvName===(startId===16?'LouchadorRecoil':'LouchadorRecoil2')
      &&clip.sourceColumn===(startId===16?'PrimarySkillRecoilAnim':'PrimarySkillRecoilAnim2')
      :clip?.nativeAnimationId===startId&&clip.sourceColumn==='PrimarySkillRecoilAnim'&&clip.variantIndex===startId-16;
    if(bound){
      layers[startId]=nativeCharacterPrimaryRecoilStart(sourceLayer(clip,luchador?50:alternator?100:sourceTimes.get(startId)),
        {attackLocksAttackAngle:nori,previousAimReference:[0,0]}).state;
    }
  }
  const clock={latch,viewMs,modelMs,timeMs,frozen,layers};
  if(!luchador)return clock;
  const mainActive=frozen?prior?.mainActive===true:active;
  const mainLayer=luchadorMain(model.clips.attack,mainActive,prior?.mainActive===true,prior?.mainLayer,dt);
  return {...clock,hand,mainActive,mainLayer};
}

export function advanceNoriRecoil(object,model,selection,prior,timeMs,spectator){
  return object?.resourceId===16000107?advanceObservedPrimaryRecoil(object,model,selection,prior,timeMs,spectator):null;
}
