import * as THREE from 'three';
import {assetUrl} from './asset-runtime.mjs';
const {collect} = await import(assetUrl('/assets/native-sc-graph.mjs'));
import {nativeScBlendState} from './battle-sc-blend.mjs';

// Source-SC preparation and drawing only. Recorded-world placement, team variant,
// root/child clocks and native pass scheduling require a separate proven binding.
const vertex = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const fragment = `uniform sampler2D map;uniform vec4 colorMul;uniform vec3 colorAdd;uniform float colorAddAlpha;uniform bool isMask;varying vec2 vUv;
void main(){vec4 s=texture2D(map,vUv);if(isMask&&s.a*colorMul.a<=.03125)discard;gl_FragColor=vec4((s.rgb*colorMul.rgb+colorAdd*s.a)*colorMul.a,s.a*colorMul.a*(1.+colorAddAlpha));}`;
const safeFace = file => typeof file === 'string' && /^(?:faces|effects\/faces|character\/effects\/faces|death\/effects\/faces|mortis\/fx\/effects\/faces)\/[^/]+\.(json|png)$/.test(file) && !file.includes('..');
// Content-addressed textures shared by every bank on the page: sha256|flipY|premultiply -> {refs, task}.
const sharedTextures=new Map();
// tools/build-sc-compact-atlases.py: the drawn regions of large original atlases, packed small and
// keyed by the original atlas sha256. A draw uses it only when its UVs lie inside a packed rectangle
// of the exact same source atlas; anything else keeps the original (stale or missing index is safe).
const sharedCompactBase='/sc-compact/';
const compactIndexes=new Map();
function compactIndex(base,version){
  if(!compactIndexes.has(base))compactIndexes.set(base,fetch(base+'index.json').then(response=>response.ok?response.json():null)
    .then(index=>index?.format==='bsinfo-sc-compact-atlases'&&index.version===1&&index.textures&&
      (!version||index.assetVersion===version&&index.pad===2)?index:null).catch(()=>null));
  return compactIndexes.get(base);
}
function compactUv(draw,entry,versioned){
  const [W,H]=entry.source,[cw,ch]=entry.size,flip=draw.textureFlipY!==false,uv=draw.uv;
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(let i=0;i<uv.length;i+=2){const x=uv[i]*W,y=flip?(1-uv[i+1])*H:uv[i+1]*H;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
  if(versioned){
    if(entry.edgeExtruded!==true||x0<-.001||y0<-.001||x1>W+.001||y1>H+.001)return null;
    // Unselected exports can reuse a copied rectangle only if it contains
    // their filtering neighbours as well as their own UVs.
    x0=Math.max(0,Math.trunc(x0)-2);y0=Math.max(0,Math.trunc(y0)-2);
    x1=Math.min(W,Math.trunc(x1)+3);y1=Math.min(H,Math.trunc(y1)+3);
  }
  const rect=entry.rects.find(([sx,sy,sw,sh])=>x0>=sx-1e-3&&y0>=sy-1e-3&&x1<=sx+sw+1e-3&&y1<=sy+sh+1e-3);
  if(!rect)return null;
  const [sx,sy,,,dx,dy]=rect,out=new Array(uv.length);
  for(let i=0;i<uv.length;i+=2){
    const x=uv[i]*W-sx+dx,y=(flip?(1-uv[i+1])*H:uv[i+1]*H)-sy+dy;
    out[i]=x/cw;out[i+1]=flip?1-y/ch:y/ch;
  }
  return out;
}
function keepNormalMatrix(){return this;}
// 9-slice (same rules as gacha native-sc-slice.mjs): the cells outside the grid keep their SC size under the
// clip's scale, the centre stretches. grid and bounds are in the shape's space; m is the shape's matrix.
function sliceScales(m,grid){
  const x=Math.hypot(m[0],m[1]),y=Math.hypot(m[2],m[3]);
  return [grid[2]!==grid[0]&&x>1e-8?1/x:1,grid[3]!==grid[1]&&y>1e-8?1/y:1];
}
function slicePoint(x,y,bounds,grid,scales){
  if(x<=grid[0])x=Math.min((grid[0]+grid[2])/2,bounds[0]+(x-bounds[0])*scales[0]);
  else if(x>=grid[2])x=Math.max((grid[0]+grid[2])/2,bounds[2]+(x-bounds[2])*scales[0]);
  if(y<=grid[1])y=Math.min((grid[1]+grid[3])/2,bounds[1]+(y-bounds[1])*scales[1]);
  else if(y>=grid[3])y=Math.max((grid[1]+grid[3])/2,bounds[3]+(y-bounds[3])*scales[1]);
  return [x,y];
}
// Each pooled mesh owns one sliced copy of the positions (uv and index stay shared with the source geometry).
function slicedGeometry(mesh,base,node,bounds,grid,scales){
  const key=node.id+'|'+grid.join(',')+'|'+scales[0].toFixed(6)+','+scales[1].toFixed(6);
  let slice=mesh.userData.slice;
  if(slice?.key===key)return slice.geometry;
  if(!slice||slice.base!==base){
    slice?.geometry.dispose();
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(node.positions.length),3));
    geometry.setAttribute('uv',base.getAttribute('uv'));geometry.setIndex(base.getIndex());
    slice=mesh.userData.slice={key:null,base,geometry};
  }
  const out=slice.geometry.getAttribute('position'),array=out.array,p=node.positions;
  for(let i=0;i<p.length;i+=3){const [x,y]=slicePoint(p[i],p[i+1],bounds,grid,scales);array[i]=x;array[i+1]=y;array[i+2]=p[i+2];}
  out.needsUpdate=true;slice.geometry.computeBoundingSphere();slice.key=key;
  return slice.geometry;
}
// An <img> texture is decoded on the main thread at its first upload: a 4096x4096 atlas blocked an
// F-52E for 320-700 ms in the middle of play. Chromium decodes createImageBitmap(blob) off the main
// thread, and the upload of the bitmap blocked 140-160 ms (same texels). Other engines keep the <img>
// path: their bitmap premultiply/orientation options are not verified here.
const offThreadDecode=typeof createImageBitmap==='function'&&Boolean(globalThis.navigator?.userAgentData?.brands?.some(brand=>brand.brand==='Chromium'));
/** Atlas texture from a URL or a PNG Blob, with the draw's flipY/premultiply flags. */
export async function scAtlasTexture(source,draw){
  const blobSource=typeof source!=='string';
  if(!offThreadDecode){
    const url=blobSource?URL.createObjectURL(source):source;
    try{return await new THREE.TextureLoader().loadAsync(url);}finally{if(blobSource)URL.revokeObjectURL(url);}
  }
  const blob=blobSource?source:await fetch(source).then(response=>{if(!response.ok)throw Error(`SC atlas ${response.status}: ${source}`);return response.blob();});
  // WebGL ignores the UNPACK flip/premultiply flags for a bitmap, so they are applied here.
  const bitmap=await createImageBitmap(blob,{imageOrientation:draw.textureFlipY!==false?'flipY':'from-image',
    premultiplyAlpha:draw.texturePremultiplyAlpha!==false?'premultiply':'none',colorSpaceConversion:'none'});
  const texture=new THREE.Texture(bitmap);
  // After the first upload only the encoded PNG is kept (64 MB less per 4096 atlas). A context restore
  // re-uploads from that <img> with the texture's own flags, as before.
  texture.onUpdate=()=>{
    texture.onUpdate=null;
    const image=new Image(),url=URL.createObjectURL(blob);
    image.onload=()=>{URL.revokeObjectURL(url);if(texture.image===bitmap){texture.image=image;bitmap.close();}};
    image.onerror=()=>URL.revokeObjectURL(url);
    image.src=url;
  };
  return texture;
}
const blendFactors={0:THREE.ZeroFactor,1:THREE.OneFactor,0x301:THREE.OneMinusSrcColorFactor,0x303:THREE.OneMinusSrcAlphaFactor,0x306:THREE.DstColorFactor};
export function applyNativeScBlend(material,mode){
  const state=nativeScBlendState(mode);material.blending=THREE.CustomBlending;
  material.blendEquation=material.blendEquationAlpha=THREE.AddEquation;
  material.blendSrc=blendFactors[state.srcRGB];material.blendDst=blendFactors[state.dstRGB];
  material.blendSrcAlpha=blendFactors[state.srcAlpha];material.blendDstAlpha=blendFactors[state.dstAlpha];
}

export class BattleScSprites {
  constructor(manifest, {assetBase = '/fx/', mandatoryHiddenPathsByKey = {}, allowEmptyText = false, stencilMasks = false, graphLoader = null, textureLoader = null, compactBase = null} = {}) {
    if (manifest?.assetVersion !== '70.820.1') throw Error('SC bank version must match the verified battle assets');
    this.manifest=manifest;this.base=assetBase;this.graphLoader=graphLoader;this.textureLoader=textureLoader;this.compactBase=compactBase;this.mandatoryHiddenPathsByKey=mandatoryHiddenPathsByKey;this.allowEmptyText=allowEmptyText;this.stencilMasks=stencilMasks;this.graphs=new Map();this.readyGraphs=new Map();this.textures=new Map();this.geometries=new Set();this.instances=new Set();this.disposed=false;
    this.exports=manifest.sprites??Object.fromEntries(Object.entries(manifest.exports??{}).map(([key,value])=>[key,{...value,graph:value.graphFile,export:value.exportName}]));
    this.diagnostics={loadedExports:0,loadedTextures:0,nativePlacementVerified:false,originalPhaseRecovered:false,source:'original-atlas-geometry-timelines',
      colorAddAlpha:'source graph supplies RGB add only; native vertex writer not audited'};
  }
  async texture(file, draw) {
    if(!safeFace(file)||!this.manifest.files[file])throw Error(`Unlisted SC texture: ${file}`);
    const flags=`${draw.textureFlipY!==false}|${draw.texturePremultiplyAlpha!==false}`,cacheKey=`${file}|${flags}`;
    if(!this.textures.has(cacheKey)){
      // The same original atlas (e.g. effects_brawler, 14MB) is listed by several banks under
      // different folders; one download and one GPU texture per content hash serve all of them.
      const hash=this.manifest.files[file].sha256;
      (this.diagnostics.originalAtlases??=[]).push(file);
      const load=async()=>{
        const texture=this.textureLoader?await this.textureLoader(file,draw):await scAtlasTexture(this.base+file,draw);texture.flipY=draw.textureFlipY!==false;
        texture.premultiplyAlpha=draw.texturePremultiplyAlpha!==false;texture.generateMipmaps=false;texture.minFilter=texture.magFilter=THREE.LinearFilter;
        texture.needsUpdate=true;this.diagnostics.loadedTextures++;return texture;
      };
      let task;
      if(/^[0-9a-f]{64}$/.test(hash??'')){
        const sharedKey=`${hash}|${flags}`;let shared=sharedTextures.get(sharedKey);
        if(!shared){shared={refs:0,task:load()};sharedTextures.set(sharedKey,shared);shared.task.catch(()=>{if(sharedTextures.get(sharedKey)===shared)sharedTextures.delete(sharedKey);});}
        shared.refs++;(this.sharedKeys??=new Set()).add(sharedKey);task=shared.task;
      }else{task=load().then(texture=>{if(this.disposed)texture.dispose();return texture;});(this.ownTextures??=new Set()).add(task);}
      this.textures.set(cacheKey,task.catch(error=>{this.textures.delete(cacheKey);throw error;}));
    }
    return this.textures.get(cacheKey);
  }
  compactTexture(entry,draw,base){
    const flags=`${draw.textureFlipY!==false}|${draw.texturePremultiplyAlpha!==false}`,sharedKey=`${entry.sha256}|${flags}`,cacheKey='@compact|'+sharedKey;
    if(!this.textures.has(cacheKey)){
      let shared=sharedTextures.get(sharedKey);
      if(!shared){
        shared={refs:0,task:scAtlasTexture(base+entry.image,draw).then(texture=>{
          texture.flipY=draw.textureFlipY!==false;texture.premultiplyAlpha=draw.texturePremultiplyAlpha!==false;texture.generateMipmaps=false;
          texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;this.diagnostics.loadedTextures++;return texture;})};
        sharedTextures.set(sharedKey,shared);shared.task.catch(()=>{if(sharedTextures.get(sharedKey)===shared)sharedTextures.delete(sharedKey);});
      }
      shared.refs++;(this.sharedKeys??=new Set()).add(sharedKey);
      this.textures.set(cacheKey,shared.task.catch(error=>{this.textures.delete(cacheKey);throw error;}));
    }
    return this.textures.get(cacheKey);
  }
  // Copy only shapes whose compact texture is ready. An unavailable PNG or
  // a rectangle missing UV coverage leaves the original draw intact.
  async compactGraph(graph,spec,textures,reachable){
    if(globalThis.location&&new URL(location.href).searchParams.get('scCompact')==='0')return graph;
    const bases=this.compactBase?[this.compactBase,sharedCompactBase]:[sharedCompactBase];
    const indexes=await Promise.all(bases.map(base=>compactIndex(base,base===this.compactBase?this.manifest.assetVersion:null)));
    if(!indexes.some(Boolean))return graph;
    const folder=spec.graph.slice(0,spec.graph.lastIndexOf('/')+1);let nodes=null,remapped=0;
    const attempts=new Map();
    const remap=draw=>{
      if(!draw.image||!draw.uv)return draw;
      // sharedAtlases: banks that draw another bank's atlas (hypercharge SharedAtlasSprites).
      const file=folder+draw.image,source=this.manifest.files?.[file]?.sha256??this.manifest.sharedAtlases?.[file]?.sha256;
      const select=start=>{
        for(let i=start;i<indexes.length;i++){
          const entry=indexes[i]?.textures[source],base=bases[i];
          if(!/^[0-9a-f]{64}$/.test(entry?.sha256??'')||entry.image!==entry.sha256+'.png'||
              !Array.isArray(entry.source)||!Array.isArray(entry.size)||!Array.isArray(entry.rects))continue;
          const uv=compactUv(draw,entry,base===this.compactBase);
          if(!uv){const misses=this.diagnostics.compactMisses??=[];if(misses.length<20)misses.push(spec.graph+' '+draw.image+' '+JSON.stringify(draw.uv.slice(0,8)));continue;}
          const image=`@compact:${entry.sha256}|${draw.textureFlipY!==false}|${draw.texturePremultiplyAlpha!==false}`;
          const attempt=base+image;
          if(!attempts.has(attempt))attempts.set(attempt,this.compactTexture(entry,draw,base).catch(()=>null));
          return attempts.get(attempt).then(texture=>{
            if(!texture)return select(i+1);
            textures.set(image,texture);remapped++;
            return {...draw,uv,image};
          });
        }
        return draw;
      };
      return select(0);
    };
    for(const [id,node] of Object.entries(graph.nodes)){
      if(node.kind!=='shape'||node.empty||reachable&&!reachable.has(node.id))continue;
      if(node.draws){
        const candidates=node.draws.map(remap);
        if(candidates.every((draw,i)=>draw===node.draws[i]))continue;
        const draws=await Promise.all(candidates);
        if(draws.some((draw,i)=>draw!==node.draws[i]))(nodes??={...graph.nodes})[id]={...node,draws};
      }else{
        const candidate=remap(node);
        if(candidate===node)continue;
        const draw=await candidate;if(draw!==node)(nodes??={...graph.nodes})[id]=draw;
      }
    }
    this.diagnostics.compactDraws=(this.diagnostics.compactDraws??0)+remapped;
    return nodes?{...graph,nodes}:graph;
  }
  async prepare(key) {
    if(this.disposed)throw Error('SC bank is disposed');
    if(!this.graphs.has(key))this.graphs.set(key,(async()=>{
      const spec=this.exports[key];if(!spec||!safeFace(spec.graph)||!this.manifest.files[spec.graph])throw Error(`Missing exact SC export: ${key}`);
      const original=this.graphLoader?await this.graphLoader(spec.graph,spec):await(async()=>{
        const response=await fetch(this.base+spec.graph);if(!response.ok)throw Error(`SC graph ${response.status}: ${key}`);return response.json();})();
      if(original.exports[spec.export]===undefined)throw Error('SC export root mismatch');
      const mandatoryHidden=this.mandatoryHiddenPathsByKey[key]??[],reachable=new Set(),hidden=new Set(mandatoryHidden);
      const visit=(id,path='',depth=0)=>{if(hidden.has(path))return;if(depth>64)throw Error('Unbounded SC preparation graph');const node=original.nodes[id];if(!node)throw Error('Missing SC node');reachable.add(id);
        for(const[index,child]of(node.children??[]).entries())visit(child[0],path?path+'/'+(child[1]||'#'+index):(child[1]||'#'+index),depth+1);};
      if(mandatoryHidden.length)visit(original.exports[spec.export]);
      const textures=new Map();
      const graph=await this.compactGraph(original,spec,textures,mandatoryHidden.length?reachable:null);
      for(const node of Object.values(graph.nodes)){
        if(mandatoryHidden.length&&!reachable.has(node.id))continue;
        if(this.allowEmptyText&&node.kind==='text'&&!node.text)continue;
        if(this.stencilMasks&&node.kind==='modifier'&&['MODIFIER_STATE_2','MODIFIER_STATE_3','MODIFIER_STATE_4'].includes(node.tag))continue;
        if(!['shape','clip'].includes(node.kind))throw Error(`SC node kind needs a separate implementation: ${node.kind}`);
        if(node.kind==='clip')for(const child of node.children)nativeScBlendState(child[2]&63);
        for(const draw of node.draws??(node.kind==='shape'&&!node.empty?[node]:[])){
          if(!draw.positions||!draw.uv||!draw.indices||draw.premultipliedSource!==true)throw Error('Original premultiplied SC atlas mesh required');
          if(draw.image?.startsWith('@compact:')&&textures.has(draw.image))continue;
          const file=spec.graph.slice(0,spec.graph.lastIndexOf('/')+1)+draw.image; textures.set(draw.image,await this.texture(file,draw));
        }
      }
      this.diagnostics.loadedExports++;const source={spec,graph,textures,mandatoryHidden,geometries:new Map()};this.readyGraphs.set(key,source);return source;
    })().catch(error=>{this.graphs.delete(key);throw error;}));return this.graphs.get(key);
  }
  async create(key) {
    await this.prepare(key);return this.createPrepared(key);
  }
  createPrepared(key) {
    const source=this.readyGraphs.get(key);if(this.disposed||!source)throw Error('SC export must be prepared before synchronous drawing');
    const root=new THREE.Group(),pool=[];root.name=key;
    const instance={root,key,source,nativePlacementVerified:false,originalPhaseRecovered:false,
      sampleReference:(seconds,options={})=>{
        if(!Number.isFinite(seconds)||seconds<0)throw Error('Finite SC reference time required');
        const commands=collect(source.graph,source.spec.export,seconds,{childTiming:'effect',...options,hide:[...source.mandatoryHidden,...options.hide??[]]});
        for(const mesh of pool)mesh.visible=false;
        const draws=[],stack=[];let ref=0,writing=false,masks=[];
        for(const command of commands){
          if(command.node.kind==='modifier'){
            if(!this.stencilMasks)throw Error('SC stencil mask requires explicit support');
            if(command.node.tag==='MODIFIER_STATE_2'){stack.push(masks);masks=[];writing=true;}
            else if(command.node.tag==='MODIFIER_STATE_3'){ref++;writing=false;}
            else if(command.node.tag==='MODIFIER_STATE_4'){for(const saved of masks)draws.push({command:saved,mask:false,restore:true,ref});ref=Math.max(0,ref-1);masks=stack.pop()??[];writing=false;}
            else throw Error('Unsupported SC modifier');
          }else{draws.push({command,mask:writing,restore:false,ref});if(writing)masks.push(command);}
        }
        if(ref||stack.length||writing)throw Error('Unbalanced SC stencil display list');
        draws.forEach(({command,mask,restore,ref},index)=>{
          const {node,m,color,blend}=command;if(node.kind!=='shape')throw Error('SC display list contains an unsupported node');
          let geometry=source.geometries.get(node.id);
          if(!geometry){geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(node.positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(node.uv,2));geometry.setIndex(node.indices);source.geometries.set(node.id,geometry);this.geometries.add(geometry);}
          let mesh=pool[index];if(!mesh){const material=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,depthTest:false,side:THREE.DoubleSide,
            uniforms:{map:{value:null},colorMul:{value:new THREE.Vector4()},colorAdd:{value:new THREE.Vector3()},colorAddAlpha:{value:0},isMask:{value:false}}});
            // battle-sc-batch.mjs merges consecutive shapes drawn with this shader.
            material.userData.scSprite=true;mesh=new THREE.Mesh(geometry,material);mesh.matrixAutoUpdate=false;pool.push(mesh);root.add(mesh);
            // three inverts a normal matrix for every drawn object; this shader and the batcher never read it.
            mesh.normalMatrix.getNormalMatrix=keepNormalMatrix;}
          // A clip with a scalingGrid (9-slice) keeps its edge cells at their SC size and stretches the centre
          // (gacha native-sc-slice.mjs, Shape9Slice). Without it, slanted bar/button ends were stretched too.
          if(command.grid){const shape=source.graph.nodes[node.sourceNode??node.id],bounds=shape?.bounds??node.bounds;
            if(bounds)geometry=slicedGeometry(mesh,geometry,node,bounds,command.grid,sliceScales(m,command.grid));}
          mesh.geometry=geometry;mesh.visible=true;mesh.renderOrder=index;
          mesh.matrix.set(m[0],m[2],0,m[4],m[1],m[3],0,m[5],0,0,1,0,0,0,0,1);mesh.matrixWorldNeedsUpdate=true;
          const material=mesh.material;material.uniforms.map.value=source.textures.get(node.image);material.uniforms.colorMul.value.fromArray(color);material.uniforms.colorAdd.value.fromArray(color,4);material.uniforms.colorAddAlpha.value=color[7]??0;
          material.stencilWrite=ref>0||mask||restore;material.stencilRef=ref;material.stencilFunc=THREE.EqualStencilFunc;
          material.stencilFail=material.stencilZFail=THREE.KeepStencilOp;material.stencilZPass=mask?THREE.IncrementStencilOp:restore?THREE.DecrementStencilOp:THREE.KeepStencilOp;
          material.colorWrite=!mask&&!restore;material.uniforms.isMask.value=mask||restore;
          applyNativeScBlend(material,blend);
        });return {draws:draws.length,seconds,phase:'reference-not-original-clock',stencilMasks:this.stencilMasks,maskAlphaThresholdSource:this.stencilMasks?'current-builtin-stage-clipping-mask: alpha*vertexAlpha<=0.03125; stage vertex-alpha producer mapping pending':undefined};
      },dispose:()=>{for(const mesh of pool){mesh.material.dispose();mesh.userData.slice?.geometry.dispose();}root.removeFromParent();this.instances.delete(instance);}};
    this.instances.add(instance);return instance;
  }
  dispose(){
    if(this.disposed)return;this.disposed=true;for(const instance of [...this.instances])instance.dispose();for(const geometry of this.geometries)geometry.dispose();
    for(const key of this.sharedKeys??[]){const entry=sharedTextures.get(key);
      if(entry&&--entry.refs<=0){sharedTextures.delete(key);entry.task.then(texture=>texture.dispose()).catch(()=>{});}}
    for(const task of this.ownTextures??[])task.then(texture=>texture.dispose()).catch(()=>{});
  }
}
