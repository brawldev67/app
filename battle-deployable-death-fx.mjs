import {NPC_DEFAULT_DEATH_EFFECTS,NPC_CHARACTER_DEATH_EFFECTS,NPC_SKIN_DEATH_EFFECTS} from './battle-npc-death-sources.mjs';

// Original 70.757/70.820.1 CharacterData -> default Skins -> SkinConf.
// The skin's nonempty DeathEffect takes precedence over the character column.
const sources=new Map([
  [16000410,{skinId:29001730,effectName:'bo_def_gadget1_death',characterName:'TrickshotDudeGadgetSkillContainer'}],
  [16000411,{skinId:29001730,effectName:'bo_def_gadget1_death',characterName:'TrickshotDudeGadgetSkillContainerBuddy'}],
  [16000468,{skinId:29001885,effectName:'chester_def_gadget1_death',characterName:'JesterBox'}],
  [16000469,{skinId:29001885,effectName:'chester_def_gadget1_death',characterName:'JesterBoxBuddy'}],
]);

// Every other summoned minion/building (turrets, pets, Tara's shadows, Mr. P's porters...): the skin's
// SkinConf DeathEffect, else the CharacterData DeathEffect (battle-npc-death-sources.mjs). Added 2026-11-28
// after "summon deaths have no effect"; the source rule is the one above, the angle fallback is provisional.
// With the default appearance the summon is drawn with its character's DefaultSkin, so that skin's effect is used.
// Larry & Lawrie's pet (TwinsPet / TwinsPetHyper, Type Minion_Twin) arrives as character type 23 with the same
// death state (+2c8 angle present); its DeathEffect is death_barkeep. Added 2026-12-03 after "the pet has no death effect".
const SUMMON_DEATH_TYPES=new Set([3,4,23]);
function minionDeathSource(object,scene) {
  const type=object?.renderState?.characterType;
  if(!SUMMON_DEATH_TYPES.has(type)||object.deathState?.characterType!==type)return null;
  const characterName='minion '+object.resourceId;
  if(scene?.defaultAppearance===true||scene?.assets?.defaultAppearance===true){
    const source=NPC_DEFAULT_DEATH_EFFECTS.get(object.resourceId);
    return source?{skinId:object.skinOverride?.id,effectName:source.effectName,characterName,characterType:type}:null;
  }
  const skinId=object.skinOverride?.id;
  const effectName=NPC_SKIN_DEATH_EFFECTS.get(skinId)??NPC_CHARACTER_DEATH_EFFECTS.get(object.resourceId);
  return effectName?{skinId,effectName,characterName,characterType:type}:null;
}

export function deployableDeathSource(object,scene,frame) {
  const exact=sources.get(object?.resourceId),state=object?.deathState;
  // The exact rows are the default skins: with the default appearance they apply whatever skin the wire names.
  const defaultLook=scene?.defaultAppearance===true||scene?.assets?.defaultAppearance===true;
  const source=exact&&(defaultLook||exact.skinId===object?.skinOverride?.id)?exact:minionDeathSource(object,scene);
  if(!source||scene?.nativeVersion!=='70.757'||scene.assetVersion!=='70.820.1'||
    scene.observerContext?.ownPlayerIndex!==-1||
    frame?.complete!==true||frame.preview===true||frame.generation!==scene.generation||
    object.kind!=='character'||object.bodyComplete===false||!SUMMON_DEATH_TYPES.has(object.renderState?.characterType)||state?.characterType!==object.renderState.characterType||
    !Number.isInteger(object.objectId)||!Number.isInteger(object.health)||
    !Number.isInteger(object.playerIndex)||object.playerIndex<0||!Number.isInteger(object.teamIndex)||object.teamIndex<0||
    ![object.position?.x,object.position?.y,object.position?.z].every(Number.isInteger))return null;
  return source;
}

export function deployableDeathSelection(object,scene,frame,{effectsEnabled=true}={}) {
  const source=deployableDeathSource(object,scene,frame);
  if(!source)return {unavailable:'exact-deployable-death-source-unavailable'};
  const state=object.deathState,ownTeam=scene.observerContext.loadingOwnPlayerTeam;
  // Spectator Character constructor f9f1b8 -> f9f558 clears +380 at f9f6c4.
  // The type-4 decoder never executes the hero-only tag 0x8a write at fa01d4.
  // Keep the input unchanged; reject contradictory/invalid explicit state.
  if(Object.hasOwn(state,'flag_380')&&state.flag_380!==false)
    return {unavailable:'deployable-special-death-state-unavailable'};
  if(object.health>0)return {unavailable:'deployable-death-angle-unavailable'};
  // Minions usually arrive without +2c8 (hasField_2c8 false): the field keeps its default 0 (provisional).
  const angle=state.hasField_2c8===true?state.field_2c8:0;
  if(!Number.isInteger(angle)||angle<0||angle>511)return {unavailable:'deployable-death-angle-unavailable'};
  // Preserve the existing death planner's context priority. A missing override
  // is not an implicit -1: this new branch requires an observed team decision.
  const context=frame.projectileContext??frame.projectileOwnerContext;
  const override=context?.playerTeamOverrides?.[object.playerIndex];
  if(context?.teamPolicy!=='native-non-br'||!Number.isInteger(ownTeam)||ownTeam<0||
    !Number.isInteger(context.viewTeam)||context.viewTeam!==ownTeam||!Number.isInteger(override)||override < -1)
    return {unavailable:'deployable-death-team-context-unavailable'};
  const team=override===-1?object.teamIndex:override;
  // Both overcharged DeathEffect/DeathAreaEffect columns are empty for these
  // four sources; +346/+348 therefore cannot change this source selection.
  return {ownTeam,deathLatchAfter:true,sourceSkinId:source.skinId,killerSkinId:null,
    deathVoice:null,overchargeSourceInvariant:true,overchargeStateKnown:typeof state.flag_346==='boolean',
    deployableSource:source.characterName,flag380Source:'native-type4-spectator-constructor-and-codec-invariant',
    factoryRequests:effectsEnabled?[{effectName:source.effectName,enemy:team!==ownTeam,initialAngleDegrees:angle}]:[]};
}

export function deployableDeathEffects(scene,frames=[]) {
  const names=new Set();
  // Preload the two source closures with the scene, before any HP edge can
  // arrive during realtime's bounded asset wait.
  if(scene?.nativeVersion==='70.757'&&scene.assetVersion==='70.820.1'&&scene.observerContext?.ownPlayerIndex===-1){
    if(scene.roster?.some(row=>row.brawlerId===16000063))names.add('chester_def_gadget1_death');
    if(scene.roster?.some(row=>row.brawlerId===16000004))names.add('bo_def_gadget1_death');
  }
  for(const frame of frames)for(const object of frame.objects??[]){
    const source=deployableDeathSource(object,scene,frame);
    if(source)names.add(source.effectName);
  }
  return [...names];
}


// Original main-emitter rows, including the enemy version, use Stretch(1,.85).
// 71d12c..71d534 multiplies each axis by source particle scale; the existing
// nativeParticleLocalMatrix already implements that branch. Keep this opt-in
// tied to the exact deployable event and source, not arbitrary emitter values.
export function deployableDeathParticleStretch(event,emitter,data,assetVersion) {
  const source=sources.get(event?.resourceId),r=data?.render;
  if(assetVersion!=='70.820.1'||event?.eventKind!=='character-death'||
    // The event keeps the wire skin; with the default appearance it can differ from the default-skin source.
    source?.effectName!=='chester_def_gadget1_death'||
    event.provenance?.deployableSource!==source.characterName||typeof event.blue!=='boolean'||
    event.sourceEffectName!==source.effectName)return null;
  const suffix=event.blue?'':'_red',name=source.effectName+suffix;
  if(event.effectName!==name||event.selectedSourceEffectName!==name||emitter!==name||
    r?.billboardAlign!==0||r.billboardInheritScale!==false||r.orientToDirection!==false||
    r.tailLength!==0||r.tailLengthJitter!==0||r.globalScale!==1||r.scale!==Math.fround(.9)||r.scaleJitter!==0||
    JSON.stringify(r.stretch)!==JSON.stringify([1,Math.fround(.85)])||
    data.movieclip?.length!==1||data.movieclip[0].swf!=='sc/effects_brawler_chester.sc'||
    data.movieclip[0].name!=='chester_def_gadget1_spawn'+suffix)return null;
  return [1,Math.fround(.85)];
}
