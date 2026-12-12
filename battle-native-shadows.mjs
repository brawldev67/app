import * as THREE from '/assets/vendor/three/build/three.module.js';
import {BattleModelProxies} from './battle-model-proxies.mjs';
import {nativeBattleShadowProjection,nativeBattleShadowDirection} from './scene-battle-surface.mjs';

const materials=node=>Array.isArray(node.material)?node.material:node.material?[node.material]:[];
const matrix4=m=>new THREE.Matrix4().set(m[0],m[3],m[6],m[9],m[1],m[4],m[7],m[10],m[2],m[5],m[8],m[11],0,0,0,1);
const vertex=`varying vec2 nativeShadowUv;
#include <common>
#include <skinning_pars_vertex>
void main(){
 #include <skinbase_vertex>
 #include <begin_vertex>
 #include <skinning_vertex>
 #ifdef USE_INSTANCING
 transformed=(instanceMatrix*vec4(transformed,1.)).xyz;
 #endif
 nativeShadowUv=uv;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
}`;
const fragment=`uniform sampler2D nativeCasterOpacity;varying vec2 nativeShadowUv;
void main(){
 #ifdef NATIVE_CASTER_OPACITY
 if(texture2D(nativeCasterOpacity,nativeShadowUv).b<.20000000298023224)discard;
 #endif
 gl_FragColor=vec4(0.);
}`;
class ShadowProxies extends BattleModelProxies{
  sync(){super.sync();for(const [source,proxy]of this.meshes){
    const sourceMaterials=materials(source),proxyMaterials=materials(proxy),layer=source.userData.generatedItemShadow?source.userData.battleMainLayer:source.userData.terrainLayer;
    proxyMaterials.forEach((material,index)=>{const original=sourceMaterials[index];material.visible=original?.visible!==false&&original?.userData?.gameBlendMode===4&&original.name!=='mask-material'&&[0,3,4,8].includes(layer);});
    if(proxyMaterials.every(material=>!material.visible))proxy.visible=false;
  }}
  material(source){
    let result=this.materials.get(source);if(result)return result;
    const opacity=source.uniforms?.opacityTex?.value??null;
    result=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,defines:opacity?{NATIVE_CASTER_OPACITY:1}:{},uniforms:{nativeCasterOpacity:{value:opacity}},
      side:source.side,depthTest:true,depthWrite:true,depthFunc:THREE.LessEqualDepth,colorWrite:false,blending:THREE.NoBlending,
      polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:.5,toneMapped:false});
    this.materials.set(source,result);return result;
  }
}

// Native matrix/texture/receiver kernels. The caller must provide the proven
// main-scene caster gate; this module is disabled until that binding is ready.
export class BattleNativeShadows{
  constructor(renderer,{enabled=false}={}){
    this.renderer=renderer;this.enabled=enabled;this.proxy=new ShadowProxies();this.camera=new THREE.Camera();this.camera.matrixAutoUpdate=false;this.camera.matrixWorldAutoUpdate=false;
    this.receivers=new Set();this.size=new THREE.Vector2();this.clearColor=new THREE.Color();
    this.diagnostics={status:enabled?'unprepared':'disabled',casterBinding:'caller-supplied native gate required',originalDeviceContextRecovered:false,
      sourceLight:true,sourceProjection:true,sourceTextureBias:true,sourcePolygonOffset:[2,.5],sourceReceiverFactor:[.75,1],sourceFacing:[.2,.2,.6],
      viewerOutsideShadowPolicy:'unshadowed outside the finite depth volume; prevents ocean clamp-edge streaks',nativeOutsideVolumeParity:false};
  }
  terrainBounds(terrain,map,direction){
    if(this.boundsCache?.terrain===terrain&&this.boundsCache.map===map&&this.boundsCache.direction===direction)return this.boundsCache;
    terrain.updateMatrixWorld(true);const box=new THREE.Box3(),point=new THREE.Vector3(),instance=new THREE.Matrix4(),world=new THREE.Matrix4(),sign=direction==='row-up'?1:-1;
    terrain.traverse(node=>{if(!node.isMesh||node.isSkinnedMesh||!node.layers.isEnabled(0)||![0,1,2,3,4].includes(node.userData.terrainLayer))return;
      if(!node.geometry.boundingBox)node.geometry.computeBoundingBox();const bounds=node.geometry.boundingBox;
      const add=matrix=>{for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
        point.set(x,y,z).applyMatrix4(matrix);point.set((point.x+map.width/2)*300,(sign*point.z-map.height/2)*300,point.y*300);box.expandByPoint(point);}};
      if(node.isInstancedMesh){for(let i=0;i<node.count;i++){node.getMatrixAt(i,instance);if(Math.abs(instance.determinant())>1e-12)add(world.multiplyMatrices(node.matrixWorld,instance));}}
      else add(node.matrixWorld);
    });
    if(box.isEmpty())throw Error('Native static terrain bounds unavailable');
    return this.boundsCache={terrain,map,direction,boundsMin:box.min.toArray(),boundsMax:box.max.toArray()};
  }
  async prepare(){
    if(!this.enabled)return;
    if(!this.task)this.task=(async()=>{const response=await fetch('/shadow-ui/profile.json');if(!response.ok)throw Error('Native shadow profile HTTP '+response.status);this.profile=await response.json();
      if(this.profile.librarySha256!=='341f52e5b6b3ef7647a527477c56403e356469bbb167c9198355c92a740affaf')throw Error('Native shadow profile binding differs');})();
    await this.task;
  }
  bindReceiver(material){
    if(this.receivers.has(material)||!material.isShaderMaterial||!material.userData?.gameConstants?.includes('SHADOWMAP'))return;
    const v='varying vec3 battleShadowPosition;varying float battleShadowFacing;uniform mat4 battleShadowMatrix;';
    if(!material.vertexShader.includes('gl_Position=projectionMatrix*modelViewMatrix*nativePlacedPosition;')||!material.fragmentShader.includes(' bool silhouetteBody=nativeSilhouette;'))
      throw Error('Native shadow receiver shader insertion point changed');
    material.vertexShader=v+'\n'+material.vertexShader.replace('gl_Position=projectionMatrix*modelViewMatrix*nativePlacedPosition;',
      'battleShadowPosition=(battleShadowMatrix*modelMatrix*nativePlacedPosition).xyz; battleShadowFacing=dot(normalize(objectNormal),vec3(.2,.2,.6));\n gl_Position=projectionMatrix*modelViewMatrix*nativePlacedPosition;');
    material.fragmentShader='varying vec3 battleShadowPosition;varying float battleShadowFacing;uniform highp sampler2DShadow battleShadowmap;uniform bool battleShadowEnabled;uniform float battleShadowBase;\n'+material.fragmentShader
      .replace(' bool silhouetteBody=nativeSilhouette;',` bool inShadowVolume=all(greaterThanEqual(battleShadowPosition,vec3(0.)))&&all(lessThanEqual(battleShadowPosition,vec3(1.)));
 if(battleShadowEnabled&&inShadowVolume){float sourceVisibility=texture(battleShadowmap,battleShadowPosition);
 float visibility=min(sourceVisibility,clamp(3.*battleShadowFacing+.10000000149011612,0.,1.));color.rgb*=mix(battleShadowBase,1.,visibility);}
 bool silhouetteBody=nativeSilhouette;`);
    Object.assign(material.uniforms,{battleShadowMatrix:{value:new THREE.Matrix4()},battleShadowmap:{value:null},battleShadowEnabled:{value:false},
      battleShadowBase:{value:material.userData.gameVariables?.booleans?.enableWorldSpaceOverride ? .85 : .75}});
    material.needsUpdate=true;this.receivers.add(material);
  }
  configure({boundsMin,boundsMax,map,direction,environmentFlip=false,eventModifier65=false}){
    const r=this.renderer;r.getDrawingBufferSize(this.size);const basis=this.profile.bases[`flip${Number(environmentFlip)}-modifier65-${Number(eventModifier65)}`];
    const plan=nativeBattleShadowProjection({viewport:[this.size.x,this.size.y],gpuMaximum:r.capabilities.maxTextureSize,boundsMin,boundsMax,environmentFlip,eventModifier65},basis);
    if(!this.target||this.target.width!==plan.nativeSize[0]||this.target.height!==plan.nativeSize[1]){
      this.target?.dispose();this.depth?.dispose();this.depth=new THREE.DepthTexture(...plan.nativeSize,THREE.UnsignedShortType);
      this.depth.format=THREE.DepthFormat;this.depth.compareFunction=THREE.LessCompare;this.depth.minFilter=this.depth.magFilter=THREE.LinearFilter;this.depth.generateMipmaps=false;
      this.target=new THREE.WebGLRenderTarget(...plan.nativeSize,{depthTexture:this.depth,depthBuffer:true,stencilBuffer:false,generateMipmaps:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
      this.target.depthTexture=this.depth;
    }
    const sign=direction==='row-up'?1:-1,worldToNative=new THREE.Matrix4().set(300,0,0,map.width*150,0,0,sign*300,-map.height*150,0,300,0,0,0,0,0,1),
      view=matrix4(plan.viewMatrix3x4).multiply(worldToNative),projection=matrix4(plan.projectionMatrix3x4),pv=matrix4(plan.projectionViewMatrix3x4),
      bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),textureMatrix=bias.multiply(pv).multiply(worldToNative);
    // Native shadow.vert consumes a combined projection-view matrix. Three's
    // Camera.updateMatrixWorld removes camera scale, which used to strip the
    // 300x viewer-to-native conversion when it was stored in the view matrix.
    this.camera.matrix.identity();this.camera.matrixWorld.identity();this.camera.matrixWorldInverse.identity();
    this.camera.projectionMatrix.copy(pv).multiply(worldToNative);this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    for(const material of this.receivers){material.uniforms.battleShadowMatrix.value.copy(textureMatrix);material.uniforms.battleShadowmap.value=this.depth;material.uniforms.battleShadowEnabled.value=this.enabled;}
    this.diagnostics.targetSize=plan.nativeSize;this.diagnostics.bounds={min:boundsMin,max:boundsMax};this.diagnostics.projection=plan.orthographicArguments;
    this.diagnostics.environmentFlip=environmentFlip;this.diagnostics.nativeLightDirection=nativeBattleShadowDirection({environmentFlip,eventModifier65});
    this.diagnostics.orientationBinding='camera/global144f158 -> native89917c light; source world/caster positions unchanged';
    this.diagnostics.casterProjection='native combined projection-view; viewer-to-native scale preserved once';
  }
  render(casterRoots,context){
    if(!this.enabled||!this.profile){for(const material of this.receivers)material.uniforms.battleShadowEnabled.value=false;return;}
    if(context.casterGateVerified!==true)throw Error('Native shadow caster binding must be explicit');
    for(const root of context.receiverRoots)root.traverse(node=>{for(const material of materials(node))this.bindReceiver(material);});
    this.configure(context);this.proxy.setRoots(casterRoots);this.proxy.sync();
    const r=this.renderer,target=r.getRenderTarget(),auto=r.autoClear,alpha=r.getClearAlpha(),viewport=r.getViewport(new THREE.Vector4()),scissor=r.getScissor(new THREE.Vector4()),test=r.getScissorTest();r.getClearColor(this.clearColor);
    try{r.setRenderTarget(this.target);r.setScissorTest(false);r.getContext().depthRange(0,1);r.setClearColor(0,0);r.autoClear=false;r.clear(true,true,true);r.render(this.proxy.scene,this.camera);
      this.diagnostics.status='ready';this.diagnostics.receivers=this.receivers.size;this.diagnostics.casters=this.proxy.diagnostics.meshes;}
    finally{r.setRenderTarget(target);r.setViewport(viewport);r.setScissor(scissor);r.setScissorTest(test);r.setClearColor(this.clearColor,alpha);r.autoClear=auto;r.getContext().depthRange(0,1);}
  }
  renderTerrain(terrain,{map,direction,frame,environmentFlip=false,generatedItems}){
    if(!this.enabled){for(const material of this.receivers)material.uniforms.battleShadowEnabled.value=false;return;}
    if(!terrain?.group.visible||!this.profile)return;
    this.renderer.getDrawingBufferSize(this.size);
    const state=frame?.tileStateIndex??JSON.stringify(frame?.openTiles??[]),key=`${map.id}:${direction}:flip${Number(environmentFlip)}:${this.size.x}x${this.size.y}:${state}:${generatedItems?.key??''}`;
    if(this.renderedKey===key&&this.renderedTerrain===terrain.group){for(const material of this.receivers)material.uniforms.battleShadowEnabled.value=true;
      this.diagnostics.cacheHits=(this.diagnostics.cacheHits??0)+1;return;}
    const bounds=this.terrainBounds(terrain.group,map,direction);
    const itemRoots=generatedItems?.roots??[];
    this.render([terrain.group,...itemRoots],{...bounds,map,direction,receiverRoots:[terrain.group,...itemRoots],casterGateVerified:true,environmentFlip,eventModifier65:false});
    this.diagnostics.generatedItems=itemRoots.length;
    this.renderedKey=key;this.renderedTerrain=terrain.group;this.diagnostics.mapRenders=(this.diagnostics.mapRenders??0)+1;
    this.diagnostics.cachePolicy='terrain identity, tile state, native camera flip, row orientation, physical viewport and generated item poses';
    this.diagnostics.casterBinding='terrain addSprite3D/showTile and item UseGeneratedShadow; source layers0/3/4/8, opaque material4, mask-material excluded';
    this.diagnostics.characterShadows='excluded: separate Character source node binding remains outside this map-only pass';
  }
  dispose(){this.proxy.dispose();this.target?.dispose();this.depth?.dispose();}
}
