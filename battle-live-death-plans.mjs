import {nativeCharacterDeathFx} from './scene-battle-death-fx.mjs';
import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';
import {deriveSixModeHudState} from './battle-six-mode-hud-state.mjs';
import {deployableDeathSource,deployableDeathSelection} from './battle-deployable-death-fx.mjs';
const identity=(object,skinId=object.skinOverride?.id)=>`${object.playerIndex}:${object.objectId}:${object.resourceId}:${skinId}`;
const identityFields=['Loop','Follow Parent','Follow Parent Angle','Angle To Spawn Offset','Ignore Initial Angle','Effect Z','Use Forced Z','Forced Z','Follow Bone','Effect Space'];

// 70.820.1 CharacterData.DefaultSkin -> Skins.Conf -> SkinConf.DeathEffect.
// The four default SkinConfs are empty, leaving CharacterData+0xb0 as the source.
const safeDefaultSkins=new Map([[16000123,29000055],[16000212,29000483],[16000226,29000575],[16000273,29001254]]);
export const heistSafeExplosion='safe_explosion';
export const hasHeistSafeDeathSource=scene=>scene?.gameMode===2&&scene.assetVersion==='70.820.1';

function heistSafeSkin(object,scene,frame) {
  if(!hasHeistSafeDeathSource(scene)||frame.complete!==true||object.kind!=='character'||object.playerIndex!==-1||
    object.deathState?.characterType!==6||!Number.isInteger(object.objectId)||!Number.isInteger(object.health)||
    !Number.isInteger(object.teamIndex)||!['x','y','z'].every(key=>Number.isInteger(object.position?.[key])))return;
  const id=safeDefaultSkins.get(object.resourceId),skin=object.skinOverride;
  if(id!==undefined&&(skin==null||skin.id===0||skin.id===id))return id;
}

function identityAlias(name,profile) {
  const chain=[],seen=new Set();let current=name;
  while(true) {
    if(seen.has(current))throw Error('Death effect identity alias cycle');seen.add(current);chain.push(current);
    const definition=profile.effects[current];if(!definition)throw Error('Death effect source definition missing');
    if(definition.components.length!==1||definition.components[0].__class!=='Effect')return {name:current,chain};
    const component=definition.components[0],child=profile.effects[component.Effect?.name];
    if(component.Delay!==0||!child||identityFields.some(field=>JSON.stringify(definition[field])!==JSON.stringify(child[field])))
      throw Error('Death effect wrapper is not an identity alias');
    current=component.Effect.name;
  }
}

function twoTeamMode(gameMode){
  return Number.isInteger(gameMode)&&deriveSixModeHudState({gameMode},null).supported;
}

// The victim's team as the colour helper compares it (mailbox 0436): the received per-player
// override (tag155 false = -1, true = signed 156) when set, else the object's own team.
function victimTeam(object,frame) {
  const context=frame?.projectileContext??frame?.projectileOwnerContext;
  const override=context?.playerTeamOverrides?.[object.playerIndex];
  return Number.isInteger(override)&&override!==-1?override:object.teamIndex;
}

function heistSafeSelection(object,scene,frame,effectsEnabled) {
  const view=scene.observerContext,ownTeam=view?.loadingOwnPlayerTeam,state=object.deathState,team=victimTeam(object,frame);
  if(view?.ownPlayerIndex!==-1||!Number.isInteger(ownTeam)||ownTeam<0||team<0)
    return {unavailable:'native-safe-view-context-unavailable'};
  if(state.hasField_2c8!==true||!Number.isInteger(state.field_2c8)||state.flag_380===true)
    return {unavailable:'native-safe-death-state-unavailable'};
  // 87a4b0..87a6d4 reaches the type-6 default death source with no killer
  // override. 851b30 uses the current actor position/angle, and 87a884 latches.
  return {ownTeam,deathLatchAfter:true,factoryRequests:effectsEnabled?[{effectName:heistSafeExplosion,
    enemy:team!==ownTeam,initialAngleDegrees:state.field_2c8}]:[]};
}

// Sirius's shadows (type 31, battle-live-shadow-clones.mjs) die with the copied hero's own death effect:
// 87a494..87a6d4 takes the view skin's SkinConf DeathEffect, else CharacterData DeathEffect, without a
// character-type check, and components_client gives Brawler_Shadowdemon no effect (user 11/29: the shadows
// had no death effect). Their deathState carries no flag_380; it is read as false (provisional).
const shadowClone=object=>Boolean(object?.shadowClone)&&object.deathState?.characterType===31;

export function liveDeathSelection(object,scene,sources,{alreadyHandled=false,effectsEnabled=true,frame=null}={}) {
  const clone=shadowClone(object);
  const sourceSkinId=clone?object.skinOverride?.id:scene.defaultAppearance===true?(scene.roster??[]).find(row=>row.playerIndex===object.playerIndex)?.skinId:object.skinOverride?.id;
  const state=clone?{...object.deathState,characterType:0,flag_380:object.deathState.flag_380??false}:object.deathState;
  const source=sources.profiles[sourceSkinId],view=scene.observerContext;
  // The non-BR helper below was verified in Ball (mode 5). It applies to every two-team mode the
  // viewer knows (the six-mode HUD list); battle-royale modes stay out until libg says otherwise (mailbox 0431).
  if(!twoTeamMode(scene.gameMode)||view?.ownPlayerIndex!==-1||!Number.isInteger(view.loadingOwnPlayerTeam)||view.loadingOwnPlayerTeam<0)
    return {unavailable:'native-death-view-context-unavailable'};
  if(!source||source.brawlerId!==object.resourceId)return {unavailable:'exact-death-skin-source-unavailable'};
  if(!state||state.characterType!==0||typeof state.flag_380!=='boolean'||state.hasField_2c8!==true||!Number.isInteger(state.field_2c8)
    ||!Object.hasOwn(state,'reference_3c8'))return {unavailable:'native-death-state-unavailable'};
  const hasKillerSkin=state.reference_3c8!==null;
  if(hasKillerSkin&&(!Number.isInteger(state.reference_3c8?.id)||!Number.isInteger(state.field_3d0)))return {unavailable:'native-killer-state-unavailable'};
  const character=source.characterSource,skin=source.skinConfSource;
  const allow=character.AllowDeathEffectOverride.toLowerCase();if(!['true','false'].includes(allow))return {unavailable:'death-override-policy-unavailable'};
  const killer=hasKillerSkin?sources.profiles[state.reference_3c8.id]:null;
  if(allow==='true'&&hasKillerSkin&&state.field_3d0>=0&&!killer)return {unavailable:'killer-skin-effect-source-unavailable'};
  // Current six sources have no overcharged death effect or area. The primary
  // source/factory output is identical for flag346 true/false in that case.
  // Keep a missing wire flag unknown; do not write a false value into the frame.
  const overchargeInvariant=!character.DeathEffectOvercharged&&!character.DeathOverchargedAreaEffect;
  if(state.flag_346!==false&&!overchargeInvariant)return {unavailable:'overcharged-death-branch-unavailable'};
  const ownTeam=view.loadingOwnPlayerTeam;
  // The proven non-BR helper compares only team equality with its fixed ownTeam1.
  // Map that predicate to the current own team; packet team values stay intact.
  const relativeTeam=team=>team<0?team:team===ownTeam?1:0;
  const result=nativeCharacterDeathFx({characterType:state.characterType,flag346:false,ownTeam:1,ownPlayerIndex:-1,
    health:object.health,flag380:state.flag_380,alreadyHandled,uniqueProperty:source.uniqueProperty,
    allowDeathOverride:allow==='true',hasKillerSkin,killerTeam:hasKillerSkin?relativeTeam(state.field_3d0):-1,
    characterDeathEffect:character.DeathEffect,skinDeathEffect:skin.DeathEffect,killerKillEffect:killer?.skinConfSource.KillEffect??'',
    parentVisible:effectsEnabled,position:[object.position.x,object.position.y,object.position.z],angle:state.field_2c8,
    // The killer side (0x87a54c) compares the received killer team directly; only the victim takes the override.
    playerIndex:object.playerIndex,teamIndex:relativeTeam(victimTeam(object,frame))});
  return {...result,overchargeStateKnown:typeof state.flag_346==='boolean',overchargeSourceInvariant:overchargeInvariant,
    ownTeam,sourceSkinId:source.skinId,killerSkinId:hasKillerSkin?state.reference_3c8.id:null,
    // 0xf0e8a8: SkinConf DeathSoundVO first, else the CharacterData one.
    deathVoice:skin.DeathSoundVO||character.DeathSoundVO||null};
}

export class LiveDeathPlans {
  constructor(scene,manifest,profile,sources,{capacity=24000,effectsEnabled=true}={}) {
    this.scene=scene;this.manifest=manifest;this.profile=profile;this.sources=sources;this.capacity=capacity;this.effectsEnabled=effectsEnabled;
    this.roster=new Map(scene.roster.map(row=>[row.playerIndex,row]));this.previous=new Map();this.running=new Map();this.retainedAngles=new Map();this.anglePresent=null;
    this.handledSafes=new Set();this.deployableSerial=0;
    this.instances=[];this.frameTimes=new Map();this.received=[];this.serial=0;this.lastTick=null;
    this.diagnostics={status:'ready',observedEdges:0,emitted:0,initialDeadSkipped:0,removalsWithoutDeath:0,discontinuities:0,unsupported:{},
      removalsDoNotCreateDeath:true,recordingSidecarUsed:false,source:'current exact skin/character source and continuous positiveHP-to-zero packets',
      parentUiEffectsEnabled:effectsEnabled,originalParentUiStateRecovered:false,originalSeedRecovered:false,
      clock:'first observed death packet; native gate/source/angle and incremental60Hz particle reference'};
  }
  skip(reason){this.diagnostics.unsupported[reason]=(this.diagnostics.unsupported[reason]??0)+1;}
  hero(object) {
    const row=this.roster.get(object.playerIndex);
    return object.kind==='character'&&(row&&object.resourceId===row.brawlerId&&object.skinOverride?.id===row.skinId||shadowClone(object))
      &&Number.isInteger(object.objectId)&&Number.isInteger(object.health)&&Number.isInteger(object.teamIndex)
      &&['x','y','z'].every(key=>Number.isInteger(object.position?.[key]));
  }
  // fa1380..fa1398 writes actor+2c8 only when bit 0xed is set; otherwise the client object keeps the value it
  // had (the constructor zeroes it, f9f594). A death packet without the bit therefore uses the last +2c8 received
  // for this object since the last gap, or 0 for an object first seen after a gap-free frame (a new client
  // object; a respawned hero gets a new id). Returns a copy with that angle, or null when nothing is to be changed.
  retainedAngle(object){
    const state=object.deathState;
    if(state?.hasField_2c8===true&&Number.isInteger(state.field_2c8)){this.retainedAngles.set(object.objectId,state.field_2c8);return null;}
    if(this.anglePresent&&!this.anglePresent.has(object.objectId)&&!this.retainedAngles.has(object.objectId))this.retainedAngles.set(object.objectId,0);
    if(!state||state.hasField_2c8!==false||!this.retainedAngles.has(object.objectId))return null;
    return {...object,deathState:{...state,hasField_2c8:true,field_2c8:this.retainedAngles.get(object.objectId),field_2c8Retained:true}};
  }
  start(object,frame,life,selection,request,safeSkin,deployableSource) {
    const variants=this.manifest.effectNameVariants[request.effectName];if(!variants)throw Error('Selected death effect variant missing');
    const selectedName=variants[request.enemy?'red':'blue'],alias=identityAlias(selectedName,this.profile);
    // A minion may have no skin override; identity() then keys it by an undefined skin as append() does.
    const skinId=deployableSource?object.skinOverride?.id:safeSkin??object.skinOverride.id;
    const event={eventId:`live-death:${this.scene.generation}:${life.id}:${object.objectId}:${frame.tick}`,eventKind:'character-death',
      objectId:object.objectId,resourceId:object.resourceId,skinId,playerIndex:object.playerIndex,teamIndex:object.teamIndex,
      ownerIdentity:identity(object,skinId),ownerLife:life.id,effectName:alias.name,selectedSourceEffectName:selectedName,sourceEffectName:request.effectName,
      identityAliasChain:alias.chain,firstTick:frame.tick,startTimeMs:frame.timeMs,deathVoice:selection.deathVoice??null,
      initialLogicPosition:{...object.position},observations:[{tick:frame.tick,timeMs:frame.timeMs,position:{...object.position},health:object.health}],
      initialUpdateChunksMs:[],initialCatchupMs:0,nativeInitialAngleDegrees:request.initialAngleDegrees,
      initialParentScale:1,initialParentAlpha:1,defaultExtraScale:1,bonusScale:1,effectiveLoop:false,forceFollowParent:false,blue:!request.enemy,
      rootFlag15:false,rootParentCheck17:false,removalTimeMs:null,sourceSkinScaleApplied:false,
      ...(safeSkin!==undefined?{atRoundEndPresentationTime:true}:{}),
      parentVisibilityPolicy:'native root17 disabled: death FX continues independently of dead or removed body',
      provenance:{trigger:'continuous identical actor positive HP to zero',nativeGate:'87a494',nativeSourcePriority:'87a518..87a6c8',
        angle:'explicit actor2c8',ownTeam:selection.ownTeam,killerSkinId:selection.killerSkinId,
        overchargeStateKnown:selection.overchargeStateKnown,overchargeSourceInvariant:selection.overchargeSourceInvariant,
        ...(deployableSource?{deployableSource:selection.deployableSource,flag380Source:selection.flag380Source}:{}),
        originalRenderInstantRecovered:false,originalSeedRecovered:false}};
    // The safe root is finite and attached to the observed impact point. Its
    // reference samples need no later actor or packet and are seekable.
    const instance=buildCompiledAreaReference(event,this.profile,this.manifest,{environmentFlip:false,incremental:!event.atRoundEndPresentationTime});
    if(event.atRoundEndPresentationTime)instance.finished=true;
    else this.running.set(event.eventId,{event,instance});
    this.instances.push(instance);this.diagnostics.emitted++;
  }
  append(frame) {
    if(this.lastTick!==null&&frame.tick<=this.lastTick)return;
    this.frameTimes.set(frame.tick,frame.timeMs);this.received.push({tick:frame.tick,timeMs:frame.timeMs});
    if(frame.complete===false||this.lastTick!==null&&frame.tick!==this.lastTick+1) {this.previous.clear();this.retainedAngles.clear();this.anglePresent=null;this.diagnostics.discontinuities++;}
    this.lastTick=frame.tick;
    const current=new Map();
    if(frame.complete!==false)for(let object of frame.objects??[]) {
      const safeSkin=heistSafeSkin(object,this.scene,frame);
      const deployableSource=safeSkin===undefined?deployableDeathSource(object,this.scene,frame):null;
      if(safeSkin===undefined&&!deployableSource&&!this.hero(object))continue;
      const angleState=safeSkin===undefined&&!deployableSource?this.retainedAngle(object):null;
      if(angleState)object=angleState;
      const key=identity(object,safeSkin),old=this.previous.get(key);
      const life=old&&!(old.health<=0&&object.health>0)?old.life:{id:deployableSource?'npc-'+(++this.deployableSerial):++this.serial,handled:false};
      current.set(key,{tick:frame.tick,timeMs:frame.timeMs,health:object.health,life,object});
      if(!old&&object.health<=0){this.diagnostics.initialDeadSkipped++;continue;}
      if(!old||old.tick!==frame.tick-1||!(old.health>0)||object.health>0||life.handled)continue;
      if(safeSkin!==undefined&&(old.object.teamIndex!==object.teamIndex||this.handledSafes.has(key)))continue;
      if(deployableSource&&(old.object.teamIndex!==object.teamIndex||!Number.isFinite(old.timeMs)||
        !Number.isFinite(frame.timeMs)||frame.timeMs<old.timeMs||frame.timeMs-old.timeMs>250))continue;
      this.diagnostics.observedEdges++;
      try {
        const selection=deployableSource?deployableDeathSelection(object,this.scene,frame,{effectsEnabled:this.effectsEnabled})
          :safeSkin===undefined?liveDeathSelection(object,this.scene,this.sources,{alreadyHandled:life.handled,effectsEnabled:this.effectsEnabled,frame})
          :heistSafeSelection(object,this.scene,frame,this.effectsEnabled);
        if(selection.unavailable){this.skip(selection.unavailable);continue;}
        if(object.deathState?.field_2c8Retained)this.diagnostics.retainedDeathAngles=(this.diagnostics.retainedDeathAngles??0)+1;
        life.handled=selection.deathLatchAfter;
        if(safeSkin!==undefined&&life.handled)this.handledSafes.add(key);
        for(const request of selection.factoryRequests)this.start(object,frame,life,selection,request,safeSkin,deployableSource);
      } catch(error){this.skip(error.message);}
    }
    if(frame.complete!==false){
      const present=new Set([...current.values()].map(row=>row.object.objectId));
      for(const id of this.retainedAngles.keys())if(!present.has(id))this.retainedAngles.delete(id);
      this.anglePresent=present;
    }
    if(frame.complete!==false)for(const [key,old]of this.previous)if(old.health>0&&!current.has(key))this.diagnostics.removalsWithoutDeath++;
    for(const [id,entry]of this.running) {
      const observed=current.get(entry.event.ownerIdentity),present=observed?.life.id===entry.event.ownerLife?observed:null,rows=entry.event.observations;
      if(present&&rows.at(-1).tick!==frame.tick)rows.push({tick:frame.tick,timeMs:frame.timeMs,position:{...present.object.position},health:present.object.health});
      else if(!present&&frame.complete!==false)entry.event.removalTimeMs??=frame.timeMs;
      if(rows.length>2)rows.splice(0,rows.length-2);
      entry.instance.advanceTo(frame.timeMs);if(entry.instance.finished)this.running.delete(id);
    }
    this.previous=current;
    if(this.received.length>this.capacity) {
      for(const row of this.received.splice(0,this.received.length-this.capacity))this.frameTimes.delete(row.tick);
      const first=this.received[0].timeMs;
      this.instances=this.instances.filter(instance=>!instance.finished||instance.event.startTimeMs+instance.durationMs>=first);
      for(const instance of this.instances){let cut=0;while(cut+1<instance.samples.length&&instance.event.startTimeMs+instance.samples[cut+1].timeMs<first)cut++;
        if(cut)instance.samples.splice(0,cut);}
    }
  }
}
