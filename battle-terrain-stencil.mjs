// libg70.757: 898e74/898f74/898ffc -> 6e7510 -> 8ba814 -> 761888.
// Six explicit controls verify these pass states; this is not full-frame parity.
export function nativeTerrainStencilState(layer,transparent){
  if(!Number.isInteger(layer)||typeof transparent!=='boolean')throw Error('Explicit terrain layer and pass required');
  if(![0,4,6].includes(layer))return null;
  const state={depthTest:true,depthFunc:3,depthWrite:layer===0&&!transparent,stencilWrite:layer!==4};
  if(layer===4)return state;
  return {...state,stencilFunc:layer===6?0x207:0x205,stencilRef:1,
    stencilFuncMask:layer===6?1:0xff,stencilWriteMask:layer===6?1:0,
    stencilFail:0x1e00,stencilZFail:0x1e00,stencilZPass:layer===6?0x1e01:0x1e00};
}

const materialList=mesh=>Array.isArray(mesh.material)?mesh.material:mesh.material?[mesh.material]:[];
function maskKind(mesh){
  const visible=materialList(mesh).filter(material=>material.visible!==false);
  if(!visible.length||!visible.some(material=>material.name==='mask-material'))return 'none';
  return materialList(mesh).every(material=>material.name==='mask-material')?'mask':'mixed';
}

export class BattleTerrainStencil{
  constructor({assetVersion,stencilBuffer=false}={}){
    this.supported=assetVersion==='70.820.1'&&stencilBuffer===true;
    this.cache=new WeakMap();this.owned=new Set();this.active=false;
    this.diagnostics={status:'unprepared',assetVersion,stencilBuffer:stencilBuffer===true,
      nativeVersion:'70.757',nativeWholeFrameParity:false,
      source:'8a3b80 mask clone/filter -> main6; main0 NOTEQUAL1; main4 unchanged',
      colorWrite:'authored material retained; final native GL colorMask unresolved',
      initialClear:'viewer frame clear; native initial-clear producer unresolved'};
  }
  prepare(resources){
    let maskSourceMeshes=0,mixedMaskSourceMeshes=0;
    for(const resource of resources.values())for(const mesh of resource.meshes){
      if(mesh.visible===false)continue;
      const kind=maskKind(mesh);if(kind==='mask')maskSourceMeshes++;else if(kind==='mixed')mixedMaskSourceMeshes++;
    }
    this.active=this.supported&&maskSourceMeshes>0;
    Object.assign(this.diagnostics,{status:this.active?'ready':!this.supported?'unsupported-version-or-stencil-buffer':'no-mask-material',
      maskSourceMeshes,mixedMaskSourceMeshes,maskDrawMeshes:0,maskPlacements:0,groundDrawMeshes:0});
  }
  material(original,layer){
    let variants=this.cache.get(original);if(!variants){variants=new Map();this.cache.set(original,variants);}
    if(variants.has(layer))return variants.get(layer);
    const copy=original.clone(),state=nativeTerrainStencilState(layer,Boolean(original.transparent));
    Object.assign(copy,state);copy.needsUpdate=true;
    // ShaderMaterial.clone duplicates uniforms and drops material callbacks.
    // These variants only own render state; keep the source's live bindings.
    if(original.isShaderMaterial)copy.uniforms=original.uniforms;
    for(const name of ['onBeforeRender','onBeforeCompile','customProgramCacheKey'])
      if(Object.hasOwn(original,name))copy[name]=original[name];
    // A mask changes pass membership, not its authored color, blend or texture.
    // Ground materials can be shared with other layers, so never mutate them.
    variants.set(layer,copy);this.cache.set(copy,new Map([[layer,copy]]));this.owned.add(copy);
    return copy;
  }
  bind(mesh,sourceLayer){
    if(!this.active)return sourceLayer;
    const kind=maskKind(mesh);if(kind==='mixed')return sourceLayer;
    const layer=kind==='mask'?6:sourceLayer;
    if(layer!==0&&layer!==6||layer===6&&kind!=='mask')return layer;
    mesh.material=Array.isArray(mesh.material)?mesh.material.map(material=>this.material(material,layer)):this.material(mesh.material,layer);
    mesh.userData.terrainSourceLayer=sourceLayer;
    if(kind==='mask'){
      this.diagnostics.maskDrawMeshes++;
      this.diagnostics.maskPlacements+=mesh.isInstancedMesh?mesh.count:1;
    }else if(layer===0)this.diagnostics.groundDrawMeshes++;
    return layer;
  }
  dispose(){for(const material of this.owned)material.dispose();this.owned.clear();this.cache=new WeakMap();}
}
