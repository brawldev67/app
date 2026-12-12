import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationFade} from './scene-character-animation.mjs';
const f=Math.fround;
const recordedPairs=new Map([[29000026,16000004],[29000227,16000011]]);
const staticSource='1dba38b42ae8f261fb34562e125455a6bc019e812d647456060936f98f3e3fbe';

// The recorded Pushback32 scope is Rico7/Mortis25. Penny has a source clip,
// but no observed main4 input and is not promoted by this selector helper.
export function nativeRecordedPushbackMainInputs(x,binding,sourceSkills){
  const reject=reason=>({supported:false,reason});
  if(!recordedPairs.has(x?.skinId)||recordedPairs.get(x.skinId)!==x.resourceId||binding?.skinId!==x.skinId||binding.resourceId!==x.resourceId||binding.recordedObservations<1)
    return reject('outside-recorded-Pushback-scope');
  if(![0,1].includes(x.actorState)||x.flag241!==true||x.flag240!==false||x.hasFlags240!==false||x.characterOvercharged!==false||
      x.hasField424!==false||x.field424!==0||x.field394!==0||!Array.isArray(x.skills)||!Array.isArray(binding.skillSlots)||x.skills.length!==binding.skillSlots.length)
    return reject('outside-recorded-Pushback-state');
  if(binding.sourceColumns?.Skills!==''||!binding.sourceColumns.PushbackAnim)return reject('source-Pushback-layer-unavailable');
  for(const[index,skill]of x.skills.entries()){
    if(binding.skillSlots[index]===null){if(skill!==null)return reject('Pushback-skill-layout-differs');continue;}
    const data=sourceSkills?.[skill?.skillDataId];
    if(skill?.skillDataId!==binding.skillSlots[index]||skill.field_10!==0||skill.flag_21!==false||skill.flag_22!==false||typeof skill.flag_26!=='boolean'||
        !data||data.defaultSkin!=='')return reject('outside-recorded-Pushback-skill-state');
  }
  return {supported:true,nativeMainId:4,requestedNativeId:4,mainLayerAvailable:true,renderAttackFlag:false,
    elapsedMs:0,durationMs:0,speedOverride:0,nextWalkModel1e1:true};
}

// Native null-header binding gives fps0 and range0; the source metadata
// remains null. This is a real static layer, not a fabricated one-frame track.
export function nativeNewPushbackAnimationLayer(source){
  if(source?.nativeId!==4||source.role!=='pushback')throw Error('Source Pushback4 row required');
  if(source.animation?.staticPose!==true)return nativeNewCharacterAnimationLayer(source);
  const row=source.csv,meta=source.animation;
  if(source.skinId!==29000227||source.resourceId!==16000011||source.source!=='sc3d/mortis_pushback.glb'||source.sourceSha256!==staticSource||
      meta.keyframeCount!==null||meta.frameRate!==null||meta.firstFrame!==null||meta.lastFrame!==null||row?.StartFrame!==''||row.EndFrame!=='-1'||
      row.Speed!==''||row.FadingTimeMs!=='100'||row.Looping!==''||row.Priority!=='5')throw Error('Exact static Mortis Pushback source required');
  return {looping:false,startFrame:0,endFrame:0,frame:0,fps:0,speed:1,fadeInSeconds:f(f(100)*f(.001)),fadeOutSeconds:f(f(100)*f(.001)),
    autoFadeField28:0,fadeProgress:0,fadeRate:0,fadeFrom:0,fadeTo:0,weight:0};
}

// Actual c0be24 main4 entry uses reset/fade-in, and main4 exit fades out.
// The native state cache is handled by the caller even after weight reaches0.
export function nativePushbackMainTransition(layers,{oldId,newId,elapsedMs,durationMs,speedOverride}){
  if(![1,4,5,8,25].includes(oldId)||![1,4,5,8,25].includes(newId)||oldId===newId||(oldId!==4&&newId!==4)||
      elapsedMs!==0||durationMs!==0||speedOverride!==0||!layers?.[1]||!layers[8]||!layers[25]||layers[5])
    throw Error('Only source-bound4 transitions with empty Deploy5 and zero timing overrides are verified');
  const out=Object.fromEntries(Object.entries(layers).map(([id,state])=>[id,{...state}]));
  if([4,8,25].includes(oldId)&&out[oldId])out[oldId]=nativeCharacterAnimationFade(out[oldId],'out',-1);
  if([4,8,25].includes(newId)&&out[newId])out[newId]=nativeCharacterAnimationFade({...out[newId],frame:out[newId].startFrame},'in',-1);
  return out;
}

// Whole native86f884 static branch copies source float TRS directly; it does
// not quantize or renormalize the source quaternion through packed682cb0.
export function nativePushbackStaticNodeSample(source,nodeIndex){
  if(source?.sourceKind!=='static-node-pose'||source.sourceSha256!==staticSource||source.animationHeaderPresent!==false||
      !Array.isArray(source.sourceNodes)||source.sourceNodes.length!==52||!Number.isInteger(nodeIndex)||nodeIndex<0||nodeIndex>=source.sourceNodes.length)
    throw Error('Bound exact Mortis static source node required');
  const node=source.sourceNodes[nodeIndex];
  if(node.index!==nodeIndex||![['rotation',4],['translation',3],['scale',3]].every(([key,size])=>Array.isArray(node[key])&&node[key].length===size&&node[key].every(Number.isFinite)))
    throw Error('Native static source TRS differs');
  return {rotation:node.rotation.map(f),translation:node.translation.map(f),scale:node.scale.map(f),sampleKind:'source-static'};
}
