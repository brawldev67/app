import * as THREE from '/assets/vendor/three/build/three.module.js';
import {BattleModelProxies} from './battle-model-proxies.mjs';
import {sha256Hex} from './battle-digest.mjs';
import {applyNativeMainDepthRange} from './battle-native-depth-ranges.mjs';
import {ACTOR_COMPOSITE_GROUP_ORDER} from './battle-world-pass-order.mjs';
import {authoredVertexContexts,transformAuthoredVertexPoint} from './battle-authored-vertex.mjs';
import {bushPresentationContext, actorBushPresentation, REFERENCE_BUSH_OPACITY} from './battle-bush-opacity.mjs';
import {nativeBattleOutlineScreenScale,nativeBattleOutlineRadii,nativeBattleOutlineColor,nativeImpostorAtlasGrowth,
  nativeBattleImpostorShader,nativeBattleImpostorCrop,nativeBattleImpostorQuad,nativeBattleImpostorAtlasTransform} from './scene-battle-surface.mjs';
import {characterOutlineColorBytes} from './battle-character-looped-fx.mjs';

const materialList=node=>Array.isArray(node.material)?node.material:node.material?[node.material]:[];
const digest=sha256Hex;
// GLES impostor.frag.shader variant 0, used by the forest path at 89e830.
// Tint once after the whole tile was resolved into the atlas.
const plainImpostorFragment = `precision mediump float;
uniform vec4 u_colorMul;
uniform vec4 u_colorAdd;
uniform sampler2D diffuseTex;
in highp vec3 v_uvw;
layout(location=0) out highp vec4 fragColor;
void main() {
  vec4 texel = texture(diffuseTex, v_uvw.xy / v_uvw.z);
  float alpha = texel.a * u_colorMul.a;
  fragColor = vec4(texel.rgb * u_colorMul.rgb * u_colorMul.a, alpha) + u_colorAdd * alpha;
}`;
// Only the block declarations are flattened for Three. All source expressions,
// mediump precision, alpha cases and projective UV interpolation are retained.
function flatUniforms(source){
  let output=source.replace(/^#version[^\n]+\n/,'');const instances=[];
  output=output.replace(/layout\(std140\) uniform \w+\s*\{([\s\S]*?)\}\s*(\w+);/g,(_,body,name)=>{
    instances.push(name);return body.trim().split(';').filter(line=>line.trim()).map(line=>'uniform '+line.trim()+';').join('\n');});
  for(const name of instances)output=output.replaceAll(name+'.','');return output;
}
// Keep the verified source composite intact, then fade its premultiplied RGB
// and alpha together. Mesh materials and original visibility are not changed.
function referenceOpacityFragment(source){
  return source.replace('void main()', 'void nativeActorSurfaceMain()')
    +'\nuniform float u_referenceBushOpacity;\nvoid main(){nativeActorSurfaceMain();fragColor*=u_referenceBushOpacity;}\n';
}
class ColorProxy extends BattleModelProxies{
  // Full color retains every source material, including additive parts. The
  // coverage-only proxy's material visibility/discard policy is not reused.
  sync(){
    const active=new Set(),skeletons=new Set();
    for(const root of this.roots){root.updateWorldMatrix(true,false);root.updateMatrixWorld(true);root.traverse(source=>{
      if(!source.isMesh||!source.layers.isEnabled(0))return;let proxy=this.meshes.get(source);
      if(!proxy){proxy=source.isSkinnedMesh?new THREE.SkinnedMesh(source.geometry,source.material):new THREE.Mesh(source.geometry,source.material);
        proxy.matrixAutoUpdate=false;proxy.frustumCulled=false;this.scene.add(proxy);this.meshes.set(source,proxy);}
      proxy.geometry=source.geometry;proxy.material=source.material;proxy.matrix.copy(source.matrixWorld);proxy.matrixWorld.copy(source.matrixWorld);proxy.matrixWorldNeedsUpdate=true;
      let visible=true;for(let node=source;node;node=node.parent)if(!node.visible){visible=false;break;}proxy.visible=visible;proxy.renderOrder=source.renderOrder;
      if(source.isSkinnedMesh){proxy.skeleton=source.skeleton;proxy.bindMode=source.bindMode;proxy.bindMatrix.copy(source.bindMatrix);proxy.bindMatrixInverse.copy(source.bindMatrixInverse);skeletons.add(source.skeleton);}
      if(source.morphTargetInfluences){proxy.morphTargetInfluences=source.morphTargetInfluences;proxy.morphTargetDictionary=source.morphTargetDictionary;}active.add(source);
    });}
    for(const [source,proxy]of this.meshes)if(!active.has(source)){proxy.removeFromParent();this.meshes.delete(source);}for(const skeleton of skeletons)skeleton.update();
  }
}

function nativeCamera(camera,map,direction){
  camera.updateMatrixWorld(true);const m=camera.matrixWorld.elements,sign=direction==='row-up'?1:-1,world=[];
  for(const at of [0,4,8])world.push(m[at],sign*m[at+2],m[at+1],0);
  world.push((m[12]+map.width/2)*300,(sign*m[14]-map.height/2)*300,m[13]*300,1);
  const inverseView=new THREE.Matrix4().fromArray(world),view=inverseView.clone().invert(),projection=camera.projectionMatrix.clone();
  if(camera.isPerspectiveCamera)projection.elements[14]*=300;
  else for(const i of [0,1,2,4,5,6,8,9,10])projection.elements[i]/=300;
  const pv=new THREE.Matrix4().multiplyMatrices(projection,view);
  return {cameraProjection:projection.elements.slice(),cameraInverseView:world,projectionViewMatrix:pv.elements.slice(),
    inverseProjectionViewMatrix:pv.clone().invert().elements.slice(),eye:world.slice(12,15),pv,view};
}

// Convex skinning keeps every vertex inside the union of the transformed
// influence boxes. This is conservative current-pose cropping, not a claim to
// the original native bounding-volume builder or packing search.
class PoseBounds{
  constructor(){this.cache=new WeakMap();this.point=new THREE.Vector3();this.matrix=new THREE.Matrix4();this.box=new THREE.Box3();
    this.prefix=new THREE.Matrix4();this.viewProjection=new THREE.Matrix4();this.clip=new THREE.Matrix4();}
  source(mesh){
    let data=this.cache.get(mesh);if(data&&data.geometry===mesh.geometry)return data;
    const geometry=mesh.geometry,position=geometry.getAttribute('position'),weights=geometry.getAttribute('skinWeight'),indices=geometry.getAttribute('skinIndex');
    if(mesh.isSkinnedMesh&&weights&&indices){
      const boxes=mesh.skeleton.bones.map(()=>new THREE.Box3()),transforms=mesh.skeleton.boneInverses.map(inverse=>new THREE.Matrix4().multiplyMatrices(inverse,mesh.bindMatrix));
      const component=(attribute,i,j)=>j===0?attribute.getX(i):j===1?attribute.getY(i):j===2?attribute.getZ(i):attribute.getW(i);
      for(let i=0;i<position.count;i++)for(let j=0;j<4;j++)if(component(weights,i,j)>0){const index=component(indices,i,j);if(!boxes[index])throw Error('Native surface skin influence outside palette');
        this.point.fromBufferAttribute(position,i).applyMatrix4(transforms[index]);boxes[index].expandByPoint(this.point);}
      // A mesh is skinned to only part of its skeleton: screen() visits just the bones that influence it.
      data={geometry,boxes,used:boxes.flatMap((box,index)=>box.isEmpty()?[]:[index])};
    }else{if(!geometry.boundingBox)geometry.computeBoundingBox();data={geometry,box:geometry.boundingBox.clone()};}
    this.cache.set(mesh,data);return data;
  }
  screen(root,camera,viewport){
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity,points=0;
    const point=this.point,add=()=>{
      if(!Number.isFinite(point.x)||!Number.isFinite(point.y)||!Number.isFinite(point.z))return;
      const px=(point.x+1)*viewport[0]/2,py=(point.y+1)*viewport[1]/2;minX=Math.min(minX,px);maxX=Math.max(maxX,px);minY=Math.min(minY,py);maxY=Math.max(maxY,py);points++;};
    // Without authored-vertex contexts the corner goes through one matrix (projection * view * box
    // matrix, then the perspective divide), not three applyMatrix4 calls; the rectangle is the same
    // up to float rounding. This runs for every bone box of every actor each frame.
    this.viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const emit=(box,matrix,contexts)=>{if(box.isEmpty())return;
      if(!contexts.length){const clip=this.clip.multiplyMatrices(this.viewProjection,matrix);
        for(let corner=0;corner<8;corner++){point.set(corner&1?box.max.x:box.min.x,corner&2?box.max.y:box.min.y,corner&4?box.max.z:box.min.z).applyMatrix4(clip);add();}
        return;}
      for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])for(const context of contexts){
        point.set(x,y,z).applyMatrix4(matrix);if(context)transformAuthoredVertexPoint(point,context);point.project(camera);add();}};
    root.traverse(mesh=>{if(!mesh.isMesh||!mesh.visible||materialList(mesh).every(material=>material.visible===false))return;
      const data=this.source(mesh),contexts=authoredVertexContexts(mesh,camera);
      if(data.boxes){const prefix=this.prefix.multiplyMatrices(mesh.matrixWorld,mesh.bindMatrixInverse),bones=mesh.skeleton.bones;
        for(const index of data.used)emit(data.boxes[index],this.matrix.multiplyMatrices(prefix,bones[index].matrixWorld),contexts);}
      else emit(data.box,mesh.matrixWorld,contexts);
    });
    return points?{minX,minY,maxX,maxY,points}:null;
  }
}

function packRectangles(rows){
  const quantum=512,limit=4096;let width=Math.max(1024,Math.ceil(Math.max(0,...rows.map(row=>row.rectangle[2]))/quantum)*quantum);
  for(;width<=limit;width+=quantum){let x=0,y=0,rowHeight=0;const placements=[];
    for(const row of rows){const [, ,w,h]=row.rectangle;if(x+w>width){x=0;y+=rowHeight;rowHeight=0;}placements.push([x,y]);x+=w;rowHeight=Math.max(rowHeight,h);}
    const height=Math.max(1024,Math.ceil((y+rowHeight)/quantum)*quantum);
    if(height<=limit){rows.forEach((row,index)=>row.offset=placements[index]);return [width,height];}
  }
  throw Error('Source-density actor rectangles exceed the native battle atlas limit');
}

export class BattleNativeSurfaces{
  constructor(renderer,scene,{enabled=false,maxSamples=null}={}){
    this.renderer=renderer;this.scene=scene;this.enabled=enabled;this.maxSamples=maxSamples;this.actors=new Map();this.freeGrass=[];this.bounds=new PoseBounds();this.size=new THREE.Vector2();this.captureCamera=new THREE.Camera();
    this.captureCamera.matrixAutoUpdate=false;this.clearColor=new THREE.Color();this.resolveScene=new THREE.Scene();this.ready=false;
    this.diagnostics={status:enabled?'unprepared':'disabled',nativeWholeFrameParity:false,shadowEnabled:false,
      composition:'complete actor atlas -> main opaque depth -> native projective vertical quad with LEQUAL/write=false',
      boundsPolicy:'conservative current-pose skin influence boxes',packingPolicy:'source-density shelf reference, native 1024min/4096max/512quantum/growth',
      sourceMaterialMutation:false,originalActorPhaseRecovered:false};
    this.diagnostics.bushOpacity={enabled:true,opacity:REFERENCE_BUSH_OPACITY,nativeAlphaTargetRecovered:true,nativeVisibilityRecovered:false,
      policy:'native ordinary forest target; observed attack/reveal stays opaque; complete reveal producer unavailable'};
  }
  prepareShadowClones(programs){
    this.cloneShaders??={vertex:flatUniforms(programs.vertex),ally:referenceOpacityFragment(flatUniforms(programs.ally)),
      enemy:referenceOpacityFragment(flatUniforms(programs.enemy))};
    return this.prepare(true);
  }
  async prepare(forClones=false){
    if(!this.enabled&&!forClones)return;if(this.task)return this.task;
    this.task=(async()=>{const response=await fetch('/surface-ui/manifest.json');if(!response.ok)throw Error('Native surface manifest HTTP '+response.status);this.profile=await response.json();
      if(this.profile.proofManifestSha256!=='4e1475a29deeb63d151639a4431e67b3daea3b2b530ad257471983aed306ff5e')throw Error('Native surface proof binding differs');
      this.shaders={};await Promise.all(Object.entries(this.profile.shaders).map(async([name,spec])=>{
        const response=await fetch('/surface-ui/'+spec.file);if(!response.ok)throw Error('Native surface shader HTTP '+response.status);const bytes=await response.arrayBuffer();
        if(await digest(bytes)!==spec.sha256)throw Error('Native surface shader source hash differs');this.shaders[name]=flatUniforms(new TextDecoder().decode(bytes));}));
      const gl=this.renderer.getContext(),samples=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA8,gl.SAMPLES),request=this.profile.referenceContext.sampleCount;
      this.sampleCount=Math.max(1,...Array.from(samples??[]).filter(value=>value<=Math.min(request,this.maxSamples??request)));
      this.target=new THREE.WebGLRenderTarget(1024,1024,{format:THREE.RGBAFormat,type:THREE.UnsignedByteType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,
        generateMipmaps:false,depthBuffer:true,stencilBuffer:false,samples:this.sampleCount>1?this.sampleCount:0});
      this.target.texture.internalFormat='RGBA8';this.target.texture.colorSpace=THREE.NoColorSpace;this.target.texture.name='native-character-color-atlas';
      this.ready=true;Object.assign(this.diagnostics,{status:'ready',sampleCount:this.sampleCount,supportedSampleCounts:Array.from(samples??[]),sourceProofSha256:this.profile.proofManifestSha256,
        sourceHelperSha256:this.profile.helperSha256,referenceContext:this.profile.referenceContext,limits:this.profile.limits});
    })();return this.task;
  }
  actor(row){
    const clone=row.sourceObject?.shadowClone,variantKey=clone?(clone.enemy?'enemy':'ally'):null;
    let actor=this.actors.get(row.root);
    // A grass row reuses a retired grass actor: disposing its material released the shader program and the next
    // bush entry compiled and linked it again (a stall each time a character went into or out of a bush).
    if(!actor&&!variantKey&&row.grassAlpha!==undefined&&this.freeGrass.length){
      actor=this.freeGrass.pop();actor.root=row.root;actor.proxy.setRoots([row.root]);this.actors.set(row.root,actor);return actor;
    }
    if(actor){
      if(variantKey&&actor.cloneShader!==variantKey){
        actor.material.fragmentShader=this.cloneShaders[variantKey];actor.material.needsUpdate=true;actor.cloneShader=variantKey;
      }
      return actor;
    }
    const proxy=new ColorProxy();proxy.setRoots([row.root]);
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('a_pos',new THREE.Float32BufferAttribute([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],4));geometry.setIndex([0,1,2,0,2,3]);
    // colorAdd is zero, alpha included: Three's Vector4() is (0,0,0,1), and the impostor shaders add colorAdd*alpha,
    // which doubled the composite alpha (see-through grass and faded characters drew dark instead of see-through).
    const uniforms={diffuseTex:{value:this.target.texture},u_referenceBushOpacity:{value:1},u_colorMul:{value:new THREE.Vector4(1,1,1,1)},u_colorAdd:{value:new THREE.Vector4(0,0,0,0)},
      u_outlineColor:{value:new THREE.Vector4().fromArray(nativeBattleOutlineColor({viewOutlineColorBytes:this.profile.referenceContext.viewOutlineColorBytes}).nativeOutlineColor)},
      u_outlineScale:{value:new THREE.Vector2()},u_corner0:{value:new THREE.Vector3()},u_corner1:{value:new THREE.Vector3()},u_corner2:{value:new THREE.Vector3()},u_corner3:{value:new THREE.Vector3()},
      u_viewportSize:{value:new THREE.Vector2()},u_viewportTransformX:{value:new THREE.Vector3()},u_viewportTransformY:{value:new THREE.Vector3()},
      u_projectionView:{value:new THREE.Matrix4()},u_projectionViewWithoutClipTransform:{value:new THREE.Matrix4()}};
    const variant=this.sampleCount>=2?'impostor_outline_opaque':'impostor_outline',material=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,
      vertexShader:variantKey?this.cloneShaders.vertex:this.shaders[variant+'.vert.shader'],
      fragmentShader:variantKey?this.cloneShaders[variantKey]:row.grassAlpha!==undefined?plainImpostorFragment:referenceOpacityFragment(this.shaders[variant+'.frag.shader']),uniforms,
      transparent:true,depthTest:true,depthWrite:false,depthFunc:THREE.LessEqualDepth,side:THREE.DoubleSide,toneMapped:false,
      blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor});
    const quad=new THREE.Mesh(geometry,material);quad.name='native-character-impostor';quad.frustumCulled=false;quad.renderOrder=100;quad.visible=false;applyNativeMainDepthRange(quad,7);
    const passGroup=new THREE.Group();passGroup.name='native-actor-composite-pass';passGroup.renderOrder=ACTOR_COMPOSITE_GROUP_ORDER;passGroup.add(quad);this.scene.add(passGroup);
    actor={proxy,geometry,material,quad,passGroup,root:row.root,grass:row.grassAlpha!==undefined,cloneShader:variantKey};this.actors.set(row.root,actor);return actor;
  }
  render(scene,camera,rows,{map,direction,frame}){
    if(!this.enabled&&this.cloneShaders)rows=rows.filter(row=>row.sourceObject?.shadowClone);
    const activeGrass = new Set(rows.filter(row=>row.grassAlpha!==undefined).map(row=>row.root));
    for (const [root,actor] of this.actors) {
      actor.quad.visible=false;
      if (actor.grass && !activeGrass.has(root)) {
        actor.proxy.setRoots([]); actor.proxy.sync(); actor.root=null; this.freeGrass.push(actor); this.actors.delete(root);
      }
    }
    this.diagnostics.objects={};this.diagnostics.actors=0;this.diagnostics.fallback=[];
    if((!this.enabled&&!this.cloneShaders)||!this.ready||!rows.length){this.renderer.render(scene,camera);return;}
    const r=this.renderer;r.getDrawingBufferSize(this.size);const viewport=[this.size.x,this.size.y],native=nativeCamera(camera,map,direction),sign=direction==='row-up'?1:-1,
      screenScale=nativeBattleOutlineScreenScale(...viewport),capture=[],fallback=[],bushContext=bushPresentationContext(map,frame);
    for(const row of rows){
      row.group.updateWorldMatrix(true,false);
      const actor=this.actor(row);actor.proxy.sync();let opacity=false,skin=false;
      row.root.traverse(mesh=>{if(mesh.isSkinnedMesh)skin=true;for(const material of materialList(mesh))if(material.uniforms?.opacityTex?.value)opacity=true;});
      const selector=nativeBattleImpostorShader({sampleCount:this.sampleCount,forcedMask:false,resolvedOpacityTexture:opacity,hasSkinPalette:skin});
      if(actor.cloneShader)selector.shader='shader/impostor_outline_reverse'+(actor.cloneShader==='enemy'?'_enemy':'')+
        (selector.nativeMaskFlag?'_mask':this.sampleCount>=2?'_opaque':'')+'.vsh';
      // All three original reverse variants sample only diffuseTex; the separate
      // coverage sampler of the ordinary mask program is not part of this shader.
      if(!actor.cloneShader&&row.grassAlpha===undefined&&selector.nativeMaskFlag){fallback.push({id:row.id,reason:'native-coverage-caster-binding-pending'});continue;}
      const worldPosition=[(row.group.matrixWorld.elements[12]+map.width/2)*300,(sign*row.group.matrixWorld.elements[14]-map.height/2)*300,row.group.matrixWorld.elements[13]*300],
        radii=nativeBattleOutlineRadii({worldPosition,cameraPosition:native.eye,projectionFactor7a8:screenScale}),bounds=this.bounds.screen(row.root,camera,viewport);
      if(!bounds)continue;const padding=radii.nativePadding544+1,left=Math.max(0,Math.floor(bounds.minX)-padding),bottom=Math.max(0,Math.floor(bounds.minY)-padding),
        right=Math.min(viewport[0],Math.ceil(bounds.maxX)+padding),top=Math.min(viewport[1],Math.ceil(bounds.maxY)+padding);
      if(right<=left||top<=bottom)continue;
      const rectangle=[left,bottom,right-left,top-bottom];if(rectangle[2]>4096||rectangle[3]>4096){fallback.push({id:row.id,reason:'rectangle-exceeds-native-atlas-limit'});continue;}
      capture.push({...row,actor,rectangle,radii,worldPosition,selector,bush:actorBushPresentation(bushContext,row.sourceObject)});
    }
    if(!capture.length){r.render(scene,camera);return;}
    const requested=packRectangles(capture),growth=nativeImpostorAtlasGrowth([this.target.width,this.target.height],requested);
    if(growth.resizeRequired)this.target.setSize(...growth.nativeTargetSize);
    const atlas=[this.target.width,this.target.height],destination=r.getRenderTarget(),autoClear=r.autoClear,clearAlpha=r.getClearAlpha(),viewportBefore=r.getViewport(new THREE.Vector4()),
      scissor=r.getScissor(new THREE.Vector4()),scissorTest=r.getScissorTest();r.getClearColor(this.clearColor);
    const hidden=[];this.diagnostics.objects={};
    try{
      r.autoClear=false;r.setRenderTarget(this.target);r.setScissorTest(false);r.setClearColor(0x000000,0);r.clear(true,true,true);
      for(const row of capture){
        const crop=nativeBattleImpostorCrop({viewport,screenRectangle:row.rectangle});
        this.captureCamera.matrix.copy(camera.matrixWorld);this.captureCamera.matrixWorld.copy(camera.matrixWorld);this.captureCamera.matrixWorldInverse.copy(camera.matrixWorldInverse);
        this.captureCamera.projectionMatrix.multiplyMatrices(new THREE.Matrix4().fromArray(crop.clipTransform),camera.projectionMatrix);
        this.captureCamera.projectionMatrixInverse.copy(this.captureCamera.projectionMatrix).invert();
        const density=r.getPixelRatio();r.setViewport(row.offset[0]/density,row.offset[1]/density,row.rectangle[2]/density,row.rectangle[3]/density);
        r.setScissor(row.offset[0]/density,row.offset[1]/density,row.rectangle[2]/density,row.rectangle[3]/density);r.setScissorTest(true);
        r.render(row.actor.proxy.scene,this.captureCamera);
      }
      // Three resolves at the end of render(), and gl.blitFramebuffer obeys
      // the actor scissor. Resolve once more without scissor so the cleared
      // atlas gutter is defined as transparent before outline-neighbor reads.
      r.setScissorTest(false);r.render(this.resolveScene,this.captureCamera);
      r.setRenderTarget(destination);r.setViewport(viewportBefore);r.setScissor(scissor);r.setScissorTest(scissorTest);r.setClearColor(this.clearColor,clearAlpha);r.autoClear=autoClear;
      for(const row of capture){
        const quad=nativeBattleImpostorQuad({worldOrigin:row.worldPosition,originOffset:this.profile.referenceContext.originOffset,
          viewport,screenRectangle:row.rectangle,renderOutputFlip:false},native),uv=nativeBattleImpostorAtlasTransform({screenRectangle:row.rectangle,atlasSize:atlas,atlasOffset:row.offset,viewport,
            renderOutputFlip:false,pixelRadii:row.radii.nativePixelRadii}),u=row.actor.material.uniforms;
        for(let i=0;i<4;i++)u['u_corner'+i].value.fromArray(quad.nativeWorldCorners,i*3);
        u.u_viewportSize.value.fromArray(viewport);u.u_viewportTransformX.value.fromArray(uv.viewportTransform,0);u.u_viewportTransformY.value.fromArray(uv.viewportTransform,3);
        u.u_outlineScale.value.fromArray(uv.nativeRadiiUV,0);u.u_projectionView.value.copy(native.pv);u.u_projectionViewWithoutClipTransform.value.copy(native.pv);
        u.u_referenceBushOpacity.value=row.bush.opacity;
        // Per-character outline colour (view+0xb40), e.g. magenta for Tara's shadows.
        u.u_outlineColor.value.fromArray(nativeBattleOutlineColor({viewOutlineColorBytes:characterOutlineColorBytes(row.sourceObject,row.root)??this.profile.referenceContext.viewOutlineColorBytes}).nativeOutlineColor);
        u.u_colorMul.value.w=row.grassAlpha??(row.group.userData.impostorAlphaByte??255)/255;
        row.actor.quad.position.setFromMatrixPosition(row.group.matrixWorld);
        if(row.sortOffsetY)row.actor.quad.position.z+=sign*row.sortOffsetY/300;
        row.actor.quad.visible=true;hidden.push([row.root,row.root.visible]);row.root.visible=false;
        this.diagnostics.objects[row.id]={screenRectangle:row.rectangle,atlasOffset:row.offset,pixelRadii:row.radii.nativePixelRadii,outlineScale:uv.nativeRadiiUV.slice(0,2),
          shader:row.grassAlpha===undefined?row.selector.shader:'impostor',worldOrigin:row.worldPosition,sortOffsetY:row.sortOffsetY??0,originOffset:this.profile.referenceContext.originOffset,quadCorners:quad.nativeWorldCorners,viewportTransform:uv.viewportTransform,
          bush:row.bush,displayOpacity:row.grassAlpha??row.bush.opacity};
      }
      r.render(scene,camera);Object.assign(this.diagnostics,{actors:capture.length,fallback,viewport,atlasSize:atlas,drawCalls:r.info.render.calls});
    }finally{for(const [root,visible]of hidden)root.visible=visible;r.setRenderTarget(destination);r.setViewport(viewportBefore);r.setScissor(scissor);r.setScissorTest(scissorTest);
      r.setClearColor(this.clearColor,clearAlpha);r.autoClear=autoClear;}
  }
  dispose(){for(const actor of [...this.actors.values(),...this.freeGrass]){actor.proxy.dispose();actor.passGroup.removeFromParent();actor.geometry.dispose();actor.material.dispose();}this.actors.clear();this.freeGrass=[];this.target?.dispose();}
}
