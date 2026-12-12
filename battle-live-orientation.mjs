import {megMechSource} from './battle-meg-pilot.mjs';
import {characterFxRenderState} from './battle-character-fx-state.mjs';
import {nativeNewCharacterOrientationState,nativeCharacterOrientationObservation,nativeCharacterViewAngleStep,
  nativeCharacterModelTargets,nativeCharacterModelAngleStep,nativeCharacterBoneRequests,nativeAttackFacing} from './scene-character-orientation.mjs';
import {nativeCharacterActiveSkill} from './scene-battle-character-effects.mjs';
import {heroFormSources} from './battle-live-hero-forms.mjs';

const f=Math.fround;
const keyOf=object=>`${object.resourceId}:${object.skinOverride?.id}`;
const identity=object=>`${keyOf(object)}:${object.playerIndex}`;
const SHA='341f52e5b6b3ef7647a527477c56403e356469bbb167c9198355c92a740affaf';

// An absent flag346 is retained as absent. If all effective SkillData choices
// select the same AttackFacing enum, the turn predicate is nevertheless known.
export function liveCharacterAttackFacing(object,profile){
  const skills=object.renderState?.skills??object.characterFx?.state?.skills;
  if(!Array.isArray(skills))throw Error('Current decoded skill slots are required');
  let slot=null,index=null;
  for(let i=0;i<skills.length;i++){
    const current=skills[i];if(current===null||current===undefined)continue;
    if(!Number.isInteger(current.field_10))throw Error('Current skill field10 is unavailable');
    if(current.field_10>0){slot=current;index=i;break;}
  }
  if(!slot)return {activeSkillDataId:null,activeSkillCandidates:[],activeIndex:null,facing:null};
  const ids=slot.skillDataCandidates??(Number.isInteger(slot.skillDataId)?[slot.skillDataId]:[]);
  if(!ids.length||!ids.every(Number.isInteger))throw Error('Current active skill identity is unavailable');
  const flag=object.renderState?.flag_346??characterFxRenderState(object)?.flag_346;
  const flags=typeof flag==='boolean'?[flag]:[false,true],results=[];
  for(const id of ids)for(const characterOvercharged of flags){
    const selected=nativeCharacterActiveSkill({skills:[{...slot,skillDataId:id}],characterOvercharged},profile.skillDataById);
    const data=profile.skillDataById[selected.skillDataId];
    if(typeof data?.attackFacingSource!=='string')throw Error('Active SkillData AttackFacing is unavailable');
    results.push({id:selected.skillDataId,facing:data.attackFacingSource,enum:nativeAttackFacing(data.attackFacingSource)});
  }
  if(results.some(row=>row.enum!==results[0].enum))throw Error('Unknown skill/overcharge state changes AttackFacing');
  const effective=[...new Set(results.map(row=>row.id))];
  return {activeSkillDataId:effective.length===1?effective[0]:null,activeSkillCandidates:effective,activeIndex:index,
    facing:results[0].facing,overchargeFacingInvariant:typeof flag!=='boolean'};
}

/** Incremental received-state history. No recording identity or old event list. */
export class LiveCharacterOrientation{
  constructor(orientation,scene,manifest,{profile=null}={}){
    this.orientation=orientation;this.scene=scene;this.manifest=manifest;this.profile=profile;this.active=new Map();
    this.history={status:'native-angle-kernels-with-live-reference-history',lifetimes:[],byTick:new Map(),frameTimes:new Map(),
      observations:0,updates:0,referenceContext:{clock:'adjacent received frames, at most 1/60s subdivisions',
        initialization:'native constructor reference at first observation, respawn or discontinuity',
        animationAimBlend:null,idleHeadTarget:'current upper target reference; original idle-look candidates unavailable',
        animationSnapEvents:'initial native snap and observed charge; unobserved animation snap/aim weights are not fabricated',
      originalRenderHistoryRecovered:false,recordingSidecarUsed:false}};
    this.diagnostics={status:'unprepared',recordingSidecarUsed:false,sourceBoundSkins:[],sourceMissing:[],observations:0,updates:0,
      resets:0,overchargeFacingInvariant:0,skipped:{},animationContextFilled:[],boneAliases:{},
      originalRenderHistoryRecovered:false,originalAnimationPhaseRecovered:false};
    this.lastTick=null;this.lastTimeMs=null;this.disposed=false;
  }
  async prepare(actors){
    if(!this.orientation.enabled){this.diagnostics.status='disabled';return this.diagnostics;}
    if(!this.profile){
      const url=this.scene.assets?.orientation?.profile??new URL('./live-character-orientation-profile.json',import.meta.url);
      const response=await fetch(url);if(!response.ok)throw Error('Live orientation source profile HTTP '+response.status);
      this.profile=await response.json();
    }
    const profile=this.profile;
    if(profile?.format!=='bsinfo-live-character-orientation-sources'||profile.version!==1||Object.hasOwn(profile,'recordingBinding')
      ||profile.librarySha256!==SHA||profile.assetVersion!==this.scene.assetVersion
      ||profile.fingerprintSha256!==this.manifest.fingerprint?.fileSha256)throw Error('Current source-only orientation profile required');
    this.sources=new Map();
    const rows=this.scene.roster.slice();
    if(this.scene.defaultAppearance===true&&this.manifest.models?.[megMechSource.skinId]?.brawlerId===megMechSource.brawlerId
      &&rows.some(row=>row.brawlerId===16000052)&&!rows.some(r=>r.brawlerId===megMechSource.brawlerId))
      rows.push(megMechSource);
    // DiggerDrill, MechaDudeBig, CannonGirlSmall, GeishaTransformed: each type-0 form actor (battle-live-hero-forms.mjs) is outside the roster. Without a
    // source here its frames kept the plain move heading, so the drill never turned to its FullAttackDirection shots.
    const forms=new Set();
    if(this.scene.defaultAppearance===true)for(const form of heroFormSources(this.scene.roster)){
      if(this.manifest.models?.[form.skinId]?.brawlerId!==form.brawlerId||rows.some(row=>row.brawlerId===form.brawlerId&&row.skinId===form.skinId))continue;
      rows.push(form);forms.add(form);
    }
    for(const row of rows)try{
      const key=`${row.brawlerId}:${row.skinId}`,source=profile.scope.find(s=>s.resourceId===row.brawlerId&&s.skinId===row.skinId);
      const binding=profile.geometry[key]?.binding,model=this.manifest.models[String(row.skinId)];
      if(!source||!binding){this.diagnostics.sourceMissing.push(key);continue;}
      if(binding.preparedGeometrySha256!==model?.geo?.sha256||binding.sourceSha256!==model?.geo?.sourceSha256
        ||binding.basisConversionEnabled!==true||binding.sourceHierarchyAndInverseBindsEqual!==true)
        throw Error('Live orientation geometry binding differs: '+key);
      if(source.weaponUseHoldAim||Number.isInteger(source.weaponAttackPattern)&&source.weaponAttackPattern>=0
        &&source.weaponAttackPattern<=26&&((1<<source.weaponAttackPattern)&0x4028000))
        throw Error('Live orientation requires the separate held-aim producer: '+key);
      if(typeof source.hasSkillOverrides!=='boolean'||!Number.isInteger(source.weaponSkillDataId))
        throw Error('Source animation context is incomplete: '+key);
      const context={characterType:source.characterType,uniqueProperty:source.uniqueProperty,
        hasSkillOverrides:source.hasSkillOverrides,weaponSkillId:source.weaponSkillDataId};
      if(model.animationContext&&Object.entries(context).some(([name,value])=>model.animationContext[name]!==value))
        throw Error('Existing animation context differs from verified source: '+key);
      if(!model.animationContext){model.animationContext={...context,scope:'source-verified live context; original phase unavailable'};
        this.diagnostics.animationContextFilled.push(row.skinId);}
      const names=new Set(profile.geometry[key].nodes.map(node=>node.name));
      this.diagnostics.boneAliases[row.skinId]=nativeCharacterBoneRequests({angles:[0,1,2],
        shouldEncodePetStatus:source.shouldEncodePetStatus,disableHeadRotation:source.disableHeadRotation})
        .map(request=>({aliases:request.aliases,matched:request.aliases.filter(name=>names.has(name))}));
      this.sources.set(key,source);this.diagnostics.sourceBoundSkins.push(row.skinId);
    }catch(error){
      // A form that fails a source check only loses its turn kernels; the roster's errors still stop the prepare.
      if(!forms.has(row))throw error;
      this.diagnostics.sourceMissing.push(`${row.brawlerId}:${row.skinId}: ${error.message}`);
    }
    this.orientation.prepareLiveSource(profile,actors,this.history);
    this.orientation.diagnostics.live=this.diagnostics;
    this.diagnostics.status=this.sources.size?'ready':'source-scope-unavailable';return this.diagnostics;
  }
  _observe(object,frame){
    const key=keyOf(object),source=this.sources.get(key);if(!source)return null;
    if(object.renderState?.characterType!==source.characterType||typeof object.statusEffectState?.stasis!=='boolean')
      throw Error('Current character type/stasis state is unavailable');
    const input=nativeCharacterOrientationObservation({...object,raw:{...object.renderState,...characterFxRenderState(object)}},this.profile);
    if(input.unknownWireInputs.length)throw Error('Orientation input missing: '+input.unknownWireInputs.join(','));
    const frozen=object.statusEffectState.stasis===true&&object.statusEffectState.stasisUpdateAnimation===false;
    if(object.statusEffectState.stasis===true&&typeof object.statusEffectState.stasisUpdateAnimation!=='boolean')
      throw Error('Current stasis animation policy is unavailable');
    return {object,source,input,active:liveCharacterAttackFacing(object,this.profile),frozen,tick:frame.tick,timeMs:frame.timeMs};
  }
  _advance(life,observation,timeMs,deltaSeconds){
    const {source,input,active,object,frozen}=observation,wire=input.wire;
    if(frozen&&!life.samples.length)throw Error('First observed stasis has no prior turn state');
    let renderAttackFlag=typeof object.animationEvidence?.renderAttackFlag==='boolean'?object.animationEvidence.renderAttackFlag:null;
    if(!frozen){
      life.view=nativeCharacterViewAngleStep({characterType:source.characterType,speed:source.speed,deltaSeconds:f(deltaSeconds),
        charging:wire.charging,activeAttackFacing:active.facing,snapMove:life.view.snapMove,snapAttack:life.view.snapAttack,
        moveAngle:wire.moveAngle,attackAngle:wire.attackAngle,heldTarget:life.view.heldTarget,previous:life.view});
      const gadget=object.gadgetRecoil,currentClipId=object.animationEvidence?.nativeMainId;
      if(gadget?.started&&gadget.aimReferenceId&&life.gadgetAimTick!==gadget.activationTick){
        // 88319c writes the held target after this view step. The model records
        // the gadget's main slot in both aim reference fields (c09464..c09478).
        life.gadgetAimTick=gadget.activationTick;
        life.view.heldTarget=(gadget.activationAngle+90)%360;
      }
      const animationAimBlend=life.gadgetAimTick!==undefined&&gadget?.activationTick===life.gadgetAimTick&&
        currentClipId===gadget.aimReferenceId?
        {referenceAnimationIndex:gadget.aimReferenceId,referenceClipId:gadget.aimReferenceId,currentClipId,clipAvailable:true,weight:1}:null;
      const context={viewMove:life.view.move,viewAttack:life.view.attack,viewHeld:life.view.held,animationAimBlend};
      const targets=nativeCharacterModelTargets(context);
      // With the declared idle-head reference equal to upperTarget both native
      // renderAttackFlag branches have the same input. The missing flag stays null.
      life.model=nativeCharacterModelAngleStep({...context,characterType:source.characterType,uniqueProperty:source.uniqueProperty,
        speed:source.speed,previous:life.model,charging:wire.charging,activeAttackFacing:active.facing,
        renderAttackFlag:renderAttackFlag===true,gamePresent:true,idleHeadTarget:targets.upperTarget});
    }
    const requests=nativeCharacterBoneRequests({angles:life.model,shouldEncodePetStatus:source.shouldEncodePetStatus,
      disableHeadRotation:source.disableHeadRotation});
    life.samples.push({timeMs:timeMs-life.startTimeMs,sourceTick:observation.tick,view:{...life.view},model:[...life.model],requests,
      activeSkillDataId:active.activeSkillDataId,activeSkillCandidates:active.activeSkillCandidates,stasisFrozen:frozen,
      renderAttackFlag,renderAttackFlagBasis:renderAttackFlag===null?'unobserved; branch invariant under declared upper-target head reference':'current selector',
      overchargeFacingInvariant:active.overchargeFacingInvariant===true});
    this.history.updates++;this.diagnostics.updates++;
  }
  append(frame){
    if(this.disposed||this.diagnostics.status==='disabled')return;
    if(!Number.isInteger(frame.tick)||!Number.isFinite(frame.timeMs)||!Array.isArray(frame.objects)
      ||this.lastTick!==null&&(frame.tick<=this.lastTick||frame.timeMs<this.lastTimeMs))throw Error('Ordered live orientation frames required');
    const current=new Map(),bound=new Map();this.history.frameTimes.set(frame.tick,frame.timeMs);
    if(frame.complete!==false)for(const object of frame.objects){
      if(object.kind!=='character'||!this.sources.has(keyOf(object)))continue;
      let attemptedLife=null;
      try{
        const observation=this._observe(object,frame);if(!observation)continue;
        let life=this.active.get(object.objectId),prior=life?.previous;
        if(life&&(life.identity!==identity(object)||prior.tick!==frame.tick-1||frame.timeMs-prior.timeMs>1000
          ||prior.object.health<=0&&object.health>0)){
          life.removalTimeMs=frame.timeMs;life=null;prior=null;this.diagnostics.resets++;
        }
        if(!life){
          const initial=nativeNewCharacterOrientationState();
          life={key:keyOf(object),identity:identity(object),objectId:object.objectId,startTimeMs:frame.timeMs,firstTick:frame.tick,
            removalTimeMs:null,source:observation.source,view:initial.view,model:initial.model,samples:[],previous:null};
          this.history.lifetimes.push(life);
        }
        attemptedLife=life;
        if(!prior)this._advance(life,observation,frame.timeMs,0);
        else{
          const span=frame.timeMs-prior.timeMs,steps=Math.max(1,Math.ceil(span/(1000/60))),dt=span/steps/1000;
          for(let step=1;step<=steps;step++)this._advance(life,step===steps?observation:prior,
            step===steps?frame.timeMs:prior.timeMs+span*step/steps,dt);
        }
        life.previous=observation;current.set(object.objectId,life);bound.set(object.objectId,life);
        this.history.observations++;this.diagnostics.observations++;
        if(observation.active.overchargeFacingInvariant)this.diagnostics.overchargeFacingInvariant++;
      }catch(error){if(attemptedLife)attemptedLife.removalTimeMs=frame.timeMs;
        this.diagnostics.skipped[error.message]=(this.diagnostics.skipped[error.message]??0)+1;}
    }
    for(const [id,life]of this.active)if(!current.has(id))life.removalTimeMs=frame.timeMs;
    this.active=current;this.history.byTick.set(frame.tick,bound);this.lastTick=frame.tick;this.lastTimeMs=frame.timeMs;
  }
  prune(removed,firstTimeMs){
    for(const row of removed){this.history.frameTimes.delete(row.tick);this.history.byTick.delete(row.tick);}
    this.history.lifetimes=this.history.lifetimes.filter(life=>life.removalTimeMs===null||life.removalTimeMs>=firstTimeMs);
    for(const life of this.history.lifetimes){let count=0;
      while(count+1<life.samples.length&&life.samples[count+1].timeMs+life.startTimeMs<firstTimeMs)count++;
      if(count)life.samples.splice(0,count);}
  }
  dispose(){
    this.disposed=true;this.active.clear();this.history.lifetimes=[];this.history.byTick.clear();this.history.frameTimes.clear();
    if(this.orientation.history===this.history)this.orientation.dispose();this.diagnostics.status='disposed';
  }
}
