import {characterFxRenderState} from './battle-character-fx-state.mjs';
import {nativeCharacterImmediateEffectGate,nativeCharacterActiveSkill,nativeCharacterMuzzleOrigin} from './scene-battle-character-effects.mjs';
import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';
import {referenceCharacterModelAngle,CHARACTER_PARENT_ANGLE_REFERENCE} from './battle-character-visual-reference.mjs';
import {shadeAttackOwner,shadePrimarySource} from './battle-shade-attack.mjs';
import {gusMuzzleProfile} from './battle-gus-muzzle.mjs';
import {frogAttackOwner,frogPrimarySource,resolveObservedFrogWeapon} from './battle-frog-skill-fx.mjs';
import {lumiAttackOwner,lumiPrimarySource} from './battle-lumi-skill-fx.mjs';
import {chesterBoxBuddyPrimarySource} from './battle-chester-gadget-fx.mjs';
import {receivedSkillPointer} from './battle-animation-variants.mjs';

export function defaultCharacterFxSource(object,sources,observation={}){
  const shade=shadeAttackOwner(object.resourceId,sources),frog=frogAttackOwner(object.resourceId,sources),lumi=lumiAttackOwner(object,sources),owner=shade??frog??lumi??sources.owners?.[object.resourceId];
  if(object.kind!=='character'||object.renderState?.characterType!==0||!owner)return null;
  const skills=object.renderState.skills??object.characterFx?.state?.skills;
  if(!Array.isArray(skills))throw Error('character-FX-skills-unavailable');
  // 882be0 hands the current pointer (+00) to 87fb08; for every slot but the weapon that is tag 1f5.
  const activeIndex=skills.findIndex(skill=>skill&&skill.field_10>0);
  const active=activeIndex>0?receivedSkillPointer(skills[activeIndex]):skills[activeIndex];
  const ids=active?(active.skillDataCandidates??(Number.isInteger(active.skillDataId)?[active.skillDataId]:[])):[null];
  if(!ids.length)throw Error('character-FX-skill-identity-unavailable');
  const flag=object.renderState.flag_346??characterFxRenderState(object)?.flag_346;
  const flags=typeof flag==='boolean'?[flag]:[false,true],choices=[];
  for(const characterOvercharged of flags)for(const id of ids){
    const selected=active?nativeCharacterActiveSkill({skills:[{...active,skillDataId:id}],characterOvercharged},sources.skillDataById)
      :{skillDataId:null};
    if(shade){
      const name=shadePrimarySource(selected.skillDataId,skills,object.renderState,characterOvercharged);
      choices.push({name,id:selected.skillDataId});continue;
    }
    if(frog){choices.push({name:frogPrimarySource(selected.skillDataId),id:selected.skillDataId});continue;}
    if(lumi){choices.push({name:lumiPrimarySource(selected.skillDataId,sources),id:selected.skillDataId});continue;}
    const boxBuddy=chesterBoxBuddyPrimarySource(object,selected.skillDataId,characterOvercharged,sources);
    if(boxBuddy!==null){choices.push({name:boxBuddy,id:selected.skillDataId});continue;}
    const key=`${object.resourceId}:${selected.skillDataId??0}:${Number(characterOvercharged)}`;
    if(!Object.hasOwn(sources.cases,key))throw Error('character-FX-native-source-case-unavailable');
    choices.push({name:sources.cases[key],id:selected.skillDataId});
  }
  let receipt=null,selectedChoices=choices;
  if(choices.some(row=>row.name!==choices[0].name)){
    receipt=frog?resolveObservedFrogWeapon({...observation,object}):null;
    if(!receipt)throw Error('character-FX-unknown-state-changes-source');
    selectedChoices=choices.filter(row=>row.id===receipt.skillDataId);
    if(!selectedChoices.length||selectedChoices.some(row=>row.name!==selectedChoices[0].name))throw Error('character-FX-unknown-state-changes-source');
  }
  return {owner,name:selectedChoices[0].name,skillCandidateIds:[...new Set(selectedChoices.map(row=>row.id))],overchargeInvariant:typeof flag!=='boolean',...(receipt?{receipt}:{})};
}

function ricoGadgetProjectile(source,character,roster,objects,previous){
  if(!previous||source.skillCandidateIds.length!==1||roster.equipment?.gadget?.id!==23000246||
      roster.equipment?.buffies?.gadget?.id!==23001272)return null;
  // A capsule can hit in its first received tick. Its new object ID still witnesses that shot.
  const shots=objects.filter(p=>p.kind==='projectile'&&p.resourceId===6002107&&p.playerIndex===character.playerIndex&&
    p.teamIndex===character.teamIndex&&[0,1].includes(p.fxState?.wire?.field_1e8)&&p.fxState.wire.flag_208===false&&
    !previous.some(old=>old.objectId===p.objectId));
  return shots.length===1?shots[0]:null;
}

// 882d18 reads TwoGuns from the effective skill. 87f160 uses view+b64
// before 87f210 flips it; an empty primary never advances the hand.
function takeMuzzleSide(source, life) {
  const skills=source.owner.dualMuzzle.skills, ids=source.skillCandidateIds;
  if (ids.every(id=>!skills.includes(id))) return null;
  if (!ids.every(id=>skills.includes(id))) {
    life.muzzleSide=undefined;
    throw Error('character-FX-unknown-skill-changes-muzzle');
  }
  const side=life.muzzleSide;
  if (side!==0 && side!==1) throw Error('character-FX-dual-muzzle-side-unavailable');
  life.muzzleSide=1-side;
  return side;
}

function twoGunMuzzleOrigin(object, source, sine, side, roster) {
  const point=object.position, angle=object.attackAngle;
  if (!Number.isInteger(angle) || ![point.x,point.y,point.z].every(Number.isInteger) || sine?.length!==360)
    throw Error('character-FX-dual-muzzle-origin-unavailable');
  const settings=source.owner.dualMuzzle;
  const active=(object.renderState.skills??object.characterFx?.state?.skills)?.find(skill=>skill && skill.field_10>0);
  let spread=settings.lateral;
  if (active?.flag_22 && settings.widthCards) {
    const card=roster?.equipment?.hypercharge?.id;
    if (!Number.isInteger(card)) throw Error('character-FX-dual-muzzle-card-unavailable');
    spread+=Math.trunc(spread*(settings.widthCards[card]??0)/100);
  }
  // 87f188 -> fce6a8 normalizes the two truncated integer components.
  const degree=(angle%360+360)%360;
  const x=Math.trunc(sine[(degree+90)%360]*1000/1024), y=Math.trunc(sine[degree]*1000/1024);
  const length=Math.floor(Math.sqrt(x*x+y*y)), sign=side===0?1:-1;
  const forward=Math.trunc(Math.fround(Math.fround(source.owner.attackStartEffectOffset*300)/36));
  const dx=Math.trunc(x*forward/length)+sign*Math.trunc(-y*spread/length);
  const dy=Math.trunc(y*forward/length)+sign*Math.trunc(x*spread/length);
  return {logicPosition:[(point.x+dx)|0,(point.y+dy)|0,point.z],offset:[dx,dy],side};
}

export function liveCharacterMuzzleOrigin(object,source,sources,side=null,roster=null){
  if (source.owner.dualMuzzle && source.skillCandidateIds.some(id=>source.owner.dualMuzzle.skills.includes(id))) {
    if (side!==0 && side!==1) throw Error('character-FX-dual-muzzle-side-unavailable');
    return twoGunMuzzleOrigin(object,source,sources.originProof?.integerSine360,side,roster);
  }
  const point=object.position,options={logicPosition:[point.x,point.y,point.z],angleDegrees:object.attackAngle,
    attackStartEffectOffset:source.owner.attackStartEffectOffset};
  const dualSkills=source.owner.centeredTwoGunSkills;
  if(!dualSkills||source.skillCandidateIds.every(id=>!dualSkills.includes(id)))
    return nativeCharacterMuzzleOrigin(options,sources.originProof);
  if(!source.skillCandidateIds.every(id=>dualSkills.includes(id)))
    throw Error('character-FX-unknown-skill-changes-muzzle');
  // 87f188 normalizes the forward vector through fce6a8 before offsetting.
  // The published native table requires the two possible hand positions to agree.
  const offsets=sources.centeredTwoGunOffsets?.[options.attackStartEffectOffset];
  if(!Number.isInteger(options.angleDegrees)||!options.logicPosition.every(Number.isInteger)||offsets?.length!==360)
    throw Error('character-FX-dual-muzzle-origin-unavailable');
  const offset=offsets[(options.angleDegrees%360+360)%360];
  if(!Array.isArray(offset)||offset.length!==2||!offset.every(Number.isInteger))
    throw Error('character-FX-dual-muzzle-origin-unavailable');
  return {logicPosition:[(point.x+offset[0])|0,(point.y+offset[1])|0,point.z],offset,sideInvariant:true};
}

export class CharacterImmediatePlans{
  constructor(scene,sources,manifest,profile,{capacity=24000,parentModelAngleForObject=referenceCharacterModelAngle}={}){
    Object.assign(this,{scene,sources,manifest,profile,capacity,parentModelAngleForObject});
    this.roster=new Map(scene.roster.map(row=>[row.playerIndex,row]));this.lives=new Map();this.running=new Map();
    this.instances=[];this.frameTimes=new Map();this.received=[];this.lastTick=null;
    this.diagnostics={requests:0,emptySources:0,knownLatchResets:0,unknown:{},originalSchedulerRecovered:false,
      scheduler:'explicit immediate-effect viewer reference; scheduled bursts remain unsupported',
      scope:sources.scope,recordingSidecarUsed:false};
  }
  skip(reason){
    this.diagnostics.unknown[reason]=(this.diagnostics.unknown[reason]??0)+1;
    // Which character each reason came from (audits).
    const resourceId=this.currentResourceId;
    if(resourceId!=null){const byResource=(this.diagnostics.unknownByResource??={})[reason]??={};byResource[resourceId]=(byResource[resourceId]??0)+1;}
  }
  append(frame){
    const previousFrame=this.lastFrame;
    const previousObjects=frame.complete===true&&this.lastTick!==null&&frame.tick===this.lastTick+1?this.lastObjects:null;
    this.lastObjects=frame.complete===true?frame.objects:null;
    this.lastFrame=frame;
    this.frameTimes.set(frame.tick,frame.timeMs);this.received.push({tick:frame.tick,timeMs:frame.timeMs});
    if(frame.complete===false||this.lastTick!==null&&frame.tick!==this.lastTick+1){
      for(const entry of this.running.values()){entry.event.removalTimeMs=frame.timeMs;entry.event.parentRelease={visibleAfterRelease:false};entry.instance.finished=true;}
      this.running.clear();this.lives.clear();
    }
    this.lastTick=frame.tick;if(frame.complete===false)return;
    const current=new Map();
    for(const object of frame.objects??[]){
      this.currentResourceId=object.resourceId;
      const row=this.roster.get(object.playerIndex),owner=shadeAttackOwner(object.resourceId,this.sources)??frogAttackOwner(object.resourceId,this.sources)??lumiAttackOwner(object,this.sources)??this.sources.owners?.[object.resourceId];
      // An alternate form (Kaze's ninja, Meg's mech) is its own character on the owner's roster row.
      const ownForm=object.heroForm?.ownerBrawlerId===row?.brawlerId&&object.skinOverride?.id===owner?.skinId;
      if(!owner||!(ownForm||row?.brawlerId===object.resourceId&&row.skinId===owner.skinId))continue;
      const raw=characterFxRenderState(object),status=object.statusEffectState;
      if(!raw||![raw.field_a8,raw.field_d0,object.health].every(Number.isInteger)
          ||![status?.stasis,status?.stasisUpdateAnimation].every(value=>typeof value==='boolean')){this.skip('character-FX-wire-inputs-unavailable');continue;}
      const key=`${object.objectId}:${object.playerIndex}:${object.resourceId}`;
      const life=this.lives.get(key)??{key,latch:undefined};current.set(key,life);life.object=object;
      if(owner.dualMuzzle && !(status.stasis&&!status.stasisUpdateAnimation) && (raw.field_a8===0||raw.field_a8===4)) life.muzzleSide=0;
      if(life.latch===undefined&&raw.field_d0>=1&&!(status.stasis&&!status.stasisUpdateAnimation)){
        life.latch=false;this.diagnostics.knownLatchResets++;
      }
      if(life.latch===undefined){if(raw.field_d0<1&&[2,3].includes(raw.field_a8))this.skip('character-FX-view-latch-unavailable');continue;}
      const gate=nativeCharacterImmediateEffectGate({visualReady:true,health:object.health,actorState:raw.field_a8,
        rawFieldD0:raw.field_d0,alreadyTriggered:life.latch,scheduledEffectMode:false,stasis:status.stasis,stasisUpdateAnimation:status.stasisUpdateAnimation});
      life.latch=gate.triggeredAfter;if(!gate.immediateEffectRequested)continue;
      try{
        let source;
        try {source=defaultCharacterFxSource(object,this.sources,{frame,previousFrame});}
        catch(error) {
          if (owner.dualMuzzle) life.muzzleSide=undefined;
          throw error;
        }
        if(!source?.name){this.diagnostics.emptySources++;continue;}
        const ricoGadget=object.resourceId===16000004&&source.skillCandidateIds.includes(20000672);
        const gadgetShot=ricoGadget?ricoGadgetProjectile(source,object,row,frame.objects,previousObjects):null;
        if(ricoGadget&&!gadgetShot){this.skip('rico-gadget-muzzle-receipt-unavailable');continue;}
        // Advance the native side even if the display later lacks an asset or a team.
        const side=owner.dualMuzzle?takeMuzzleSide(source,life):null;
        let context=frame.projectileContext,team=object.teamIndex;
        const variantWeapon=object.resourceId===16000093||object.resourceId===16000097||Boolean(frogAttackOwner(object.resourceId,this.sources))||Boolean(lumiAttackOwner(object,this.sources));
        if(variantWeapon||ricoGadget||!context&&(frame.projectileOwnerContext||owner.dualMuzzle||source.owner.skinId===29000000&&source.skillCandidateIds.every(id=>id===20000456||id===20000457))){
          // 851cec..851d08 compares the current view team with fdad60's effective owner team.
          // Charm can replace the shared context for the entire frame, including ordinary heroes.
          context??=frame.projectileOwnerContext;
          const override=context?.playerTeamOverrides?.[object.playerIndex];
          team=override===-1?object.teamIndex:override;
        }
        if(context?.teamPolicy!=='native-non-br'||!Number.isInteger(context.viewTeam)||!Number.isInteger(team))throw Error('character-FX-team-context-unavailable');
        const blue=team===context.viewTeam,effectName=this.manifest.effectNameVariants?.[source.name]?.[blue?'blue':'red'];
        const definition=this.profile.effects[effectName];
        if(!definition||definition.Loop!==false)throw Error('character-FX-source-not-ready-or-looped');
        const point=object.position,origin=liveCharacterMuzzleOrigin(object,source,this.sources,side,row);
        const followsAngle=definition['Follow Parent']&&(definition['Follow Parent Angle']||definition['Angle To Spawn Offset']);
        const observation={tick:frame.tick,timeMs:frame.timeMs,position:{...point}};
        if(followsAngle)observation.parentAngleDegrees=Math.fround(180-this.parentModelAngleForObject(object,frame));
        const event={eventId:`live-character-primary:${this.scene.generation}:${object.objectId}:${frame.tick}`,eventKind:'character-immediate',
          objectId:object.objectId,resourceId:object.resourceId,playerIndex:object.playerIndex,sourceRole:'primary',sourceEffectName:source.name,
          effectName,blue,firstTick:frame.tick,startTimeMs:frame.timeMs,
          initialLogicPosition:Object.fromEntries(['x','y','z'].map((key,index)=>[key,origin.logicPosition[index]])),
          initialUpdateChunksMs:[],initialCatchupMs:0,nativeInitialAngleDegrees:object.attackAngle,
          initialParentAlpha:1,initialParentScale:1,defaultExtraScale:1,bonusScale:1,forceFollowParent:false,effectiveLoop:false,
          observations:[observation],removalTimeMs:null,requiresParentAngleReference:followsAngle,
          parentAnglePolicy:CHARACTER_PARENT_ANGLE_REFERENCE,
          provenance:{nativeGateSourceAndMuzzleVerified:true,originalRenderClockRecovered:false,originalSeedRecovered:false,
            ...(gadgetShot?{triggerProjectileObjectId:gadgetShot.objectId,triggerProjectileResourceId:gadgetShot.resourceId}:{}),
            ...(source.receipt?{skillSelectionReceipt:source.receipt}:{}),
            scheduledEffectMode:'explicit false reference',sourceChannel:'primary only',skillCandidateIds:source.skillCandidateIds}};
        const instance=buildCompiledAreaReference(event,gusMuzzleProfile(this.profile,effectName),this.manifest,{incremental:true,environmentFlip:false});
        const entry={lifeKey:key,event,instance};this.instances.push(instance);this.running.set(event.eventId,entry);this.diagnostics.requests++;
      }catch(error){this.skip(error.message);}
    }
    for(const[id,entry]of this.running){
      const object=current.get(entry.lifeKey)?.object;
      if(object&&entry.event.observations.at(-1).tick!==frame.tick){
        const observation={tick:frame.tick,timeMs:frame.timeMs,position:{...object.position}};
        if(entry.event.requiresParentAngleReference)observation.parentAngleDegrees=Math.fround(180-this.parentModelAngleForObject(object,frame));
        entry.event.observations.push(observation);if(entry.event.observations.length>2)entry.event.observations.shift();
      }else if(!object&&entry.event.removalTimeMs===null){
        entry.event.removalTimeMs=frame.timeMs;entry.event.parentRelease={visibleAfterRelease:true,reference:'released absent viewer owner; retain last endpoint'};
      }
      try{entry.instance.advanceTo(frame.timeMs);}catch(error){this.skip(error.message);entry.instance.finished=true;}
      if(entry.instance.finished)this.running.delete(id);
    }
    this.lives=current;
    if(this.received.length>this.capacity){
      for(const row of this.received.splice(0,this.received.length-this.capacity))this.frameTimes.delete(row.tick);
      const first=this.received[0].timeMs;this.instances=this.instances.filter(instance=>!instance.finished||instance.event.startTimeMs+instance.durationMs>=first);
    }
  }
}
