import * as THREE from '/assets/vendor/three/build/three.module.js';
import {nativeApplyBoneOrientationRequests} from './scene-character-orientation.mjs';

// The displayed group acts on source Y-up vertices, so it already represents
// the post-skin-basis renderer root. Convert it to native axes, never add B to
// every bone or apply B to this post-root a second time.
export function referencePostRoot(group,map,direction){
  if(map.unitsPerTile!==300||!['row-down','row-up'].includes(direction))throw Error('Explicit recorded map/root convention required');
  const m=group.matrixWorld.elements,sign=direction==='row-up'?1:-1,out=[];
  for(const at of [0,4,8])out.push(m[at]*300,sign*m[at+2]*300,m[at+1]*300);
  out.push((m[12]+map.width/2)*300,(sign*m[14]-map.height/2)*300,m[13]*300);
  return out;
}

// Keep the authored matrices used by copyPose intact. The native renderer
// queues a world-space correction on each matching bone and its descendants.
export function applyNpcAim(entity,rendererMatrix,requests,diagnostic){
  if(!entity.turretRig){
    const targets=requests.flatMap(r=>r.aliases.map(name=>entity.root.getObjectByName(name))).filter(Boolean);
    const nodes=[],names=[],parents=[],descendants=[],world=[],indices=new Map();
    if(targets.length)entity.root.traverse(node=>{
      const i=nodes.length,parent=indices.get(node.parent)??-1;
      indices.set(node,i);nodes.push(node);names.push(node.name);parents.push(parent);world.push(new THREE.Matrix4());
      descendants[i]=targets.includes(node)||descendants[parent]===true;
    });
    entity.turretRig={nodes,names,parents,descendants,world,targets:targets.map(n=>n.name),overridden:[]};
  }
  const rig=entity.turretRig;
  diagnostic={...diagnostic,matchedBones:rig.targets,appliedBones:0};
  if(!rig.targets.length||!requests.some(r=>r.angleDegrees))return diagnostic;
  const pose=rig.nodes.map((node,i)=>{
    // Construct model-space matrices directly, including singular authored parents.
    const m=rig.world[i].copy(node.matrix),parent=rig.parents[i];
    if(parent>=0)m.premultiply(rig.world[parent]);
    const a=m.elements;
    return [a[0],a[1],a[2],a[4],a[5],a[6],a[8],a[9],a[10],a[12],a[13],a[14]];
  });
  const corrected=nativeApplyBoneOrientationRequests({rootMatrix3x4:rendererMatrix,boneMatrices3x4:pose,
    boneNames:rig.names,parentIndices:rig.parents,requests});
  if(corrected.skippedSingularRoot||!corrected.records.length)return diagnostic;
  entity.group.updateWorldMatrix(true,false);
  for(const [i,node] of rig.nodes.entries())if(rig.descendants[i]){
    const a=corrected.boneMatrices3x4[i];
    rig.world[i].set(a[0],a[3],a[6],a[9],a[1],a[4],a[7],a[10],a[2],a[5],a[8],a[11],0,0,0,1);
    node.matrixWorld.multiplyMatrices(entity.group.matrixWorld,rig.world[i]);
    node.matrixWorldAutoUpdate=false;node.matrixWorldNeedsUpdate=false;rig.overridden.push(node);
  }
  diagnostic.appliedBones=corrected.records.length;
  return diagnostic;
}

export function resetNpcAim(entity){
  if(!entity.turretRig)return;
  for(const node of entity.turretRig.overridden){node.matrixWorldAutoUpdate=true;node.matrixWorldNeedsUpdate=true;}
  entity.turretRig.overridden.length=0;
}

