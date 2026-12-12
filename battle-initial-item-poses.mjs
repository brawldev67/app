import {nativeStartingCameraFlip} from './battle-camera.mjs';
import {initialGroundModelSource,modelItemReferenceContext,isInitialGroundModelLoop,modelItemAppearanceMetadata} from './battle-model-item-glows.mjs';

const mushroom=18000138, wall=18000191, wallCostume=18000196;
const cube=18000010,healingMic=18000192;
const teleport=id=>id>=18000066&&id<=18000069;
export function isShadowMushroomLoop(event){
  return event?.eventKind==='item-loop'&&event.resourceId===mushroom&&event.effectName==='blob_fx';
}
export function isInitialModelItemLoop(event){
  // A generic SCW item's LoopingEffect runs while the item lives (its handle ends at 868494).
  return isInitialGroundModelLoop(event)||isShadowMushroomLoop(event)||event?.eventKind==='item-loop'&&genericScw.has(event.resourceId)||event?.eventKind==='item-loop'&&(
    event.resourceId===cube&&event.effectName==='powerup_fx'||event.resourceId===healingMic
    &&(event.effectName==='damian_def_gadget1_area'||event.effectName==='damian_def_gadget1_area_red'));
}
// The SC ArcadeAmmo item has no 3D model. Its verified infinite emitters are
// bounded by the live item lifetime, independently of the one-shot land sound.
export function isInitialArcadeAmmoLoop(event){
  return event?.eventKind==='item-loop'&&event.resourceId===18000194&&event.effectiveLoop===true
    &&event.liveLifecycle==='observed-arcade-ammo-until-removal'
    &&['arcade_def_buddy_sp_loop','arcade_def_buddy_sp_loop_red'].includes(event.effectName);
}
// Exact initial row; a costume remap must not broaden the received start gate.
export function isInitialArcadeAmmoItem(resourceId,skin){
  return resourceId===18000194&&skin?.name==='ArcadeAmmo'&&skin.logic==='ArcadeAmmo'
    &&skin.file==='sc/effects_brawler_8bit.sc'&&skin.loopingEffect==='arcade_def_buddy_sp_loop';
}
export function initialArcadeAmmoBodyAlphaByte(scene,object,skin){
  if(scene?.nativeVersion!=='70.757'||scene.assetVersion!=='70.820.1'||object?.kind!=='item'
    ||!isInitialArcadeAmmoItem(object.resourceId,skin)||skin.export!=='arcade_def_buddy_sp'
    ||skin.exportEnemy!=='arcade_def_buddy_sp_red')return null;
  const counter=object.fxState?.base?.field_48;
  if(!Number.isInteger(counter)||counter<0||counter>15)return null;
  // 868694..8686c4 produces s8; 868bb0..868bc4 passes it to the body SC.
  // 5fa30c clamps, multiplies by 255 in float32 and truncates to display+0xc.
  const f=Math.fround;
  let alpha=f(counter/5);
  if(alpha>f(.999))alpha=1;
  return Math.trunc(f(Math.max(0,Math.min(1,alpha))*255));
}
// 868758..868784: an item of type 0x44 (BulletstormShell, Pierce's shells; f52784..f52798)
// keeps its body alpha only for the battle's own player (item+0x3c vs 0x10adde0); everyone
// else, a spectator included, sees it at .4. 5fa30c then truncates .4 x 255 to 102.
export function bulletstormShellAlphaByte(scene,object,skin){
  if(object?.kind!=='item'||skin?.logic!=='BulletstormShell')return null;
  const own=scene?.observerContext?.ownPlayerIndex;
  if(Number.isInteger(own)&&own>=0&&own===object.playerIndex)return null;
  return Math.trunc(Math.fround(Math.fround(.4)*255));
}
// 868b18..868b84: the item view starts the row's LoopingEffect (f52988, 851354) once the received
// counter base.field_48 is >= 1 and view+1f0 is set (non-12 updates, as for Point); only types
// 0x20/0x31/0x35 branch elsewhere, and the types below are none of them. On removal 8683fc..868484 stops the
// handle with 84ae30 (generators stop, live particles keep their lifetimes); only type 0x37 destroys it.
// Types from the ItemData Type parser: BulletstormShell 0x44 (f52798), SoulCollectorSoul 0x2c (f52438),
// Money 0xa (f51f70). The update reaches 868b18 for them without a type branch (8686a0..8689cc).
const fieldGatedLoopItems=new Map([[18000168,'BulletstormShell'],[18000169,'BulletstormShell'],[18000170,'BulletstormShell'],
  [18000123,'SoulCollectorSoul'],[18000124,'SoulCollectorSoul'],[18000125,'SoulCollectorSoul'],[18000126,'SoulCollectorSoul'],
  [18000127,'SoulCollectorSoul'],[18000128,'SoulCollectorSoul'],[18000129,'SoulCollectorSoul'],[18000011,'Money']]);
export function bulletstormShellLoopContext(scene,object,skin){
  return scene?.nativeVersion==='70.757'&&scene.assetVersion==='70.820.1'&&object?.kind==='item'
    &&fieldGatedLoopItems.get(object.resourceId)===skin?.logic&&scene.generation!=null
    &&Number.isInteger(scene.gameMode)&&scene.gameMode>=0&&scene.gameMode<=90&&scene.gameMode!==12;
}
// Start reference: the first complete frame of this generation whose field_48 is 1..15
// (the first observation when field_48 is never received).
export function bulletstormShellLoopStart(scene,frame,object,first){
  if(frame.preview===true||frame.complete!==true||frame.generation!==scene.generation)return null;
  first.shellGeneration=frame.generation;
  first.shellFirstReceived??={tick:frame.tick,timeMs:frame.timeMs,position:{...object.position}};
  const base=object.fxState?.base;
  if(base!=null&&Object.hasOwn(base,'field_48')){
    first.shellVisibilityObserved=true;
    if(!Number.isInteger(base.field_48)||base.field_48<1||base.field_48>15)return null;
    return {tick:frame.tick,timeMs:frame.timeMs,position:{...object.position},
      visibilitySource:'received item base.field_48',visibilityValue:base.field_48};
  }
  if(first.shellVisibilityObserved)return null;
  return {...first.shellFirstReceived,position:{...first.shellFirstReceived.position},
    visibilitySource:'first-observation display reference'};
}
export function isBulletstormShellLoop(event){
  return event?.eventKind==='item-loop'&&fieldGatedLoopItems.has(event.resourceId)&&event.effectiveLoop===true
    &&event.liveLifecycle==='observed-shell-until-removal';
}
export function initialArcadeAmmoLoopStart(frame,object,first){
  first.arcadeGeneration=frame.generation;
  const base=object.fxState?.base;
  if(base!=null&&Object.hasOwn(base,'field_48')){
    // fdac00 receives the unsigned four-bit counter; 868b18 requires >=1.
    // The constructor's value 5 is not evidence for a missing received value.
    first.arcadeVisibilityObserved=true;
    if(!Number.isInteger(base.field_48)||base.field_48<1||base.field_48>15)return null;
    return {tick:frame.tick,timeMs:frame.timeMs,position:{...object.position},
      visibilitySource:'received item base.field_48',visibilityValue:base.field_48};
  }
  if(first.arcadeVisibilityObserved)return null;
  // Legacy input keeps its display reference. This is not a native view birth.
  return {tick:first.tick,timeMs:first.timeMs,position:{...first.position},
    visibilitySource:'first-observation display reference'};
}
// Item types with no branch of their own in the item view: neither the constructor
// (8658a0..867c14) nor the update dispatch (8690a0..86a670) tests 31 (RuffsBuff) or
// 43 (WeaponThrowerWeapon, Thunder Frog's landed frogs). Their SCW at view+200 gets the
// starting-camera yaw once (8663e4..866438), loops its clip and follows the item
// position (86a50c..86a568). These rows have no ground glow, generated shadow or SC body.
const genericScw=new Set([18000070,18000071,18000197,18000198]);
export function initialItemLoopHasModel(id){return !!initialGroundModelSource(id)||id===mushroom||id===cube||id===healingMic||genericScw.has(id);}
export function initialItemModelId(object,defaultAppearance){
  if(object.kind!=='item')return null;
  if(initialItemLoopHasModel(object.resourceId)||teleport(object.resourceId)||object.resourceId===wall)return object.resourceId;
  return defaultAppearance&&object.resourceId===wallCostume?wall:null;
}

function itemSide(scene,frame,object){
  if(!Number.isInteger(object.teamIndex))return null;
  if(scene.gameMode===83&&scene.observerContext?.ownPlayerIndex===-1)return object.teamIndex===0?'blue':'red';
  const context=frame.projectileOwnerContext??frame.projectileContext;
  if(context?.teamPolicy!=='native-non-br'||!Number.isInteger(context.viewTeam))return null;
  const signed=context.playerTeamOverrides?.[object.playerIndex];
  if(!Number.isInteger(signed)&&scene.roster?.some(row=>row.playerIndex===object.playerIndex))return null;
  const team=Number.isInteger(signed)&&signed!==-1?signed:object.teamIndex;
  return team===context.viewTeam?'blue':'red';
}

export class InitialItemModelPoses{
  constructor(scene){this.scene=scene;this.lastGeneration=null;this.lastTick=null;this.previous=new Map();}
  append(frame){
    if(this.scene.assetVersion!=='70.820.1')return [];
    const current=new Map(),plans=[];
    const continuous=frame.generation===this.lastGeneration&&frame.tick===this.lastTick+1;
    if(frame.complete!==false)for(const o of frame.objects){
      const modelId=initialItemModelId(o,this.scene.defaultAppearance===true);if(modelId===null)continue;
      const groundSource=initialGroundModelSource(modelId);
      if(groundSource&&!modelItemReferenceContext(this.scene,frame,o))continue;
      const prev=continuous&&(!groundSource||frame.timeMs>=this.lastTimeMs)?this.previous.get(o.objectId):null;
      const same=prev?.resourceId===o.resourceId&&(!groundSource||Object.is(prev.playerIndex,o.playerIndex)&&Object.is(prev.teamIndex,o.teamIndex));
      const life=same?prev:{resourceId:o.resourceId,firstTimeMs:frame.timeMs,origin:o.position?{...o.position}:null,side:null,
        ...(groundSource?{playerIndex:o.playerIndex,teamIndex:o.teamIndex}:{})};
      life.side??=itemSide(this.scene,frame,o);current.set(o.objectId,life);
      const generic=genericScw.has(modelId);
      const isPad=teleport(modelId),sharedModel=!!groundSource||isPad||modelId===cube||modelId===healingMic||generic;
      const plan={objectId:o.objectId,wireId:o.resourceId,modelId,firstTimeMs:life.firstTimeMs,side:life.side??(sharedModel?'shared':null),
        sharedModel,mainLayer:isPad?2:3,generatedShadow:groundSource?groundSource.generatedShadow:modelId!==healingMic&&!generic,
        ...(groundSource?{sourceGroundModel:true,modelSource:groundSource.model,modelGeometry:groundSource.geometry,modelFrames:groundSource.frames,
          sourceGeneration:frame.generation,sourceTick:frame.tick,nativeModelClockResolved:false,nativePositionOffsetResolved:false,
          modelClockBasis:'reference-model-clock-from-first-observation',...modelItemAppearanceMetadata(groundSource,life.firstTimeMs)}:{})};
      if(!plan.side)plan.reason='item-team-unavailable';
      else if(modelId!==wall){
        // 8663e4..866438 sets the initial yaw once for these SCWs.
        const loadedTeam=this.scene.observerContext?.loadingOwnPlayerTeam;
        const team=Number.isInteger(loadedTeam)&&loadedTeam>=0?loadedTeam:(frame.projectileOwnerContext??frame.projectileContext)?.viewTeam;
        const flip=Number.isInteger(team)&&team>=0?nativeStartingCameraFlip(team,this.scene.gameMode):null;
        if(flip===null)plan.reason='item-starting-view-unavailable';else plan.yaw=flip?180:0;
        // 867b94..867c10 also changes a cube's colour and size in variation 71.
        if(modelId===cube&&this.scene.gameMode===71)plan.reason='mode-71-cube-colour-source-unavailable';
        if(isPad){
          const wire=o.fxState?.wire,range=teleportClipFrame(wire);
          plan.teleport=true;plan.topPosition=life.origin?{x:life.origin.x,y:life.origin.y,z:0}:null;
          if(range===null)plan.constantBaseOnly=true;
          else{plan.requestedClipFrame=range;plan.teleportState=wire.field_b4;plan.teleportTimer=wire.field_b8;}
        }
      }else{
        // 869cac..869dfc selects the heading and individual speaker groups.
        const wire=o.fxState?.wire;
        if(Number.isInteger(wire?.field_d4)&&wire.field_d4>=0&&wire.field_d4<=1023&&
           Number.isInteger(wire.field_c4)&&wire.field_c4>=0&&wire.field_c4<=3){plan.yaw=-wire.field_d4;plan.speaker=wire.field_c4;}
        else plan.reason='wall-heading-or-speaker-state-unavailable';
      }
      plans.push(plan);
    }
    this.previous=current;this.lastGeneration=frame.generation;this.lastTick=frame.tick;this.lastTimeMs=frame.timeMs;
    if(plans.length)frame.initialItemModelPlans=plans;
    else if(frame.initialItemModelPlans?.some(plan=>plan.sourceGroundModel))frame.initialItemModelPlans=frame.initialItemModelPlans.filter(plan=>!plan.sourceGroundModel);
    return plans;
  }
}

export function teleportClipFrame(wire){
  const state=wire?.field_b4,timer=wire?.field_b8;
  if(!Number.isInteger(state)||state<0||state>3||!Number.isInteger(timer)||timer<0||timer>63)return null;
  if(state===0)return 0;
  const first=state===1?0:state===3?30:120,windowTicks=state===1?20:60,f=Math.fround;
  const elapsed=f((windowTicks-timer)*50*f(.001)),duration=f(windowTicks*50*f(.001));
  return f(first+30*Math.min(duration,Math.max(0,elapsed)));
}

export function itemModelClipFrame(firstTimeMs,timeMs,frameRate,keyframeCount){
  // 896f9c enables play and loop. 896a94..896ae8 wraps only above end+1.
  const cursor=Math.max(0,(timeMs-firstTimeMs)*frameRate/1000);
  const cycle=Math.max(0,Math.ceil(cursor/keyframeCount)-1);
  return Math.min(keyframeCount-1,Math.max(0,cursor-cycle*keyframeCount));
}

export function visibleSpeakerPart(name,state){
  const match=/^speaker([012])_/.exec(name);
  return !match||Number(match[1])===state;
}
