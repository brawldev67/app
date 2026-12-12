import * as THREE from '/assets/vendor/three/build/three.module.js';
import {BattleScSprites} from './battle-sc-sprites.mjs';
import {BattleMaterials} from './battle-materials.mjs';
import {applyNativeMainDepthRange} from './battle-native-depth-ranges.mjs';
import {sha256Hex} from './battle-digest.mjs';
import {nativeSprayPlacement,nativeRecordedSpraySource} from './spray-ui/runtime/scene-battle-sprays.mjs';

const f=Math.fround;
// Source fixed rectangles contribute bounds even when the text has no ink.
function exportBounds(graph,name){
  const b=[Infinity,Infinity,-Infinity,-Infinity],multiply=(a,c)=>[a[0]*c[0]+a[2]*c[1],a[1]*c[0]+a[3]*c[1],a[0]*c[2]+a[2]*c[3],a[1]*c[2]+a[3]*c[3],a[0]*c[4]+a[2]*c[5]+a[4],a[1]*c[4]+a[3]*c[5]+a[5]].map(f);
  const visit=(id,m,depth)=>{if(depth>32)throw Error('Unbounded Spray graph');const n=graph.nodes[id];if(!n)throw Error('Missing Spray node');
    if(n.kind==='clip'){for(const[index,mi]of n.frames[0]){const child=n.children[index];if(child[2]&64)continue;visit(child[0],multiply(m,graph.matrices[mi]),depth+1);}return;}
    const bounds=n.bounds;if(!bounds)return;for(const x of [bounds[0],bounds[2]])for(const y of[bounds[1],bounds[3]]){const xx=f(m[0]*f(x)+m[2]*f(y)+m[4]),yy=f(m[1]*f(x)+m[3]*f(y)+m[5]);b[0]=Math.min(b[0],xx);b[1]=Math.min(b[1],yy);b[2]=Math.max(b[2],xx);b[3]=Math.max(b[3],yy);}};
  visit(graph.exports[name],[1,0,0,1,0,0],0);if(!b.every(Number.isFinite))throw Error('Empty Spray bounds');return {rectangle:b,width:f(b[2]-b[0]),height:f(b[3]-b[1])};
}

/** Source ground mesh/SC texture only. No source frame/object mutations. */
export class BattleSprays {
  constructor(scene,renderer,{assetBase='/spray-ui/',environmentFlip=false,worldYFlip=true}={}){
    this.scene=scene;this.renderer=renderer;this.base=assetBase;this.context={environmentFlip,worldYFlip};this.group=new THREE.Group();this.group.name='native-recorded-sprays';scene.add(this.group);
    this.enabled=true;this.instances=new Map();this.targets=new Map();this.materials=new Map();this.bound=false;this.disposed=false;this.preparation=0;
    this.diagnostics={status:'loading',visible:0,source:'original Spray plane and SC atlas',placementNativeVerified:true,bakeFitKernelNativeVerified:true,bakeBoundsNativeExecuted:false,
      originalEnvironmentFlipRecovered:false,extraParticlesReconstructed:false,textureSamplesReference:1};
    this.ready=this.load().catch(error=>{this.diagnostics.status='error';this.diagnostics.error=error.message;return false;});
  }
  async listed(file){const response=await fetch(this.base+file);if(!response.ok)throw Error('Spray HTTP '+response.status);const bytes=await response.arrayBuffer(),entry=this.manifest.files[file];
    if(!entry||entry.bytes!==bytes.byteLength||entry.sha256!==await sha256Hex(bytes))throw Error('Spray source hash changed: '+file);return JSON.parse(new TextDecoder().decode(bytes));}
  async load(){
    const r=await fetch(this.base+'manifest.json');if(!r.ok)throw Error('Spray manifest HTTP '+r.status);this.manifest=await r.json();if(this.manifest.format!=='bsinfo-recorded-spray-native-body')throw Error('Unknown Spray bank');
    [this.plan,this.profile,this.meshSource,this.spriteManifest,this.contract]=await Promise.all([this.listed(this.manifest.visualPlanFile),this.listed(this.manifest.sourceProfileFile),this.listed(this.manifest.geometryFile),this.listed(this.manifest.spriteManifestFile),this.listed(this.manifest.contractFile)]);
    this.bank=new BattleScSprites(this.spriteManifest,{assetBase:this.base+'effects/',allowEmptyText:true,stencilMasks:true});
    await Promise.all([...new Set(this.plan.lives.map(l=>l.spriteKey))].map(k=>this.bank.prepare(k)));
    this.factory=new BattleMaterials(this.base);const light=this.contract.material.lightmapTexture;
    this.factory.spec={textures:{'sc3d/diffuse_lightmap.sctx#repeat':{src:light.file}}};
    this.geometry=new THREE.BufferGeometry();this.geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.meshSource.positions.flat(),3));this.geometry.setAttribute('normal',new THREE.Float32BufferAttribute(this.meshSource.normals.flat(),3));this.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(this.meshSource.uv.flat(),2));this.geometry.setIndex(this.meshSource.indices);this.geometry.computeBoundingSphere();
    this.diagnostics.status='ready';return true;
  }
  bake(key){
    if(this.targets.has(key))return this.targets.get(key).texture;
    const instance=this.bank.createPrepared(key),bounds=exportBounds(instance.source.graph,instance.source.spec.export),target=new THREE.WebGLRenderTarget(128,128,{depthBuffer:false,stencilBuffer:true,generateMipmaps:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
    target.texture.colorSpace=THREE.NoColorSpace;target.texture.generateMipmaps=false;
    const sc=new THREE.Scene(),camera=new THREE.OrthographicCamera(0,128,128,0,-10,10);camera.position.z=1;
    instance.sampleReference(0,{playOnce:true});instance.root.position.set(64,64,0);instance.root.scale.set(bounds.width>0?f(128/bounds.width):1,bounds.height>0?f(-128/bounds.height):-1,1);sc.add(instance.root);
    const renderer=this.renderer,prior={target:renderer.getRenderTarget(),viewport:renderer.getViewport(new THREE.Vector4()),scissor:renderer.getScissor(new THREE.Vector4()),test:renderer.getScissorTest(),color:renderer.getClearColor(new THREE.Color()).clone(),alpha:renderer.getClearAlpha(),autoClear:renderer.autoClear,range:Array.from(renderer.getContext().getParameter(renderer.getContext().DEPTH_RANGE))};
    // Three's setViewport takes logical pixels even for an offscreen target.
    // The native texture is always 128 framebuffer pixels, including on Retina.
    try{renderer.setRenderTarget(target);const density=renderer.getPixelRatio();renderer.setViewport(0,0,128/density,128/density);renderer.setScissorTest(false);renderer.setClearColor(0,0);renderer.autoClear=false;renderer.getContext().depthRange(0,1);renderer.clear(true,true,true);renderer.render(sc,camera);
      const pixels=new Uint8Array(128*128*4);renderer.readRenderTargetPixels(target,0,0,128,128,pixels);let ink=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i])ink++;if(ink===0)throw Error('Empty Spray bake');
      (this.diagnostics.bakes??=[]).push({key,target:[128,128],framebufferViewport:Array.from(renderer.getContext().getParameter(renderer.getContext().VIEWPORT)),sourceBounds:bounds,inkPixels:ink});
    }catch(error){target.dispose();throw error;}finally{renderer.setRenderTarget(prior.target);renderer.setViewport(prior.viewport);renderer.setScissor(prior.scissor);renderer.setScissorTest(prior.test);renderer.setClearColor(prior.color,prior.alpha);renderer.autoClear=prior.autoClear;renderer.getContext().depthRange(...prior.range);instance.dispose();}
    this.targets.set(key,target);return target.texture;
  }
  async prepareTimeline(timeline,{mapWidth,mapHeight}={}){
    const generation=++this.preparation;await this.ready;this.bound=false;this.group.visible=false;if(this.diagnostics.status!=='ready'||this.disposed||generation!==this.preparation)return false;
    const binding=this.manifest.recordingBinding,decoded=timeline.source?.sourceFiles?.find(x=>x.role==='decoded');
    if(timeline.mapId!==binding.mapId||decoded?.sha256!==binding.decodedSha256){this.diagnostics.binding='unmatched-recording';return false;}
    this.timeline=timeline;this.mapWidth=mapWidth??timeline.mapWidth;this.mapHeight=mapHeight??timeline.mapHeight;
    for(const life of this.plan.lives){if(this.instances.has(life.objectId))continue;
      let material=this.materials.get(life.spriteKey);if(!material){const source=this.meshSource.sourceMaterial,original=new THREE.MeshBasicMaterial();original.map=this.bake(life.spriteKey);
        original.userData={gameShader:source.shader,gameBlendMode:source.blendMode,gameConstants:source.constants,gameVariables:structuredClone(source.variables)};
        original.userData.gameVariables.textures.diffuseTex=life.textureDescriptor;material=await this.factory.convert(original);original.dispose();this.materials.set(life.spriteKey,material);}
      const mesh=new THREE.Mesh(this.geometry,material);mesh.name='spray:'+life.objectId;mesh.matrixAutoUpdate=false;mesh.visible=false;applyNativeMainDepthRange(mesh,0);mesh.userData.spraySource={sprayId:life.sprayId,spriteKey:life.spriteKey,sourceGeometrySha256:this.meshSource.sourceSha256};
      this.group.add(mesh);this.instances.set(life.objectId,{mesh,life});
    }
    if(this.disposed||generation!==this.preparation)return false;this.bound=true;this.diagnostics.binding='source-bound';return true;
  }
  handlesObject(value){const id=typeof value==='number'?value:value?.resourceId;return this.enabled&&this.bound&&id===18000098&&(typeof value==='number'||this.instances.has(value.objectId));}
  setFrame(frame,{mapWidth=this.mapWidth,mapHeight=this.mapHeight,enabled=this.enabled,environmentFlip=this.context.environmentFlip,worldYFlip=this.context.worldYFlip}={}){
    this.enabled=Boolean(enabled);this.group.visible=Boolean(this.enabled&&this.bound&&!this.disposed);this.diagnostics.visible=0;if(!this.group.visible)return;
    Object.assign(this.diagnostics,{environmentFlip,worldYFlip,nativeLocalRotationDegrees:environmentFlip?180:0,
      orientationBinding:'camera/global144f158 -> native8663e4; rotate source plane once, preserve world origin'});
    if(!Number.isFinite(mapWidth)||!Number.isFinite(mapHeight))throw Error('Explicit Spray map tile dimensions required');
    const objects=new Map((frame.objects??[]).filter(o=>o.resourceId===18000098).map(o=>[o.objectId,o])),conversion=new THREE.Matrix4().set(1/300,0,0,-mapWidth/2,0,0,1/300,0,0,-1/300,0,(worldYFlip?-1:1)*mapHeight/2,0,0,0,1);
    for(const {mesh,life}of this.instances.values()){
      const object=objects.get(life.objectId);mesh.visible=Boolean(object&&frame.tick>=life.firstTick&&(life.removedAtTick===undefined||frame.tick<life.removedAtTick));if(!mesh.visible)continue;
      const p=object.position;if(!p||p.x!==life.position.x||p.y!==life.position.y||(p.z??0)!==0)throw Error('Bound Spray position differs');
      const m=nativeSprayPlacement({positionLogic:[p.x,p.y,0],environmentFlip,worldYFlip}).nativeMatrix3x4;
      mesh.matrix.set(m[0],m[3],m[6],m[9],m[1],m[4],m[7],m[10],m[2],m[5],m[8],m[11],0,0,0,1).premultiply(conversion);mesh.matrixWorldNeedsUpdate=true;this.diagnostics.visible++;
    }
  }
  dispose(){this.disposed=true;this.bound=false;this.group.removeFromParent();for(const m of this.materials.values())m.dispose();for(const t of this.targets.values())t.dispose();this.geometry?.dispose();this.bank?.dispose();for(const p of this.factory?.cache.values()??[])p.then(t=>t.dispose()).catch(()=>{});this.instances.clear();this.targets.clear();this.materials.clear();}
}
