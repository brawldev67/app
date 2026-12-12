import {nativeCharacterAnimationFade,nativeCharacterAnimationStep,nativeNewCharacterAnimationLayer} from './scene-character-animation.mjs';

const initialTracker=(object,model)=>object?.kind==='character' && object.resourceId===16000112 && object.renderState?.characterType===0
  && model?.brawlerId===16000112 && model.skinId===29001884 && model.confName==='TrackerDefault' && model.animationContext?.uniqueProperty===94
  && (object.skinOverride?.id===undefined || object.skinOverride.id===model.skinId);
const hasStance=value=>value===0 || value===1;

export function trackerLocomotion(object,model,role) {
  if (!initialTracker(object,model)) return null;
  const stage=object.trackerStanceClock?.stage??object.renderState.trackerStance;
  if (!hasStance(stage)) return role==='walk' && model.clips.walk?.equivalentVariantIndices?.length===2
    ? null : {supported:false,reason:'native-tracker-stance-unavailable'};
  const id=(role==='idle'?1:2)+1000*stage, binding=model.animationVariantContext;
  const variant=binding?.nativeIdToRole?.[id],clip=model.clips[variant];
  if (binding?.nativeVersion!=='70.757' || !clip || clip.nativeAnimationId!==id || clip.variantIndex!==stage
      || clip.sourceColumn!==(role==='idle'?'IdleAnim':'WalkAnim')) return {supported:false,reason:'native-tracker-stance-source-unavailable'};
  return {supported:true,role:variant,nativeId:id,animationBaseRole:role,sourceVariantIndex:stage,transformIndex:stage,
    requestedNativeId:id,reason:'native-tracker-component-stance'};
}

// The capture has 20 Hz simulation frames. Sample the source layer on a
// repeatable 60 Hz render clock, with fractional steps for display interpolation.
const frameMs=1000/60;
export function trackerEntryLayer(clip,ageMs) {
  if (!clip || !Number.isFinite(ageMs) || ageMs<0 || ageMs>frameMs*2+.001) return null;
  const source={animation:clip.animation,csv:{StartFrame:clip.startFrame,EndFrame:clip.endFrame,Speed:clip.speed*100,
    Looping:String(clip.looping),FadingTimeMs:clip.fadingTimeMs}};
  let layer=nativeCharacterAnimationFade(nativeNewCharacterAnimationLayer(source),'in',-1);
  if (ageMs>0) layer=nativeCharacterAnimationStep(layer,Math.min(frameMs,ageMs)/1000);
  if (ageMs>frameMs) layer=nativeCharacterAnimationStep(layer,(ageMs-frameMs)/1000);
  return layer.fadeTo===0 && layer.weight===0 ? null : layer;
}

export function advanceTrackerStance(object,model,prior,timeMs) {
  if (!initialTracker(object,model) || !hasStance(object.renderState.trackerStance) || !Number.isFinite(timeMs)) return null;
  const requested=object.renderState.trackerStance;
  const frozen=object.statusEffectState?.stasis===true && object.statusEffectState.stasisUpdateAnimation===false;
  // The model initializer copies the current stage at c04da8, bypassing
  // transform activation. A newly observed lifetime cannot prove an earlier edge.
  if (!prior || timeMs<prior.timeMs) return {stage:requested,entryAgeMs:null,timeMs,frozen};
  if (frozen) return {...prior,timeMs,frozen};
  let age=prior.entryAgeMs===null?null:prior.entryAgeMs+(prior.frozen?0:timeMs-prior.timeMs);
  if (age!==null && age>frameMs*2+.001) age=null;
  // c07f30 selects the destination stage for this skin. No ID 37 is
  // registered at stage zero. A surviving entry layer fades independently.
  if (requested===1 && prior.stage===0) age=0;
  return {stage:requested,entryAgeMs:age,timeMs,frozen};
}

export function trackerPoseLayers(frame,object,model) {
  const clock=object.trackerStanceClock;
  if (!initialTracker(object,model) || !clock || !hasStance(clock.stage)) return null;
  const stage=clock.stage, idle='idleVariant'+stage, walk='walkVariant'+stage, layers=[];
  if (!model.clips?.idleVariant0 || !model.clips[idle] || !model.clips[walk]) return null;
  // 891d98..891db4 sets ID 1001 directly to one in stance, including while
  // walking. Its authored leg priority zero allows the priority-one walk through.
  if (stage===1) layers.push({role:idle,elapsed:0,weight:1});
  if (object.locomotionRole==='walk') layers.push({role:walk,elapsed:object.locomotionElapsedSeconds??0,weight:object.locomotionWeight??1});
  if (object.animationRole && object.animationRole!==idle && object.animationRole!==walk)
    layers.push({role:object.animationRole,elapsed:object.animationElapsedSeconds??0,weight:1});
  const fraction=object.animationClockFrozen?0:Math.max(0,(frame.presentationTimeMs??frame.timeMs)-frame.timeMs);
  const entry=clock.entryAgeMs===null?null:trackerEntryLayer(model.clips.transformEnter,clock.entryAgeMs+fraction);
  if (entry?.weight>0) layers.push({role:'transformEnter',elapsed:0,weight:entry.weight});
  return {stage,layers};
}
