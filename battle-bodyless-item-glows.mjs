import {groundShadowPlan} from './battle-ground-shadows.mjs';

// Exact initial items_skin rows in APK 70.757 and assets 70.820.1.
// These rows have no body, SCW, shadow, loop, alternate export or random clock.
// Their native Types 8/11/58/63 bypass the Type 1/4 colour, Type 2 appearance,
// Type 68 owner alpha and Types 6/25/33/41/62 conditional alpha branches.
const SOURCES=new Map([
  [18000009,{name:'BoxOfMines',type:8}],
  [18000012,{name:'BoxOfBombs',type:11}],
  [18000149,{name:'OverchargedBoxOfBombs',type:58}],
  [18000158,{name:'BoxOfOverchargedMines',type:63}],
]);
const GLOW_KEY='sc/effects.sc#pickup_glow_green';

function contextKnown(scene,frame,table){
  return scene?.nativeVersion==='70.757'&&scene.assetVersion==='70.820.1'&&table?.assetVersion==='70.820.1'
    &&scene.generation!=null&&Number.isInteger(scene.gameMode)&&scene.gameMode>=0&&scene.gameMode<=90&&scene.gameMode!==12
    &&frame?.complete===true&&frame.preview!==true&&frame.generation===scene.generation
    &&Number.isInteger(frame.tick)&&Number.isFinite(frame.timeMs);
}

// The original embedded body wrapper exists and updates even with a null SC body.
// Its offsets are not present in these inputs. Use the received item position as
// a display reference, without asserting native view+198/+19c/+1a0 or birth time.
export function bodylessItemGroundGlowSample(plan,object,frame){
  const source=SOURCES.get(object?.resourceId),position=object?.position,base=object?.fxState?.base,counter=base?.field_48;
  if(!source||plan?.bodylessItemGroundGlow!==true||plan.itemGroundGlow!==true||plan.groundShadow!==true||plan.groundGlow!==true
    ||plan.spriteKey!==GLOW_KEY||plan.sourceItemName!==source.name||plan.sourceItemType!==source.type
    ||plan.sourceNativeVersion!=='70.757'||plan.sourceAssetVersion!=='70.820.1'
    ||plan.heightBasis!=='received-item-wrapper-reference'||plan.nativeHeightOffsetResolved!==false||plan.nativePositionOffsetResolved!==false
    ||plan.nativeGlowClockResolved!==false||frame?.generation!==plan.sourceGeneration||frame?.tick!==plan.sourceTick
    ||frame.complete!==true||frame.preview===true||object?.kind!=='item'||!Number.isInteger(object.objectId)
    ||plan.objectId!==object.objectId||plan.resourceId!==object.resourceId
    ||!Object.hasOwn(base??{},'field_48')||!Number.isInteger(counter)||counter<0||counter>15||counter!==plan.sourceItemCounter
    ||![position?.x,position?.y,position?.z].every(Number.isFinite)||position.z<0)return null;
  const f=Math.fround,receivedItemHeightReference=position.z/300,h=f(receivedItemHeightReference);
  if(!Number.isFinite(h))return null;
  let alpha=f(counter/5);
  if(alpha>f(.999))alpha=1;
  const sourceGroundGlowScale=f(f(Math.sqrt(f(h*f(.6))))+1);
  // FMSUB has one final float32 rounding. Preserve SC child colour and animation.
  alpha=Math.min(alpha,Math.max(f(.3),f(1-h*f(.3))));
  const sourceGroundGlowAlphaByte=Math.trunc(f(Math.max(0,Math.min(1,alpha))*255));
  return Number.isFinite(sourceGroundGlowScale)?{sourceGroundGlowScale,sourceGroundGlowAlphaByte,
    sourceGroundGlowHeight:h,receivedItemHeightReference}:null;
}

export function appendBodylessItemGroundGlows(plans,frame,shadows){
  const state=plans.bodylessGroundGlowState??={rows:new Map()};
  if(!contextKnown(plans.scene,frame,plans.table)){
    state.rows.clear();delete state.tick;delete state.timeMs;delete state.generation;return;
  }
  if(state.generation!==frame.generation||state.tick!==frame.tick-1||!(frame.timeMs>=state.timeMs))state.rows.clear();
  const rows=new Map();
  for(const object of frame.objects??[]){
    const source=SOURCES.get(object.resourceId);
    // The generated table intentionally leaves these bodyless rows out. A later
    // conflicting body/shadow binding must not silently inherit this source path.
    if(object.kind!=='item'||!source||plans.table.items?.[object.resourceId]||plans.table.shadowOnly?.[object.resourceId]
      ||plans.table.placeholders?.[object.resourceId]!=='no-body'||plans.modelOwned(object))continue;
    const prior=state.rows.get(object.objectId);
    const continuous=prior?.resourceId===object.resourceId&&Object.is(prior.playerIndex,object.playerIndex)&&Object.is(prior.teamIndex,object.teamIndex);
    const first=continuous?prior:{resourceId:object.resourceId,playerIndex:object.playerIndex,teamIndex:object.teamIndex,
      tick:frame.tick,timeMs:frame.timeMs};
    const age=Math.fround((frame.timeMs-first.timeMs)/1000);
    if(!Number.isFinite(age)||age<0)continue;
    const plan={...groundShadowPlan(object.objectId,object.resourceId,GLOW_KEY,{ageSeconds:age}),
      shadowEntityId:'bodyless-item-glow:'+object.objectId,groundGlow:true,itemGroundGlow:true,bodylessItemGroundGlow:true,
      sourceItemName:source.name,sourceItemType:source.type,sourceItemCounter:object.fxState?.base?.field_48,
      sourceNativeVersion:'70.757',sourceAssetVersion:'70.820.1',sourceGeneration:frame.generation,sourceTick:frame.tick,
      heightBasis:'received-item-wrapper-reference',nativeHeightOffsetResolved:false,nativePositionOffsetResolved:false,nativeGlowClockResolved:false,
      referenceFirstTick:first.tick,referenceFirstTimeMs:first.timeMs,rootFrameBasis:'reference-ground-glow-clock-from-first-observation'};
    const sample=bodylessItemGroundGlowSample(plan,object,frame);
    if(!sample)continue;
    rows.set(object.objectId,first);shadows.push({...plan,...sample});
  }
  state.rows=rows;state.tick=frame.tick;state.timeMs=frame.timeMs;state.generation=frame.generation;
}
