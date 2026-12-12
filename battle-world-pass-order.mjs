// Battle renderer 0x89dd74: compiled packets 0..3 precede the transparent
// RenderSystem layer 7 actor composites; packets 4..6 follow them.
// Three sorts Group.renderOrder before Mesh.renderOrder, so both paths must
// use groups. These numbers are viewer sort keys, not native layer enums.
export const ACTOR_COMPOSITE_GROUP_ORDER = 73.5;

export function compiledPacketGroupOrder(layer, index = 0, count = 1, directSprite = false) {
  if (!Number.isInteger(layer) || layer < 0 || layer > 6)
    throw Error('Unknown compiled packet layer');
  // Within each Layer the +6d0 direct-sprite bank is submitted before +6d8 FX.
  return 70 + layer + (directSprite ? 0 : .125) + index / (10 * (count + 1));
}

export function compiledPacketDepthRange(layer) {
  if (!Number.isInteger(layer) || layer < 0 || layer > 6)
    throw Error('Unknown compiled packet layer');
  // 8a0648 stores [.5,.5] in viewport+16 for packets 0..3;
  // 8a0f9c / 8a1224 use 232090 = [.015625,.25] for 4..6.
  return layer <= 3 ? [.5, .5] : [.015625, .25];
}

// 11059dc maps the CSV Layer string. Item/projectile data getters handle
// their own empty default before calling this parser.
export function battlePacketLayer(value, emptyLayer = 0) {
  if (Number.isInteger(value) && value >= 0 && value < 7) return value;
  if (!value) return emptyLayer;
  // 6aff38 delegates to strcasecmp. Four authored rows spell Object in lowercase.
  return ({groundlow:0, groundhigh:1, groundtop:3, object:4, above:5})[String(value).toLowerCase()] ?? 0;
}

const opaqueScenePass = [6,3,2,0,5,8,4,7,1];
// The initial transparent-1 static queue is consumed at 8a0470/04a4.
// 8a9390 clears its count before the later transparent-1 dispatch.
const transparentScenePass = [61,63,73.32,73.4,60,75.5,62,ACTOR_COMPOSITE_GROUP_ORDER,73.65];
function scenePass(item, transparent) {
  const layer = item.object.userData.battleMainLayer;
  return Number.isInteger(layer) ? (transparent ? transparentScenePass : opaqueScenePass)[layer] : item.groupOrder;
}
export function installBattleSort(renderer) {
  renderer.setOpaqueSort((a,b)=>scenePass(a,false)-scenePass(b,false) || a.groupOrder-b.groupOrder ||
    a.renderOrder-b.renderOrder || a.material.id-b.material.id || a.z-b.z || a.id-b.id);
  renderer.setTransparentSort((a,b)=>scenePass(a,true)-scenePass(b,true) || a.groupOrder-b.groupOrder ||
    a.renderOrder-b.renderOrder || b.z-a.z || a.id-b.id);
}

const bindings = new WeakMap();
const lastPacketMeshes = new WeakMap();
export function hasLateWorldPacket(scene) {
  const meshes=lastPacketMeshes.get(scene);
  if (!meshes) return false;
  let shown=false;
  for (const mesh of meshes) {
    let visible=true, node=mesh;
    while (node && node!==scene) {visible=visible&&node.visible;node=node.parent;}
    if (!node || bindings.get(mesh)?.layer!==6) meshes.delete(mesh);
    else if (visible) shown=true;
  }
  return shown;
}
export function applyCompiledPacketDepthRange(mesh, layer) {
  const range = compiledPacketDepthRange(layer), current = bindings.get(mesh);
  if(layer===6&&(!current||current.layer!==6)){
    let scene=mesh;
    while(scene.parent)scene=scene.parent;
    if(scene.isScene){
      if(!lastPacketMeshes.has(scene))lastPacketMeshes.set(scene,new Set());
      lastPacketMeshes.get(scene).add(mesh);
    }
  }
  if (current) { current.range = range; current.layer=layer; return; }
  const record = {range,layer, before: mesh.onBeforeRender, after: mesh.onAfterRender};
  bindings.set(mesh, record);
  mesh.onBeforeRender = function(renderer, ...args) {
    record.before?.call(this, renderer, ...args);
    renderer.getContext().depthRange(...record.range);
  };
  mesh.onAfterRender = function(renderer, ...args) {
    try { record.after?.call(this, renderer, ...args); }
    finally { renderer.getContext().depthRange(0, 1); }
  };
}
