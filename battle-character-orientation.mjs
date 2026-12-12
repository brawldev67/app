import * as THREE from '/assets/vendor/three/build/three.module.js';
import {referencePostRoot} from './battle-actor-bones.mjs';
import {nativeCharacterPoseLayout} from './scene-character-pose.mjs';
import {nativeApplyBoneOrientationRequests,nativeCharacterBoneRequests} from './scene-character-orientation.mjs';
import {buildCharacterOrientationReference,sampleCharacterOrientationReference} from './battle-character-orientation-timeline.mjs';

const matrix3x4=matrix=>{const m=matrix.elements;return [m[0],m[1],m[2],m[4],m[5],m[6],m[8],m[9],m[10],m[12],m[13],m[14]];};
const matrix4=(out,m)=>out.set(m[0],m[3],m[6],m[9],m[1],m[4],m[7],m[10],m[2],m[5],m[8],m[11],0,0,0,1);

export class BattleCharacterOrientation{
  constructor(manifest,{enabled=false,bones=true}={}){
    this.manifest=manifest;this.enabled=enabled;this.bones=bones;this.history=null;this.bindings=new Map();
    this.diagnostics={status:enabled?'unprepared':'disabled',nativeViewAndModelKernels:true,nativeWorldSpaceBoneRequestKernel:true,
      originalRenderHistoryRecovered:false,originalAnimationPhaseRecovered:false,
      poseInput:'existing sampled/retargeted/blended model-space pose reference; zero-scale nodes are preserved',
      rootInput:'current displayed baseline scale, vertical placement and row orientation; native model1e4 controls facing',
      pendingPose:'explicit current reference pose only; absent pose clears requests without applying them',boneCorrectionsEnabled:bones};
  }
  async prepare(timeline,actors,{animationHistory}={}){
    for(const actor of this.bindings.keys())this.resetPose(actor);this.bindings.clear();this.history=null;
    if(!this.enabled)return;
    if(!this.profileTask)this.profileTask=(async()=>{const response=await fetch('/character-orientation-profile.json');if(!response.ok)throw Error('Character orientation profile HTTP '+response.status);return response.json();})();
    const profile=await this.profileTask;
    if(profile.assetVersion!==this.manifest.assetVersion||profile.fingerprintSha256!==this.manifest.fingerprint.fileSha256)throw Error('Character orientation source version differs');
    this.history=buildCharacterOrientationReference(timeline,profile,{animationHistory});
    this.diagnostics.status=this.history.status;if(this.history.status==='recording-not-bound')return;
    this.bindSourceGeometry(profile,actors);
  }
  prepareLiveSource(profile,actors,history){
    if(profile?.format!=='bsinfo-live-character-orientation-sources'||profile.version!==1||Object.hasOwn(profile,'recordingBinding')
      ||history?.status!=='native-angle-kernels-with-live-reference-history')throw Error('Source-only live orientation context required');
    for(const actor of this.bindings.keys())this.resetPose(actor);this.bindings.clear();this.history=null;
    if(!this.enabled)return;
    if(profile.assetVersion!==this.manifest.assetVersion||profile.fingerprintSha256!==this.manifest.fingerprint.fileSha256)
      throw Error('Live orientation source version differs');
    this.history=history;this.diagnostics.status=history.status;this.liveProfile=profile;
    this.bindSourceGeometry(profile,actors);
  }
  // A shadow clone actor is prepared after the roster. Bind it to the same source geometry on first use.
  bindLiveActor(actor){
    if(!this.enabled||!this.liveProfile||this.bindings.has(actor))return this.bindings.get(actor)??null;
    if((this.failedLiveActors??=new WeakSet()).has(actor))return null;
    try{this.bindSourceGeometry(this.liveProfile,new Map([[null,actor]]));}
    catch(error){this.failedLiveActors.add(actor);(this.diagnostics.liveActorBindingErrors??={})[error.message]=1;return null;}
    return this.bindings.get(actor)??null;
  }
  // c07638 handles a type-31 shadow clone like its hero: the same chest/head bone requests (c0d248)
  // from its three model angles, with the copied hero's default-skin source flags.
  liveCloneState(actor,angles){
    if(!Array.isArray(angles)||angles.length!==3||!this.bindLiveActor(actor))return null;
    const source=this.liveProfile.scope?.find(row=>row.resourceId===actor.spec.brawlerId&&row.skinId===actor.spec.skinId);
    if(typeof source?.shouldEncodePetStatus!=='boolean'||typeof source.disableHeadRotation!=='boolean')return null;
    const requests=nativeCharacterBoneRequests({angles,shouldEncodePetStatus:source.shouldEncodePetStatus,
      disableHeadRotation:source.disableHeadRotation});
    return {sample:{view:null,model:[...angles],timeMs:null,sourceTick:null,activeSkillDataId:null,renderAttackFlag:null,
      renderAttackFlagBasis:'shadow clone reference history',requests}};
  }
  bindSourceGeometry(profile,actors){
    for(const actor of actors.values()){
      const key=`${actor.spec.brawlerId}:${actor.spec.skinId}`,source=profile.geometry[key];if(!actor.active||!source)continue;
      if(source.binding.sourceSha256!==actor.spec.geo.sourceSha256||source.binding.preparedGeometrySha256!==actor.spec.geo.sha256||source.binding.basisConversionEnabled!==true)
        throw Error('Exact main Character geometry/skin-palette binding required');
      const nodes=new Map();actor.root.traverse(node=>{const index=actor.geometryAssociations?.get(node)?.nodes;if(Number.isInteger(index))nodes.set(index,node);});
      if(nodes.size!==source.nodes.length||source.nodes.some((node,index)=>node.index!==index||!nodes.has(index)))throw Error('Character source-node association is incomplete');
      const indices=new Map([...nodes].map(([index,node])=>[node,index]));
      for(const [index,node]of nodes){let parent=node.parent;while(parent&&!indices.has(parent))parent=parent.parent;if((indices.get(parent)??-1)!==source.nodes[index].parent)throw Error('Character source hierarchy changed');}
      const layout=nativeCharacterPoseLayout(source.nodes),ordered=layout.nativeToSourceNodeIndex.map(index=>nodes.get(index)),descendants=ordered.map(()=>[]);
      for(let index=0;index<ordered.length;index++)for(let parent=index;parent>=0;parent=layout.parentIndices[parent])descendants[parent].push(index);
      this.bindings.set(actor,{key,source,layout,ordered,descendants,overridden:new Set(),sourceIndices:indices});
    }
    Object.assign(this.diagnostics,{sourceProofs:profile.sourceProofs,sourceHelpers:profile.sourceHelpers,referenceContext:this.history.referenceContext,
      observations:this.history.observations,referenceUpdates:this.history.updates,lifetimes:this.history.lifetimes.length,actors:this.bindings.size});
  }
  resetPose(actor){
    const binding=this.bindings.get(actor);if(!binding)return;
    for(const node of binding.overridden){node.matrixWorldAutoUpdate=true;node.matrixWorldNeedsUpdate=true;}
    binding.overridden.clear();
  }
  beginFrame(){this.diagnostics.objects={};this.diagnostics.appliedRecords=0;this.diagnostics.modifiedNodes=0;}
  sample(frame,object){
    return this.enabled&&this.history&&frame?.preview!==true?sampleCharacterOrientationReference(this.history,frame,object.objectId):null;
  }
  apply(actor,object,state,{map,direction,pendingPose}){
    const binding=this.bindings.get(actor);if(!binding||!state)return;
    binding.lastInput=null;binding.lastResult=null;
    const sample=state.sample,diagnostic={view:sample.view,modelAngles:sample.model,referenceSampleTimeMs:sample.timeMs,sourceTick:sample.sourceTick,
      activeSkillDataId:sample.activeSkillDataId,renderAttackFlag:sample.renderAttackFlag,renderAttackFlagBasis:sample.renderAttackFlagBasis,
      requests:sample.requests,pendingPose,requestQueueCleared:true,records:0,modifiedNodes:0};
    this.diagnostics.objects[object.objectId]=diagnostic;
    if(!this.bones||!pendingPose||sample.requests.every(request=>request.angleDegrees===0))return;
    actor.group.updateMatrixWorld(true);
    const inverse=actor.group.matrixWorld.clone().invert(),temporary=new THREE.Matrix4();
    const pose=binding.ordered.map(node=>matrix3x4(temporary.copy(inverse).multiply(node.matrixWorld)));
    const root=referencePostRoot(actor.group,map,direction),input={rootMatrix3x4:root,boneMatrices3x4:pose,
      boneNames:binding.layout.boneNames,parentIndices:binding.layout.parentIndices,requests:sample.requests},result=nativeApplyBoneOrientationRequests(input);
    binding.lastInput=input;binding.lastResult=result;
    const affected=new Set(result.records.flatMap(record=>binding.descendants[record.boneIndex]));
    // The native consumer corrects model-space world matrices after pose
    // construction. World overrides also handle authored singular/zero-scale
    // parents without inventing a local quaternion or an inverse parent pose.
    for(const index of affected){
      const node=binding.ordered[index];node.matrixWorld.multiplyMatrices(actor.group.matrixWorld,matrix4(temporary,result.boneMatrices3x4[index]));
      node.matrixWorldAutoUpdate=false;node.matrixWorldNeedsUpdate=false;binding.overridden.add(node);
    }
    diagnostic.records=result.records.length;diagnostic.modifiedNodes=affected.size;diagnostic.rootBasisNativeReference=root.slice(0,9);
    this.diagnostics.appliedRecords+=result.records.length;this.diagnostics.modifiedNodes+=affected.size;
  }
  dispose(){for(const actor of this.bindings.keys())this.resetPose(actor);this.bindings.clear();this.history=null;}
}
