import {groundShadowPlan} from './battle-ground-shadows.mjs';
// Exact initial Point item binding. Native 70.757 and assets 70.820.1 are distinct sources.
export function isInitialPointItem(resourceId,skin){
  return resourceId===18000004&&skin?.name==='Point'&&skin.logic==='Point'
    &&skin.file==='sc/effects.sc'&&skin.export==='blob_pickup'&&skin.exportEnemy==='blob_pickup'
    &&skin.loopingEffect==='blob_fx';
}
export function pointItemSourceKnown(scene,object,skin){
  return scene?.nativeVersion==='70.757'&&scene.assetVersion==='70.820.1'
    &&object?.kind==='item'&&isInitialPointItem(object.resourceId,skin);
}
export function pointItemBodyAlphaByte(scene,object,skin){
  if(!pointItemSourceKnown(scene,object,skin))return null;
  const counter=object.fxState?.base?.field_48;
  if(!Number.isInteger(counter)||counter<0||counter>15)return null;
  // Point is Type 3, outside the separate .4 mask. Original counter/5 and 5fa30c byte setter.
  const f=Math.fround;
  let alpha=f(counter/5);
  if(alpha>f(.999))alpha=1;
  return Math.trunc(f(Math.max(0,Math.min(1,alpha))*255));
}
export function pointItemLoopContext(scene,object,skin){
  // Non-12 updates set view+1f0. Mode 12 needs constructor/timer history that is not reconstructed.
  return pointItemSourceKnown(scene,object,skin)&&scene.generation!=null&&Number.isInteger(scene.gameMode)
    &&scene.gameMode>=0&&scene.gameMode<=90&&scene.gameMode!==12;
}
export function pointItemLoopSource(scene,object,skin,effect){
  const components=effect?.components,c=components?.[0];
  return pointItemLoopContext(scene,object,skin)&&effect?.Loop===true&&effect['Follow Parent']===true
    &&effect['Follow Parent Angle']===false&&effect['Enemy Version']===null
    &&components?.length===1&&c?.__class==='Emitter'&&c.Emitter?.name==='gem_twinkle'
    &&c.Delay===0&&c.Layer===5&&c['Ground Basis']===false&&c.Scale===1
    &&c['Use Parent Space']===false&&c['Use Parent Angle']===false;
}
export function initialPointLoopStart(scene,frame,object,first){
  if(frame.preview===true||frame.complete!==true||frame.generation!==scene.generation)return null;
  first.pointGeneration=frame.generation;
  first.pointFirstReceived??={tick:frame.tick,timeMs:frame.timeMs,position:{...object.position}};
  const base=object.fxState?.base;
  if(base!=null&&Object.hasOwn(base,'field_48')){
    first.pointVisibilityObserved=true;
    if(!Number.isInteger(base.field_48)||base.field_48<1||base.field_48>15)return null;
    return {tick:frame.tick,timeMs:frame.timeMs,position:{...object.position},
      visibilitySource:'received item base.field_48',visibilityValue:base.field_48};
  }
  if(first.pointVisibilityObserved)return null;
  return {...first.pointFirstReceived,position:{...first.pointFirstReceived.position},
    visibilitySource:'first-observation display reference'};
}
export function isInitialPointItemLoop(event){
  return event?.eventKind==='item-loop'&&event.resourceId===18000004&&event.effectName==='blob_fx'
    &&event.effectiveLoop===true&&event.liveLifecycle==='observed-point-item-until-removal';
}

const POINT_GLOW_KEY='sc/effects.sc#pickup_glow';

// The original glow formula uses the body's displayed wrapper height. The viewer's
// body height is a source reference; this does not recover native view+1a0.
export function pointItemGroundGlowSample(plan,object){
  const position=object?.position,base=object?.fxState?.base,counter=base?.field_48;
  if(plan?.itemGroundGlow!==true||plan.groundShadow!==true||plan.groundGlow!==true
    ||plan.spriteKey!==POINT_GLOW_KEY||plan.sourceBodySpriteKey!=='sc/effects.sc#blob_pickup'
    ||plan.sourceNativeVersion!=='70.757'||plan.sourceAssetVersion!=='70.820.1'
    ||plan.heightBasis!=='rendered-body-reference'||plan.nativeHeightOffsetResolved!==false
    ||object?.kind!=='item'||object.resourceId!==18000004||plan.resourceId!==object.resourceId
    ||plan.objectId!==object.objectId||!Number.isInteger(object.objectId)
    ||!Object.hasOwn(base??{},'field_48')||!Number.isInteger(counter)||counter<0||counter>15
    ||counter!==plan.sourcePointCounter
    ||![position?.x,position?.y,position?.z].every(Number.isFinite)||position.z<0)return null;
  const f=Math.fround,renderedBodyHeightReference=position.z/300,h=f(renderedBodyHeightReference);
  if(!Number.isFinite(h))return null;
  let bodyAlpha=f(counter/5);
  if(bodyAlpha>f(.999))bodyAlpha=1;
  const sourceGroundGlowScale=f(f(Math.sqrt(f(h*f(.6))))+1);
  // Preserve the source FMSUB's single final f32 rounding; do not round its product separately.
  const alpha=Math.min(bodyAlpha,Math.max(f(.3),f(1-h*f(.3))));
  const sourceGroundGlowAlphaByte=Math.trunc(f(Math.max(0,Math.min(1,alpha))*255));
  if(!Number.isFinite(sourceGroundGlowScale))return null;
  return {sourceGroundGlowScale,sourceGroundGlowAlphaByte,sourceGroundGlowHeight:h,renderedBodyHeightReference};
}

export function pointItemGroundGlowPlan(scene,frame,object,skin,body){
  if(!pointItemLoopContext(scene,object,skin)||(Object.hasOwn(skin,'shadow')&&skin.shadow!=='')
    ||frame?.preview===true||frame?.complete!==true
    ||frame.generation!==scene.generation||!Number.isInteger(frame.tick)||!Number.isFinite(frame.timeMs)
    ||body?.spriteKey!=='sc/effects.sc#blob_pickup'||body.objectId!==object.objectId
    ||body.resourceId!==object.resourceId||body.groundShadow===true||body.projectileModel===true
    ||!Number.isFinite(body.referenceAgeSeconds)||body.referenceAgeSeconds<0)return null;
  const plan={...groundShadowPlan(object.objectId,object.resourceId,POINT_GLOW_KEY,{body}),
    shadowEntityId:'point-glow:'+object.objectId,groundGlow:true,itemGroundGlow:true,blue:body.blue,
    sourceBodySpriteKey:body.spriteKey,sourcePointCounter:object.fxState?.base?.field_48,
    sourceNativeVersion:'70.757',sourceAssetVersion:'70.820.1',
    heightBasis:'rendered-body-reference',nativeHeightOffsetResolved:false,nativeGlowClockResolved:false,
    rootFrameBasis:'reference-ground-glow-clock-from-body'};
  const sample=pointItemGroundGlowSample(plan,object);
  return sample?{...plan,...sample}:null;
}
