import * as THREE from '/assets/vendor/three/build/three.module.js';
// Current 89dd74 main-scene layer viewport ranges. These layer numbers are
// separate from compiled World particle layers. Producer byte evidence lives
// in private/battle-surface-depth-range-20261117/renderer-producer.json.
import {nativeMainSceneDepthRange} from './scene-battle-depth-range.mjs';
const bindings=new WeakMap();
const lateMaterials=new WeakMap();
const maskedMaterials=new WeakMap();
function maskedMainMaterial(material){
  if(!material.depthWrite)return material;
  if(maskedMaterials.has(material))return maskedMaterials.get(material);
  const copy=material.clone();copy.depthWrite=false;
  maskedMaterials.set(material,copy);
  return copy;
}
// Main-5 opaque is dispatched after transparent characters and packet 5.
// Three's opaque queue always runs before its transparent queue. Keep the
// source blend semantics while scheduling these rare materials in the late queue.
function lateMainMaterial(material){
  if(lateMaterials.has(material))return lateMaterials.get(material);
  const late=material.clone();late.depthTest=true;late.depthWrite=false;late.depthFunc=THREE.AlwaysDepth;
  if(!material.transparent){late.transparent=true;late.blending=THREE.NoBlending;late.forceSinglePass=true;}
  lateMaterials.set(material,late);lateMaterials.set(late,late);
  return late;
}
let enabled=true;
export function setNativeMainDepthRangesEnabled(value){if(typeof value!=='boolean')throw Error('Explicit main depth-range mode required');enabled=value;}
export function nativeMainDepthRange(layer,transparent=false){return nativeMainSceneDepthRange(layer,transparent);}
export function applyNativeMainDepthRange(node,layer){
  if(!node?.isMesh)throw Error('Main scene depth range belongs to a drawable mesh');
  if(layer===5 && node.userData.battleMainLayer!==5){
    node.material=Array.isArray(node.material)?node.material.map(lateMainMaterial):lateMainMaterial(node.material);
  }
  if((layer===4||layer===6) && node.userData.battleMainLayer!==layer){
    node.material=Array.isArray(node.material)?node.material.map(maskedMainMaterial):maskedMainMaterial(node.material);
  }
  node.userData.battleMainLayer=layer;
  const existing=bindings.get(node);if(existing){existing.layer=layer;return;}
  const record={layer,before:node.onBeforeRender,after:node.onAfterRender};bindings.set(node,record);
  node.onBeforeRender=function(renderer,...args){record.before?.call(this,renderer,...args);let range=[0,1],bound=false;
    if(enabled)try{range=nativeMainDepthRange(record.layer,Boolean(args[3]?.transparent));bound=true;}catch(error){if(!error.message.includes('outside this current native producer scope'))throw error;}
    this.userData.nativeMainDepthRange={layer:record.layer,range,bound};renderer.getContext().depthRange(...range);};
  node.onAfterRender=function(renderer,...args){try{record.after?.call(this,renderer,...args);}finally{renderer.getContext().depthRange(0,1);}};
}
