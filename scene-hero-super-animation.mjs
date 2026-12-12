import {nativeCharacterAnimationFade,nativeCharacterRecoilEdge} from './scene-character-animation.mjs';
const pairs=new Map([[29000848,16000019],[29000026,16000004],[29000227,16000011]]),f=Math.fround;
export function nativeRecordedSuperMainInputs(x,binding,sourceSkills){
  const reject=reason=>({supported:false,reason});
  if(!pairs.has(x?.skinId)||pairs.get(x.skinId)!==x.resourceId||binding?.skinId!==x.skinId||binding.resourceId!==x.resourceId)return reject('outside-source-Super-scope');
  if(x.actorState!==3||x.hasFlags240!==true||x.ownUltimate!==true||x.flag240!==false||x.flag241!==false||x.flag2df!==false||x.characterOvercharged!==false||
      x.hasField424!==false||x.field424!==0||x.field394!==0||!Array.isArray(x.skills)||!Array.isArray(binding.skillSlots)||x.skills.length!==binding.skillSlots.length)
    return reject('outside-recorded-Super-state');
  let active=0;
  for(const[index,skill]of x.skills.entries()){
    if(binding.skillSlots[index]===null){if(skill!==null)return reject('Super-skill-layout-differs');continue;}
    if(skill?.skillDataId!==binding.skillSlots[index]||!Number.isInteger(skill.field_10)||skill.field_10<0||skill.flag_21!==false||skill.flag_22!==false||typeof skill.flag_26!=='boolean')return reject('unknown-Super-skill-state');
    if(skill.field_10>0){active++;const data=sourceSkills?.[skill.skillDataId];
      if(skill.skillDataId!==binding.ultimateSkillId||data?.equipType!==2||data.castingTime!==0||data.defaultSkin!==''||data.attackAnimationSpeed!==0||data.lowHealthSpeedupPercent!==0)
        return reject('Super-skill-source-mismatch');}
  }
  if(active!==1||binding.sourceColumns?.Skills!==''||!binding.sourceColumns.SecondarySkillAnim||!binding.sourceColumns.SecondarySkillRecoilAnim)
    return reject('source-Super-layer-unavailable');
  return {supported:true,nativeMainId:25,requestedNativeId:25,mainLayerAvailable:true,renderAttackFlag:true,elapsedMs:0,durationMs:0,speedOverride:0,nextWalkModel1e1:true};
}
export function nativeSuperMainTransition(layers,{oldId,newId,elapsedMs,durationMs,speedOverride}){
  if(![[1,25],[8,25],[25,1],[25,8]].some(pair=>pair[0]===oldId&&pair[1]===newId)||elapsedMs!==0||durationMs!==0||speedOverride!==0||!layers?.[25]||!layers[8]||!layers[1])
    throw Error('Only source-bound25 transitions with zero native timing overrides are verified');
  const out=Object.fromEntries(Object.entries(layers).map(([id,state])=>[id,{...state}]));
  if(oldId===8||oldId===25)out[oldId]=nativeCharacterAnimationFade(out[oldId],'out',-1);
  if(newId===8||newId===25)out[newId]=nativeCharacterAnimationFade({...out[newId],frame:out[newId].startFrame},'in',-1);
  return out;
}
export function nativeSuperRecoilChoice(x){
  if(x?.ownUltimate!==true||x.parentSkillReference!==null||x.viewB64!==0||x.model330!==null||typeof x.superRecoilLayerAvailable!=='boolean')throw Error('Explicit ordinary single-muzzle Super recoil context required');
  const edge=nativeCharacterRecoilEdge({viewElapsedMs:x.viewElapsedMs,previousModelElapsedMs:x.previousModelElapsedMs,controllerAvailable:true});
  return {...edge,requestedRecoilId:edge.recoilDue?27:null,appliedRecoilId:edge.recoilDue&&x.superRecoilLayerAvailable?27:null};
}
export function nativeSuperRecoilStart(state,{ultiLocksAttackAngle,previousAimReference}){
  if(typeof ultiLocksAttackAngle!=='boolean'||!Array.isArray(previousAimReference)||previousAimReference.length!==2||!previousAimReference.every(Number.isInteger))throw Error('Source UltiLock and prior aim-reference IDs required');
  const reset={...state,frame:state.startFrame,fadeProgress:1,fadeRate:1,fadeFrom:0,fadeTo:0,weight:0};
  return {state:nativeCharacterAnimationFade(reset,'in',-1),modelRecoilHold23c:f(.45),aimReference2d4_2d8:ultiLocksAttackAngle?[27,25]:[...previousAimReference],viewSnapRequested:ultiLocksAttackAngle};
}
export function nativeSuperViewSnapRequest(attackAngleDegrees){
  if(!Number.isInteger(attackAngleDegrees)||attackAngleDegrees<0||attackAngleDegrees>=360)throw Error('Recorded source attack angle required');
  return {heldTarget:(attackAngleDegrees+90)%360,snapAttack:true,deltaSeconds:0};
}
