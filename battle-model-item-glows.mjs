import {groundShadowPlan} from './battle-ground-shadows.mjs';

// Exact initial rows: APK 70.757 and assets 70.820.1. Type 2 appearance
// changes the ground glow's child SC; it does not scale the SCW model.
const SOURCES=new Map([
  [18000002,{name:'DamageAndSpeed',type:2,model:'sc3d/item_renamed_power_up_bottle.glb',geometry:'item_renamed_power_up_bottle-e1dd21011903.glb.gz',frames:60,glow:'pickup_glow_green',loop:'power_up_bottle_sparkle',generatedShadow:true}],
  [18000003,{name:'DamageAndSpeedMegaBoss',type:2,model:'sc3d/item_renamed_power_up_bottle.glb',geometry:'item_renamed_power_up_bottle-e1dd21011903.glb.gz',frames:60,glow:'pickup_glow_green',loop:'power_up_bottle_sparkle',generatedShadow:true}],
  [18000015,{name:'Scrap',type:15,model:'sc3d/item_renamed_bolt.glb',geometry:'item_renamed_bolt-3511cf5e75a4.glb.gz',frames:75,glow:'pickup_glow_green',loop:'power_up_bottle_sparkle',generatedShadow:true}],
  [18000099,{name:'InvasionToken',type:38,model:'sc3d/item_renamed_bolt.glb',geometry:'item_renamed_bolt-3511cf5e75a4.glb.gz',frames:75,glow:'pickup_glow_green',loop:'power_up_bottle_sparkle',generatedShadow:true}],
  [18000130,{name:'LastStandCoin',type:45,model:'sc3d/item_renamed_last_stand_coin.glb',geometry:'item_renamed_last_stand_coin-7928730090cb.glb.gz',frames:61,glow:'pickup_glow_gold',loop:'laststand_coin_twinkle',generatedShadow:true}],
  [18000136,{name:'EventCollectToken',type:50,model:'sc3d/item_skull_coin_geo.glb',geometry:'item_skull_coin_geo-b08b48dfebde.glb.gz',frames:74,glow:'pickup_glow_gold',loop:'laststand_coin_twinkle',generatedShadow:true}],
  [18000164,{name:'Treasure',type:66,model:'sc3d/item_treasure_geo.glb',geometry:'item_treasure_geo-f5d787261cca.glb.gz',frames:131,glow:'pickup_glow_gold',loop:'treasure_hunt_pickup',generatedShadow:false}],
].map(([id,row])=>[id,Object.freeze(row)]));

export const initialGroundModelSource=id=>SOURCES.get(id)??null;
const TYPE2_APPEARANCE_CLOCK='reference-type2-ground-glow-appearance-from-model-observation';
export function modelItemAppearanceMetadata(source,firstTimeMs){
  return source?.type===2?{type2AppearanceReference:true,nativeAppearanceClockResolved:false,
    appearanceClockBasis:TYPE2_APPEARANCE_CLOCK,appearanceReferenceFirstTimeMs:firstTimeMs}:{};
}
function type2AppearanceReferenceValid(plan){
  return plan?.type2AppearanceReference===true&&plan.nativeAppearanceClockResolved===false
    &&plan.appearanceClockBasis===TYPE2_APPEARANCE_CLOCK&&Number.isFinite(plan.firstTimeMs)
    &&plan.appearanceReferenceFirstTimeMs===plan.firstTimeMs;
}
// 8658a0 initializes view+1ec to -1; 8688f4..868934 advances it outside mode12.
// Received object presence does not locate that native construction or its update
// deltas. This clock deliberately restarts with the model's display reference.
// e3edb8 is elastic-out (exp2/sin); 86895c..868960 derives the second axis.
// 868984/8689ac write the child SC matrix, not the SCW at view+200.
export function type2ItemAppearanceSample(model,frame){
  const time=frame?.presentationTimeMs??frame?.timeMs;
  if(SOURCES.get(model?.modelId)?.type!==2||!type2AppearanceReferenceValid(model)
    ||frame?.complete!==true||frame.preview===true||model.sourceGeneration!==frame.generation||model.sourceTick!==frame.tick
    ||!Number.isFinite(frame.timeMs)||!Number.isFinite(time)||time<frame.timeMs||model.firstTimeMs>frame.timeMs)return null;
  const f=Math.fround,t=f(Math.min(1,(time-model.firstTimeMs)/1000));
  const x=t===0?0:t===1?1:f(2**f(t*-10)*Math.sin(f(t+f(-.075))*6.283185307179586/f(.3))+1);
  const y=f(f(x*f(.3)+f(.7))*x);
  return {...modelItemAppearanceMetadata(SOURCES.get(model.modelId),model.firstTimeMs),
    referenceAppearanceSeconds:t,sourceGroundGlowChildMatrix:[x,0,0,y,0,0],
    appearanceTransformTarget:'ground-glow-child-sc',appearanceTransformBasis:'70.757:868938..8689ac'};
}

export function modelItemReferenceContext(scene,frame,object){
  return scene?.nativeVersion==='70.757'&&scene.assetVersion==='70.820.1'&&scene.generation!=null
    &&Number.isInteger(scene.gameMode)&&scene.gameMode>=0&&scene.gameMode<=90&&scene.gameMode!==12
    &&frame?.complete===true&&frame.preview!==true&&frame.generation===scene.generation
    &&Number.isInteger(frame.tick)&&Number.isFinite(frame.timeMs)&&object?.kind==='item'&&object.bodyComplete!==false&&Number.isInteger(object.objectId)
    &&SOURCES.has(object.resourceId)&&[object.position?.x,object.position?.y,object.position?.z].every(Number.isFinite)
    // These source rows have DisappearingTime=0. Constructor/reset clears +111;
    // decoder fea7e8 only writes it for a positive DisappearingTime. Do not turn
    // a conflicting explicit input into a fabricated false value.
    &&(!Object.hasOwn(object.fxState?.wire??{},'flag_111')||object.fxState.wire.flag_111===false);
}
export function modelItemSourceBinding(source,skin){
  return !!source&&skin?.name===source.name&&skin.logic===source.name&&skin.scw===source.model
    &&skin.file==='sc/effects.sc'&&skin.layer==='Above'&&skin.loopingEffect===source.loop
    &&!skin.export&&!skin.exportEnemy&&!skin.readyExport&&!skin.readyExportEnemy&&!skin.shadow&&!skin.randomStartFrame;
}
function modelPlan(frame,object){
  const source=SOURCES.get(object?.resourceId),plan=frame?.initialItemModelPlans?.find(row=>row.objectId===object.objectId);
  return source&&plan?.sourceGroundModel===true&&!plan.reason&&plan.modelId===object.resourceId&&plan.wireId===object.resourceId
    &&plan.modelSource===source.model&&plan.modelGeometry===source.geometry&&plan.modelFrames===source.frames
    &&plan.sourceGeneration===frame.generation&&plan.sourceTick===frame.tick&&plan.nativeModelClockResolved===false
    &&plan.nativePositionOffsetResolved===false&&Number.isFinite(plan.firstTimeMs)&&plan.firstTimeMs<=frame.timeMs
    &&(source.type!==2||type2AppearanceReferenceValid(plan))?plan:null;
}
const counterOf=object=>object?.fxState?.base?.field_48;
const counterKnown=object=>Number.isInteger(counterOf(object))&&counterOf(object)>=0&&counterOf(object)<=15;

export function modelItemLoopContext(scene,frame,object,skin){
  return modelItemReferenceContext(scene,frame,object)&&modelItemSourceBinding(SOURCES.get(object.resourceId),skin)
    &&counterKnown(object)&&!!modelPlan(frame,object);
}
export function initialGroundModelLoopStart(scene,frame,object,skin,first){
  if(!modelItemLoopContext(scene,frame,object,skin))return null;
  first.modelReferenceGeneration=frame.generation;first.modelPlayerIndex=object.playerIndex;first.modelTeamIndex=object.teamIndex;
  first.modelReferenceFirstTimeMs=modelPlan(frame,object).firstTimeMs;
  const counter=counterOf(object);if(counter<1)return null;
  return {tick:frame.tick,timeMs:frame.timeMs,position:{...object.position},
    visibilitySource:'received item base.field_48',visibilityValue:counter,
    ...modelItemAppearanceMetadata(SOURCES.get(object.resourceId),modelPlan(frame,object).firstTimeMs)};
}
export function isInitialGroundModelLoop(event){
  const source=SOURCES.get(event?.resourceId);
  return !!source&&event.eventKind==='item-loop'&&event.effectName===source.loop;
}

function glowValues(plan,object,frame){
  const source=SOURCES.get(object?.resourceId),position=object?.position,model=modelPlan(frame,object);
  if(!source||!model||plan?.modelItemGroundGlow!==true||plan.itemGroundGlow!==true||plan.groundGlow!==true||plan.groundShadow!==true
    ||plan.objectId!==object.objectId||plan.resourceId!==object.resourceId||object.kind!=='item'||object.bodyComplete===false
    ||plan.spriteKey!=='sc/effects.sc#'+source.glow||plan.sourceItemName!==source.name||plan.sourceItemType!==source.type
    ||plan.sourceModel!==source.model||plan.sourceGeneration!==frame.generation||plan.sourceTick!==frame.tick
    ||frame.complete!==true||frame.preview===true||plan.heightBasis!=='displayed-scw-model-anchor-reference'
    ||plan.nativePositionOffsetResolved!==false||plan.nativeHeightOffsetResolved!==false||plan.nativeGlowClockResolved!==false
    ||plan.referenceFirstTimeMs!==model.firstTimeMs||!counterKnown(object)||plan.sourceItemCounter!==counterOf(object)
    ||Object.hasOwn(object.fxState?.wire??{},'flag_111')&&object.fxState.wire.flag_111!==false
    ||![position?.x,position?.y,position?.z].every(Number.isFinite)||position.z<0)return null;
  const f=Math.fround,h=f(position.z/300);if(!Number.isFinite(h))return null;
  let alpha=f(counterOf(object)/5);if(alpha>f(.999))alpha=1;
  const sourceGroundGlowScale=f(f(Math.sqrt(f(h*f(.6))))+1);
  alpha=Math.min(alpha,Math.max(f(.3),f(1-h*f(.3))));
  const sourceGroundGlowAlphaByte=Math.trunc(f(Math.max(0,Math.min(1,alpha))*255));
  const appearance=source.type===2?type2ItemAppearanceSample(model,frame):null;
  if(source.type===2&&!appearance)return null;
  return Number.isFinite(sourceGroundGlowScale)?{sourceGroundGlowScale,sourceGroundGlowAlphaByte,sourceGroundGlowHeight:h,...appearance}:null;
}
export function modelItemGroundGlowSample(plan,object,frame,draw){
  const sample=glowValues(plan,object,frame),position=draw?.referencePosition;
  if(!sample||draw?.sourceGroundModel!==true||draw.visible!==true||draw.representation!=='source-item-model'
    ||draw.wireId!==object.resourceId||draw.modelId!==object.resourceId||draw.modelSource!==plan.sourceModel
    ||draw.sourceGeneration!==frame.generation||draw.sourceTick!==frame.tick||draw.nativePositionOffsetResolved!==false
    ||draw.referenceFirstTimeMs!==plan.referenceFirstTimeMs
    ||sample.type2AppearanceReference&&(draw.type2AppearanceReference!==true||draw.nativeAppearanceClockResolved!==false
      ||draw.appearanceClockBasis!==sample.appearanceClockBasis||draw.appearanceReferenceFirstTimeMs!==sample.appearanceReferenceFirstTimeMs)
    ||!['x','y','z'].every(key=>position?.[key]===object.position[key]))return null;
  return {...sample,modelAnchorReference:{...position},modelSource:draw.modelSource,nativePositionOffsetResolved:false};
}
export function appendModelItemGroundGlows(plans,frame,shadows){
  if(plans.table?.assetVersion!=='70.820.1')return;
  for(const object of frame.objects??[]){
    const source=SOURCES.get(object.resourceId),model=modelPlan(frame,object);
    if(!source||!model||!modelItemReferenceContext(plans.scene,frame,object)||!counterKnown(object)
      ||plans.modelOwned(object)||!modelItemSourceBinding(source,plans.table.items?.[object.resourceId])
      ||plans.table.shadowOnly?.[object.resourceId])continue;
    const age=Math.fround((frame.timeMs-model.firstTimeMs)/1000);
    const plan={...groundShadowPlan(object.objectId,object.resourceId,'sc/effects.sc#'+source.glow,{ageSeconds:age}),
      shadowEntityId:'model-item-glow:'+object.objectId,groundGlow:true,itemGroundGlow:true,modelItemGroundGlow:true,
      sourceItemName:source.name,sourceItemType:source.type,sourceItemCounter:counterOf(object),sourceModel:source.model,
      sourceGeneration:frame.generation,sourceTick:frame.tick,heightBasis:'displayed-scw-model-anchor-reference',
      nativePositionOffsetResolved:false,nativeHeightOffsetResolved:false,nativeGlowClockResolved:false,
      referenceFirstTimeMs:model.firstTimeMs,rootFrameBasis:'reference-ground-glow-clock-from-model-observation'};
    const values=glowValues(plan,object,frame);if(values)shadows.push({...plan,...values});
  }
}
