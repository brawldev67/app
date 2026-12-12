import {nativeNpcBaselineScale,nativeNpcInitialScaleState,nativeNpcScaleSpawnStep,nativeTrainUpperAngleStep,stationaryNpcSourceType} from './scene-battle-npc-transform.mjs';
import {nativeNewCharacterOrientationState,nativeCharacterViewAngleStep,nativeCharacterModelTargets,nativeCharacterModelAngleStep} from './scene-character-orientation.mjs';

import {duplicateProximityScale} from './battle-duplicate-pets.mjs';

import {mobileBossFacing,mobileBossObservation,mobileBossStep} from './battle-mobile-boss.mjs';
import {MINION_AUTO_ATTACKS} from './battle-minion-auto-attacks.mjs';

export const liveNpcPair=object=>object?.kind==='character'&&Number.isInteger(object.resourceId)&&Number.isInteger(object.skinOverride?.id)
  ?`${object.resourceId}:${object.skinOverride.id}`:null;

// These guards preserve the scope of the existing source scale/transform
// kernels. An omitted field is unknown, never an implicit zero/false value.
export function liveNpcObservation(object,bindings,scaleNeutralTraits,petScaleTraits={},owner=null){
  const key=liveNpcPair(object),binding=bindings.get(key);
  if(!binding)return {key,reason:'source-pair-not-connected'};
  const state=object.renderState,traits=state?.baseTraits;
  if(!state||(state.characterType!==binding.characterType&&!binding.effectiveCharacterTypes?.includes(state.characterType))
    ||!Number.isInteger(state.field_a8))return {key,reason:'actor-state-unavailable'};
  // The static base branch uses the spawn factor alone for geometry scale.
  const staticBase=stationaryNpcSourceType(binding.characterType)&&binding.idleAnimReferences?.length===0;
  if(!staticBase&&(!Number.isInteger(state.field_2cc)||!Number.isInteger(state.field_2d0)))return {key,reason:'wire-scale-modifier-unavailable'};
  if(binding.eggLifetimeTicks&&!(Number.isInteger(state.field_384)&&state.field_384>=0))return {key,reason:'egg-lifetime-unavailable'};
  if(binding.characterType===13&&(!Number.isInteger(object.attackAngle)||object.attackAngle<0||object.attackAngle>511))
    return {key,reason:'wire-train-facing-unavailable'};
  if(binding.motion?.heldWeaponAim&&(!Number.isInteger(state.field_394)
    ||(state.field_394>0&&(!Number.isInteger(state.field_b8)||state.field_b8<0||state.field_b8>511))))
    return {key,reason:'wire-held-weapon-aim-unavailable'};
  if(binding.bossAttackLayers&&(!Number.isInteger(state.field_454)||Math.abs(state.field_454)>7
    ||typeof state.flag_240!=='boolean'||typeof state.abilityFlag_240!=='boolean'
    ||state.abilityFlag_240&&(!Number.isInteger(state.field_2e8_wire)||state.field_2e8_wire<0||state.field_2e8_wire>255)))
    return {key,reason:'boss-attack-slot-unavailable'};
  const carrier=binding.usesOwnerPetScale&&owner?owner.renderState?.baseTraits:traits;
  let petScalePercent=0;
  if(!staticBase){
    if(!Array.isArray(carrier?.indices)||typeof carrier.present!=='boolean')return {key,reason:'wire-trait-scale-unavailable'};
    for(const index of carrier.indices){
      if(scaleNeutralTraits?.has(index))continue;
      const trait=petScaleTraits[index];
      if(!trait)return {key,reason:'wire-trait-scale-unavailable'};
      if(!binding.usesOwnerPetScale||trait.targets.length&&!trait.targets.includes(binding.resourceId))continue;
      if(trait.overchargeOnly){if(typeof carrier.flag_20!=='boolean')return {key,reason:'wire-trait-scale-unavailable'};if(!carrier.flag_20)continue;}
      if(!trait.stackable){petScalePercent=trait.percent;break;}
      petScalePercent=(petScalePercent+trait.percent)|0;
    }
  }
  // The Type 18 status aggregate drives proximity scaling below.
  if(!staticBase&&object.statusEffectState?.stasis!==false)
    return {key,reason:'npc-status-state-unavailable'};
  const position=object.position;
  // Knockback can lift an ordinary building. Its animated no-Item matrix
  // applies the received height to both position and scale (c0cc50..c0d248).
  const animatedBuilding=state.characterType===4&&binding.uniquePropertySource===''
    &&binding.controllerSourceResolvable===true&&binding.itemReference===null&&binding.petRotatable===false;
  if(![position?.x,position?.y,position?.z].every(Number.isInteger)
    ||(position.z!==0&&!binding.motion&&!binding.eggLifetimeTicks&&!animatedBuilding&&!binding.stationaryClips&&binding.characterType!==13&&binding.characterType!==25))return {key,reason:'grounded-position-unconfirmed'};
  if(binding.stationaryAutoAttack&&![object.moveAngle,object.attackAngle].every(a=>Number.isInteger(a)&&a>=0&&a<=511))
    return {key,reason:'wire-turret-facing-unavailable'};
  const maxAngle=binding.characterType===18||binding.mobileBossForm||binding.skinShader==='ghost'?511:359;
  if(binding.motion&&(![object.moveAngle,object.attackAngle].every(a=>Number.isInteger(a)&&a>=0&&a<=maxAngle)
    ||!Array.isArray(state.skills)))return {key,reason:'pet-facing-context-unavailable'};
  if(binding.mobileBossForm){
    const reason=mobileBossObservation(object,binding.mobileBossForm);
    if(reason)return {key,reason};
  }
  const duplicateScale = binding.characterType === 18 ? duplicateProximityScale(object, owner) : 1;
  if (duplicateScale === null) return {key,reason:'duplicate-owner-or-status-unavailable'};
  return {key,binding,object,petScalePercent,duplicateScale};
}

const reducedScaleModes=new Set([35,48,58,59]);
function npcScale(binding,object,gameMode,petScalePercent,duplicateScale=1){
  const raw=object.renderState;
  const f=Math.fround;
  if(duplicateScale===1&&!binding.eggLifetimeTicks&&!petScalePercent&&!raw.field_2cc&&!raw.field_2d0)return nativeNpcBaselineScale(binding.characterScalePercent);
  const life=binding.eggLifetimeTicks;
  const growth=life?f(.5+f(f((life-raw.field_384)*.5)/f(life))):duplicateScale;
  const base=f(f(34.4)*f(growth+f(petScalePercent)*f(.01)));
  // c05db4..c06044: only type 30 allocates the auxiliary model at c04a8c.
  const step=(reducedScaleModes.has(gameMode)||binding.powerLevelsType>0) ? .15 : (raw.characterType===30 ? 0 : .35);
  const factor=f(f(f(binding.characterScalePercent)*f(.01))+f(raw.field_2cc*f(step)));
  return f(base*f(factor+f(raw.field_2d0*f(.01))));
}

// A minion that keeps attacking (field_a8 stays 2) swings again every AutoAttackSpeedMs; the attack clip
// restarts with each swing (battle-minion-auto-attacks.mjs; 暫定, the per-swing signal is not received).
function npcPoseState(life,state,role,ageMs,repeatMs=0){
  if(role!==life.role){life.role=role;life.roleStartMs=ageMs;}
  else if(role==='attack'&&repeatMs>0&&ageMs-life.roleStartMs>=repeatMs)
    life.roleStartMs+=Math.floor((ageMs-life.roleStartMs)/repeatMs)*repeatMs;
  return {...state,motionRole:role,roleStartMs:life.roleStartMs};
}
function stepNpc(life,observation,binding,deltaSeconds,ageMs,gameMode){
  const {object,petScalePercent}=observation,raw=object.renderState;
  const state=nativeNpcScaleSpawnStep({previous:life.state,actorState:object.renderState.field_a8,deltaSeconds,
    targetScale:npcScale(binding,object,gameMode,petScalePercent,observation.duplicateScale)});
  if(binding.characterType===13)return {...state,...nativeTrainUpperAngleStep({attackAngle:object.attackAngle,deltaSeconds,
    previousView:life.state.trainViewAngle,previousUpper:life.state.trainUpperAngle})};
  if(!binding.motion){
    if(!binding.stationaryClips)return state;
    const clips=binding.stationaryClips;
    if(binding.bossAttackLayers){
      const {primaryCount,skillCount}=binding.bossAttackLayers,slot=raw.field_454;
      // c08cb4/c08f54: the charge path needs an actual BossData skill. During
      // an ordinary attack c15464 uses the longer SkinConf list instead.
      const attacks=raw.flag_240?slot>=0&&slot<skillCount:raw.field_a8===2||raw.field_a8===3;
      const layer=attacks?8+(slot>=0&&slot<primaryCount?slot:0):raw.field_a8===4&&!raw.flag_240?5:1;
      if(layer!==life.bossMainLayer){
        const elapsed=attacks&&raw.flag_240&&raw.abilityFlag_240?raw.field_2e8_wire*50:0;
        life.bossMainStartMs=ageMs-elapsed;
        life.bossMainLayer=layer;
      }
      // The five primary layers share AnimationData but restart separately.
      // The idle layer advances continuously through an empty deploy request.
      return {...state,motionRole:attacks?'attack':'idle',roleStartMs:attacks?life.bossMainStartMs:0,bossMainLayer:layer};
    }
    let role='idle';
    if(raw.flag_241)role='pushback';
    else if(raw.field_a8===4)role='deploy';
    else if([2,3].includes(raw.field_a8)){
      if(!raw.flag_2de)role='attack';
      else role=raw.flag_347&&clips.includes('superOvercharged')?'superOvercharged':'super';
    }
    if(!clips.includes(role))role='idle';
    const pose=npcPoseState(life,state,role,ageMs,MINION_AUTO_ATTACKS.get(object.resourceId)?.[0]??0);
    // c0be24 leaves base layer 1 at its current frame when an action stops.
    if(role==='idle'&&binding.continuousBaseIdle)pose.roleStartMs=0;
    if(binding.stationaryAutoAttack){
      const previous=life.stationaryView??nativeNewCharacterOrientationState().view;
      const view=nativeCharacterViewAngleStep({previous,moveAngle:object.moveAngle%360,attackAngle:object.attackAngle%360,
        snapMove:previous.snapMove,snapAttack:previous.snapAttack,heldTarget:previous.heldTarget,
        deltaSeconds,speed:0,charging:raw.flag_240===true,activeAttackFacing:null});
      // c0a190 initializes the stationary body once. c0dbd8 uses the
      // independently stepped attack angle every frame for the turret bones.
      pose.modelAngle=life.state.modelAngle??nativeCharacterModelTargets({viewMove:view.move,viewAttack:view.attack,animationAimBlend:null}).bodyTarget;
      pose.turretViewAttack=view.attack;
      life.stationaryView=view;
    }
    return pose;
  }
  const last=life.facing??nativeNewCharacterOrientationState(),speed=binding.motion.speed;
  const skill=raw.skills.find(s=>s&&(s.flag_21===true||s.field_10>0));
  const source=[binding.motion.weapon,binding.motion.ultimate].find(row=>row&&skill
    &&(row.id===skill.skillDataId||skill.skillDataCandidates?.length&&skill.skillDataCandidates.every(id=>id===row.id)));
  const charging=raw.flag_240===true,activeAttackFacing=binding.mobileBossForm?mobileBossFacing(object,binding.mobileBossForm):source?.facing??null;
  const formPose=binding.mobileBossForm?mobileBossStep(life,object,binding.mobileBossForm,state.modelScaleField1f0,deltaSeconds):null;
  let view=nativeCharacterViewAngleStep({previous:last.view,moveAngle:object.moveAngle%360,attackAngle:object.attackAngle%360,
    snapMove:last.view.snapMove,snapAttack:last.view.snapAttack,heldTarget:last.view.heldTarget,
    deltaSeconds,speed,charging,activeAttackFacing});
  // c0a268..c0a2d8 uses the 9-bit held aim for upper/head and forces the
  // movable body to the same angle at c0a698. The initial pose precedes this.
  if(formPose?.startedRecoil){
    view=nativeCharacterViewAngleStep({previous:view,moveAngle:object.moveAngle%360,attackAngle:object.attackAngle%360,
      snapMove:false,snapAttack:true,heldTarget:(object.attackAngle+90)%360,deltaSeconds:0,speed,charging,activeAttackFacing});
  }
  const heldAim=binding.motion.heldWeaponAim&&raw.field_394>0&&last.model[1]>=0;
  const inputs={viewMove:view.move,viewAttack:heldAim?raw.field_b8:view.attack,viewHeld:view.held,animationAimBlend:formPose?.bossRecoilAim??null};
  const upper=nativeCharacterModelTargets(inputs).upperTarget;
  // c0a190 initializes angles on the first render. c0a73c..c0a764 clears
  // all three afterwards for SplitterLegs (unique 13, source value 1 == 2).
  const model=binding.motion.fixedAnglesAfterInitialPose&&last.model[1]>=0?[0,0,0]:
    nativeCharacterModelAngleStep({...inputs,speed,previous:last.model,charging,
      activeAttackFacing:heldAim?'FullAttackDirection':activeAttackFacing,
      gamePresent:true,renderAttackFlag:formPose?(raw.field_a8&~1)===2:Boolean(heldAim),idleHeadTarget:upper});
  life.facing={view,model};
  if(formPose)return {...state,...formPose,modelAngle:model[0],bossAngles:model};
  const {clips}=binding.motion;
  let role='idle';
  if(raw.flag_241&&clips.includes('pushback'))role='pushback';
  else if(raw.field_a8===4&&clips.includes('deploy'))role='deploy';
  // c08fbc..c08fd8: charge subtype 6 stores secondary layer 3, then main idle.
  else if(charging&&raw.field_254===6)role='idle';
  // c0a8cc: an active charge uses the primary Charge source before the ultimate.
  else if(charging&&binding.motion.weapon?.behavior==='Charge'&&clips.includes('attack'))role='attack';
  else if((charging&&binding.motion.ultimate?.behavior==='Charge'||[2,3].includes(raw.field_a8)&&raw.flag_2de===true)
    &&clips.includes('super'))role=raw.flag_347&&clips.includes('superOvercharged')?'superOvercharged':'super';
  // c0be24 leaves the base layers running when the requested secondary is absent.
  else if(([2,3].includes(raw.field_a8)&&!(raw.flag_2de&&binding.motion.emptySecondaryLayer)
    ||skill?.flag_21&&source===binding.motion.weapon&&source?.castingTime>0)&&clips.includes('attack'))role='attack';
  else if(object.isMoving===true&&clips.includes('walk'))role='walk';
  // A type-31 shadow clone takes the hero path in c07638, including the chest/head bone requests (c0d248).
  return npcPoseState(life,{...state,modelAngle:model[0],...(binding.characterType===31?{heroAngles:model}:{}),...(binding.skinShader==='ghost'?{petGhostAngles:model}:{}),...(binding.characterType===18?{duplicateAngles:model,
    duplicateScale:observation.duplicateScale}:{})},role,ageMs,MINION_AUTO_ATTACKS.get(object.resourceId)?.[0]??0);
}

/** A bounded received-frame clock for BattleNpcs; no recording replay/rebuild. */
export class LiveNpcReferenceHistory{
  constructor(bindings,{capacity=24000,gameMode,scaleNeutralTraitIndices=[],petScaleTraits={}}={}){
    this.bindings=bindings;this.capacity=Math.max(2,Math.min(24000,Math.floor(capacity)||24000));
    this.gameMode=gameMode;this.scaleNeutralTraits=new Set(scaleNeutralTraitIndices);this.petScaleTraits=petScaleTraits;
    this.active=new Map();this.rows=[];this.lastTick=null;this.lastTimeMs=null;
    this.history={lifetimes:[],byTick:new Map(),frameTimes:new Map(),referenceCadenceHz:60,originalCadenceRecovered:false,
      initialization:'explicit native constructor reference at first received lifetime observation or discontinuity; prior device state unknown'};
    this.diagnostics={observations:0,updates:0,resets:0,prunedFrames:0,skipped:{},recordingSidecarUsed:false,
      originalRenderHistoryRecovered:false,referenceCadenceHz:60};
  }
  append(frame){
    if(!Number.isInteger(frame?.tick)||!Number.isFinite(frame.timeMs)||!Array.isArray(frame.objects))throw Error('Complete received NPC frame required');
    if(this.lastTick!==null&&frame.tick<=this.lastTick)return;
    const continuous=this.lastTick!==null&&frame.tick===this.lastTick+1&&frame.timeMs>=this.lastTimeMs&&frame.timeMs-this.lastTimeMs<=250;
    const current=new Map(),bound=new Map(),owners=new Map();
    for(const object of frame.objects)if(object.kind==='character'&&[0,26].includes(object.renderState?.characterType)
      &&Number.isInteger(object.playerIndex)&&!owners.has(object.playerIndex))owners.set(object.playerIndex,object);
    this.history.frameTimes.set(frame.tick,frame.timeMs);this.rows.push({tick:frame.tick,timeMs:frame.timeMs});
    if(frame.complete!==false)for(const object of frame.objects){
      if(object.kind!=='character'||!this.bindings.has(liveNpcPair(object)))continue;
      const observation=liveNpcObservation(object,this.bindings,this.scaleNeutralTraits,this.petScaleTraits,owners.get(object.playerIndex));
      if(observation.reason){this.diagnostics.skipped[observation.reason]=(this.diagnostics.skipped[observation.reason]??0)+1;continue;}
      const {key,binding}=observation;let life=this.active.get(object.objectId);
      if(life&&(!continuous||life.key!==key)){life.removalTimeMs=frame.timeMs;life=null;this.diagnostics.resets++;}
      if(!life){
        life={key,objectId:object.objectId,firstTick:frame.tick,startTimeMs:frame.timeMs,removalTimeMs:null,
          samples:[],state:nativeNpcInitialScaleState(binding.characterScalePercent),nextStep:1,previous:observation,lastSampleTimeMs:0};
        life.state.modelScaleField1f0=npcScale(binding,object,this.gameMode,observation.petScalePercent,observation.duplicateScale);
        life.state=stepNpc(life,observation,binding,0,0,this.gameMode);
        life.samples.push({timeMs:0,state:life.state});
        this.history.lifetimes.push(life);
      }else{
        const age=frame.timeMs-life.startTimeMs;
        for(let next=Math.floor(life.nextStep*1000/60);next<=age;next=Math.floor(++life.nextStep*1000/60)){
          const source=next+life.startTimeMs>=frame.timeMs?observation:life.previous;
          const delta=Math.fround(Math.fround(next-life.lastSampleTimeMs)*Math.fround(.001));
          life.state=stepNpc(life,source,binding,delta,next,this.gameMode);
          life.samples.push({timeMs:next,state:life.state});life.lastSampleTimeMs=next;this.diagnostics.updates++;
        }
      }
      life.previous=observation;current.set(object.objectId,life);bound.set(object.objectId,life);this.diagnostics.observations++;
    }
    for(const [id,life]of this.active)if(!current.has(id))life.removalTimeMs=frame.timeMs;
    this.active=current;this.history.byTick.set(frame.tick,bound);this.lastTick=frame.tick;this.lastTimeMs=frame.timeMs;
    if(this.rows.length>this.capacity)this.prune(this.rows.splice(0,this.rows.length-this.capacity),this.rows[0].timeMs);
  }
  prune(removed,firstTimeMs){
    for(const row of removed){this.history.frameTimes.delete(row.tick);this.history.byTick.delete(row.tick);this.diagnostics.prunedFrames++;}
    this.history.lifetimes=this.history.lifetimes.filter(life=>life.removalTimeMs===null||life.removalTimeMs>=firstTimeMs);
    for(const life of this.history.lifetimes){let count=0;
      while(count+1<life.samples.length&&life.samples[count+1].timeMs+life.startTimeMs<firstTimeMs)count++;
      if(count)life.samples.splice(0,count);
    }
  }
  dispose(){this.active.clear();this.rows=[];this.history.lifetimes=[];this.history.byTick.clear();this.history.frameTimes.clear();}
}
