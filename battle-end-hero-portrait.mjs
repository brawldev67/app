import * as THREE from '/assets/vendor/three/build/three.module.js';
import {nativePackedAnimationClip,NativePackedQuaternionInterpolant,packedQuaternionValues} from '/assets/native-packed-quaternion.mjs';
import {BattleHeroPortraits,transferPortraitPose} from './battle-hero-portrait.mjs';
import {PortraitLobbyLibrary,hasPreparedResultEffect} from './battle-hero-lobby-effect.mjs';
import {ResultPoseClock,resultPortraitPlacement} from './battle-end-pose-clock.mjs';

function poseBinding(root,animation){
  const pose=animation.scene.clone(true),lookup=new Map(),pairs=[];
  pose.traverse(n=>{if(n.name&&!n.isCamera)lookup.set(n.name,n);});
  root.traverse(n=>pairs.push([n,n.isCamera?null:lookup.get(n.name)]));
  const clip=animation.animations[0]?nativePackedAnimationClip(animation.animations[0]).clip:null;
  const mixer=new THREE.AnimationMixer(pose),action=clip?mixer.clipAction(clip):null;
  if(action){action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play();}
  return {pose,pairs,clip,mixer,action};
}

function sampleFrame(binding,state,frame){
  if(!binding.action)return;
  binding.action.enabled=true;binding.action.paused=false;
  binding.mixer.setTime(Math.max(0,Math.min(binding.clip.duration,(frame-state.first)/state.fps)));
}

// 86ee40 continues from EndFrame to StartFrame during the final fractional
// interval. Both phases often share a GLB. The next GLB frame can be another
// action, and a counted interval can revisit the same mixer time after seeking.
function seamPose(binding,state){
  const tracks = new Map();
  for(const track of binding.clip.tracks){
    if(track.ValueTypeName!=='quaternion')continue;
    const values=packedQuaternionValues(track);
    if(!values||track.times.length<2)continue;
    const name=THREE.PropertyBinding.parseTrackName(track.name).nodeName;
    tracks.set(name,{track,values});
  }
  const rows=[];
  sampleFrame(binding,state,state.end);
  binding.pose.traverse(node=>rows.push({node,from:[node.position.clone(),node.quaternion.clone(),node.scale.clone()]}));
  sampleFrame(binding,state,state.start);
  for(const row of rows){
    const {node,from}=row;
    row.to=[node.position.clone(),node.quaternion.clone(),node.scale.clone()];
    const packed=tracks.get(node.name);
    if(!packed)continue;
    const ends=new Float32Array(8);
    for(const [slot,frame,q] of [[0,state.end,from[1]],[1,state.start,row.to[1]]]){
      const index=packed.track.times.findIndex(t=>Math.abs(t*state.fps+state.first-frame)<.001);
      const values=index<0?q.toArray().map(x=>x*32767):packed.values.subarray(index*4,index*4+4);
      ends.set(values,slot*4);
    }
    row.rotation=new NativePackedQuaternionInterpolant([0,1],ends);
  }
  return rows;
}

function setFrame(binding,state){
  if(!binding?.action||!state)return;
  if(binding.drewSeam){
    // The mixer is parked on StartFrame. Restore the property values it cached
    // before asking Three to evaluate a time that can share a constant track.
    for(const {node,to} of binding.seam){
      node.position.copy(to[0]);node.quaternion.copy(to[1]);node.scale.copy(to[2]);
    }
    binding.drewSeam=false;
  }
  if(state.frame<=state.end){sampleFrame(binding,state,state.frame);return;}
  if(!binding.seam)binding.seam=seamPose(binding,state);
  else sampleFrame(binding,state,state.start);
  const t=state.frame-state.end;
  for(const {node,from,to,rotation} of binding.seam){
    node.position.lerpVectors(from[0],to[0],t);node.scale.lerpVectors(from[2],to[2],t);
    if(rotation)node.quaternion.fromArray(rotation.evaluate(t));
    else node.quaternion.slerpQuaternions(from[1],to[1],t);
  }
  binding.drewSeam=true;
}

function copyBinding(entry,binding){
  entry.pose=binding.pose;entry.pairs=binding.pairs;
  entry.mixer=binding.mixer;entry.action=binding.action;entry.clip=binding.clip;
}
function bindPose(entry){
  for(const [n] of entry.geometryPairs){n.matrix.copy(entry.defaults.get(n));n.matrixAutoUpdate=false;n.matrixWorldNeedsUpdate=true;}
  entry.root.updateMatrixWorld(true);
}
function transform(entry,binding,state){
  if(!binding){bindPose(entry);return;}
  setFrame(binding,state);copyBinding(entry,binding);transferPortraitPose(entry);
}
function scratch(entry){
  if(entry.blendRows)return entry.blendRows;
  entry.blendRows=entry.geometryPairs.map(([n])=>({n,p:new THREE.Vector3(),q:new THREE.Quaternion(),s:new THREE.Vector3()}));
  entry.mixP=new THREE.Vector3();entry.mixQ=new THREE.Quaternion();entry.mixS=new THREE.Vector3();
  return entry.blendRows;
}
function mappedLocal(node,source,p,q,s){
  // Keep the authored quaternion even when a hidden part has zero scale.
  if(source&&(source.parent?.name===node.parent?.name||(!source.parent&&!node.parent))){
    p.copy(source.position);q.copy(source.quaternion);s.copy(source.scale);return;
  }
  node.matrix.decompose(p,q,s);
  if(![q.x,q.y,q.z,q.w].every(Number.isFinite)){
    if(source)q.copy(source.quaternion);else q.copy(node.quaternion);
  }
}
function applyResult(entry,first,idle,clock,bindings,age){
  const sample=clock.sample(age);
  if(entry.resultSample?.tick===sample.referenceTick)return entry.resultSample;
  const state=sample.state,binding=bindings.get(sample.id);
  transform(entry,binding,state);
  if(sample.id===first&&state.weight<1){
    const rows=scratch(entry);
    for(let i=0;i<rows.length;i++){
      const {n,p,q,s}=rows[i];mappedLocal(n,binding.pairs[i][1],p,q,s);
    }
    transform(entry,idle,sample.idle);
    // 86dba0 fills the remaining weight with the registered default Idle layer
    // (or the geometry default). The quaternion sum uses a shared hemisphere.
    const a=state.weight,b=1-a;
    for(let i=0;i<rows.length;i++){
      const {n,p,q,s}=rows[i],v=entry.mixP,h=entry.mixQ,k=entry.mixS;
      mappedLocal(n,idle?.pairs[i][1],v,h,k);
      v.multiplyScalar(b).addScaledVector(p,a);k.multiplyScalar(b).addScaledVector(s,a);
      const w=h.dot(q)<0?-a:a;
      h.set(h.x*b+q.x*w,h.y*b+q.y*w,h.z*b+q.z*w,h.w*b+q.w*w).normalize();
      n.matrix.compose(v,h,k);n.matrixWorldNeedsUpdate=true;
    }
    entry.root.updateMatrixWorld(true);
  }
  const faceBinding=sample.id===first&&state.weight===0?idle:binding;
  if(entry.face!==faceBinding?.face){
    entry.face=faceBinding?.face??null;
    if(entry.face)entry.bindResultFace(entry.face.target.texture);
  }
  entry.currentFaceSource=faceBinding?.source??{face:null};
  const faceSeconds=faceBinding===idle&&sample.id!==1?sample.idle?.age??0:sample.faceSeconds;
  entry.resultSample={nativeAnimationId:sample.id,tick:sample.referenceTick,frame:state?.frame??null,
    seconds:state?.fps?(state.frame-state.first)/state.fps:0,faceSeconds,weight:state?.weight??0,switchedAt:sample.switchedAt};
  return entry.resultSample;
}

export class BattleEndHeroPortraits extends BattleHeroPortraits{
  async load(){
    await super.load();
    const r=await fetch(this.portraitBaseURL+'end-poses.json');
    if(!r.ok)throw Error('Result portrait manifest HTTP '+r.status);
    const d=await r.json();
    if(d?.format!=='bsinfo-end-hero-poses'||d.version!==1||d.assetVersion!==this.manifest.assetVersion||!d.models)
      throw Error('Result portrait source version differs');
    this.resultModels=d.models;this.resultTasks=new Map();this.activeResultKeys=null;
    this.diagnostics.source='native mode5 / resultCode and player isEnemy';return this;
  }

  retainResultHeroes(heroes){
    this.activeResultKeys=new Set(heroes.map(hero=>String(hero.instanceKey)));
    for(const key of this.entries.keys())if(!this.activeResultKeys.has(key)&&!this.resultTasks.get(key)?.pending)this.releaseResultHero(key);
  }

  releaseResultHero(key){
    const e=this.entries.get(key);
    if(e){
      e.released=true;
      if(e.releaseResultPoses)e.releaseResultPoses();
      else {e.mixer.stopAllAction();e.mixer.uncacheRoot(e.pose);}
      e.lobbyEffect?.dispose();e.target.dispose();e.outlined?.dispose();
      e.root.traverse(n=>{n.skeleton?.dispose();for(const m of Array.isArray(n.material)?n.material:n.material?[n.material]:[])m.dispose();});
    }
    this.entries.delete(key);this.tasks.delete(key);this.resultTasks?.delete(key);this.diagnostics.models=this.entries.size;
  }

  async prepareHero({skinId,brawlerId,instanceKey=String(skinId),resultAnimationId,scalePercent=null,yawDegrees=0,entrySeconds=0}={}){
    await this.ready;
    const key=String(instanceKey),first=resultAnimationId;
    if(first!==38&&first!==40)throw Error('Verified winning or losing result required');
    if(!Number.isFinite(entrySeconds)||entrySeconds<0||entrySeconds>10)throw Error('Invalid result entry time');
    const entryTicks=Math.round(entrySeconds*60);
    if(this.resultTasks.has(key))return this.resultTasks.get(key).task;
    const row=this.resultModels[skinId],model=this.modelManifest.models[skinId];
    if(!row||!model)throw Error('Result portrait source is unavailable');
    const request={pending:true};this.resultTasks.set(key,request);
    request.task=(async()=>{
      const head=row.animations[first],loop=row.animations[first+1];
      const idle={nativeAnimationId:1,clip:model.clips?.idle??null,face:row.idleFace??null};
      const source=head?.clip?head:idle,primaryIsIdle=source===idle;
      const spec={...row,...source,modelClip:primaryIsIdle,defaultAliases:
        Object.keys(this.modelManifest.defaultSkins??{}).filter(id=>this.modelManifest.defaultSkins[id]===skinId).map(Number),
        resultPlacement:resultPortraitPlacement(row,{scalePercent,yawDegrees}),face:primaryIsIdle?null:source.face};
      const entry=await super.prepareHero({skinId,brawlerId,instanceKey:key,sourceSpec:spec});
      const primary={pose:entry.pose,pairs:entry.pairs,mixer:entry.mixer,clip:entry.clip,action:entry.action,face:entry.face,source};
      const build=async(s,base,faceBase)=>{
        if(!s?.clip)return null;
        const [anim,face]=await Promise.all([this.resource(base,s.clip.file),s.face?this.faceView(s.face,faceBase):null]);
        return {...poseBinding(entry.root,anim),source:s,face};
      };
      const needIdle=!head?.clip||!loop?.clip||Number(head.clip.fadingTimeMs)>0||entryTicks>0;
      const [follow,def]=await Promise.all([head?.clip?build(loop,this.portraitBaseURL,this.portraitBaseURL):null,
        needIdle&&idle.clip?(primaryIsIdle?Promise.resolve(idle.face?this.faceView(idle.face,this.portraitBaseURL):null)
          .then(face=>({...primary,face})):build(idle,this.modelBaseURL,this.portraitBaseURL)):null]);
      if(this.disposed)throw Error('Result portrait renderer disposed');
      const bindings=new Map([[first,head?.clip?primary:null],[first+1,follow],[1,def]]);
      const clock=new ResultPoseClock(first,head?.clip,loop?.clip,def?.source.clip,{entryTicks});
      // The result effect starts with the result pose, after the entry wait.
      entry.resultEntryDelayMs=clock.entryTicks?Math.round(clock.entryTicks*1000/60):0;
      entry.geometryPairs=primary.pairs;entry.resultBindings=bindings;
      entry.bindResultFace=texture=>this.materials.bindFace(entry.root,texture);
      entry.sampleResultPose=age=>applyResult(entry,first,def,clock,bindings,age);
      const inverse=new THREE.Matrix4(),local=new THREE.Matrix4();
      entry.resultBoneMatrix=node=>local.copy(inverse.copy(entry.group.matrixWorld).invert()).multiply(node.matrixWorld);
      entry.releaseResultPoses=()=>{for(const b of new Set([primary,follow,def].filter(Boolean))){b.mixer.stopAllAction();b.mixer.uncacheRoot(b.pose);}};
      entry.sampleResultPose(0);
      if(head?.clip&&hasPreparedResultEffect(head.effect)){
        this.lobbyLibrary??=new PortraitLobbyLibrary(this.manifest.assetVersion);
        entry.resultEffectName=head.effect;
        entry.lobbyReady=this.lobbyLibrary.prepare(entry,head.effect).then(effect=>{
          if(this.disposed||entry.released)effect.dispose();else entry.lobbyEffect=effect;
        }).catch(error=>{(this.diagnostics.resultEffectErrors??={})[key]=error.message;});
      }
      return entry;
    })();
    try{return await request.task;}
    catch(error){this.releaseResultHero(key);throw error;}
    finally{
      request.pending=false;
      if(!this.entries.has(key)||this.activeResultKeys&&!this.activeResultKeys.has(key))this.releaseResultHero(key);
    }
  }
}
