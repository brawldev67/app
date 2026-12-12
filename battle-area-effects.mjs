import * as THREE from '/assets/vendor/three/build/three.module.js';
import {applyCompiledFxDepth} from './battle-compiled-effects.mjs';
import {battlePacketLayer,compiledPacketGroupOrder,applyCompiledPacketDepthRange} from './battle-world-pass-order.mjs';
import {nativeAreaOnceRootFrame} from './scene-battle-area-visuals.mjs';
import {BattleScSprites} from './battle-sc-sprites.mjs';
import {mapPosition} from './battle-timeline.mjs';

export class BattleAreaEffects {
  constructor(scene,manifest){
    this.scene=scene;this.bank=new BattleScSprites(manifest);this.entities=new Map();this.free=new Map();this.created=new Set();this.ready=false;
    this.diagnostics={status:'unprepared',representation:'world-anchor-ground-plane-reference',nativeScreenProjectionParityVerified:false,
      nativeLayerParityVerified:true,originalChildPhaseRecovered:false,worldUnitsPerSCUnit:6.25,
      depthPolicy:'Battle packet comparison, viewport and depth writes from 89dd74'};
  }
  async prepare(timeline){
    this.releaseExcept(new Set());this.ready=false;
    if(timeline.areaPresentation?.status!=='reference-ground-plane'){this.diagnostics.status='recording-not-bound';return;}
    await Promise.all(timeline.areaPresentation.spriteKeys.map(key=>this.bank.prepare(key)));this.ready=true;this.diagnostics.status='ready';this.diagnostics.recording=timeline.areaPresentation;
  }
  releaseExcept(ids){for(const [id,entity]of this.entities)if(!ids.has(id)){entity.anchor.visible=false;this.entities.delete(id);if(!this.free.has(entity.key))this.free.set(entity.key,[]);this.free.get(entity.key).push(entity);}}
  acquire(id,key){
    let entity=this.entities.get(id);
    if(entity?.key!==key){
      if(entity){this.entities.delete(id);entity.anchor.visible=false;if(!this.free.has(entity.key))this.free.set(entity.key,[]);this.free.get(entity.key).push(entity);}
      entity=this.free.get(key)?.pop();
      if(!entity){const sprite=this.bank.createPrepared(key),anchor=new THREE.Group();anchor.name='recorded-area-ground-reference';anchor.add(sprite.root);this.scene.add(anchor);entity={key,sprite,anchor};this.created.add(entity);}
      this.entities.set(id,entity);
    }
    return entity;
  }
  setFrame(frame,{map,direction,cameraFlip=false}){
    const objects=new Map((frame?.objects??[]).map(object=>[object.objectId,object]));
    const visuals=(this.ready&&frame?.preview!==true?frame?.areaVisuals??[]:[]).filter(plan=>mapPosition(objects.get(plan.objectId),map,direction));
    this.releaseExcept(new Set(visuals.map(plan=>plan.objectId)));this.diagnostics.objects={};this.diagnostics.visible=0;this.diagnostics.zeroAlpha=0;
    const extra=Math.max(0,(frame?.presentationTimeMs??frame?.timeMs??0)-(frame?.timeMs??0))/1000;
    for(const [order,plan]of visuals.entries()){
      const entity=this.acquire(plan.objectId,plan.spriteKey),object=objects.get(plan.objectId),point=mapPosition(object,map,direction);
      entity.anchor.position.set(point.x-map.width/2,(object.position?.z??0)/map.unitsPerTile,point.y-map.height/2);
      const [a,b,c,d,tx,ty]=plan.localMatrix,k=1/48,sign=direction==='row-up'?-1:1;
      entity.sprite.root.matrixAutoUpdate=false;entity.sprite.root.matrix.set(a*k,c*k,0,tx*k,0,0,k,0,b*k*sign,d*k*sign,0,ty*k*sign,0,0,0,1);entity.sprite.root.matrixWorldNeedsUpdate=true;
      const layer=battlePacketLayer(plan.nativeLayer);
      entity.sprite.root.renderOrder=compiledPacketGroupOrder(layer,order,visuals.length,true);
      const age=Math.fround(plan.referenceAgeSeconds+Math.fround(extra)),alpha=plan.nativeAlphaByte/255;
      const rootFrame=plan.singlePlayClock?nativeAreaOnceRootFrame(age,plan.singlePlayClock):plan.nativeRootFrame;
      // c44cd4 adds 180 degrees in the flipped view. Camera rotation already
      // supplies this half-turn to points and axes on the world-ground plane.
      const screenAngle=Number.isInteger(plan.nativeWireAngle)?plan.nativeWireAngle+(cameraFlip?180:0):undefined;
      const sampled=entity.sprite.sampleReference(age,{frames:{'':rootFrame,...plan.nativeChildFrames},tints:{'':[1,1,1,alpha,0,0,0]}});
      entity.sprite.root.traverse(node=>{if(node.isMesh){applyCompiledFxDepth(node.material,layer);applyCompiledPacketDepthRange(node,layer);}});
      entity.anchor.visible=true;entity.plan=plan;this.diagnostics[plan.nativeAlphaByte===0?'zeroAlpha':'visible']++;
      this.diagnostics.objects[plan.objectId]={spriteKey:plan.spriteKey,rootFrame,...(screenAngle===undefined?{}:{nativeScreenAngleDegrees:screenAngle,wireAngle:plan.nativeWireAngle}),alphaByte:plan.nativeAlphaByte,blue:plan.blue,
        ...(plan.nativeChildFrames?{nativeChildFrames:plan.nativeChildFrames,capturePercent:plan.capturePercent}:{}),
        nativeLayer:layer,nativeGroundBasis:plan.nativeGroundBasis,referenceChildAgeSeconds:age,draws:sampled.draws,localMatrix:plan.localMatrix};
    }
    this.diagnostics.pooledInstances=this.created.size;
  }
  dispose(){for(const entity of this.created){entity.anchor.removeFromParent();entity.sprite.dispose();}this.bank.dispose();this.entities.clear();this.created.clear();this.free.clear();}
}
