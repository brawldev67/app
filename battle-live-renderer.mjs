import {animationReferenceObservation,continuousAnimationReference} from './scene-animation-reference.mjs';
import {BattleMaterials} from './battle-materials.mjs';
import {BattleTerrain} from './battle-terrain.mjs';

import {CrabAnimationPowerLevels,observedGadgetBinding,observedGadgetMain,selectLocomotionAnimation} from './battle-animation.mjs';
import {advanceGadgetRecoil} from './battle-gadget-recoil.mjs';
import {advanceFrogWizardForm,spectatorWeaponForAnimation} from './battle-animation-variants.mjs';
import {advanceObservedPrimaryRecoil} from './battle-katana-animation.mjs';
import {advanceTrackerStance} from './battle-tracker-stance.mjs';
import {advanceMortisMissingMain} from './scene-mortis-animation.mjs';
import {advanceLeaperAnimationClock,leaperClockPayload,leaperObservedHyperLatch} from './scene-leaper-animation.mjs';
import {advanceSpecialPrimaryClock,specialPrimaryClockPayload} from './scene-special-primary-animation.mjs';
import {advanceCommonSuperClock,commonSuperClockPayload} from './scene-common-super-animation.mjs';
import {advanceOrdinaryPrimaryAnimation,ordinaryPrimaryAnimationPayload} from './scene-ordinary-primary-animation.mjs';
import {advanceMainAttackFade} from './battle-main-attack-fade.mjs';
import {advanceGenericRecoil} from './battle-generic-recoil.mjs';
import {advanceEquivalentPrimaryAnimation,equivalentPrimaryAnimationPayload} from './scene-equivalent-primary-animation.mjs';
import {advanceSourcePrimaryRecoil,sourcePrimaryRecoilPayload} from './scene-observed-primary-recoil.mjs';
import {advanceChesterUltimateRecoil,chesterUltimateRecoilPayload} from './scene-chester-ultimate-recoil.mjs';
import {advanceMortisGadgetRecoil,mortisGadgetRecoilPayload} from './scene-mortis-gadget-recoil.mjs';
import {advanceAngeloHeldAttack,angeloHeldAttackPayload} from './scene-angelo-held-attack.mjs';
import {advanceSurgeStageVisibility,surgeStageVisibilityPayload} from './scene-surge-stage-visibility.mjs';
import {prepareSkillAnimationManifest,advanceObservedSkillWeapon,skillAnimationElapsed} from './battle-skill-animation.mjs';
import {retainedNativeFloorState} from './battle-floor-indicators.mjs';
import {LiveNativeAnimationState} from './battle-live-animation.mjs';
import {BattleLiveProjectiles} from './battle-live-projectiles.mjs';
import {BattleLiveAreaEffects} from './battle-live-area-effects.mjs';
import {LaserBallMotionHistory} from './battle-ball-carryable.mjs';
import {BattleBallEffects} from './battle-ball-effects.mjs';
import {BattlePoisonFog} from './battle-poison-fog.mjs';
import {BattleCharacterLoopedFx} from './battle-character-looped-fx.mjs';
import {LiveCharacterOrientation} from './battle-live-orientation.mjs';
import {BattleLiveDeathEffects} from './battle-live-death-effects.mjs';
import {BattleLiveShellyDash} from './battle-live-shelly-dash.mjs';
import {BattleLiveCharacterFx} from './battle-live-character-fx.mjs';
import {BattleLiveItems} from './battle-live-items.mjs';
import {BattleLiveSprays} from './battle-live-sprays.mjs';
import {BattleLiveNpcs} from './battle-live-npcs.mjs';
import {BattleLiveCharacterSprites} from './battle-live-character-sprites.mjs';
import {LiveHeroForms} from './battle-live-hero-forms.mjs';
import {InitialItemModelPoses} from './battle-initial-item-poses.mjs';
import {defaultNpcAppearanceCatalog,defaultNpcAppearanceFrame,NPC_DEFAULT_APPEARANCE_BASIS} from './battle-live-npc-appearance.mjs';
import {liveTileStateAvailable} from './battle-live-source.mjs';

const identity=o=>`${o.playerIndex}:${o.objectId}:${o.resourceId}:${o.skinOverride?.id??'unknown'}`;
const clone=value=>structuredClone(value);
const materials=node=>Array.isArray(node.material)?node.material:node.material?[node.material]:[];
const unavailable=reason=>({role:null,reason});
function baseURL(value){if(typeof value!=='string'||!value)throw Error('Live assets.baseURL is required');
  const url=new URL(value,globalThis.location?.href??'http://localhost/');if(!url.pathname.endsWith('/'))url.pathname+='/';return url.href;}
async function readManifest(value,base,signal){
  if(value&&typeof value==='object')return clone(value);
  if(typeof value!=='string')throw Error('Live asset manifest or manifest URL is required');
  const response=await fetch(new URL(value,base),{signal});if(!response.ok)throw Error('Live manifest HTTP '+response.status);return response.json();
}
async function readSceneAsset(asset,type,version,signal){
  if(!asset)return null;
  const base=baseURL(asset.baseURL),manifest=await readManifest(asset.manifest,base,signal);
  if(manifest.assetVersion!==version)throw Error(`Live ${type} asset version differs`);
  return {base,manifest};
}
async function finishPreparation(tasks){
  try{return await Promise.all(tasks);}
  catch(error){await Promise.allSettled(tasks);throw error;}
}
function clearModels(r){
  const values=new Set(r.ownedTextures),visit=root=>{if(!root)return;root.removeFromParent();root.traverse(node=>{
    if(node.geometry)values.add(node.geometry);if(node.skeleton)values.add(node.skeleton);
    for(const material of materials(node)){values.add(material);if(material.map)values.add(material.map);
      for(const u of Object.values(material.uniforms??{}))if(u.value?.isTexture)values.add(u.value);}
  });};
  for(const actor of r.actors.values())for(const root of [actor.group,actor.ring,actor.healthBar])visit(root);
  for(const marker of r.objectMarkers.values())visit(marker.root);
  for(const model of r.objectModels.values())visit(model.root);
  for(const source of r.sources){source.mixer.stopAllAction();source.mixer.uncacheRoot(source.root);visit(source.root);}
  for(const value of values)value.dispose();r.actors.clear();r.objectMarkers.clear();r.objectModels.clear();r.sources.clear();r.resourceTasks.clear();r.ownedTextures.clear();
}

// Same source selector as offline playback, with per-lifetime state retained
// across batches. It never replays the growing frame list to reconstruct phase.
class LiveClipState{
  constructor(scene,manifest){this.forms=new LiveHeroForms(scene,manifest);this.roster=this.forms.players;this.manifest=manifest;this.previous=new Map();
    this.mortisGeneration=scene.generation??scene.source?.generation;
    this.previousFrame=null;this.referenceFrameIndex=0;
    this.powerLevels=new CrabAnimationPowerLevels(scene,manifest);
    this.spectator=scene.observerContext?.ownPlayerIndex===-1;
    this.diagnostics={roles:{},unavailable:{},phase:'observed transition reference; original device phase unavailable'};}
  append(frame){
    const referenceFrameIndex=this.referenceFrameIndex++;
    this.powerLevels.append(frame);
    const current=new Map(),objects=frame.objects.map(object=>{
      object=this.forms.normalize(object);
      const row=this.roster.get(object.playerIndex),skinId=object.heroForm||object.shadowClone?object.skinOverride.id:row?.skinId;
      const model=row&&this.manifest.models[String(skinId)];
      if(object.kind!=='character'||object.resourceId!==model?.brawlerId)return object;
      if(object.skinOverride?.id!==skinId)throw Error(`Live actor skin differs from prepared roster: ${object.objectId}`);
      // The read-only spectator's effective weapon also drives the muzzle and its action sound.
      if(this.spectator)object=spectatorWeaponForAnimation(object,model,this.manifest.animationSkills);
      const animationReference=animationReferenceObservation(frame,object,frame.generation??frame.source?.generation??this.mortisGeneration,referenceFrameIndex);
      const key=identity(object),prior=this.previous.get(key),previous=prior?.tick===frame.tick-1&&frame.complete!==false&&this.powerLevels.continuous(object)&&continuousAnimationReference(prior?.animationReference,animationReference)?prior:null;
      const raw=object.renderState,hyperLatch=leaperObservedHyperLatch({frame,object,model,previous,
        assetVersion:this.manifest.assetVersion,generation:frame.generation??frame.source?.generation??this.mortisGeneration});
      const frozen=object.statusEffectState?.stasis===true&&object.statusEffectState.stasisUpdateAnimation===false;
      const frogForm=advanceFrogWizardForm(object,previous?.frogForm,frame.timeMs);
      const trackerStance=advanceTrackerStance(object,model,previous?.trackerStance,frame.timeMs);
      const skillWeapon=advanceObservedSkillWeapon({frame,previousFrame:this.previousFrame,object,previous:previous?.skillWeapon,spectator:this.spectator});
      const observed={...object,renderState:raw?{...raw,flag_347:hyperLatch}:raw,...(frogForm?{frogWizardFormClock:frogForm}:{}),...(trackerStance?{trackerStanceClock:trackerStance}:{}),...(skillWeapon?{skillAnimationWeaponEvidence:skillWeapon}:{})};
      const gadget=observedGadgetBinding(frame,object,row,model,this.spectator);
      const gadgetMain=observedGadgetMain(gadget,model);
      let selection=frozen?(previous?{...previous.selection,reason:'native-stasis-keeps-prior-pose'}:unavailable('stasis-no-prior-pose'))
        :this.powerLevels.select(observed,model,this.manifest.animationSkills,gadgetMain);
      // A transform-stage attack keeps its stage for the rest of the same main 8 (暫定: c07f38 defers the
      // stage update while a TransformAnim exists; Alli's field_39c drops 2->0 mid-jump).
      if(selection.role==='attack'&&previous?.tick===frame.tick-1&&previous.selection?.role?.startsWith('attackTransform')
          &&previous.role===previous.selection.role&&(selection.nativeMainId??selection.nativeId)===8)
        selection={...selection,role:previous.selection.role,transformIndex:previous.selection.transformIndex,
          sourceVariantIndex:previous.selection.sourceVariantIndex,transformStageLatched:true};
      const mortisMain5=advanceMortisMissingMain({frame,object:observed,model,selection,previous:previous?.mortisMain5,
        assetVersion:this.manifest.assetVersion,generation:frame.generation??frame.source?.generation??this.mortisGeneration});
      const leaperClock=advanceLeaperAnimationClock({frame,object:observed,model,selection,previous:previous?.leaperClock,
        assetVersion:this.manifest.assetVersion,generation:frame.generation??frame.source?.generation??this.mortisGeneration});
      if(selection.leaperNativeMain&&!leaperClock?.active)selection=unavailable('native-Leaper-clock-context-unobserved');
      const specialPrimaryClock=advanceSpecialPrimaryClock({frame,object:observed,model,selection,previous:previous?.specialPrimaryClock,
        assetVersion:this.manifest.assetVersion,generation:frame.generation??frame.source?.generation??this.mortisGeneration});
      if(selection.specialPrimarySource&&!specialPrimaryClock?.active)selection=unavailable('special-primary-observation-unavailable');
      const commonSuperClock=advanceCommonSuperClock({frame,object:observed,model,selection,previous:previous?.commonSuperClock,
        assetVersion:this.manifest.assetVersion,generation:frame.generation??frame.source?.generation??this.mortisGeneration});
      if(selection.commonSuperSource&&!commonSuperClock?.active)selection=unavailable('common-super-observation-unavailable');
      const sourceRecoil=advanceSourcePrimaryRecoil({frame,object:observed,model,previous:previous?.sourceRecoil,
        assetVersion:this.manifest.assetVersion,generation:frame.generation??frame.source?.generation??this.mortisGeneration,
        spectator:this.spectator,skillData:this.manifest.animationSkills,gadgetMain});
      const sourceRecoilPayload=sourcePrimaryRecoilPayload(sourceRecoil);
      const ordinaryPrimary=advanceOrdinaryPrimaryAnimation({frame,object:observed,model,selection,previous:previous?.ordinaryPrimary,
        assetVersion:this.manifest.assetVersion,generation:frame.generation??frame.source?.generation??this.mortisGeneration,spectator:this.spectator,skillData:this.manifest.animationSkills,gadgetMain});
      const ordinaryPrimaryPayload=ordinaryPrimaryAnimationPayload(ordinaryPrimary);
      const equivalentPrimary=advanceEquivalentPrimaryAnimation({frame,object:observed,model,selection,previous:previous?.equivalentPrimary,
        assetVersion:this.manifest.assetVersion,generation:frame.generation??frame.source?.generation??this.mortisGeneration,spectator:this.spectator,skillData:this.manifest.animationSkills,gadgetMain});
      const equivalentPrimaryPayload=equivalentPrimaryAnimationPayload(equivalentPrimary);
      const sourceSecondary=advanceChesterUltimateRecoil({frame,object:observed,model,primaryBefore:previous?.sourceRecoil,primaryAfter:sourceRecoil,
        previous:previous?.sourceSecondary,assetVersion:this.manifest.assetVersion,skillData:this.manifest.animationSkills,gadgetMain});
      const sourceSecondaryPayload=chesterUltimateRecoilPayload(sourceSecondary);
      const mortisGadget=advanceMortisGadgetRecoil({frame,object:observed,model,previous:previous?.mortisGadget,assetVersion:this.manifest.assetVersion,
        generation:frame.generation??frame.source?.generation??this.mortisGeneration,spectator:this.spectator,skillData:this.manifest.animationSkills,gadgetMain,mortisMain5});
      const mortisGadgetPayload=mortisGadgetRecoilPayload(mortisGadget);
      const angeloHeld=advanceAngeloHeldAttack({frame,object:observed,model,selection,previous:previous?.angeloHeld,
        assetVersion:this.manifest.assetVersion,animationReference,gadgetMain});
      const angeloHeldPayload=angeloHeldAttackPayload(angeloHeld);
      const surgeVisibility=advanceSurgeStageVisibility({frame,object:observed,model,previous:previous?.surgeVisibility,
        assetVersion:this.manifest.assetVersion,generation:frame.generation??frame.source?.generation??this.mortisGeneration});
      const recoil=advanceObservedPrimaryRecoil(object,model,selection,previous?.recoil,frame.timeMs,this.spectator,frame.complete!==false&&!frame.preview);
      const gadgetRecoil=advanceGadgetRecoil(object,model,gadget,previous?.gadgetRecoil,frame,frozen);
      const keepFrozenRole=frozen&&previous&&!(previous.mortisMain5?.active&&!mortisMain5)&&
        !(previous.selection?.leaperNativeMain&&!leaperClock)&&!(previous.selection?.specialPrimarySource&&!specialPrimaryClock?.active)&&!(previous.selection?.commonSuperSource&&!commonSuperClock?.active);
      let role=mortisMain5?.active?mortisMain5.displayRole:keepFrozenRole?previous.role:commonSuperClock?.active?selection.sourceRole:specialPrimaryClock?.active?selection.sourceRole:angeloHeld?.active?'attack':selection.role&&model.clips[selection.role]?selection.role:null;
      const keepBase=selection.missingNativeLayer===true&&previous?.role&&model.clips[previous.role];
      if(keepBase)role=previous.role;
      // Missing native context still permits the exact source Idle/Walk clip as
      // an explicitly labelled presentation reference, never another skin.
      const basicReference=!role&&!frozen;
      let base;
      if(basicReference){
        base=selectLocomotionAnimation(observed,model,this.manifest.animationSkills);
        role=base.role&&model.clips[base.role]?base.role:model.clips.idle?'idle':null;
      }
      // A source clip drawn through a verified clock (e.g. Surge's idle/walk/super) is shown; count it apart from the unavailable poses.
      const sourceShown=Boolean(role)&&(commonSuperClock?.active||specialPrimaryClock?.active)&&(selection.commonSuperSource||selection.specialPrimarySource);
      if(!selection.role&&sourceShown)this.diagnostics.sourceReference=Object.assign(this.diagnostics.sourceReference??{},{[selection.reason]:(this.diagnostics.sourceReference?.[selection.reason]??0)+1});
      else if(!selection.role)this.diagnostics.unavailable[selection.reason]=(this.diagnostics.unavailable[selection.reason]??0)+1;
      if(role)this.diagnostics.roles[role]=(this.diagnostics.roles[role]??0)+1;
      const same=keepBase?true:selection.nativeChargeBranch?previous?.role===role&&(previous?.selection.nativeMainId??previous?.selection.nativeId)===selection.nativeId:
        previous?.role===role&&JSON.stringify(previous?.selection.effectiveSkillIds)===JSON.stringify(selection.effectiveSkillIds);
      const delta=previous?(previous.frozen?0:Math.max(0,frame.timeMs-previous.timeMs)/1000):0;
      const elapsed=angeloHeld?.active?angeloHeld.elapsedSeconds:selection.commonSuperSource?(commonSuperClock?.active?commonSuperClock.elapsedSeconds:0):selection.specialPrimarySource?(specialPrimaryClock?.active?specialPrimaryClock.elapsedSeconds:0):selection.leaperNativeMain?(leaperClock?.active?leaperClock.elapsedSeconds:0):
        skillAnimationElapsed(selection,previous,frame,frozen) ?? (same?previous.elapsed+delta:selection.nativeChargeBranch?selection.startCatchupMs/1000:0);
      const walking=frozen&&previous?previous.walking:object.isMoving===true&&!raw?.flag_240&&!raw?.flag_241&&
        !(selection.leaperNativeMain&&selection.nextWalkModel1e1===false);
      const walkElapsed=walking&&previous?.walking?previous.walkElapsed+delta:0,idleElapsed=(previous?.idleElapsed??0)+delta;
      const displayElapsed=role==='walk'&&(specialPrimaryClock?.continueWalk||commonSuperClock?.continueWalk||ordinaryPrimary?.mainKnown||equivalentPrimary?.mainKnown)?walkElapsed:elapsed;
      // Hold-aim weapons (Hank, Angelo, Nori...): while the hold counter (field_394) runs, the received attack
      // angle equals the move angle; the aim is the hold angle field_b8 (the build-up effect turns to it). The
      // model faces it while holding and through the release attack that follows (AttackFacing FullAttackDirection).
      // field_b8 is a view angle (logic angle + 90, not wrapped: 360..393 seen): Hank's release area effect lies
      // at field_b8 - 90 from him (save a009e141 r1: 237 -> 147, 142 -> 51, 259 -> 172).
      // Hank (16000069) faced the opposite way with b8 - 90 (user 11/29: "180度反対"; Angelo is right), so his
      // model takes b8 + 90.
      const holdOffset=object.resourceId===16000069?90:-90;
      const holdAngle=Number.isInteger(raw?.field_394)&&raw.field_394>=1&&Number.isInteger(raw?.field_b8)?((raw.field_b8+holdOffset)%360+360)%360:null;
      const holdAim=holdAngle!==null?{heading:holdAngle*Math.PI/180,timeMs:frame.timeMs}:previous?.holdAim??null;
      const holdHeading=holdAngle!==null||holdAim&&frame.timeMs-holdAim.timeMs<=400&&/^(attack|recoil)/.test(role??'')?holdAim.heading:null;
      const heading=frozen&&previous?previous.heading:holdHeading??object.moveHeadingRadians??object.headingRadians;
      const mainFade=advanceMainAttackFade({model,selection,role,frozen,previous:previous?.mainFade,timeMs:frame.timeMs});
      // Heroes without a source-bound recoil module get the generic per-shot recoil layers.
      const genericRecoil=!sourceRecoil&&!ordinaryPrimary&&!equivalentPrimary&&!sourceSecondary&&!mortisGadget&&!angeloHeld&&!recoil
        ?advanceGenericRecoil({frame,object:observed,model,previous:previous?.genericRecoil,spectator:this.spectator}):null;
      current.set(key,{animationReference,tick:frame.tick,role,selection,elapsed:displayElapsed,timeMs:frame.timeMs,hyperLatch,frozen,heading,holdAim,walking,walkElapsed,idleElapsed,
        ...(mainFade?{mainFade}:{}),...(genericRecoil?{genericRecoil}:{}),
        ...(mortisMain5?{mortisMain5}:{}),...(leaperClock?{leaperClock}:{}),...(specialPrimaryClock?{specialPrimaryClock}:{}),...(commonSuperClock?{commonSuperClock}:{}),...(sourceRecoil?{sourceRecoil}:{}),...(ordinaryPrimary?{ordinaryPrimary}:{}),...(equivalentPrimary?{equivalentPrimary}:{}),...(sourceSecondary?{sourceSecondary}:{}),...(angeloHeld?{angeloHeld}:{}),...(mortisGadget?{mortisGadget}:{}),...(surgeVisibility?{surgeVisibility}:{}),
        ...(selection.skillSkinAnimation?{generation:frame.generation??frame.source?.generation}:{}),...(skillWeapon?{skillWeapon}:{}),
        ...(frogForm?{frogForm}:{}),...(trackerStance?{trackerStance}:{}),...(recoil?{recoil}:{}),...(gadgetRecoil?{gadgetRecoil}:{})});
      return {...object,animationRole:role,animationElapsedSeconds:role?displayElapsed:undefined,animationClockFrozen:frozen,
        ...(mainFade?{mainAttackFade:mainFade}:{}),
        ...(genericRecoil&&Object.keys(genericRecoil.layers).length?{genericRecoil}:{}),
        ...(mortisMain5?.active?{mortisMissingMain:mortisMain5}:{}),...(leaperClock?.active?{leaperMainClock:leaperClockPayload(leaperClock)}:{}),
        ...(specialPrimaryClock?.active?{specialPrimarySourceClock:specialPrimaryClockPayload(specialPrimaryClock)}:{}),
        ...(commonSuperClock?.active?{commonSuperSourceClock:commonSuperClockPayload(commonSuperClock)}:{}),
        ...(sourceRecoilPayload?{sourcePrimaryRecoil:sourceRecoilPayload}:{}),
        ...(ordinaryPrimaryPayload?{ordinaryPrimarySourceClock:ordinaryPrimaryPayload}:{}),
        ...(equivalentPrimaryPayload?{equivalentPrimarySourceClock:equivalentPrimaryPayload}:{}),
        ...(sourceSecondaryPayload?{sourceSecondaryRecoil:sourceSecondaryPayload}:{}),
        ...(angeloHeldPayload?{angeloHeldAttackSource:angeloHeldPayload}:{}),
        ...(mortisGadgetPayload?{sourceMortisGadgetRecoil:mortisGadgetPayload}:{}),
        ...(surgeVisibility||Object.hasOwn(object,'surgeSourceVisibility')?{surgeSourceVisibility:surgeStageVisibilityPayload(surgeVisibility)}:{}),
        ...(gadgetRecoil?.layer?{gadgetRecoil}:{}),
        ...(recoil?.mainActive||recoil?.mainLayer?{luchadorAttackLayer:recoil.mainLayer}:{}),
        ...(recoil&&Object.keys(recoil.layers).length?{[object.resourceId===16000107?'noriRecoil':'primaryVariantRecoil']:recoil.layers}:{}),
        ...(trackerStance?{trackerStanceClock:trackerStance}:{}),
        ...(frogForm?.layer?{frogWizardExit:{stage:frogForm.stage,pending:frogForm.pending,layer:frogForm.layer}}:{}),
        ...(role?{locomotionRole:walking?'walk':'idle',locomotionElapsedSeconds:walkElapsed,idleElapsedSeconds:idleElapsed,
          locomotionWeight:walking?1:0,locomotionWeightBasis:'observed-moving-full-weight-reference'}:{}),
        animationEvidence:{...selection,phase:'observed-transition-not-original-phase',nativeBlendingReproduced:false,
          ...(mortisMain5?.active?{mortisMain5Reference:true}:{}),
          ...(angeloHeldPayload?{basicSourceClipReference:true,nativeSelectorUnavailable:selection.reason,heldAttackSourceReference:true}:{}),
          ...(keepBase?{basePoseContinuation:'previous received clip; native requested layer has no source clip'}:{}),
          ...(basicReference?{basicSourceClipReference:true,nativeSelectorUnavailable:selection.reason,
            ...(base?.animationBaseRole?{animationBaseRole:base.animationBaseRole,sourceVariantIndex:base.sourceVariantIndex,
              locomotionNativeId:base.nativeId,...(base.pendingTransformNativeId?{pendingTransformNativeId:base.pendingTransformNativeId,pendingForm:base.pendingForm}:{})}:{})}:{})},
        ...(Number.isFinite(heading)?{headingRadians:heading,headingEvidence:'native-base-facing-without-turn-smoothing'}:{})};
    });
    // A partial snapshot cannot establish disappearance or continuous phase.
    this.previous=frame.complete===false?new Map():current;this.previousFrame=frame.complete===false?null:frame;return {...frame,objects};
  }
}

export class BattleLiveRenderer{
  constructor(renderer,{capacity=24000}={}){
    this.renderer=renderer;this.capacity=capacity;this.token=0;this.task=Promise.resolve();this.serial=Promise.resolve();this.disposed=false;
    this.diagnostics={status:'unprepared',generation:null,receivedFrames:0,appendedFrames:0,droppedFrames:0,originalPhaseRecovered:false,
      recordingSidecars:'disabled for live generations',completeNativePresentation:false};renderer.diagnostics.live=this.diagnostics;
  }
  prepare(scene){
    if(scene?.format!=='bsinfo-live-scene'||scene.version!==1||!Number.isInteger(scene.generation)||!Array.isArray(scene.roster))
      return Promise.reject(Error('bsinfo-live-scene version 1 is required'));
    const signature=JSON.stringify({mapId:scene.mapId,map:scene.map,gameMode:scene.gameMode,modeData:scene.modeData,roster:scene.roster,
      observerContext:scene.observerContext,introBypass:scene.introBypass,tileOriginalOpen:scene.tileOriginalOpen,nativeVersion:scene.nativeVersion,assetVersion:scene.assetVersion,assets:scene.assets});
    if(this.generation===scene.generation){if(this.signature!==signature)return Promise.reject(Error('Live scene changed inside one generation'));return this.task;}
    this.manifestReads?.abort();const controller=new AbortController();this.manifestReads=controller;
    this.generation=scene.generation;this.signature=signature;const token=++this.token;this.disposed=false;
    this.diagnostics.status='preparing';this.diagnostics.generation=scene.generation;
    this.task=Promise.allSettled([this.task,this.serial]).then(()=>this._prepare(clone(scene),token,controller.signal)).catch(error=>{
      if(token===this.token){this.diagnostics.status='error';this.diagnostics.error=error.message;}throw error;});return this.task;
  }
  _current(token){return !this.disposed&&!this.renderer.disposed&&token===this.token;}
  _check(token){if(!this._current(token))throw Error('Live scene preparation superseded');}
  async _prepare(scene,token,signal){
    this._check(token);const r=this.renderer,map=scene.map,assets=scene.assets;
    if(!map||map.id!==scene.mapId||!Number.isInteger(map.width)||!Number.isInteger(map.height)||map.width<1||map.height<1
      ||map.width>256||map.height>256||!Array.isArray(map.rows)||map.rows.length!==map.height
      ||map.rows.some(row=>typeof row!=='string'||Array.from(row).length!==map.width)||map.unitsPerTile!==300)
      throw Error('Live source map dimensions/rows/coordinate scale are missing');
    const base=baseURL(assets?.baseURL);
    const [sourceManifest,terrain,fx]=await finishPreparation([
      readManifest(assets?.manifest,base,signal),readSceneAsset(assets.terrain,'terrain',scene.assetVersion,signal),
      readSceneAsset(assets.fx,'effect',scene.assetVersion,signal)]);
    const manifest=prepareSkillAnimationManifest(sourceManifest);
    this._check(token);
    if(manifest.assetVersion!==scene.assetVersion)throw Error('Live model asset version differs from scene');
    const missing=[],players=new Set();
    for(const row of scene.roster){const model=manifest.models?.[row.skinId];
      if(!Number.isInteger(row.playerIndex)||players.has(row.playerIndex))throw Error('Live roster has invalid or duplicate player index');players.add(row.playerIndex);
      const idleAvailable=model?.clips?.idle||(model?.animationSelectionRequired===true&&model.clipVariants?.idle?.some(clip=>clip?.file));
      if(!model||model.brawlerId!==row.brawlerId||model.skinId!==row.skinId||!model.geo?.file||!idleAvailable)
        missing.push({playerIndex:row.playerIndex,brawlerId:row.brawlerId,skinId:row.skinId});
    }
    if(missing.length){this.diagnostics.missingModels=missing;throw Error('Live manifest does not cover exact roster models: '+JSON.stringify(missing));}
    // Release all recording-specific histories before a tick can coincide with
    // an old match. Exact reusable source artwork is prepared separately below.
    this.effects?.dispose();this.effects=null;this.projectilePlans?.dispose();this.projectilePlans=null;this.areaPlans?.dispose();this.areaPlans=null;
    this.orientation?.dispose();this.orientation=null;
    this.deathEffects?.dispose();this.deathEffects=null;
    this.shellyDash?.dispose();this.shellyDash=null;
    this.characterFx?.dispose();this.characterFx=null;
    this.items?.dispose();this.items=null;
    this.ballEffects?.dispose();this.ballEffects=null;
    this.poisonFog?.dispose();this.poisonFog=null;
    this.characterLoopedFx?.dispose();this.characterLoopedFx=null;
    this.liveNpcs?.dispose();this.liveNpcs=null;this.characterSprites?.dispose();this.characterSprites=null;
    for(const name of ['projectiles','areaEffects','compiledEffects','healingEffects','hyperchargeEffects','attackUpEffects','sprays','sprayEffects']){
      r[name]?.dispose();r[name]=null;r.diagnostics[name]={status:'live-incremental-not-connected',recordingSidecarUsed:false};}
    // Sprays need only the current frame's items (wire SprayData row), not a recording plan.
    r.sprays=new BattleLiveSprays(r.scene);r.diagnostics.sprays=r.sprays.diagnostics;
    r.boltAnimation=null;r.diagnostics.boltAnimation={status:'live-transform-not-connected'};
    const oldNpcs=r.npcs,oldAnimation=r.nativeAnimation,oldOrientation=r.characterOrientation,oldSurfaces=r.nativeSurfaces,oldShadows=r.nativeShadows;
    oldNpcs.dispose();oldOrientation.dispose();oldAnimation.dispose();r.terrain?.dispose();r.terrain=null;
    oldSurfaces.dispose();oldShadows.dispose();
    clearModels(r);
    // Saved rounds load effect assets in the background as live does (12/03): blocking frame intake on them
    // (projectile/character FX compile, 2.4-3.3 s in the first 8 s) let playback catch up with the received
    // frames and hitch each time a batch was let through. A first-seen effect may show a moment late.
    r.liveRealtime=true;r.manifest=manifest;r.assetBase=base;
    r.materials=new BattleMaterials(base,{yUpClipPlane:true});r.diagnostics.materials=r.materials.diagnostics;
    r.npcs=new oldNpcs.constructor(r.scene,manifest,{assetBase:base,copyPose:oldNpcs.copyPose,applyBossLayers:oldNpcs.applyBossLayers,presentationScale:()=>r.modelScale,enabled:oldNpcs.enabled});
    r.npcs.diagnostics.status='live-npc-controller-not-connected';r.diagnostics.npcs=r.npcs.diagnostics;
    r.nativeAnimation=new oldAnimation.constructor(manifest,{enabled:oldAnimation.enabled,superEnabled:oldAnimation.superEnabled,pushbackEnabled:oldAnimation.pushbackEnabled});
    r.diagnostics.nativeAnimation=r.nativeAnimation.diagnostics;
    r.characterOrientation=new oldOrientation.constructor(manifest,{enabled:oldOrientation.enabled,bones:oldOrientation.bones});
    r.characterOrientation.diagnostics.status='live-source-heading; native-turn-state-not-connected';r.diagnostics.characterOrientation=r.characterOrientation.diagnostics;
    r.nativeSurfaces=new oldSurfaces.constructor(r.renderer,r.scene,{enabled:oldSurfaces.enabled,maxSamples:oldSurfaces.maxSamples});r.diagnostics.nativeSurfaces=r.nativeSurfaces.diagnostics;
    r.nativeShadows=new oldShadows.constructor(r.renderer,{enabled:oldShadows.enabled});r.diagnostics.nativeShadows=r.nativeShadows.diagnostics;
    r.terrain=terrain?new BattleTerrain(r.scene,{manifest:terrain.manifest,assetBase:terrain.base,stencilBuffer:r.renderer.getContext().getContextAttributes().stencil===true}):null;
    r.diagnostics.terrain=r.terrain?.diagnostics??{status:'native-terrain-unavailable',referenceMapOnly:true};
    r.frame=null;r.terrainTask=Promise.resolve();r.setMap(map,scene.gameMode);
    r.viewTeamIndex=Number.isInteger(scene.observerContext?.loadingOwnPlayerTeam)&&scene.observerContext.loadingOwnPlayerTeam>=0?scene.observerContext.loadingOwnPlayerTeam:undefined;
    for(const floor of [r.floorUI,r.playerShadows])for(const entity of floor.entities.values())entity.root.visible=false;
    r.healthUI.beginFrame({frame:null,camera:r.camera,viewport:r.viewportSize,roster:scene.roster,viewTeamIndex:r.viewTeamIndex});r.healthUI.endFrame();
    this.clones?.dispose();this.clones=null;
    this.scene=scene;this.manifest=manifest;this.clips=new LiveClipState(scene,manifest);this.ticks=[];this.lastTick=null;this.lastTimeMs=null;
    this.initialItemModelPoses=new InitialItemModelPoses(scene);
    this.diagnostics.heroForms=this.clips.forms.diagnostics;
    this.npcAppearances=scene.defaultAppearance?defaultNpcAppearanceCatalog(manifest):null;
    this.activityPrevious=new Map();this.readyPrevious=new Map();
    const timeline={...scene,format:'bsinfo-normalized-battle',version:1,frames:[],durationMs:0,
      source:{format:'observation-live-v1',generation:scene.generation},tileOriginalOpen:scene.tileOriginalOpen};
    this.timeline=timeline;
    this.deathEffects=new BattleLiveDeathEffects(r,{capacity:this.capacity});
    // The effect families are independent; each mostly waits on its own manifest fetches,
    // so start them alongside the roster, terrain and HUD.
    this.projectilePlans=new BattleLiveProjectiles(r,{capacity:this.capacity});
    this.areaPlans=new BattleLiveAreaEffects(r,{capacity:this.capacity});
    this.ballMotion=scene.gameMode===5?new LaserBallMotionHistory():null;
    this.ballEffects=new BattleBallEffects(r,scene,this.capacity);
    this.poisonFog=new BattlePoisonFog(r,scene,this.capacity);
    this.characterLoopedFx=new BattleCharacterLoopedFx(r,scene,this.capacity);
    this.shellyDash=new BattleLiveShellyDash(r,{capacity:this.capacity});
    this.characterFx=new BattleLiveCharacterFx(r,{capacity:this.capacity});
    this.items=new BattleLiveItems(r,{capacity:this.capacity});
    this.liveNpcs=new BattleLiveNpcs(r.npcs,scene,manifest,{capacity:this.capacity});
    this.characterSprites=new BattleLiveCharacterSprites(r,scene);
    const isCurrent=()=>this._current(token);
    const rosterReady=r.prepareRoster(scene.roster,{deferObjects:true,onActorReady:r.onLiveActorReady,isCurrent});
    const animationReady=r.nativeAnimation.prepare(null).catch(error=>{
      if(!isCurrent())return;
      r.nativeAnimation.enabled=false;r.nativeAnimation.diagnostics.status='source-profile-unavailable';r.nativeAnimation.diagnostics.error=error.message;
    });
    const actorsAndOrientation=(async()=>{
      await finishPreparation([rosterReady,animationReady]);this._check(token);
      const layers=await LiveNativeAnimationState.create(r.nativeAnimation,manifest,scene);
      this._check(token);this.layers=layers;
      this.orientation=new LiveCharacterOrientation(r.characterOrientation,scene,manifest);
      await this.orientation.prepare(r.actors);this._check(token);
    })();
    // Drain all mutating branches on an error before the next generation can
    // replace their renderer state. Readiness still requires every branch.
    await finishPreparation([actorsAndOrientation,r.terrainTask,this.deathEffects.prepare(scene),
      r.healthUI.prepareLive(scene),r.floorUI.prepareTimeline(timeline),r.playerShadows.prepare(),
      r.nativeSurfaces.prepare(),r.nativeShadows.prepare(),
      fx?(async()=>{const {BattleLiveEffects}=await import('./battle-live-effects.mjs');this._check(token);
        this.effects=new BattleLiveEffects(r,{scene:{...scene,assetManifest:manifest},modelManifest:manifest,fxManifest:fx.manifest,assetBase:fx.base,capacity:this.capacity});
        await this.effects.prepare();})():null,
      this.projectilePlans.prepare(scene),this.areaPlans.prepare(scene),this.shellyDash.prepare(scene,manifest),
      this.characterFx.prepare(scene),this.items.prepare(scene),this.liveNpcs.prepare()]);
    this._check(token);r.floorUI.tileOriginalOpen=scene.tileOriginalOpen;
    r.floorUI.beginFrame();r.playerShadows.beginFrame();
    r.healthUI.beginFrame({frame:null,camera:r.camera,viewport:r.viewportSize,roster:scene.roster,viewTeamIndex:r.viewTeamIndex});r.healthUI.endFrame();
    if(scene.defaultAppearance&&scene.roster.some(row=>row.brawlerId===16000102)){
      const {LiveShadowClones}=await import('./battle-live-shadow-clones.mjs');this._check(token);
      this.clones=new LiveShadowClones(scene,manifest,this.liveNpcs.profile?.profile,this.capacity);
    }
    this.diagnostics.shadowClones=this.clones?.diagnostics??{status:'no-clone-owner'};
    Object.assign(this.diagnostics,{status:'ready',error:null,preparedPlayers:scene.roster.length,assetVersion:manifest.assetVersion,
      basicAnimation:this.clips.diagnostics,receivedFrames:0,appendedFrames:0,droppedFrames:0,
      positionHealthHeading:'current source frame',nativePackedSampling:'source clip and SHA matched; live transition reference clock',
      nativeLayerState:this.layers.diagnostics,nativeOrientation:this.orientation.diagnostics,
      effects:this.effects?.diagnostics??{status:'fx-assets-unavailable',recordingPlanUsed:false},
      damageEvents:r.healthUI.damageUI.diagnostics,tileState:scene.tileState});
    return this.diagnostics;
  }
  append(frames){
    if(!Array.isArray(frames))return Promise.reject(Error('Live frame batch must be an array'));
    const token=this.token,batch=frames.slice(),prepared=this.task;
    const operation=this.serial.catch(()=>{}).then(async()=>{await prepared;this._check(token);const result=[];
      for(const source of batch){this.diagnostics.receivedFrames++;
        if(source.generation!==this.generation){this.diagnostics.droppedFrames++;continue;}
        if(!Number.isInteger(source.tick)||!Number.isFinite(source.timeMs)||!Array.isArray(source.objects))throw Error('Invalid live frame');
        if(this.lastTick!==null&&source.tick<=this.lastTick){this.diagnostics.droppedFrames++;continue;}
        if(this.lastTimeMs!==null&&source.timeMs<this.lastTimeMs)throw Error('Live receive time moved backwards');
        const display=defaultNpcAppearanceFrame(source,this.scene,this.manifest,this.npcAppearances,this.liveNpcs.bindings);
        const frame=this.clips.append(this.clones?.bind(display)??display);
        this.initialItemModelPoses.append(frame);
        this.ballMotion?.append(frame);
        if(frame.defaultNpcAppearance){this.diagnostics.npcAppearance=frame.defaultNpcAppearance;
          this.renderer.npcs.diagnostics.identity=NPC_DEFAULT_APPEARANCE_BASIS;
          if(this.liveNpcs)this.liveNpcs.diagnostics.identity=NPC_DEFAULT_APPEARANCE_BASIS;}
        if(liveTileStateAvailable(frame)&&typeof this.scene.tileOriginalOpen==='string')frame.tileOriginalOpen=this.scene.tileOriginalOpen;
        this.layers.append(frame);this.orientation.append(frame);this._floor(frame);
        this.lastTick=frame.tick;this.lastTimeMs=frame.timeMs;this.ticks.push({tick:frame.tick,timeMs:frame.timeMs});
        if(this.ticks.length>this.capacity){const removed=this.ticks.splice(0,this.ticks.length-this.capacity);for(const row of removed)this.renderer.floorUI.frameTimes.delete(row.tick);this._pruneFloor(this.ticks[0].tick);this.layers.prune(removed,this.ticks[0].timeMs);this.orientation.prune(removed,this.ticks[0].timeMs);}
        this.diagnostics.appendedFrames++;this.diagnostics.lastTick=frame.tick;this.diagnostics.tileState=frame.tileState;result.push(frame);
      }
      const objectIds=new Set();
      for(const frame of result)for(const object of frame.objects){
        if(this.manifest.objects?.[object.resourceId]?.kind===object.kind&&!this.renderer.objectModels.has(object.resourceId))objectIds.add(object.resourceId);
      }
      // Wall time per stage (waits included), to find what holds frame intake back (diagnostics.appendStages).
      const stages=this.diagnostics.appendStages??={};let mark=performance.now();
      const stage=name=>{const now=performance.now();stages[name]=Math.round((stages[name]??0)+now-mark);mark=now;};
      stage('frames');
      if(objectIds.size)await this.renderer.prepareObjectModels(objectIds);this._check(token);stage('objectModels');
      if(result.length)await this.clips.forms.prepare(result,this.renderer,()=>!this.disposed&&this.token===token);this._check(token);stage('forms');
      if(result.length)await this.clones?.prepare(result,this.renderer,()=>!this.disposed&&this.token===token);this._check(token);stage('clones');
      if(this.effects&&result.length)await this.effects.append(result);this._check(token);stage('effects');
      if(this.projectilePlans&&result.length)await this.projectilePlans.append(result);this._check(token);stage('projectiles');
      if(this.areaPlans&&result.length)await this.areaPlans.append(result);this._check(token);stage('areas');
      if(this.deathEffects&&result.length)await this.deathEffects.append(result);this._check(token);stage('deaths');
      if(this.shellyDash&&result.length)await this.shellyDash.append(result);this._check(token);stage('shellyDash');
      if(this.characterFx&&result.length)await this.characterFx.append(result);this._check(token);stage('characterFx');
      if(this.items&&result.length)await this.items.append(result);this._check(token);stage('items');
      if(result.length)this.ballEffects?.append(result);
      if(result.length)this.poisonFog?.append(result);
      if(result.length)this.characterLoopedFx?.append(result);
      stage('sync');
      if(this.liveNpcs&&result.length)await this.liveNpcs.append(result);this._check(token);stage('npcs');
      if(this.characterSprites&&result.length)await this.characterSprites.append(result);this._check(token);stage('sprites');
      if(result.length)this.renderer.healthUI.appendLiveFrames(result,{minimumTick:this.ticks[0]?.tick,minimumTimeMs:this.ticks[0]?.timeMs});
      stage('health');
      return result;
    });this.serial=operation;return operation;
  }
  _floor(frame){
    const floor=this.renderer.floorUI,currentActivity=new Map(),currentReady=new Map();floor.frameTimes.set(frame.tick,frame.timeMs);
    if(frame.complete!==false)for(const object of frame.objects){
      if(object.kind!=='character'||!(object.health>0))continue;
      const key=identity(object);
      if(object.renderState?.flag_346===true){let interval=this.activityPrevious.get(key);if(interval?.lastTick!==frame.tick-1){interval={startTick:frame.tick,lastTick:frame.tick,startTimeMs:frame.timeMs};
        const list=floor.referenceActivity.get(key)??[];list.push(interval);floor.referenceActivity.set(key,list);}interval.lastTick=frame.tick;currentActivity.set(key,interval);}
      if(object.renderState?.characterType!==0)continue;
      const state=retainedNativeFloorState(object,frame,this.scene.roster,this.renderer.viewTeamIndex,this.scene.observerContext?.ownPlayerIndex);
      if(!state.inputs){floor.referenceReady.counts.inputMissing++;continue;}floor.referenceReady.counts.inputComplete++;
      for(const [name,visible]of Object.entries(state.indicators)){if(!visible)continue;const readyKey=key+':'+name;let interval=this.readyPrevious.get(readyKey);
        if(interval?.lastTick!==frame.tick-1){interval={objectId:object.objectId,playerIndex:object.playerIndex,child:name,startTick:frame.tick,lastTick:frame.tick,startTimeMs:frame.timeMs};
          const list=floor.referenceReady.intervals.get(readyKey)??[];list.push(interval);floor.referenceReady.intervals.set(readyKey,list);floor.referenceReady.counts.intervals++;}
        interval.lastTick=frame.tick;currentReady.set(readyKey,interval);}
    }
    this.activityPrevious=currentActivity;this.readyPrevious=currentReady;
  }
  _pruneFloor(firstTick){for(const map of [this.renderer.floorUI.referenceActivity,this.renderer.floorUI.referenceReady.intervals])for(const [key,rows]of map){
    const kept=rows.filter(row=>row.lastTick>=firstTick);if(kept.length)map.set(key,kept);else map.delete(key);}}
  dispose(){this.manifestReads?.abort();this.clones?.dispose();this.clones=null;this.characterSprites?.dispose();this.characterSprites=null;this.ballEffects?.dispose();this.ballEffects=null;this.poisonFog?.dispose();this.poisonFog=null;this.characterLoopedFx?.dispose();this.characterLoopedFx=null;this.disposed=true;this.token++;this.effects?.dispose();this.effects=null;this.projectilePlans?.dispose();this.projectilePlans=null;this.areaPlans?.dispose();this.areaPlans=null;this.orientation?.dispose();this.orientation=null;this.deathEffects?.dispose();this.deathEffects=null;this.shellyDash?.dispose();this.shellyDash=null;this.characterFx?.dispose();this.characterFx=null;this.items?.dispose();this.items=null;this.liveNpcs?.dispose();this.liveNpcs=null;this.clips?.previous.clear();this.activityPrevious?.clear();this.readyPrevious?.clear();this.ticks=[];this.diagnostics.status='disposed';}
}
