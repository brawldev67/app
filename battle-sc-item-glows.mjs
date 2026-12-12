import {groundShadowPlan} from './battle-ground-shadows.mjs';

// Exact initial SC rows. Corpse is excluded: its constructor colour needs
// battle+140 and a local-player query that are not present in the input contract.
const SOURCES=new Map([
  [18000000,{name:'Health',type:0,body:'soul',glow:'pickup_glow_green',loop:'health_fx'}],
  [18000001,{name:'Speed',type:1,body:'red_pickup',glow:'pickup_glow_green',loop:'health_fx'}],
  [18000008,{name:'SupplyCrate',type:7,body:'red_pickup',glow:'pickup_glow_green',loop:''}],
  [18000011,{name:'Money',type:10,body:'wanted_star_pickup',glow:'pickup_glow_gold',loop:'blob_fx'}],
  [18000013,{name:'BoxOfSelfDestructBombs',type:13,body:'red_pickup',glow:'pickup_glow_green',loop:''}],
]);
const FILE='sc/effects.sc',f=Math.fround;
const key=name=>FILE+'#'+name;
function contextKnown(scene,frame,table){
  return scene?.nativeVersion==='70.757'&&scene.assetVersion==='70.820.1'&&table?.assetVersion==='70.820.1'
    &&scene.generation!=null&&Number.isInteger(scene.gameMode)&&scene.gameMode>=0&&scene.gameMode<=90&&scene.gameMode!==12
    &&frame?.complete===true&&frame.preview!==true&&frame.generation===scene.generation
    &&Number.isInteger(frame.tick)&&Number.isFinite(frame.timeMs);
}
function exactSkin(source,skin){
  return skin?.name===source.name&&skin.logic===source.name&&skin.file===FILE&&skin.export===source.body
    &&skin.exportEnemy===source.body&&(skin.loopingEffect??'')===source.loop&&skin.layer==='Above'
    &&!skin.shadow&&!skin.scw&&!skin.readyExport&&!skin.readyExportEnemy&&(skin.randomStartFrame??0)===0;
}
function sourceInput(plan,object,frame){
  const source=SOURCES.get(object?.resourceId),counter=object?.fxState?.base?.field_48;
  if(!source||plan?.scItemSource!=='default-sc-body-v1'||plan.sourceItemName!==source.name||plan.sourceItemType!==source.type
    ||plan.sourceNativeVersion!=='70.757'||plan.sourceAssetVersion!=='70.820.1'
    ||plan.sourceGeneration!==frame?.generation||plan.sourceTick!==frame?.tick||frame.complete!==true||frame.preview===true
    ||object.kind!=='item'||object.bodyComplete===false||!Number.isInteger(object.objectId)||plan.objectId!==object.objectId||plan.resourceId!==object.resourceId
    ||!Object.hasOwn(object.fxState?.base??{},'field_48')||!Number.isInteger(counter)||counter<0||counter>15
    ||counter!==plan.sourceItemCounter)return null;
  let alpha=f(counter/5);if(alpha>f(.999))alpha=1;
  return {source,alpha};
}
function colour(source,alphaByte,glow){
  // 865d7c..865db0: Type1 clip RGB multipliers 100/100/255 (body),
  // 70/70/255 (glow), with blue additive 255. Other selected Types keep white.
  const component=source.type===1?(glow?70:100)/255:1;
  return [component,component,1,alphaByte/255,0,0,source.type===1?1:0];
}
export function scItemBodySample(plan,object,frame){
  const input=sourceInput(plan,object,frame);
  if(!input||plan.scItemBody!==true||plan.groundShadow===true||plan.groundGlow===true
    ||plan.spriteKey!==key(input.source.body))return null;
  const nativeItemAlphaByte=Math.trunc(f(Math.max(0,Math.min(1,input.alpha))*255));
  return {nativeItemAlphaByte,sourceScItemTint:colour(input.source,nativeItemAlphaByte,false),sourceItemType:input.source.type};
}
export function scItemGroundGlowSample(plan,object,frame){
  const input=sourceInput(plan,object,frame),position=object?.position;
  if(!input||plan.scItemGroundGlow!==true||plan.itemGroundGlow!==true||plan.groundShadow!==true||plan.groundGlow!==true
    ||plan.spriteKey!==key(input.source.glow)||plan.sourceBodySpriteKey!==key(input.source.body)
    ||plan.heightBasis!=='rendered-body-reference'||plan.nativeHeightOffsetResolved!==false
    ||plan.nativePositionOffsetResolved!==false||plan.nativeGlowClockResolved!==false
    ||![position?.x,position?.y,position?.z].every(Number.isFinite)||position.z<0)return null;
  const renderedBodyHeightReference=position.z/300,h=f(renderedBodyHeightReference);
  if(!Number.isFinite(h))return null;
  const sourceGroundGlowScale=f(f(Math.sqrt(f(h*f(.6))))+1);
  const alpha=Math.min(input.alpha,Math.max(f(.3),f(1-h*f(.3))));
  const sourceGroundGlowAlphaByte=Math.trunc(f(Math.max(0,Math.min(1,alpha))*255));
  return Number.isFinite(sourceGroundGlowScale)?{sourceGroundGlowScale,sourceGroundGlowAlphaByte,sourceGroundGlowHeight:h,
    renderedBodyHeightReference,sourceScItemTint:colour(input.source,sourceGroundGlowAlphaByte,true)}:null;
}
export function appendScItemGroundGlows(plans,frame,visuals,shadows){
  const state=plans.scGroundGlowState??={rows:new Map()};
  if(!contextKnown(plans.scene,frame,plans.table)){
    state.rows.clear();delete state.tick;delete state.timeMs;delete state.generation;return;
  }
  if(state.generation!==frame.generation||state.tick!==frame.tick-1||!(frame.timeMs>=state.timeMs))state.rows.clear();
  const objects=new Map(),bodies=new Map(),rows=new Map();
  for(const object of frame.objects??[])objects.set(object.objectId,objects.has(object.objectId)?null:object);
  for(const body of visuals)bodies.set(body.objectId,bodies.has(body.objectId)?null:body);
  for(const [id,object]of objects){
    const source=SOURCES.get(object?.resourceId),body=bodies.get(id);
    if(!source||object.kind!=='item'||!body||plans.modelOwned(object)||plans.table.shadowOnly?.[object.resourceId]||!exactSkin(source,plans.skinRow(object.resourceId))
      ||body.resourceId!==object.resourceId||body.spriteKey!==key(source.body)||body.groundShadow===true||body.projectileModel===true
      ||body.nextSpriteKey||body.randomStartFrameMode!==0||!Number.isFinite(body.referenceAgeSeconds)||body.referenceAgeSeconds<0)continue;
    const binding={scItemSource:'default-sc-body-v1',sourceItemName:source.name,sourceItemType:source.type,
      sourceNativeVersion:'70.757',sourceAssetVersion:'70.820.1',sourceGeneration:frame.generation,sourceTick:frame.tick,
      sourceItemCounter:object.fxState?.base?.field_48};
    const bodyPlan={...body,...binding,scItemBody:true};
    // Missing newly required state retains the old body fallback, but creates no glow.
    if(!scItemBodySample(bodyPlan,object,frame))continue;
    Object.assign(body,binding,{scItemBody:true});
    const prior=state.rows.get(id);
    const continuous=prior?.resourceId===object.resourceId&&Object.is(prior.playerIndex,object.playerIndex)
      &&Object.is(prior.teamIndex,object.teamIndex)&&prior.spriteKey===body.spriteKey&&prior.blue===body.blue;
    const first=continuous?prior:{resourceId:object.resourceId,playerIndex:object.playerIndex,teamIndex:object.teamIndex,
      spriteKey:body.spriteKey,blue:body.blue,tick:frame.tick,timeMs:frame.timeMs};
    const age=f((frame.timeMs-first.timeMs)/1000);
    if(!Number.isFinite(age)||age<0)continue;
    const plan={...groundShadowPlan(id,object.resourceId,key(source.glow),{body}),...binding,
      shadowEntityId:'sc-item-glow:'+id,groundGlow:true,itemGroundGlow:true,scItemGroundGlow:true,blue:body.blue,
      sourceBodySpriteKey:body.spriteKey,referenceAgeSeconds:age,
      heightBasis:'rendered-body-reference',nativePositionOffsetResolved:false,nativeHeightOffsetResolved:false,nativeGlowClockResolved:false,
      referenceFirstTick:first.tick,referenceFirstTimeMs:first.timeMs,rootFrameBasis:'reference-sc-item-ground-glow-clock-from-first-observation'};
    const sample=scItemGroundGlowSample(plan,object,frame);
    if(!sample)continue;
    rows.set(id,first);shadows.push({...plan,...sample});
  }
  state.rows=rows;state.tick=frame.tick;state.timeMs=frame.timeMs;state.generation=frame.generation;
}
