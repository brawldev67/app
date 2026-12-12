// Native 70.757 CharacterView: 877a88 shock slot 0x1b (the shield slot 0xc is in battle-character-state-effects.mjs).
// Asset 70.820.1. These loops need explicit projected state; they do not infer a hit.
import {stunOwnerVisible} from './battle-stun-status.mjs';

const PREFIX='belle-observed-state:',BELLE=16000046,BELLE_SKIN=29000271;
const knownGeneration=value=>Number.isSafeInteger(value)||typeof value==='string'&&value.length>0;
export const isBelleStateLoop=key=>typeof key==='string'&&key.startsWith(PREFIX);

/** Discontinuities discard only this adapter's display references. */
export function belleStateFrameState(scene,frame,previous){
  const generation=frame?.generation??scene?.generation;
  const valid=frame?.complete===true&&frame.preview!==true&&Number.isSafeInteger(frame.tick)&&
    Number.isFinite(frame.timeMs)&&frame.timeMs>=0&&knownGeneration(generation);
  const same=valid&&previous?.generation===generation;
  const continuous=same&&frame.tick===previous.tick+1&&frame.timeMs>=previous.timeMs&&frame.timeMs-previous.timeMs<=1000;
  const rewound=same&&(frame.tick<=previous.tick||frame.timeMs<previous.timeMs);
  return {select:valid&&!rewound,reset:!continuous,state:valid?{generation,tick:frame.tick,timeMs:frame.timeMs}:null};
}

const empty=()=>({requests:[],releaseKeys:[]});

/** Known visible ordinary heroes only. Missing native state leaves existing effects alone.
 * The native effect handle caches its selected variant and colour. The loop key stays
 * stable within an eligible identity; unsupported variants drop this scoped reference. */
export function belleStateRenderPlan(scene,frame,object){
  const result=empty(),state=object?.renderState,skin=object?.skinOverride?.id;
  // 0520 recorded default Belle has only its two received main-skill states.
  // fa2bbc examines FlyJump skills only for UniqueProperty 21; Belle is not 21.
  // Preserve the existing four-slot path and accept only this exact source pair,
  // without filling absent slots or relaxing any state/visibility guard.
  const defaultBellePair=object?.resourceId===BELLE&&skin===BELLE_SKIN&&Array.isArray(state?.skills)&&
    state.skills.length===2&&state.skills[0]?.skillDataId===20000145&&state.skills[1]?.skillDataId===20000146;
  // The recorded default Colette has an explicit absent third slot. Her exact
  // source pair and buddy skill are not FlyJump; Percenter is not UniqueProperty 21.
  // Preserve the null rather than inventing a skill state or loosening all slots.
  const defaultColetteSlots=object?.resourceId===16000039&&skin===29000206&&Array.isArray(state?.skills)&&
    state.skills.length===4&&state.skills[0]?.skillDataId===20000127&&state.skills[1]?.skillDataId===20000128&&
    state.skills[2]===null&&state.skills[3]?.skillDataId===20000637;
  if(scene?.nativeVersion!=='70.757'||scene.assetVersion!=='70.820.1'||!(scene.defaultAppearance===true||scene.assets?.defaultAppearance===true)||
    !Number.isInteger(scene.gameMode)||scene.gameMode===83||!belleStateFrameState(scene,frame,null).select||
    object?.kind!=='character'||object.bodyComplete===false||object.heroForm||object.shadowClone||
    !Number.isInteger(object.resourceId)||!Number.isInteger(skin)||!Number.isSafeInteger(object.objectId)||
    !Number.isInteger(object.playerIndex)||object.playerIndex<0||!Number.isInteger(object.teamIndex)||object.teamIndex<0||
    !Number.isInteger(object.health)||object.health<=0||!['x','y','z'].every(k=>Number.isInteger(object.position?.[k]))||
    state?.characterType!==0||state.flag_240!==false||state.flag_241!==false||state.flag_3ad!==false||
    object.statusEffectState?.stasis!==false||!Array.isArray(state.skills)||(state.skills.length!==4&&!defaultBellePair)||
    !Array.from(state.skills).every((skill,index)=>(defaultColetteSlots&&index===2)||skill&&Number.isInteger(skill.field_10)&&skill.field_10>=0&&
      (skill.field_10===0||Number.isInteger(skill.skillDataId)))||
    !stunOwnerVisible(object,{animationContext:{uniqueProperty:21}}))return result;
  // Applying the FlyJump visibility check to every target is conservative: an
  // unresolved active skill is rejected above, and an active FlyJump is suppressed.
  const context=frame.projectileOwnerContext??frame.projectileContext,override=context?.playerTeamOverrides?.[object.playerIndex];
  if(context?.teamPolicy!=='native-non-br'||!Number.isInteger(context.viewTeam)||context.viewTeam<0||!Number.isInteger(override))return result;
  const team=override===-1?object.teamIndex:override;
  if(team<0)return result;
  const generation=frame.generation??scene.generation;
  const identity=JSON.stringify([generation,object.objectId,object.resourceId,object.playerIndex,object.teamIndex,skin]);
  const request=(family,name,removeNow,basis)=>({
    name,blue:team===context.viewTeam,role:'character-state-loop',loopKey:PREFIX+family+':'+identity,
    sourceId:object.resourceId,visualId:object.resourceId,removeNow,forceFollow:true,definitionLoop:true,
    renderSelection:{kind:'received-belle-'+family,basis,generation,observedTick:frame.tick,
      nativeViewHandleRecovered:false,originalStartTimeRecovered:false,originalPhaseRecovered:false},
  });
  // 877a94 formats the received variant. Preserve that native value. Only 007
  // has an added display binding: ProjectileSkinData AppliedEffectVisualType 7
  // rows 989/990 share exact logic with unique default rows 970/971 (value 1).
  // This matches the viewer's owner-free, exact-logic default appearance policy.
  // Unknown variants remain unsupported; no attacker or native handle is inferred.
  if(state.flag_367===true&&(state.field_36c===1||state.field_36c===7)){
    const normalized=state.field_36c===7;
    const shock=request('shock','belle_shock_001',false,normalized?
      'received-variant-7-exact-logic-default-display':'explicit-flag-367-and-variant-1');
    if(normalized)Object.assign(shock.renderSelection,{
      kind:'received-belle-shock-default-appearance',nativeVariant:7,displayVariant:1,
      nativeSourceEffect:'belle_shock_007',displayEffect:'belle_shock_001',
      appearanceBinding:'applied-effect-visual-type-exact-logic-v70',
      sourceProjectiles:[6000989,6000990],defaultProjectiles:[6000970,6000971],ownerReferenceInferred:false,
    });
    result.requests.push(shock);
  }else if(state.flag_367===false){
    result.releaseKeys.push(PREFIX+'shock:'+identity);
  }
  // The shield slot 0xc (flag_320 / field_378) is planned for every character in
  // battle-character-state-effects.mjs since 2026-11-24.
  return result;
}
