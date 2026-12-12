import * as THREE from '/assets/vendor/three/build/three.module.js';
import {GLTFLoader} from '/assets/vendor/three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from '/assets/vendor/three/examples/jsm/utils/SkeletonUtils.js';
import {BattleMaterials} from './battle-materials.mjs';
import {applyNativeMainDepthRange} from './battle-native-depth-ranges.mjs';
import {conductorSignMatrix as nativeItemModelMatrix} from './battle-conductor-signs.mjs';
import {itemModelClipFrame,visibleSpeakerPart} from './battle-initial-item-poses.mjs';

const version='70.820.1';
const base=new URL('./fx-library/70.820.1/item-models/default/',import.meta.url).href;
const topLayer=3; // Native 8679a4 passes this layer directly for SCWTopLayer.

function releaseSource(root){
  const meshes=new Set(),materials=new Set(),skeletons=new Set();
  root.traverse(n=>{if(n.geometry)meshes.add(n.geometry);if(n.skeleton)skeletons.add(n.skeleton);
    for(const m of [n.material].flat())if(m)materials.add(m);});
  for(const item of [...meshes,...materials,...skeletons])item.dispose();
}

class InitialItemModels{
  constructor(renderer){
    this.renderer=renderer;this.loader=new GLTFLoader();this.materials=new BattleMaterials(base);
    this.templates=new Map();this.loading=new Map();this.retry=new Map();this.instances=new Map();
    this.diagnostics=renderer.diagnostics.initialItemModels={objects:{},errors:{},loaded:[]};
  }
  catalogue(){
    this.catalogueTask??=Promise.all([fetch(base+'manifest.json').then(async response=>{
      if(!response.ok)throw Error('Initial item catalogue HTTP '+response.status);
      const catalog=await response.json();if(catalog.assetVersion!==version)throw Error('Initial item model version differs');return catalog;
    }),this.materials.load()]).then(([catalog])=>catalog).catch(error=>{this.catalogueTask=null;throw error;});
    return this.catalogueTask;
  }
  request(plan,key,top){
    if(this.loading.has(key)||Date.now()<(this.retry.get(key)??0))return;
    const task=(async()=>{
      const catalog=await this.catalogue();if(this.disposed)return;
      if(plan.wireId!==plan.modelId&&catalog.aliases[plan.wireId]!==plan.modelId)throw Error('Initial item alias differs');
      const descriptor=catalog.items[plan.modelId];
      if(plan.sharedModel&&descriptor?.blue!==descriptor?.red)throw Error('Shared item model sources differ');
      const source=top?descriptor?.top:descriptor?.[plan.sharedModel?'blue':plan.side],geometry=catalog.resources[source+'#all']?.geo;
      const staticPose=geometry?.animation?.staticPose===true;
      if(plan.sourceGroundModel&&(source!==plan.modelSource||geometry?.file!==plan.modelGeometry||geometry.animation?.frameRate!==30
        ||geometry.animation?.keyframeCount!==plan.modelFrames||geometry.animation?.staticPose!==false))throw Error('Initial ground model source binding differs');
      if(!source||geometry?.source!==source||!/^[-\w]+-[a-f\d]{12}\.glb\.gz$/i.test(geometry.file)
        ||(!staticPose&&(!(geometry.animation?.frameRate>0)||!(geometry.animation.keyframeCount>0))))throw Error('Incomplete initial item model '+key);
      const gltf=await this.loader.loadAsync(base+geometry.file);let installed=false;
      try{
        if(this.disposed)return;
        await this.materials.apply(gltf.scene);
        if(this.disposed)return;
        if(gltf.animations.length!==(staticPose?0:1))throw Error('Initial item animation binding differs');
        if(plan.teleport&&!top){
          const name=descriptor.constantBaseNode,node=gltf.parser.json.nodes.findIndex(n=>n.name===name);
          if(!name||node<0)throw Error('Teleport base node missing');
          let found=0;
          gltf.scene.traverse(mesh=>{if(!mesh.isMesh)return;
            let parent=mesh,owner;
            while(parent&&!Number.isInteger(owner)){owner=gltf.parser.associations.get(parent)?.nodes;parent=parent.parent;}
            mesh.userData.constantTeleportBase=owner===node;if(owner===node)found++;});
          if(!found)throw Error('Teleport base geometry missing');
        }
        this.templates.set(key,{gltf,source,...geometry.animation});installed=true;
        this.diagnostics.loaded=[...this.templates.keys()];delete this.diagnostics.errors[key];
        if(this.renderer.frame&&!this.renderer.disposed){this.renderer.setFrame(this.renderer.frame);this.renderer.render();}
      }finally{if(!installed)releaseSource(gltf.scene);}
    })().catch(error=>{this.retry.set(key,Date.now()+5000);this.diagnostics.errors[key]=error.message;})
      .finally(()=>{this.loading.delete(key);if(this.disposed&&!this.loading.size)this.releaseMaterials();});
    this.loading.set(key,task);
  }
  create(id,key,template,layer,shadow){
    const root=cloneSkeleton(template.gltf.scene),group=new THREE.Group(),speakerNodes=[],meshNodes=[];
    root.traverse(node=>{
      if(/^speaker[012]_/.test(node.name))speakerNodes.push([node,node.visible]);
      if(node.isMesh){meshNodes.push([node,node.visible]);applyNativeMainDepthRange(node,layer);if(shadow)node.userData.generatedItemShadow=true;}
    });
    group.name='Item:'+id;group.matrixAutoUpdate=false;group.add(root);this.renderer.scene.add(group);
    let mixer=null,action=null;
    if(!template.staticPose){
      mixer=new THREE.AnimationMixer(root);action=mixer.clipAction(template.gltf.animations[0]);
      action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play();action.paused=true;
    }
    const instance={key,root,group,mixer,action,speakerNodes,meshNodes};this.instances.set(id,instance);return instance;
  }
  drawPart(frame,plan,position,top,present,roots,shadowKeys){
    const id=top?'top:'+plan.objectId:plan.objectId,key=plan.modelId+':'+(top?'top':plan.sharedModel?'shared':plan.side);
    const layer=top?topLayer:plan.mainLayer??3,shadow=top||plan.generatedShadow!==false;
    present.add(id);
    let instance=this.instances.get(id);
    if(instance&&instance.key!==key){this.remove(id);instance=null;}
    const template=this.templates.get(key);
    if(!template){
      this.request(plan,key,top);
      return {representation:'source-item-model-pending',visible:false,reason:this.diagnostics.errors[key]??'model-loading'};
    }
    instance??=this.create(id,key,template,layer,shadow);
    const time=frame.presentationTimeMs??frame.timeMs;
    let clipFrame=null;
    if(instance.action){
      if(!plan.constantBaseOnly)clipFrame=Number.isFinite(plan.requestedClipFrame)
        ?Math.min(template.keyframeCount-1,plan.requestedClipFrame)
        :itemModelClipFrame(plan.firstTimeMs,time,template.frameRate,template.keyframeCount);
      // This base mesh and its ancestors have identical transforms on every source frame.
      instance.action.time=(clipFrame??0)/template.frameRate;instance.mixer.update(0);
    }
    if(plan.teleport&&!top&&instance.constantBaseOnly!==Boolean(plan.constantBaseOnly)){
      for(const [node,original]of instance.meshNodes)node.visible=original&&(!plan.constantBaseOnly||node.userData.constantTeleportBase);
      instance.constantBaseOnly=Boolean(plan.constantBaseOnly);
    }
    if(plan.speaker!==undefined&&instance.speaker!==plan.speaker){
      for(const [node,authoredVisible]of instance.speakerNodes)node.visible=authoredVisible&&visibleSpeakerPart(node.name,plan.speaker);
      instance.speaker=plan.speaker;
    }
    instance.group.matrix.fromArray(nativeItemModelMatrix(position,plan.yaw,this.renderer.map,this.renderer.mapYDirection));
    instance.group.matrixWorldNeedsUpdate=true;instance.group.visible=true;
    let meshes=0;instance.root.traverseVisible(node=>{if(node.isMesh)meshes++;});
    if(meshes&&shadow){roots.push(instance.group);shadowKeys.push([id,key,position.x,position.y,position.z,plan.yaw,plan.speaker,clipFrame].join(','));}
    return {representation:meshes?'source-item-model':'source-item-model-hidden',visible:meshes>0,modelSource:template.source,
      yawDegrees:plan.yaw,speaker:plan.speaker,clipFrame,meshes,mainLayer:layer,staticPose:template.staticPose,
      ...(plan.sourceGroundModel?{sourceGroundModel:true,referencePosition:{...position},referenceFirstTimeMs:plan.firstTimeMs,
        sourceGeneration:plan.sourceGeneration,sourceTick:plan.sourceTick,nativeModelClockResolved:false,nativePositionOffsetResolved:false,
        modelClockBasis:plan.modelClockBasis,generatedShadow:shadow,
        ...(plan.type2AppearanceReference?{type2AppearanceReference:true,nativeAppearanceClockResolved:false,
          appearanceClockBasis:plan.appearanceClockBasis,appearanceReferenceFirstTimeMs:plan.appearanceReferenceFirstTimeMs}:{})}:{ }),
      ...(plan.teleport?{stateObserved:!plan.constantBaseOnly,constantBaseOnly:!!plan.constantBaseOnly,teleportState:plan.teleportState,teleportTimer:plan.teleportTimer}:{})};
  }
  update(frame){
    const plans=frame?.preview||frame?.complete===false?[]:frame?.initialItemModelPlans??[];
    const positions=new Map((frame?.objects??[]).filter(o=>o.kind==='item').map(o=>[o.objectId,o.position]));
    const present=new Set(),objects={},draws={},roots=[],shadowKeys=[];
    for(const plan of plans){
      const id=plan.objectId,position=positions.get(id);
      const row=objects[id]={wireId:plan.wireId,modelId:plan.modelId,side:plan.side,visible:false};
      if(plan.reason||![position?.x,position?.y,position?.z].every(Number.isFinite)){
        row.reason=plan.reason??'item-position-unavailable';continue;
      }
      Object.assign(row,this.drawPart(frame,plan,position,false,present,roots,shadowKeys));
      if(plan.teleport&&!plan.constantBaseOnly&&plan.topPosition)row.top=this.drawPart(frame,plan,plan.topPosition,true,present,roots,shadowKeys);
      draws[id]=row;
    }
    for(const id of this.instances.keys())if(!present.has(id))this.remove(id);
    this.generatedShadows={roots,key:shadowKeys.join('|')};this.diagnostics.objects=objects;return draws;
  }
  remove(id){
    const item=this.instances.get(id);if(!item)return;
    item.group.removeFromParent();item.mixer?.stopAllAction();item.mixer?.uncacheRoot(item.root);
    const skeletons=new Set();item.root.traverse(n=>{if(n.skeleton)skeletons.add(n.skeleton);});for(const s of skeletons)s.dispose();
    this.instances.delete(id);
  }
  releaseMaterials(){
    for(const value of this.materials.cache.values())Promise.resolve(value).then(t=>t?.dispose()).catch(()=>{});
    this.materials.cache.clear();
  }
  dispose(){
    this.disposed=true;for(const id of this.instances.keys())this.remove(id);
    for(const t of this.templates.values())releaseSource(t.gltf.scene);this.templates.clear();if(!this.loading.size)this.releaseMaterials();
  }
}

export function updateInitialItemModels(renderer,frame){
  if(!renderer.initialItemModels){
    if(renderer.live?.scene?.assetVersion!==version||!frame?.initialItemModelPlans?.length)return null;
    renderer.initialItemModels=new InitialItemModels(renderer);
  }
  return renderer.initialItemModels.update(frame);
}

export function combineItemShadows(a,b){
  if(!a?.roots.length)return b;if(!b?.roots.length)return a;
  return {roots:a.roots.concat(b.roots),key:a.key+';'+b.key};
}
