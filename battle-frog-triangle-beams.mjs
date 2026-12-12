import {BattleCompiledEffects,applyCompiledFxDepth} from './battle-compiled-effects.mjs';
import {withFxLibrary,prepareLiveFxKeys} from './battle-fx-library-bank.mjs';
import {menderBeamMatrices} from './battle-mender-beam.mjs';
import {particleWorldMatrixToViewer} from './battle-particle-placement.mjs';
import {compiledPacketGroupOrder,applyCompiledPacketDepthRange} from './battle-world-pass-order.mjs';

import {FROG_TRIANGLE_AREAS,frogTriangleVertices} from './battle-frog-triangle-shape.mjs';
export {FROG_TRIANGLE_AREAS,frogTriangleVertices};

// Built by tools/prepare-targeted-beam-source.py frogs_def_atk_beam.
// Served under live-area-fx/: the viewer server and its worker only pass listed root files.
const SOURCE_URL='/live-area-fx/frog-triangle-beam.json';
const f=Math.fround;

// 0x88c494 spawns one frogs_def_atk_beam per edge when the visual first updates: at vertex k
// (world x/y, z 0) with its target at vertex k+1 (x/300, y/300, z 0); edges 0->1, 1->2, 2->0.
export function frogTriangleBeamPlans(vertices){
  if(!vertices)return [];
  return [0,1,2].map(k=>{
    const [ox,oy]=vertices[k],[tx,ty]=vertices[(k+1)%3];
    return {edge:k,origin:[f(ox/300),f(oy/300),0],target:[f(f(tx)*f(1/300)),f(f(ty)*f(1/300)),0]};
  });
}

export class FrogTriangleBeamDisplay extends BattleCompiledEffects{
  constructor(renderer,manifest,library){
    super(renderer.scene,manifest);this.renderer=renderer;this.bank=withFxLibrary(this.bank,library);
    this.keys=new Set();this.started=new Map();this.source=null;this.diagnostics.objects={};this.diagnostics.skipped={};
  }
  async prepare(){
    if(!this.loading)this.loading=(async()=>{
      const response=await fetch(SOURCE_URL);
      if(!response.ok)throw Error('Frog triangle beam source HTTP '+response.status);
      const source=await response.json();
      if(source.effect!=='frogs_def_atk_beam'||source.layer!==5||!Array.isArray(source.scale)||source.scale.length!==2)
        throw Error('Unexpected frog triangle beam source');
      await prepareLiveFxKeys(this.bank,[source.blue.key,source.red.key],this.keys);
      this.source=source;
    })();
    return this.loading;
  }
  setFrame(frame,context){
    const r=this.renderer,map=r.map,active=new Set();
    this.diagnostics.objects={};
    if(!this.source||frame?.complete!==true||frame.preview){this.releaseExcept(active);return;}
    const areas=(frame.objects??[]).filter(o=>o.kind==='areaEffect'&&FROG_TRIANGLE_AREAS[o.resourceId]);
    const now=frame.presentationTimeMs??frame.timeMs;
    for(const area of areas){
      const vertices=frogTriangleVertices(area);
      if(!vertices){this.diagnostics.skipped[area.objectId]='triangle-shape-not-received';continue;}
      const override=context?.playerTeamOverrides?.[area.playerIndex],team=override===-1?area.teamIndex:override;
      if(!Number.isInteger(team)||!Number.isInteger(context?.viewTeam)){this.diagnostics.skipped[area.objectId]='team-unavailable';continue;}
      const blue=team===context.viewTeam,paint=this.source[blue?'blue':'red'];
      if(!this.keys.has(paint.key))continue;
      const key=`${frame.generation??0}:${area.objectId}`;
      if(!this.started.has(key))this.started.set(key,now);
      const age=Math.max(0,(now-this.started.get(key))/1000);
      for(const plan of frogTriangleBeamPlans(vertices)){
        const id=`${area.objectId}:${plan.edge}`;
        const width=paint.widths[Math.floor(age*this.source.fps+1e-7)%paint.widths.length];
        const matrices=menderBeamMatrices(plan.origin,plan.target,width,this.source.scale,1);if(!matrices)continue;
        const entity=this.acquire(id,paint.key);active.add(id);
        entity.anchor.matrix.fromArray(particleWorldMatrixToViewer(matrices.world,map,r.mapYDirection));
        entity.anchor.matrixWorldNeedsUpdate=true;entity.anchor.visible=true;
        const [sx,,,sy]=matrices.local;entity.sprite.root.matrixAutoUpdate=false;entity.sprite.root.matrix.makeScale(sx,sy,1);entity.sprite.root.matrixWorldNeedsUpdate=true;
        entity.sprite.root.renderOrder=compiledPacketGroupOrder(this.source.layer,active.size-1,areas.length*3);
        const rootFrame=Math.floor(age*this.source.fps+1e-7)%paint.rootFrames;
        const sampled=entity.sprite.sampleReference(age,{frames:{'':rootFrame}});
        entity.sprite.root.traverse(node=>{if(node.isMesh){applyCompiledFxDepth(node.material,this.source.layer);applyCompiledPacketDepthRange(node,this.source.layer);node.material.polygonOffset=false;}});
        this.diagnostics.objects[id]={area:area.objectId,blue,origin:plan.origin,target:plan.target,width,age,draws:sampled.draws};
      }
    }
    for(const key of this.started.keys())if(!areas.some(a=>key.endsWith(':'+a.objectId)))this.started.delete(key);
    this.releaseExcept(active);
  }
}
