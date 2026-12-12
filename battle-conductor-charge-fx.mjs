// Chuck's observed charge is a presentation-only selection, not native current recovery.
// Native 70.757: 881994 charge gate, fa2d58 charge/equip search, 880494 loop names.
// Source evidence: pro-q4-chuck-rails-0496/skill-followup. Asset bindings: 70.820.1.
import {skillEffects} from './battle-character-state-effects.mjs';

const CHUCK=16000073,CHARGE=20000226,SPAWN=20000225,DEFAULT_SKIN=29000697;
const PREFIX='conductor-charge-render:';
const knownGeneration=value=>Number.isSafeInteger(value)||typeof value==='string'&&value.length>0;
export const isConductorChargeRenderLoop=key=>typeof key==='string'&&key.startsWith(PREFIX);

/** Discard only these new display loops on discontinuities. Other hit effects keep their policy. */
export function conductorChargeFrameState(scene,frame,previous){
  const generation=frame?.generation??scene?.generation;
  const valid=frame?.complete===true&&frame.preview!==true&&Number.isSafeInteger(frame.tick)&&
    Number.isFinite(frame.timeMs)&&frame.timeMs>=0&&knownGeneration(generation);
  const same=valid&&previous?.generation===generation;
  const continuous=same&&frame.tick===previous.tick+1&&frame.timeMs>=previous.timeMs&&frame.timeMs-previous.timeMs<=1000;
  const rewound=same&&(frame.tick<=previous.tick||frame.timeMs<previous.timeMs);
  return {select:valid&&!rewound,reset:!continuous,state:valid?{generation,tick:frame.tick,timeMs:frame.timeMs}:null};
}

/** Missing/contradictory state stops this temporary display choice on the same frame.
 * The received object, native skill ID, candidates and flag_20 are never written. */
export function conductorChargeRenderPlan(scene,frame,object){
  const state=object?.renderState,defaultAppearance=scene?.defaultAppearance===true||scene?.assets?.defaultAppearance===true;
  if(scene?.assetVersion!=='70.820.1'||!defaultAppearance||
      object?.kind!=='character'||object.resourceId!==CHUCK||object.heroForm||object.shadowClone||!(object.health>0)||object.bodyComplete===false||
      state?.characterType!==0||state.flag_240!==true||state.field_250!==17||state.field_254!==2||
      typeof state.flag_346!=='boolean'||!Number.isSafeInteger(object.objectId)||
      !Number.isInteger(object.playerIndex)||object.playerIndex<0||!Number.isInteger(object.teamIndex)||object.teamIndex<0||
      !Number.isInteger(object.moveAngle)||!['x','y','z'].every(k=>Number.isInteger(object.position?.[k])))return null;
  if(!conductorChargeFrameState(scene,frame,null).select)return null;
  const skills=state.skills,skill=Array.isArray(skills)?skills[1]:null;
  if(!skill||skill.skillDataId!==undefined&&skill.skillDataId!==null||skill.flag_20===true||
      skill.reference_08?.id!==CHARGE||!Array.isArray(skill.skillDataCandidates))return null;
  const candidates=[...new Set(skill.skillDataCandidates)];
  if(candidates.length!==2||!candidates.includes(SPAWN)||!candidates.includes(CHARGE))return null;
  // These exact rows have BehaviorType=Charge / EquipType=ulti / ChargeType=Conductor.
  // Do not generalize reference_08 into a current-pointer selector for other skills.
  const names=skillEffects(CHARGE,CHUCK,state.flag_346);
  if(!names?.charge||names.equip!==2)return null;
  const expected=state.flag_346?['chuck_def_oc_ulti_use','fang_def_ulti_cover_overcharged']
    :['chuck_def_ulti_use','fang_def_ulti_cover'];
  if(names.loop!==expected[0]||names.loop2!==expected[1])return null;
  const context=frame.projectileOwnerContext??frame.projectileContext,override=context?.playerTeamOverrides?.[object.playerIndex];
  if(context?.teamPolicy!=='native-non-br'||!Number.isInteger(context.viewTeam)||!Number.isInteger(override))return {reason:'conductor-charge-team-context-unavailable',requests:[]};
  const team=override===-1?object.teamIndex:override;
  if(team<0)return {reason:'conductor-charge-team-context-unavailable',requests:[]};
  const renderSelection={
    kind:'observed-conductor-charge',renderSkillId:CHARGE,skillSlot:1,
    receivedReferenceSkillId:CHARGE,skillCandidateIds:[...candidates],
    nativeCurrentResolved:false,displaySkinId:DEFAULT_SKIN,
    basis:'received-charge-conductor-ulti-and-reference-in-candidates',
    generation:frame.generation??scene.generation,observedTick:frame.tick,
  };
  return {selection:renderSelection,requests:expected.map((name,index)=>({
    name,blue:team===context.viewTeam,role:'character-state-loop',
    loopKey:PREFIX+object.playerIndex+':'+object.teamIndex+':'+(index+1),
    sourceId:CHUCK,visualId:CHUCK,removeNow:true,forceFollow:true,
    angle:object.moveAngle,definitionLoop:true,renderSelection,
  }))};
}
