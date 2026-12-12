const f=Math.fround;
const SOURCES=new Map([[18000007,{"name":"Mine","logic":"Mine","file":"sc/effects_brawler.sc","export":"bo_def_mine_blue","exportEnemy":"bo_def_mine_red","layer":"Above","type":6,"showAlways":false}],[18000025,{"name":"ClusterMine","logic":"ClusterMine","file":"sc/effects_brawler.sc","export":"tick_def_atk2","exportEnemy":"tick_def_atk2_red","layer":"Above","shadow":"shadow_normal_circle","type":25,"showAlways":true}],[18000091,{"name":"ElectroTrap","logic":"ElectroTrap","file":"sc/effects_brawler.sc","export":"belle_gadget_trap","exportEnemy":"belle_gadget_trap_red","layer":"Above","type":33,"showAlways":false}],[18000096,{"name":"KickerDudeMine","logic":"KickerDudeMine","file":"sc/effects_brawler.sc","export":"fang_gadget_projectile","exportEnemy":"fang_gadget_projectile_red","layer":"Above","shadow":"shadow_normal_circle","type":25,"showAlways":true}],[18000097,{"name":"KickerDudeMineOC","logic":"KickerDudeMineOC","file":"sc/effects_brawler.sc","export":"fang_def_oc_popcorn","exportEnemy":"fang_def_oc_popcorn_red","layer":"Above","shadow":"shadow_normal_circle","type":25,"showAlways":true}],[18000102,{"name":"SilencerHuggerMine","logic":"SilencerHuggerMine","file":"sc/effects_brawler.sc","export":"otto_def_gajet_mine","exportEnemy":"otto_def_gajet_mine_red","layer":"Above","shadow":"shadow_normal_circle","type":41,"showAlways":false}],[18000147,{"name":"ClusterOverchargedMine","logic":"ClusterOverchargedMine","file":"sc/effects_brawler.sc","export":"tick_def_oc_mine","exportEnemy":"tick_def_oc_mine_red","layer":"Above","randomStartFrame":2,"shadow":"shadow_normal_circle","type":25,"showAlways":true}],[18000152,{"name":"ControllerArchetypeMine","logic":"ControllerArchetypeMine","file":"sc/effects_brawler.sc","export":"sb_controller_bubble","exportEnemy":"sb_controller_bubble_red","layer":"Above","randomStartFrame":2,"shadow":"shadow_normal_circle","type":6,"showAlways":true}],[18000157,{"name":"OverchargedMine","logic":"OverchargedMine","file":"sc/effects_brawler.sc","export":"bo_def_oc_ulti_mine","exportEnemy":"bo_def_oc_ulti_mine_red","layer":"Above","randomStartFrame":2,"type":62,"showAlways":false}],[18000168,{"name":"BulletstormShell","logic":"BulletstormShell","file":"sc/effects_brawler_pierce.sc","export":"pierce_def_item","exportEnemy":"pierce_def_item_red","loopingEffect":"item_blue_loop","layer":"Above","type":68,"showAlways":false}]]);
const SOURCE='initial-sc-received-alpha-v1';
// A default-appearance match draws a skin item (MineMecha) with the row of its LogicItem (Mine).
// Bind it to that row's source; exactSkin still requires the drawn row to equal the source.
const BY_NAME=new Map([...SOURCES.values()].map(source=>[source.name,source]));
const sourceOf=(resourceId,name)=>SOURCES.get(resourceId)??BY_NAME.get(name);
const own=(value,key)=>value!=null&&Object.hasOwn(value,key);
const timer=value=>Number.isInteger(value)&&value>=0&&value<=3150&&value%50===0;
const key=(source,blue)=>source.file+'#'+(blue?source.export:source.exportEnemy);
function contextKnown(scene,frame,table){
  return scene?.nativeVersion==='70.757'&&scene.assetVersion==='70.820.1'&&table?.assetVersion==='70.820.1'
    &&scene.generation!=null&&Number.isInteger(scene.gameMode)&&scene.gameMode>=0&&scene.gameMode<=90&&scene.gameMode!==12
    &&frame?.complete===true&&frame.preview!==true&&frame.generation===scene.generation
    &&Number.isInteger(frame.tick)&&Number.isFinite(frame.timeMs);
}
function exactSkin(source,skin){
  return skin?.name===source.name&&skin.logic===source.logic&&skin.file===source.file
    &&skin.export===source.export&&skin.exportEnemy===source.exportEnemy&&skin.layer===source.layer
    &&(skin.shadow??'')===(source.shadow??'')&&(skin.loopingEffect??'')===(source.loopingEffect??'')
    &&(skin.randomStartFrame??0)===(source.randomStartFrame??0)&&!skin.scw&&!skin.readyExport&&!skin.readyExportEnemy;
}
function nativeFriendly(gameMode,frame,object){
  // 850c90 -> 850cec for variation !=83, compares 10adde8 with fdad60.
  // Require an explicit signed override; absence is not the -1 wire-team fallback.
  if(gameMode===83||!Number.isInteger(object.playerIndex)||!Number.isInteger(object.teamIndex))return null;
  const context=frame.projectileOwnerContext??frame.projectileContext;
  if(context?.teamPolicy!=='native-non-br'||!Number.isInteger(context.viewTeam)||context.viewTeam<0
    ||!own(context.playerTeamOverrides,object.playerIndex))return null;
  const override=context.playerTeamOverrides[object.playerIndex];
  if(!Number.isInteger(override)||Math.abs(override)>63)return null;
  return (override===-1?object.teamIndex:override)===context.viewTeam;
}
function receivedLoadingModeAllowsHiddenCap(frame){
  const context=frame.projectileOwnerContext??frame.projectileContext,source=context?.receivedLoadingMode;
  return context?.teamPolicy==='native-non-br'&&source?.basis==='StartLoadingMessage.battle.field_d0'
    &&source.nativeVersion==='70.757'&&source.assetVersion==='70.820.1'
    &&Number.isSafeInteger(source.generation)&&source.generation>=1&&source.generation===frame.generation
    &&Number.isInteger(source.tick)&&source.tick===frame.tick&&(source.value===1||source.value===2);
}
function receivedAlpha(source,object,frame,gameMode,ownPlayerIndex){
  const base=object.fxState?.base,counter=base?.field_48;
  if(!own(base,'field_48')||!Number.isInteger(counter)||counter<0||counter>15)return null;
  let alpha=f(counter/5);
  if(alpha>f(.999))alpha=1;
  let rule;
  if(source.type===68){
    // 868758..868784 keeps s8 for the actual owner. The existing nonowner .4 path stays unchanged.
    if(!Number.isInteger(ownPlayerIndex)||ownPlayerIndex<0||ownPlayerIndex!==object.playerIndex)return null;
    rule='received-owner-counter';
  }else if(alpha<=f(.4)){
    // 868718..86871c skips the cap before consulting its type/hidden predicates.
    rule='counter-at-or-below-cap';
  }else if(source.showAlways){
    // feaf34 calls f52a40; ItemData+138 is the formal ShowAlways column.
    rule='show-always-counter';
  }else{
    const wire=object.fxState?.wire;
    if(!own(wire,'field_a0')||!own(wire,'field_a4')||!timer(wire.field_a0)||!timer(wire.field_a4))return null;
    if(wire.field_a0>0||wire.field_a4>0)rule='received-visible-timer-counter';
    else{
      // The original condition is battle+140 in {1,2} OR nativeFriendly.
      // Received loading mode 1/2 proves the left side even when ba1bc4 forces 1.
      // Keep the existing same-team branch; neither proof gives a native clock.
      const friendly=nativeFriendly(gameMode,frame,object)===true;
      if(!friendly&&!receivedLoadingModeAllowsHiddenCap(frame))return null;
      alpha=f(.4);rule=friendly?'received-friendly-hidden-cap':'received-loading-mode-hidden-cap';
    }
  }
  const nativeItemAlphaByte=Math.trunc(f(Math.max(0,Math.min(1,alpha))*255));
  return {nativeItemAlphaByte,sourceScRemainingAlphaRule:rule,sourceItemType:source.type,
    sourceScRemainingTint:[1,1,1,nativeItemAlphaByte/255,0,0,0]};
}
export function scRemainingItemBodySample(plan,object,frame){
  const source=sourceOf(object?.resourceId,plan?.sourceItemName);
  if(!source||plan?.scRemainingItemBody!==true||plan.scRemainingSource!==SOURCE
    ||plan.sourceNativeVersion!=='70.757'||plan.sourceAssetVersion!=='70.820.1'
    ||plan.sourceGeneration!==frame?.generation||plan.sourceTick!==frame?.tick||plan.sourceTimeMs!==frame?.timeMs
    ||frame?.complete!==true||frame.preview===true||!Number.isInteger(frame.tick)||!Number.isFinite(frame.timeMs)
    ||!Number.isInteger(plan.sourceGameMode)||plan.sourceGameMode<0||plan.sourceGameMode>90||plan.sourceGameMode===12
    ||object.kind!=='item'||object.bodyComplete!==true||!Number.isInteger(object.objectId)||plan.objectId!==object.objectId
    ||plan.resourceId!==object.resourceId||plan.sourceItemName!==source.name||plan.sourceItemType!==source.type
    ||!Object.is(plan.sourceItemOwner,object.playerIndex)||!Object.is(plan.sourceItemTeam,object.teamIndex)
    ||plan.sourceItemCounter!==object.fxState?.base?.field_48||typeof plan.blue!=='boolean'
    ||plan.spriteKey!==key(source,plan.blue)||plan.groundShadow===true||plan.groundGlow===true||plan.projectileModel===true
    ||plan.nextSpriteKey||(plan.randomStartFrameMode??0)!==(source.randomStartFrame??0)
    ||plan.nativeConstructorResolved!==false||plan.nativePositionOffsetResolved!==false
    ||plan.nativeHeightOffsetResolved!==false||plan.nativeClockResolved!==false||plan.nativeColourPulseClockResolved!==false)return null;
  const sample=receivedAlpha(source,object,frame,plan.sourceGameMode,plan.sourceOwnPlayerIndex);
  return sample&&sample.nativeItemAlphaByte===plan.sourceAlphaByte&&sample.sourceScRemainingAlphaRule===plan.sourceAlphaRule?sample:null;
}
export function appendInitialScItemAlphas(plans,frame,visuals){
  if(!contextKnown(plans.scene,frame,plans.table))return;
  const objects=new Map(),bodies=new Map();
  for(const object of frame.objects??[])objects.set(object.objectId,objects.has(object.objectId)?null:object);
  for(const body of visuals)bodies.set(body.objectId,bodies.has(body.objectId)?null:body);
  for(const [id,object]of objects){
    const source=object?.kind==='item'?sourceOf(object.resourceId,plans.skinRow(object.resourceId)?.name):null,body=bodies.get(id);
    if(!source||object.kind!=='item'||object.bodyComplete!==true||!body||plans.modelOwned(object)
      ||plans.table.shadowOnly?.[object.resourceId]||!exactSkin(source,plans.skinRow(object.resourceId))
      ||body.resourceId!==object.resourceId||typeof body.blue!=='boolean'||body.spriteKey!==key(source,body.blue)
      ||body.groundShadow===true||body.groundGlow===true||body.projectileModel===true||body.nextSpriteKey
      ||(body.randomStartFrameMode??0)!==(source.randomStartFrame??0)
      ||!Number.isFinite(body.referenceAgeSeconds)||body.referenceAgeSeconds<0)continue;
    const sample=receivedAlpha(source,object,frame,plans.scene.gameMode,plans.scene.observerContext?.ownPlayerIndex);
    if(!sample)continue;
    const binding={scRemainingItemBody:true,scRemainingSource:SOURCE,sourceItemName:source.name,sourceItemType:source.type,
      sourceNativeVersion:'70.757',sourceAssetVersion:'70.820.1',sourceGeneration:frame.generation,sourceTick:frame.tick,sourceTimeMs:frame.timeMs,
      sourceGameMode:plans.scene.gameMode,sourceOwnPlayerIndex:plans.scene.observerContext?.ownPlayerIndex,
      sourceItemOwner:object.playerIndex,sourceItemTeam:object.teamIndex,sourceItemCounter:object.fxState.base.field_48,
      sourceAlphaByte:sample.nativeItemAlphaByte,sourceAlphaRule:sample.sourceScRemainingAlphaRule,
      nativeConstructorResolved:false,nativePositionOffsetResolved:false,nativeHeightOffsetResolved:false,nativeClockResolved:false,nativeColourPulseClockResolved:false};
    if(scRemainingItemBodySample({...body,...binding},object,frame))Object.assign(body,binding);
  }
}
