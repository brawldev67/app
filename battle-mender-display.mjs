import {BattleCompiledEffects,applyCompiledFxDepth} from './battle-compiled-effects.mjs';
import {withFxLibrary,prepareLiveFxKeys} from './battle-fx-library-bank.mjs';
import {menderBeamMatrices} from './battle-mender-beam.mjs';
import {particleWorldMatrixToViewer} from './battle-particle-placement.mjs';
import {compiledPacketGroupOrder,applyCompiledPacketDepthRange} from './battle-world-pass-order.mjs';

const f=Math.fround;
export class MenderBeamDisplay extends BattleCompiledEffects{
  constructor(renderer,manifest,library){
    super(renderer.scene,manifest);this.renderer=renderer;this.bank=withFxLibrary(this.bank,library);
    this.keys=new Set();this.bones=new WeakMap();
  }
  prepareKeys(keys){return prepareLiveFxKeys(this.bank,keys,this.keys);}
  setFrame(frame){
    const r=this.renderer,map=r.map,sign=r.mapYDirection==='row-up'?1:-1,active=new Set();
    const bodies=frame?.complete===true&&!frame.preview?frame.projectileVisuals??[]:[];
    this.diagnostics.objects={};
    for(const p of bodies){
      const beam=p.menderBeam;if(!beam||!this.keys.has(beam.key))continue;
      const owner=frame.objects.find(o=>o.objectId===beam.ownerId),projectile=frame.objects.find(o=>o.objectId===p.objectId);
      const actor=r.actors.get(beam.player),body=r.projectiles?.entities.get(p.objectId);
      if(owner?.resourceId!==16000101||!actor?.active||!actor.group.visible||actor.spec.skinId!==29001400||!body?.anchor.visible||!projectile?.position)continue;
      const source=beam.source??this.manifest.resources[p.resourceId]?.nativeMetadata?.branches?.menderTargetedBeam;
      if(!source)continue;
      if(!this.bones.has(actor))this.bones.set(actor,actor.root.getObjectByName(source.bone)??null);
      const bone=this.bones.get(actor);if(!bone)continue;
      bone.updateWorldMatrix(true,false);
      // 84eadc..84ece0 composes the source bone with the character root.
      // A successful bone lookup uses its position and geometric mean scale.
      const b=bone.matrixWorld.elements,origin=[f(b[12]+map.width/2),f(map.height/2-sign*b[14]),f(b[13]/f(.6))];
      const relative=actor.group.matrixWorld.clone().invert().multiply(bone.matrixWorld).elements;
      const lengths=[0,4,8].map(i=>f(Math.hypot(relative[i],relative[i+1],relative[i+2])));
      const boneScale=f(Math.cbrt(f(f(lengths[0]*lengths[1])*lengths[2])));
      const t=projectile.position,target=[t.x,t.y,t.z].map(v=>f(f(v)*f(1/300)));
      const age=Math.max(0,((frame.presentationTimeMs??frame.timeMs)-beam.startTimeMs)/1000);
      const widths=source[beam.blue?'blue':'red'].widths,child=Math.floor(age*source.fps+1e-7)%widths.length;
      const matrices=menderBeamMatrices(origin,target,widths[child],source.scale,boneScale);if(!matrices)continue;
      const entity=this.acquire(p.objectId,beam.key);active.add(p.objectId);
      entity.anchor.matrix.fromArray(particleWorldMatrixToViewer(matrices.world,map,r.mapYDirection));
      entity.anchor.matrixWorldNeedsUpdate=true;entity.anchor.visible=true;
      const [sx,,,sy]=matrices.local;entity.sprite.root.matrixAutoUpdate=false;entity.sprite.root.matrix.makeScale(sx,sy,1);entity.sprite.root.matrixWorldNeedsUpdate=true;
      entity.sprite.root.renderOrder=compiledPacketGroupOrder(source.layer,active.size-1,bodies.length);
      const sampled=entity.sprite.sampleReference(age,{frames:{'':0,'#0':child}});
      entity.sprite.root.traverse(node=>{if(node.isMesh){applyCompiledFxDepth(node.material,source.layer);applyCompiledPacketDepthRange(node,source.layer);node.material.polygonOffset=false;}});
      this.diagnostics.objects[p.objectId]={owner:owner.objectId,source:beam.key,origin,target,child,sourceWidth:widths[child],
        bone:source.bone,boneScale,world:matrices.world,local:matrices.local,draws:sampled.draws};
    }
    this.releaseExcept(active);
  }
}
