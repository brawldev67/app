import * as THREE from '/assets/vendor/three/build/three.module.js';
import {applyCompiledFxDepth} from './battle-compiled-effects.mjs';
import {battlePacketLayer,compiledPacketGroupOrder,applyCompiledPacketDepthRange} from './battle-world-pass-order.mjs';
import {BattleScSprites} from './battle-sc-sprites.mjs';
import {mapPosition} from './battle-timeline.mjs';
import {nativeProjectileVisibility} from './battle-fx-timeline.mjs';
import {nativeProjectileModelZ,projectileSpriteMatrix} from './battle-fx-transform.mjs';
import {projectileShadowScale,projectileGroundGlowScale,shadowEntityId} from './battle-ground-shadows.mjs';
import {pointItemGroundGlowSample} from './battle-point-item-opacity.mjs';
import {bodylessItemGroundGlowSample} from './battle-bodyless-item-glows.mjs';
import {modelItemGroundGlowSample} from './battle-model-item-glows.mjs';
import {scItemBodySample,scItemGroundGlowSample} from './battle-sc-item-glows.mjs';
import {scRemainingItemBodySample} from './battle-sc-item-alpha.mjs';
import {mineBodyTint} from './battle-mine-item.mjs';

export class BattleProjectiles {
  constructor(scene,manifest){
    this.scene=scene;this.manifest=manifest;this.bank=new BattleScSprites(manifest);this.entities=new Map();this.free=new Map();this.created=new Set();this.ready=false;
    this.diagnostics={status:'unprepared',representation:'world-anchor-billboard-reference',nativeScreenProjectionParityVerified:false,nativeLayerParityVerified:true,
      originalPhaseRecovered:false,pixelAspect:'preserved by viewer',worldUnitsPerSCUnit:6.25,depthPolicy:'Battle packet comparison, viewport and depth writes from 89dd74',visible:0,hidden:0};
  }
  async prepare(timeline){
    this.releaseExcept(new Set());this.ready=false;
    if(timeline.projectilePresentation?.status!=='reference-billboard'){this.diagnostics.status='recording-not-bound';return;}
    await Promise.all(timeline.projectilePresentation.spriteKeys.map(key=>this.bank.prepare(key)));this.ready=true;this.diagnostics.status='ready';
    this.diagnostics.recording=timeline.projectilePresentation;
  }
  releaseExcept(ids){
    for(const [id,entity]of this.entities)if(!ids.has(id)){
      entity.anchor.visible=false;this.entities.delete(id);if(!this.free.has(entity.key))this.free.set(entity.key,[]);this.free.get(entity.key).push(entity);
    }
  }
  acquire(id,key){
    let entity=this.entities.get(id);
    if(entity?.key!==key){
      if(entity){this.entities.delete(id);entity.anchor.visible=false;if(!this.free.has(entity.key))this.free.set(entity.key,[]);this.free.get(entity.key).push(entity);}
      entity=this.free.get(key)?.pop();
      if(!entity){const sprite=this.bank.createPrepared(key),anchor=new THREE.Group();anchor.name='recorded-projectile-reference';anchor.add(sprite.root);this.scene.add(anchor);entity={key,sprite,anchor};this.created.add(entity);}
      this.entities.set(id,entity);
    }
    return entity;
  }
  setFrame(frame,{map,camera,direction,cameraFlip=false,itemModelDraws=null}){
    const visuals=this.ready&&frame?.preview!==true?[...(frame?.projectileVisuals??[]),...(frame?.projectileShadows??[])]:[],ids=new Set(visuals.map(shadowEntityId));this.releaseExcept(ids);
    const objects=new Map((frame?.objects??[]).map(object=>[object.objectId,object]));this.diagnostics.visible=0;this.diagnostics.hidden=0;this.diagnostics.objects={};
    const extra=Math.max(0,(frame?.presentationTimeMs??frame?.timeMs??0)-(frame?.timeMs??0))/1000;
    const ordered=visuals.map(plan=>({plan,object:objects.get(plan.objectId)})).filter(row=>row.object&&mapPosition(row.object,map,direction));
    ordered.sort((a,b)=>{const distance=row=>{const p=mapPosition(row.object,map,direction);return (p.x-map.width/2-camera.position.x)**2+((row.object.position?.z??0)/300-camera.position.y)**2+(p.y-map.height/2-camera.position.z)**2;};return distance(b)-distance(a)||a.plan.objectId-b.plan.objectId;});
    for(const [order,{plan,object}]of ordered.entries()){
      const entityId=shadowEntityId(plan),entity=this.acquire(entityId,plan.spriteKey),point=mapPosition(object,map,direction),age=Math.fround(plan.referenceAgeSeconds+Math.fround(extra));
      const visibility=nativeProjectileVisibility({wireLifeState:plan.nativeLifeState,hideFaster:plan.hideFaster,isBeam:plan.isBeam,hideTimeMs:plan.hideTimeMs,
        ageSeconds:age,deathTimerSeconds:plan.referenceDeathTimerSeconds,deltaSeconds:extra});
      const z=object.position?.z??0;
      const itemGroundGlow=pointItemGroundGlowSample(plan,object)??bodylessItemGroundGlowSample(plan,object,frame)??scItemGroundGlowSample(plan,object,frame)
        ??modelItemGroundGlowSample(plan,object,frame,itemModelDraws?.[object.objectId]);
      const scItemBody=scItemBodySample(plan,object,frame);
      const scRemainingItemBody=scRemainingItemBodySample(plan,object,frame);
      if(plan.itemGroundGlow===true&&!itemGroundGlow){entity.anchor.visible=false;continue;}
      if(plan.groundGlow&&z<0){entity.anchor.visible=false;continue;}
      entity.anchor.position.set(point.x-map.width/2,plan.groundShadow?0:(plan.projectileModel?nativeProjectileModelZ(z):z)/300,point.y-map.height/2);entity.anchor.quaternion.copy(camera.quaternion);
      const motion=plan.groundShadow?null:object.presentationProjectileMotion;
      const shadowScale=plan.heightScaled?projectileShadowScale(z):null;
      const travelAngle=motion&&Number.isInteger(motion.angleDegrees)?this.manifest.normalViewAngles?.[motion.angleDegrees]:undefined;
      const normalAngle=travelAngle??plan.normalViewAngle;
      const spriteAngle=Number.isInteger(normalAngle)?(normalAngle+(cameraFlip?180:0))%360:undefined;
      let drawMatrix=cameraFlip&&Number.isInteger(plan.rendering)&&Number.isInteger(spriteAngle)
        ?projectileSpriteMatrix(motion?Math.hypot(...motion.localMatrix.slice(0,2)):plan.localScale,plan.rendering,spriteAngle)
        :shadowScale!==null?[shadowScale,0,0,shadowScale,0,0]:motion?.localMatrix??plan.localMatrix;
      if(plan.groundGlow){
        // Item appearance is a child SC matrix; the height scale belongs to its wrapper.
        drawMatrix=itemGroundGlow?.sourceGroundGlowChildMatrix??drawMatrix;
        const factor=itemGroundGlow?.sourceGroundGlowScale??projectileGroundGlowScale(z);drawMatrix=drawMatrix.map(value=>Math.fround(value*factor));
      }
      const [a,b,c,d,tx,ty]=drawMatrix,k=1/48,sign=direction==='row-up'?-1:1;
      entity.sprite.root.matrixAutoUpdate=false;entity.sprite.root.matrix.set(a*k,c*k*sign,0,tx*k,-b*k*sign,-d*k,0,-ty*k,0,0,k,0,0,0,0,1);entity.sprite.root.matrixWorldNeedsUpdate=true;
      const layer=battlePacketLayer(plan.nativeLayer,5);
      entity.sprite.root.renderOrder=compiledPacketGroupOrder(layer,order,ordered.length,true);
      const spec=entity.sprite.source.spec;
      const clipAge=plan.referencePlaybackAgeSeconds===undefined?age:Math.fround(plan.referencePlaybackAgeSeconds+Math.fround(extra));
      const directionalFrame=plan.rendering===1&&Number.isInteger(spriteAngle)&&plan.rootFrameBasis==='native-view-angle'
        ?Math.min(spec.frames-1,Math.trunc(spriteAngle*spec.frames/360)):undefined;
      const rootFrame=directionalFrame??plan.nativeForcedRootFrame??plan.referenceRootFrame??
        ((plan.referenceStartFrame??0)+Math.floor(Math.fround(clipAge*Math.fround(spec.fps))))%spec.frames;
      if(!Number.isInteger(rootFrame)||rootFrame<0||rootFrame>=spec.frames)throw Error('SC root frame outside source timeline');
      // Item body alpha (battle-initial-item-poses.mjs): ArcadeAmmo's received counter, BulletstormShell's .4.
      const nativeItemAlphaByte=object.kind==='item'&&plan.resourceId===object.resourceId&&plan.groundShadow!==true&&plan.groundGlow!==true
        &&(object.resourceId===18000194&&['sc/effects_brawler_8bit.sc#arcade_def_buddy_sp','sc/effects_brawler_8bit.sc#arcade_def_buddy_sp_red'].includes(plan.spriteKey)
          ||plan.nativeItemAlphaRule==='bulletstorm-shell'
          ||plan.nativeItemAlphaRule==='point-item'&&object.resourceId===18000004&&plan.spriteKey==='sc/effects.sc#blob_pickup')
        &&Number.isInteger(plan.nativeItemAlphaByte)&&plan.nativeItemAlphaByte>=0&&plan.nativeItemAlphaByte<=255?plan.nativeItemAlphaByte:null;
      const sourceAlphaByte=nativeItemAlphaByte??scRemainingItemBody?.nativeItemAlphaByte??scItemBody?.nativeItemAlphaByte??itemGroundGlow?.sourceGroundGlowAlphaByte??null;
      const receivedTint=scRemainingItemBody?.sourceScRemainingTint??scItemBody?.sourceScItemTint??itemGroundGlow?.sourceScItemTint??(sourceAlphaByte===null?null:[1,1,1,sourceAlphaByte/255,0,0,0]);
      // battle-mine-item.mjs (868d84..868ea0): a triggered mine's body pulse overrides multipliers and red add.
      const mineColour=object.kind==='item'&&plan.resourceId===object.resourceId&&plan.groundShadow!==true&&plan.groundGlow!==true?plan.nativeMineColour??null:null;
      const sourceTint=mineBodyTint(mineColour,receivedTint);
      const sampled=entity.sprite.sampleReference(age,{frames:{'':rootFrame},
        ...(sourceTint===null?{}:{tints:{'':sourceTint}})});
      entity.sprite.root.traverse(node=>{if(node.isMesh){applyCompiledFxDepth(node.material,layer);applyCompiledPacketDepthRange(node,layer);}});
      entity.anchor.visible=!visibility.hidden;entity.plan=plan;entity.hidden=visibility.hidden;
      this.diagnostics[visibility.hidden?'hidden':'visible']++;
      this.diagnostics.objects[entityId]={spriteKey:plan.spriteKey,blue:plan.blue,nativeLayer:layer,hidden:visibility.hidden,rootFrame,cameraFlip,normalViewAngle:normalAngle,viewAngle:spriteAngle,rendering:plan.rendering,
        ...(nativeItemAlphaByte===null?{}:{nativeItemAlphaByte}),
        ...(mineColour?{nativeMineColour:mineColour}:{}),
        ...(scItemBody?{scItemBody:true,...scItemBody}:{}),
        ...(scRemainingItemBody?{scRemainingItemBody:true,nativeConstructorResolved:false,nativePositionOffsetResolved:false,
          nativeHeightOffsetResolved:false,nativeClockResolved:false,nativeColourPulseClockResolved:false,...scRemainingItemBody}:{}),
        ...(itemGroundGlow?{itemGroundGlow:true,heightBasis:plan.heightBasis,nativeHeightOffsetResolved:false,nativeGlowClockResolved:false,
          ...(plan.bodylessItemGroundGlow?{bodylessItemGroundGlow:true,nativePositionOffsetResolved:false,sourceItemType:plan.sourceItemType}:{}),
          ...(plan.scItemGroundGlow?{scItemGroundGlow:true,nativePositionOffsetResolved:false,sourceItemType:plan.sourceItemType}:{}),
          ...(plan.modelItemGroundGlow?{modelItemGroundGlow:true,sourceItemType:plan.sourceItemType}:{}),...itemGroundGlow}:{}),
        ...(plan.unrenderedScw?{unrenderedScw:plan.unrenderedScw}:{}),
        rootFrameBasis:plan.rootFrameBasis??(plan.nativeForcedRootFrame!==undefined?'native-special-visual-state':'reference-loop-from-client-first-observation'),randomStartFrameMode:plan.randomStartFrameMode,
        referenceAgeSeconds:age,referenceDeathTimerSeconds:visibility.deathTimerSeconds,draws:sampled.draws,localMatrix:drawMatrix,
        ...(object.presentationProjectileMotion?{presentationReflection:object.presentationProjectileMotion,sourceLocalMatrix:plan.localMatrix}:{})};
    }
    this.diagnostics.pooledInstances=this.created.size;
  }
  dispose(){for(const entity of this.created){entity.anchor.removeFromParent();entity.sprite.dispose();}this.bank.dispose();this.entities.clear();this.created.clear();this.free.clear();}
}
