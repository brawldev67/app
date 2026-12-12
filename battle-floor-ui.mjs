import * as THREE from '/assets/vendor/three/build/three.module.js';
import {sampleNativeFloorGraph,nativeFloorWorldMatrix,nativeFloorStateAt} from './battle-native-hud-state.mjs';
import {applyNativeScBlend} from './battle-sc-sprites.mjs';
import {particleWorldMatrixToViewer} from './battle-particle-placement.mjs';
import {sha256Hex} from './battle-digest.mjs';
import {compiledPacketGroupOrder,applyCompiledPacketDepthRange} from './battle-world-pass-order.mjs';
import {NativeFloorClockSampler} from './battle-native-movieclip-clock.mjs';
import {loadHyperchargeStyleSidecar,observedHyperchargeStyle} from './battle-hypercharge-state.mjs';
import {observedOverchargeActivity, referenceFloorIndicatorFrames, bindFloorBuffyEquipment, floorBuffyEquipmentForObject,
  selectBuffyFloorIndicators, observedFloorIndicatorStart, buildObservedFloorActivity, observedHeroFloorState,
  sourceHeroShadowState, retainedNativeFloorState, buildRetainedFloorReadiness, retainedFloorIndicatorAge,
  observedSummonFloorState, summonFloorWorldMatrix} from './battle-floor-indicators.mjs';

const vertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const fragment=`uniform sampler2D map;uniform vec4 colorMul;uniform vec3 colorAdd;varying vec2 vUv;
void main(){vec4 s=texture2D(map,vUv);gl_FragColor=vec4((s.rgb*colorMul.rgb+colorAdd*s.a)*colorMul.a,s.a*colorMul.a);}`;
const finiteVector=(value,length)=>Array.isArray(value)&&value.length===length&&value.every(Number.isFinite);

// The source graph owns circle/ring artwork, matrices and color transforms.
// The caller supplies the separately proven world-stage placement and explicit
// visibility/clip clocks. This module never infers readiness from HP or ammo.
export class BattleFloorUI{
  constructor(scene,{assetBase='/floor-ui/',nativeLayer=2}={}){
    this.scene=scene;this.base=assetBase;this.nativeLayer=nativeLayer;this.entities=new Map();this.shapes=new Map();this.disposed=false;
    this.diagnostics={status:'unprepared',sourceGraph:true,sourceShapeRasterScale:4,originalClipClocksRecovered:false,
      placement:'explicit native world-stage matrix; caller owns actor/spectator state',
      depth:'direct SC packet, LESS, fixed viewport depth .5, no writes or polygon offset',objects:{},
      buffyEquipment:{known:false,visible:false,reason:'recording equipment not bound'}};
  }
  async prepare(){
    if(this.task)return this.task;
    this.task=(async()=>{
      const response=await fetch(this.base+'manifest.json');if(!response.ok)throw Error('Native floor source HTTP '+response.status);
      let manifest=await response.json();if(manifest.format!=='bsinfo-native-floor-source-graph'||manifest.assetVersion!=='70.820.1'||manifest.shapePixelsReady!==true)
        throw Error('Exact native floor source graph and leaf rasters required');
      if(manifest.variants.ally?.children.player_circle)try{
        const source=await fetch('/floor-character-metadata.json');if(!source.ok)throw Error('Hero floor metadata HTTP '+source.status);
        const metadata=await source.json();
        if(metadata.format!=='bsinfo-source-hero-floor-metadata'||metadata.assetVersion!==manifest.assetVersion)throw Error('Hero floor metadata version differs');
        this.characterMetadata=metadata;this.diagnostics.characterMetadata={status:'source',characters:Object.keys(metadata.characters).length,source:metadata.source};
      }catch(error){this.diagnostics.characterMetadata={status:'unavailable',reason:error.message,shadowPolicy:'skip-unknown-radius'};}
      // Add the omitted oc_ring without rewriting the original floor bank.
      try {
        const extraResponse=await fetch('/floor-overcharge-active/manifest.json');
        if(!extraResponse.ok)throw Error('Active overcharge source HTTP '+extraResponse.status);
        const extra=await extraResponse.json();
        if(extra.format!=='bsinfo-source-floor-overcharge-active'||extra.sourceScSha256!==manifest.sourceScSha256)
          throw Error('Active overcharge source differs');
        manifest={...manifest,nodes:{...manifest.nodes,...extra.nodes},matrices:{...manifest.matrices,...extra.matrices},colors:{...manifest.colors,...extra.colors},
          shapes:{...manifest.shapes,...Object.fromEntries(Object.entries(extra.shapes).map(([id,shape])=>[id,{...shape,assetBase:'/floor-overcharge-active/'}]))},
          variants:Object.fromEntries(Object.entries(manifest.variants).map(([variant,row])=>[variant,{...row,children:{...row.children,...extra.variants[variant]}}]))};
        this.diagnostics.activeOverchargeSource='original SC oc_ring/26113';
      }catch(error){this.diagnostics.activeOverchargeSourceError=error.message;}
      if(Object.values(manifest.nodes).some(node=>(node.children??[]).some(child=>child[2]!==0)))throw Error('Native floor child blend requires a separate implementation');
      await Promise.all(Object.entries(manifest.shapes).map(async([id,shape])=>{
        if(!/^shape-\d+\.png$/.test(shape.file)||!finiteVector(shape.bounds,4)||shape.rasterScale!==4)throw Error('Invalid native floor leaf descriptor');
        const bytes=await fetch((shape.assetBase??this.base)+shape.file).then(response=>{if(!response.ok)throw Error('Native floor leaf HTTP '+response.status);return response.arrayBuffer();});
        const digest=await sha256Hex(bytes);
        if(bytes.byteLength!==shape.bytes||digest!==shape.sha256)throw Error('Native floor leaf source hash differs');
        const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));let texture;
        try{texture=await new THREE.TextureLoader().loadAsync(url);}finally{URL.revokeObjectURL(url);}
        texture.premultiplyAlpha=true;texture.flipY=true;texture.generateMipmaps=false;texture.minFilter=texture.magFilter=THREE.LinearFilter;
        texture.colorSpace=THREE.NoColorSpace;texture.needsUpdate=true;
        const [left,top,right,bottom]=shape.bounds,geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.Float32BufferAttribute([left,top,0,right,top,0,right,bottom,0,left,bottom,0],3));
        geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,1,1,1,1,0,0,0],2));geometry.setIndex([0,1,2,0,2,3]);
        this.shapes.set(Number(id),{texture,geometry,shape});
      }));
      this.manifest=manifest;Object.assign(this.diagnostics,{status:'ready',sourceScSha256:manifest.sourceScSha256,sourceGraphSha256:manifest.sourceGraphSha256,shapes:this.shapes.size});
      if(this.disposed)this.dispose();
    })();return this.task;
  }
  async prepareTimeline(timeline){
    this.bound=false;this.referencePrepared=false;this.equipmentPlayers=new Map();this.diagnostics.buffyEquipment={known:false,visible:false,reason:'recording equipment not bound'};await this.prepare();
    this.hyperchargeStyleSidecar=await loadHyperchargeStyleSidecar(timeline);
    this.frameTimes=new Map(timeline.frames.map(frame=>[frame.tick,frame.timeMs]));this.roster=timeline.roster??[];
    const binding=this.manifest.stateSidecar,decoded=timeline.source?.sourceFiles?.find(row=>row.role==='decoded');
    if(binding?.file!=='ball-state.json'||decoded?.sha256!==binding.sourceFramesSha256){
      this.referenceActivity=buildObservedFloorActivity(timeline);this.referenceReady=buildRetainedFloorReadiness(timeline);this.referencePrepared=true;
      Object.assign(this.diagnostics,{recordingStatus:'observed-input-reference',sourceFramesSha256:decoded?.sha256??null,stateSidecarSha256:null,stateCounts:null,
        retainedReadyCounts:this.referenceReady.counts,
        indicatorClockPolicy:'actual retained native ready gates when complete; source clips with observed-onset reference phase; unknown ready omitted'});
      this.diagnostics.buffyEquipment={known:this.roster.some(row=>row.equipment?.buffies),visible:false,
        source:'timeline roster.equipment from loading metadata; actor resource/skin checked',
        selection:'equipped hypercharge Buffy replaces a ready clip only after retained flags satisfy native gates',
        missing:'gadget/star-power Buffy ready/active gate not supplied'};
      return;
    }
    if(!this.sidecar){const response=await fetch(this.base+binding.file);if(!response.ok)throw Error('Native floor state HTTP '+response.status);const bytes=await response.arrayBuffer();
      const digest=await sha256Hex(bytes);
      if(digest!==binding.sha256)throw Error('Native floor state source hash differs');this.sidecar=JSON.parse(new TextDecoder().decode(bytes));
      if(this.sidecar.source.sha256!==decoded.sha256||this.sidecar.ownPlayerIndex!==-1)throw Error('Native floor spectator state binding differs');}
    this.frameTimes=new Map(timeline.frames.map(frame=>[frame.tick,frame.timeMs]));
    try{
      const response=await fetch('/floor-buffy-equipment.json');if(!response.ok)throw Error('Floor equipment HTTP '+response.status);
      this.equipmentPlayers=bindFloorBuffyEquipment(await response.json(),timeline);
      this.diagnostics.buffyEquipment={known:true,visible:false,visibleObjects:0,players:this.equipmentPlayers.size,
        hyperchargeEquippedPlayers:[...this.equipmentPlayers.values()].filter(row=>row.equipment.buffies.hypercharge.id>0).map(row=>row.playerIndex),
        source:'same-battle20559 build references equal23456 named equipment; identity/character/skin checked',
        selection:'hypercharge Buffy presence replaces only existing ready clip; not an activation event',
        missing:'gadget/star-power Buffy ready/active gate not supplied; equipped IDs diagnostic only'};
    }catch(error){this.diagnostics.buffyEquipment={known:false,visible:false,reason:error.message};}
    this.clockSampler=new NativeFloorClockSampler({manifest:this.manifest,sidecar:this.sidecar,renderHz:60,tickMs:50,frameSkipping:0});this.bound=true;
    Object.assign(this.diagnostics,{recordingStatus:'source-bound',stateSidecarSha256:binding.sha256,sourceFramesSha256:binding.sourceFramesSha256,
      stateCounts:this.sidecar.counts,indicatorClockPolicy:'native stop/play/render recurrence; reference60Hz/tick50ms/initial nested phase0; hidden nested clocks retained'});
  }
  setFrame(frame,{map,direction,viewTeamIndex,cameraFlip=false}){
    this.beginFrame();if(frame?.preview===true||this.frameTimes?.get(frame?.tick)!==frame?.timeMs)return;
    if(!this.bound){if(this.referencePrepared)this.setReferenceFrame(frame,{map,direction,viewTeamIndex,cameraFlip});return;}
    if(viewTeamIndex!==this.sidecar.viewTeamIndex)return;
    for(const object of frame.objects??[]){
      if(this.submitSummonFloor(object,frame,{map,direction,viewTeamIndex,cameraFlip}))continue;
      const bound=this.sidecar.actors[object.objectId];
      if(object.kind!=='character'||bound?.resourceId!==object.resourceId||bound?.playerIndex!==object.playerIndex)continue;
      const state=nativeFloorStateAt(this.sidecar,object.objectId,frame.tick),position=object.position;
      if(!state?.baseVisible||!(object.health>0)||!position||![position.x,position.y].every(Number.isFinite))continue;
      const extra=Math.max(0,(frame.presentationTimeMs??frame.timeMs)-frame.timeMs),referenceTick=Math.min(bound.lastTick,frame.tick+Math.min(.999999,extra/50)),
        clocks=this.clockSampler.sample(object.objectId,referenceTick);
      const overcharge=observedOverchargeActivity(bound,frame.tick);
      const activeStyle=observedHyperchargeStyle(object,frame.tick,this.hyperchargeStyleSidecar);
      // CharacterView 0x8718b0..0x8718c4 hides oc_ring at creation and nothing shows it again.
      const activeRing=false;
      const startTime=this.frameTimes.get(overcharge.startTick),ageSeconds=Number.isFinite(startTime)?Math.max(0,((frame.presentationTimeMs??frame.timeMs)-startTime)/1000):0;
      const extraFrames=activeRing?referenceFloorIndicatorFrames(this.manifest,state.variant,'oc_ring',ageSeconds):{};
      const equipment=floorBuffyEquipmentForObject(this.equipmentPlayers,object),buffy=selectBuffyFloorIndicators(clocks?.children??[],equipment);
      for(const replacement of buffy.replacements){
        const readyStart=observedFloorIndicatorStart(bound,frame.tick,replacement.source),readyTime=this.frameTimes.get(readyStart);
        const readyAge=Number.isFinite(readyTime)?Math.max(0,((frame.presentationTimeMs??frame.timeMs)-readyTime)/1000):0;
        Object.assign(extraFrames,referenceFloorIndicatorFrames(this.manifest,state.variant,replacement.target,readyAge,
          {rootFrame:clocks.frameByNode[replacement.source]}));
      }
      if(buffy.replacements.length){this.diagnostics.buffyEquipment.visible=true;this.diagnostics.buffyEquipment.visibleObjects++;}
      this.submit(object.objectId,{variant:state.variant,children:['player_circle',...(activeRing?['oc_ring']:[]),...buffy.children],frameByNode:{...(clocks?.frameByNode??{}),...extraFrames},
        nativeWorldMatrix:nativeFloorWorldMatrix({tilePosition:[position.x/300,position.y/300,0],cameraFlip}),map,direction,
        stateEvidence:{sourceTick:state.tick,reason:state.reason,inputs:state.inputs,missing:state.missing,referenceTick,
          clockEvidence:clocks?.clockEvidence,originalRenderCadenceRecovered:false,originalNestedPhaseRecovered:false,
          activeOvercharge:{...overcharge,visible:Boolean(activeRing),ageSeconds,
            style:activeStyle,groundVisual:activeStyle.buffy?'source oc_buddy_wind emitter':'none',
            selection:'viewer presentation from actual active flag; original controller condition not asserted',
            phase:'source intro/child loops from observed activation time; original phase not recovered'},
          buffyEquipment:{known:buffy.known,hyperchargeEquipped:buffy.equipped,hyperchargeCard:buffy.card,cards:equipment?.buffies??null,
            replacements:buffy.replacements,selection:'equipped metadata plus existing ready gate; no additional activation',
            phase:'original ready root frame reused; buffed child loops use observed-ready reference age, original phase not recovered'}}});
    }
  }
  // Known Medium-row summons and the four ordinary Heist safes share the ally/enemy player_circle.
  submitSummonFloor(object,frame,{map,direction,viewTeamIndex,cameraFlip}){
    // Sirius's shadows (shadowClone heroes, not in the roster): the ordinary ally/enemy ring (user 11/29).
    if(object?.kind==='character'&&object.shadowClone){
      const known=Number.isInteger(object.teamIndex)&&object.teamIndex>=0&&Number.isInteger(viewTeamIndex)&&viewTeamIndex>=0;
      if(!(object.health>0)||!known||![object.position?.x,object.position?.y].every(Number.isFinite))return true;
      this.submit(object.objectId,{variant:object.teamIndex===viewTeamIndex?'ally':'enemy',children:['player_circle'],frameByNode:{},
        nativeWorldMatrix:nativeFloorWorldMatrix({tilePosition:[object.position.x/300,object.position.y/300,0],cameraFlip}),map,direction,
        stateEvidence:{sourceTick:frame.tick,reason:'shadow-clone-team-ring',resourceId:object.resourceId,teamIndex:object.teamIndex,viewTeamIndex}});
      return true;
    }
    const summon=observedSummonFloorState(object,viewTeamIndex);if(!summon)return false;
    if(!summon.visible){this.diagnostics.skipped[object.objectId]=summon.reason;return true;}
    this.submit(object.objectId,{variant:summon.variant,children:['player_circle'],frameByNode:{},
      nativeWorldMatrix:summonFloorWorldMatrix(object,summon.scale,cameraFlip),map,direction,
      stateEvidence:{sourceTick:frame.tick,reason:summon.source??'summon-HealthBar-Medium',resourceId:object.resourceId,teamIndex:object.teamIndex,
        viewTeamIndex,nodeScale:summon.scale}});
    return true;
  }
  setReferenceFrame(frame,{map,direction,viewTeamIndex,cameraFlip}){
    for(const object of frame.objects??[]){
      if(this.submitSummonFloor(object,frame,{map,direction,viewTeamIndex,cameraFlip}))continue;
      const state=observedHeroFloorState(object,frame,this.roster,viewTeamIndex,this.referenceActivity);
      if(!state.visible){if(state.reason!=='outside-observed-Hero')this.diagnostics.skipped[object.objectId]=state.reason;continue;}
      const activeStyle=observedHyperchargeStyle(object,frame.tick,this.hyperchargeStyleSidecar);
      const activeRing=false;
      const frames=activeRing?referenceFloorIndicatorFrames(this.manifest,state.variant,'oc_ring',state.overcharge.ageSeconds):{};
      const owner=this.roster.find(row=>row.playerIndex===object.playerIndex);
      const equipment=owner?.brawlerId===object.resourceId&&owner?.skinId===object.skinOverride?.id?owner.equipment:null;
      const ready=retainedNativeFloorState(object,frame,this.roster,viewTeamIndex,this.referenceReady?.ownPlayerIndex);
      const selected=ready.inputs?Object.entries(ready.indicators).filter(([,visible])=>visible).map(([name])=>name):[];
      const buffy=selectBuffyFloorIndicators(selected,equipment),readyPhases={};
      for(let index=0;index<selected.length;index++){
        const sourceChild=selected[index],child=buffy.children[index],phase=retainedFloorIndicatorAge(this.referenceReady,object,frame,sourceChild);
        Object.assign(frames,referenceFloorIndicatorFrames(this.manifest,state.variant,child,phase.ageSeconds));readyPhases[child]=phase;
      }
      if(buffy.replacements.length){this.diagnostics.buffyEquipment.visible=true;this.diagnostics.buffyEquipment.visibleObjects++;}
      this.submit(object.objectId,{variant:state.variant,children:['player_circle',...(activeRing?['oc_ring']:[]),...buffy.children],frameByNode:frames,
        nativeWorldMatrix:nativeFloorWorldMatrix({tilePosition:[object.position.x/300,object.position.y/300,0],cameraFlip}),map,direction,
        stateEvidence:{sourceTick:frame.tick,reason:'observed-Hero-reference',heroProof:state.heroProof,teamIndex:object.teamIndex,viewTeamIndex,
          activeOvercharge:{...state.overcharge,visible:Boolean(activeRing),source:'recorded Character flag_346',
            style:activeStyle,groundVisual:activeStyle.buffy?'source oc_buddy_wind emitter':'none',
            phase:'source intro/child loops from first continuous active observation; original phase not recovered'},
          readiness:{reason:ready.reason,inputs:ready.inputs??null,missing:ready.missing,selected,
            source:'retained Character flags plus hudState.playerState.flag_151 -> existing nativeSpectatorFloorState',
            phases:readyPhases,phase:'observed continuous ready onset; original clip cadence/hidden phase not recovered'},
          buffyEquipment:{known:buffy.known,cards:equipment?.buffies??null,replacements:buffy.replacements,
            selection:'recorded equipment replaces only the already selected native ready clip'},
          originalRenderCadenceRecovered:false,originalNestedPhaseRecovered:false,
          sourceFloorScale:'authored SC player_circle matrix; ordinary wrapper scale1 reference'}});
    }
  }
  shadowState(object,cameraFlip=false){return sourceHeroShadowState(this.characterMetadata,object,cameraFlip);}
  beginFrame(){for(const entity of this.entities.values())entity.root.visible=false;this.diagnostics.objects={};this.diagnostics.visible=0;
    this.diagnostics.skipped={};this.diagnostics.buffyEquipment.visible=false;this.diagnostics.buffyEquipment.visibleObjects=0;}
  submit(objectId,{variant,children,frameByNode={},nativeWorldMatrix,map,direction,stateEvidence}){
    if(!this.manifest||this.disposed)return;
    if(!['ally','enemy'].includes(variant)||!Array.isArray(children)||!finiteVector(nativeWorldMatrix,16))throw Error('Explicit spectator floor source and world matrix required');
    let entity=this.entities.get(objectId);
    if(!entity){const root=new THREE.Group();root.name='native-floor-source-'+objectId;root.renderOrder=compiledPacketGroupOrder(this.nativeLayer,0,1,true);root.matrixAutoUpdate=false;this.scene.add(root);entity={root,meshes:[]};this.entities.set(objectId,entity);}
    entity.root.visible=true;entity.root.matrix.fromArray(particleWorldMatrixToViewer(nativeWorldMatrix,map,direction));entity.root.matrixWorldNeedsUpdate=true;
    for(const mesh of entity.meshes)mesh.visible=false;
    const leaves=[],missingClocks=[];
    for(const name of children){const sample=sampleNativeFloorGraph(this.manifest,variant,name,frameByNode);missingClocks.push(...sample.missingClocks);
      for(const leaf of sample.leaves)leaves.push({...leaf,child:name,blend:this.manifest.variants[variant].children[name].blend});}
    leaves.forEach((leaf,index)=>{
      const source=this.shapes.get(leaf.shapeId);if(!source)throw Error('Unprepared native floor shape');
      let mesh=entity.meshes[index];
      if(!mesh){const material=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,transparent:true,depthTest:true,depthWrite:false,
        depthFunc:THREE.LessDepth,side:THREE.DoubleSide,toneMapped:false,
        uniforms:{map:{value:null},colorMul:{value:new THREE.Vector4()},colorAdd:{value:new THREE.Vector3()}}});
        mesh=new THREE.Mesh(source.geometry,material);mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;applyCompiledPacketDepthRange(mesh,this.nativeLayer);entity.root.add(mesh);entity.meshes.push(mesh);}
      const m=leaf.matrix;mesh.geometry=source.geometry;mesh.visible=true;mesh.renderOrder=this.nativeLayer*10+index;
      mesh.matrix.set(m[0],m[2],0,m[4],m[1],m[3],0,m[5],0,0,1,0,0,0,0,1);mesh.matrixWorldNeedsUpdate=true;
      mesh.material.uniforms.map.value=source.texture;mesh.material.uniforms.colorMul.value.fromArray(leaf.color);mesh.material.uniforms.colorAdd.value.fromArray(leaf.color,4);
      applyNativeScBlend(mesh.material,leaf.blend);
    });
    this.diagnostics.visible++;
    this.diagnostics.objects[objectId]={variant,children:[...children],draws:leaves.length,missingClocks,stateEvidence,
      nativeWorldMatrix:[...nativeWorldMatrix],sourceLeaves:leaves.map(leaf=>({shapeId:leaf.shapeId,child:leaf.child,matrix:leaf.matrix,color:leaf.color}))};
  }
  dispose(){this.disposed=true;for(const entity of this.entities.values()){entity.root.removeFromParent();for(const mesh of entity.meshes)mesh.material.dispose();}
    for(const source of this.shapes.values()){source.geometry.dispose();source.texture.dispose();}this.entities.clear();this.shapes.clear();}
}
