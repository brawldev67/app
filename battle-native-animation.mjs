import * as THREE from '/assets/vendor/three/build/three.module.js';
import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationSample} from './scene-character-animation.mjs';
import {nativeNewPushbackAnimationLayer,nativePushbackStaticNodeSample} from './scene-hero-pushback-animation.mjs';
import {nativeCharacterLocalPoseMatrix} from './scene-character-pose.mjs';
import {buildCharacterAnimationReference,sampleCharacterAnimationReference} from './battle-character-animation-timeline.mjs';
import {sha256Hex} from './battle-digest.mjs';

const matrix4=(out,m)=>out.set(m[0],m[3],m[6],m[9],m[1],m[4],m[7],m[10],m[2],m[5],m[8],m[11],0,0,0,1);

// Native source clocks and packed tracks over an explicitly labelled reference
// history. The original device cadence and geometry retarget remain separate.
export class BattleNativeAnimation{
  constructor(manifest,{enabled=false,superEnabled=false,pushbackEnabled=true}={}){
    this.manifest=manifest;this.enabled=enabled;this.superEnabled=superEnabled;this.pushbackEnabled=pushbackEnabled;this.bindings=new WeakMap();this.resources=new Set();this.matrix=new THREE.Matrix4();
    this.diagnostics={status:enabled?'unprepared':'disabled',nativeQuantizedSampling:true,nativeLocalTrsKernel:true,
      phasePolicy:'native main/recoil/walk layer clocks on a declared deterministic reference history',
      retargetAndMultiLayerTransformParity:false,samples:0,roles:{}};
  }
  async prepare(timeline){
    this.history=null;
    if(!this.enabled)return;
    if(!this.task)this.task=(async()=>{const pushback=this.superEnabled&&this.pushbackEnabled,
      file=pushback?'/character-animation-pushback-profile.json':this.superEnabled?'/character-animation-super-profile.json':'/character-animation-profile.json',
      expected=pushback?'75caf0c78a51662d20fa4d3d890899242f902e0434fa0f1b91d8c75d12f1c6e5':this.superEnabled?'c39a1e8df5a189565fb08afea53551af963752d45d83d77f9862d385725a2d4a':'1b53eb99b5b78dd03bd2e15cab21d726c945bfecb251e44ed6783761a5037f05';
      const response=await fetch(file);if(!response.ok)throw Error('Native animation profile HTTP '+response.status);
      const bytes=await response.arrayBuffer();if(await sha256Hex(bytes)!==expected)throw Error('Native animation profile hash differs');
      this.diagnostics.profileFile=file;this.diagnostics.profileSha256=expected;return JSON.parse(new TextDecoder().decode(bytes));})();
    this.profile=await this.task;if(this.profile.assetVersion!==this.manifest.assetVersion)throw Error('Native animation source version differs');
    this.diagnostics.status='ready';this.diagnostics.sourceProofs=this.profile.sourceProofs;this.diagnostics.sourceHelpers=this.profile.sourceHelpers;
    if(timeline){this.history=buildCharacterAnimationReference(timeline,this.profile);Object.assign(this.diagnostics,{historyStatus:this.history.status,
      referenceContext:this.history.referenceContext,lifetimes:this.history.lifetimes.length,observations:this.history.observations,
      referenceUpdates:this.history.updates,recoilStarts:this.history.recoilStarts,mainStarts:this.history.mainStarts,
      superRecoilStarts:this.history.superRecoilStarts??0,superMainStarts:this.history.superMainStarts??0,
      pushbackMainStarts:this.history.pushbackMainStarts??0,
      totalRecoilStarts:this.history.totalRecoilStarts??this.history.recoilStarts,fallbackReasons:this.history.fallbackReasons});}
  }
  beginFrame(){this.diagnostics.objects={};}
  frameState(frame,object){
    if(!this.enabled||!this.history||frame?.preview===true)return null;
    const result=sampleCharacterAnimationReference(this.history,frame,object.objectId);if(!result)return null;
    this.diagnostics.objects[object.objectId]={supported:result.sample.supported,sourceTick:result.sample.sourceTick,
      referenceTimeMs:result.sample.timeMs,mainId:result.sample.mainId,viewRecoilMs:result.sample.viewRecoilMs,
      modelRecoilMs:result.sample.modelRecoilMs,recoilStarted:result.sample.recoilStarted,model1e1:result.sample.model1e1,
      speedSamples:result.sample.speedSamples,fallbackReason:result.sample.fallbackReason,
      superRecoilStarted:result.sample.superRecoilStarted??false,latestSuperViewSnap:result.sample.latestSuperViewSnap??null,
      layers:Object.fromEntries(Object.entries(result.sample.layers).map(([role,state])=>[role,{frame:state.frame,weight:state.weight,speed:state.speed}]))};
    return result.sample.supported?result:null;
  }
  sample(resource,spec,{skinId,role,elapsedSeconds,layerState}){
    if(!this.enabled||!this.profile)return null;
    const context=this.profile.clips.find(row=>row.skinId===skinId&&row.role===role&&row.source===spec.source);
    if(!context)return null;
    if(context.sourceSha256!==spec.sourceSha256||context.preparedSha256!==spec.sha256)throw Error('Native animation source binding differs');
    const source=this.profile.sources[context.source];if(!source||source.sourceSha256!==spec.sourceSha256)throw Error('Native animation source data missing');
    const staticPose=source.sourceKind==='static-node-pose';
    let binding=this.bindings.get(resource);
    if(!binding){
      const nodes=new Map();resource.root.traverse(node=>{const index=resource.associations?.get(node)?.nodes;if(Number.isInteger(index))nodes.set(index,node);});
      const indices=staticPose?source.sourceNodes.map(node=>node.index):source.tracks.map(track=>track.nodeIndex);
      if(nodes.size!==source.sourceNodes.length||indices.some(index=>!nodes.has(index)))throw Error('Native animation source-node mapping differs');
      binding={nodes};this.bindings.set(resource,binding);this.resources.add(resource);
    }
    const state=layerState??(context.nativeId===4?nativeNewPushbackAnimationLayer(context):nativeNewCharacterAnimationLayer(context)),
      age=Math.max(0,elapsedSeconds??0)*state.fps*state.speed,period=state.endFrame-state.startFrame+1,nativeLocalTrs=new Map();
    const frame=layerState?state.frame:state.looping?state.startFrame+(age%period):Math.min(state.endFrame,state.startFrame+age);
    (staticPose?source.sourceNodes:source.tracks).forEach((track,trackIndex)=>{
      const pose=staticPose?nativePushbackStaticNodeSample(source,track.index):nativeCharacterAnimationSample(source,{trackIndex,frame,startFrame:state.startFrame,endFrame:state.endFrame});
      const node=binding.nodes.get(staticPose?track.index:track.nodeIndex);
      // Keep the source TRS before matrix conversion: decomposition loses the
      // native nonunit quaternion and zero-scale orientation. A fresh map and
      // arrays also keep roles independent when they share one GLB resource.
      nativeLocalTrs.set(node,{rotation:[...pose.rotation],translation:[...pose.translation],scale:[...pose.scale]});
      node.matrix.copy(matrix4(this.matrix,nativeCharacterLocalPoseMatrix(pose)));
      node.matrixAutoUpdate=false;node.matrixWorldNeedsUpdate=true;
    });
    resource.root.updateMatrixWorld(true);this.diagnostics.samples++;this.diagnostics.roles[`${skinId}:${role}`]=(this.diagnostics.roles[`${skinId}:${role}`]??0)+1;
    return {frame,seconds:staticPose?0:(frame-(context.animation.firstFrame??0))/state.fps,looped:state.looping,nativeSampling:true,nativeLocalTrs,
      phase:layerState?'native-layer-clock-with-reference-history':'asset-preview-reference-elapsed',weight:state.weight};
  }
  restore(resource){const binding=this.bindings.get(resource);if(binding)for(const node of binding.nodes.values()){node.matrixAutoUpdate=true;node.matrixWorldNeedsUpdate=true;}}
  dispose(){for(const resource of this.resources)this.restore(resource);this.resources.clear();}
}
