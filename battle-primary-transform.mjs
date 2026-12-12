// Transform-stage attack mains for every hero (Alli's jump, Rosa, Kit, ...).
// c06e00..c06f20 registers each transform stage t of the indexed animation slots as id+1000*t, from
// '<name>_transform' (t=1) or '<name>_transform_<t>'; c0aedc looks up id+1000*stage, then lower stages.
// Idle/Walk use the prebuilt variant clips (resolveTransformLocomotion). For the attack main 8 the
// slot registration is read from the same loop (暫定: the 14-slot table itself is not traced).
// The clip is built from animations.csv (PRIMARY_TRANSFORM_CLIPS) and reuses a model clip that already
// carries the same .glb, so no new asset is needed; a transform whose file the model lacks is skipped.
import {PRIMARY_TRANSFORM_CLIPS} from './battle-attack-fade-times.mjs';
import {nativeTransformStage} from './battle-animation-variants.mjs';

const prepared=new WeakMap();
const assetKeys=['file','source','sourceSha256','sha256','decodedSha256','storedBytes','nodes','meshes','animation'];

function withTransforms(model){
  const base=model?.clips?.attack;
  const rows=base?.sourceColumn==='PrimarySkillAnim'?PRIMARY_TRANSFORM_CLIPS[base.csvName]:null;
  if(!rows?.length)return model;
  const clips={...model.clips},bindings={...(model.animationVariantContext?.nativeIdToRole??{})};
  let added=0;
  for(const [stage,name,file,startFrame,endFrame,speed,looping,priority,transitionInMs,transitionOutMs] of rows){
    const nativeId=8+1000*stage,key='attackTransform'+stage;
    if(bindings[nativeId])continue;
    const carrier=Object.values(model.clips).find(clip=>clip?.source==='sc3d/'+file&&clip.file&&clip.animation);
    if(!carrier)continue;
    clips[key]={...Object.fromEntries(assetKeys.filter(k=>k in carrier).map(k=>[k,carrier[k]])),csvName:name,sourceColumn:'PrimarySkillAnim',
      startFrame,endFrame,speed,looping,transitionInMs,transitionOutMs,priority,faceFreezeFrame:-1,
      variantIndex:stage,nativeAnimationId:nativeId,animationBaseRole:'attack'};
    bindings[nativeId]=key;added++;
  }
  if(!added)return model;
  return {...model,clips,animationVariantContext:{...(model.animationVariantContext??{format:'bsinfo-v70-animation-variants',nativeVersion:'70.757'}),
    nativeIdToRole:bindings,primaryTransformClips:true}};
}

/** Idempotent manifest overlay: adds attackTransform<stage> clips where the model already has the .glb. */
export function preparePrimaryTransformClips(manifest){
  if(!manifest?.models||manifest.assetVersion!=='70.820.1')return manifest;
  if(prepared.has(manifest))return prepared.get(manifest);
  let models=null;
  for(const [id,model] of Object.entries(manifest.models)){
    const next=withTransforms(model);
    if(next!==model){models??={...manifest.models};models[id]=next;}
  }
  const result=models?{...manifest,models}:manifest;
  prepared.set(manifest,result);prepared.set(result,result);
  return result;
}

/** Main 8 at the current transform stage: id 8+1000*stage, else the next lower registered stage (c0aedc). */
export function transformPrimarySelection(selection,object,model,skillData){
  if(selection?.role!=='attack'||(selection.nativeMainId??selection.nativeId)!==8||!model?.animationVariantContext?.primaryTransformClips)return selection;
  const stage=nativeTransformStage(object,model,skillData);
  if(!stage)return selection;
  const bindings=model.animationVariantContext.nativeIdToRole;
  for(let index=stage;index>=1;index--){
    const role=bindings?.[8+1000*index],clip=model.clips?.[role];
    if(clip?.nativeAnimationId===8+1000*index&&clip.animationBaseRole==='attack')
      return {...selection,role,transformIndex:stage,sourceVariantIndex:index,requestedNativeId:8+1000*stage};
  }
  return selection;
}
