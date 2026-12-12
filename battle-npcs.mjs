import * as THREE from '/assets/vendor/three/build/three.module.js';
import {GLTFLoader} from '/assets/vendor/three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from '/assets/vendor/three/examples/jsm/utils/SkeletonUtils.js';
import {BattleMaterials} from './battle-materials.mjs';
import {animationSample,mapPosition} from './battle-timeline.mjs';
import {nativeNpcSourceBinding,nativeNpcControllerSelection,nativeNpcBaselineScale,nativeNpcInitialScaleState,nativeNpcScaleSpawnStep,nativeNpcModelMatrix,interpolatedNpcModelMatrix} from './scene-battle-npc-transform.mjs';
import {nativeNpcRendererMatrix,npcRendererMatrixToViewer} from './battle-npc-placement.mjs';
import {buildNpcReferenceHistory,sampleNpcReferenceHistory} from './battle-npc-timeline.mjs';
import {applyNativeMainDepthRange} from './battle-native-depth-ranges.mjs';
import {hitBodyOffset} from './battle-character-hit-feedback.mjs';
import {recoilKickOffset,addViewOffsets} from './battle-character-recoil-kick.mjs';
import {bindDuplicateBodyShader,GHOST_OUTLINE_BYTES,DUPLICATE_OUTLINE_BYTES} from './battle-duplicate-pets.mjs';
import {applyNpcAim,resetNpcAim} from './battle-actor-bones.mjs';
import {nativeTurretBoneRequest,nativeCharacterBoneRequests} from './scene-character-orientation.mjs';
import {applySplitterLegsHeadMask} from './scene-splitter-forms.mjs';

const materialsOf=node=>Array.isArray(node.material)?node.material:node.material?[node.material]:[];
const pairOf=object=>object?.kind==='character'&&Number.isInteger(object.resourceId)&&Number.isInteger(object.skinOverride?.id)
  ?`${object.resourceId}:${object.skinOverride.id}`:null;

export class BattleNpcs{
  constructor(scene,manifest,{assetBase='/bank/',copyPose,applyBossLayers,presentationScale=()=>1,enabled=false}={}){
    this.scene=scene;this.manifest=manifest;this.base=assetBase;this.copyPose=copyPose;this.applyBossLayers=applyBossLayers;this.presentationScale=presentationScale;this.enabled=enabled;this.loader=new GLTFLoader();
    this.materials=new BattleMaterials(assetBase,{yUpClipPlane:true});this.templates=new Map();this.entities=new Map();this.free=new Map();this.created=new Set();this.referenceHistory=null;this.ready=false;
    this.diagnostics={status:enabled?'unprepared':'disabled',identity:'wire resourceId plus explicit skinOverride.id',ownerAppearanceInference:false,
      nativeSourceAndMatrixKernelsVerified:true,staticSourceZUpVerified:true,nativeSkinBasisCorrectionVerified:true,animatedPoseProductionRecovered:false,
      scaleBasis:'native source/controller selection, model1f0 target and actor-state spawn; explicit 60 Hz reference clock',
      animationStateRecovered:false,animationPolicy:'authored Idle and supported pet Walk/Attack/Deploy clips, timed from received state changes; static mesh without a controller',
      facingPolicy:'ordinary mobile pets use the received move/attack angles with a 60 Hz reference clock; stationary building aim/recoil is not connected',
      visualOffsets714_718:'explicit [0,0] reference; decoded positions unchanged',environmentFlip:'explicit false reference',
      rendererOrigin13a13b:'constructor [0,0] retained as reference; later writers unaudited',
      healthBarStyle:'viewer reference, numeric values from the current wire object',materials:this.materials.diagnostics};
  }
  async prepare(timeline){
    this.releaseExcept(new Set());this.ready=false;this.referenceHistory=null;
    if(!this.enabled)return;
    const proof=this.manifest.npcNativeSource,binding=proof?.recordingBinding;
    if(!binding||timeline.source?.recordingSha256!==binding.sourceSha256||timeline.mapId!==binding.mapId||timeline.gameMode!==binding.mode||
        timeline.source?.sourceFiles?.find(row=>row.role==='decoded')?.sha256!==binding.decodedSourceSha256||
        timeline.frames[0]?.tick!==binding.firstTick||timeline.frames.at(-1)?.tick!==binding.lastTick){this.diagnostics.status='recording-not-bound';return;}
    const needed=new Set();
    for(const frame of timeline.frames){
      for(const object of frame.objects??[]){
        const key=pairOf(object),spec=this.manifest.npcModels?.[key];if(!spec)continue;
        if(spec.resourceId!==object.resourceId||spec.skinId!==object.skinOverride.id||spec.sourceSkinOverrideRequired!==true)throw Error('NPC wire identity does not match the isolated source bank');
        nativeNpcSourceBinding(object,proof.profile);
        if(object.renderState?.field_2cc!==0||object.renderState?.field_2d0!==0||object.statusEffectState?.stasis!==false||object.position?.z!==0)
          throw Error('NPC scale input is outside the recorded zero-modifier source context');
        needed.add(key);
      }
    }
    if(!needed.size){this.diagnostics.status='no-observed-npc-pairs';return;}
    await this.prepareSources(needed,proof);
    this.referenceHistory=buildNpcReferenceHistory(timeline,this.manifest.npcModels,{
      initialState:spec=>nativeNpcInitialScaleState(spec.characterScalePercent),
      stepState:(previous,object,deltaSeconds)=>nativeNpcScaleSpawnStep({previous,actorState:object.renderState.field_a8,deltaSeconds,
        targetScale:nativeNpcBaselineScale(this.templates.get(pairOf(object)).binding.characterScalePercent)})});
    this.ready=true;this.diagnostics.status='ready';this.diagnostics.modelPairs=[...needed];
    this.diagnostics.referenceCadenceHz=60;this.diagnostics.originalCadenceRecovered=false;this.diagnostics.initialization=this.referenceHistory.initialization;
    this.diagnostics.referenceSamples=this.referenceHistory.lifetimes.reduce((sum,life)=>sum+life.samples.length,0);
    this.diagnostics.nativeProof={profileSha256:proof.profileSha256,helperSha256:proof.helperSha256,comparedNumbers:proof.comparedNumbers,rendererBasisSha256:proof.rendererBasis.fixtureSha256};
  }
  // Source loading is shared by the recorded adapter and live received-state
  // adapter. Neither this method nor its caller invents a wire skin binding.
  async prepareSources(needed,proof){
    await this.materials.load();
    for(const key of needed){
      if(this.templates.has(key))continue;
      const spec=this.manifest.npcModels[key];
      if(!spec||key!==`${spec.resourceId}:${spec.skinId}`)throw Error('Explicit NPC source model pair required');
      const geometry=await this.loader.loadAsync(this.base+spec.geo.file),root=geometry.scene;
      await this.materials.apply(root);this.materials.enableNormalOutline(root,true);
      root.traverse(node=>{for(const material of materialsOf(node))if(material.uniforms?.nativeNormalOutlineWidth)material.uniforms.nativeNormalOutlineWidth.value*=material.userData.gameVariables?.floats?.outlineIngameMul??1;});
      const binding=nativeNpcSourceBinding({resourceId:spec.resourceId,skinOverride:{id:spec.skinId}},proof.profile);
      // ClusterBombPetDefault uses the same single TickStill face for Idle and Walk.
      const tickHeadFace=key==='16000176:29000087';
      if(tickHeadFace||binding.characterType===18||binding.mobileBossForm?.recoilCount||binding.mobileBossForm?.idleFace){
        if(spec.faces?.idle?.frames!==1||spec.faces.idle.src!==spec.faces.walk?.src)throw Error('Duplicate face source differs');
        const face=await this.materials.loader.loadAsync(this.base+spec.faces.idle.src);
        face.flipY=false;face.premultiplyAlpha=true;face.colorSpace=THREE.NoColorSpace;face.generateMipmaps=false;
        face.minFilter=face.magFilter=THREE.LinearFilter;
        this.materials.bindFace(root,face);
        if(binding.characterType===18)bindDuplicateBodyShader(this.materials.materialsOf(root),this.duplicateGhost);
      }
      // libg 0x870b10: Minion_Percenter (22) uses the duplicate body shader as well (its faces are not swapped here).
      if(binding.characterType===22)bindDuplicateBodyShader(this.materials.materialsOf(root),this.duplicateGhost);
      // Outline colour of the same view (0x870bc0..0x870c20), read by battle-native-surfaces.mjs from the clones.
      if(binding.characterType===18||binding.characterType===22)
        root.userData.nativeOutlineColorBytes=this.duplicateGhost?GHOST_OUTLINE_BYTES:DUPLICATE_OUTLINE_BYTES;
      if(binding.skinShader==='ghost')bindDuplicateBodyShader(this.materials.materialsOf(root),true);
      const roles=binding.motion?.clips??binding.stationaryClips??(spec.clips.idle?['idle']:[]);
      const clips=new Map(await Promise.all(roles.map(async role=>{
        const source=await this.loader.loadAsync(this.base+spec.clips[role].file),clip=source.animations[0],mixer=new THREE.AnimationMixer(source.scene),action=clip?mixer.clipAction(clip):null;
        if(action){action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play();}
        return [role,{root:source.scene,clip,mixer,action}];
      })));
      const idle=clips.get('idle');
      // SkinnedMesh can retain a geometry-pose bounding box. Measure the
      // authored Idle node pose directly for the reference HUD height.
      let measured=root;
      if(idle){
        measured=cloneSkeleton(root);const group=new THREE.Group(),defaults=new WeakMap();group.add(measured);
        measured.traverse(node=>defaults.set(node,node.matrix.clone()));
        this.copyPose(measured,idle.root,{group,defaults,pairs:new WeakMap()});measured.removeFromParent();
      }
      measured.updateMatrixWorld(true);measured.traverse(node=>node.skeleton?.update());const bounds=new THREE.Box3().setFromObject(measured,true);
      if(measured!==root){const skeletons=new Set();measured.traverse(node=>{if(node.skeleton)skeletons.add(node.skeleton);});for(const skeleton of skeletons)skeleton.dispose();}
      if(binding.characterScalePercent!==spec.characterScalePercent||binding.geometry.sourceSha256!==spec.geo.sourceSha256||binding.geometry.preparedSha256!==spec.geo.sha256)
        throw Error('NPC geometry or Scale source differs from the native binding');
      const controller=nativeNpcControllerSelection(binding,{meshDefinitionReady:true,registryRowReady:Boolean(idle)});
      if(controller.sourceReference!==(spec.clips.idle?.csvName??''))throw Error('NPC Idle registry reference differs');
      const rendererBasis=proof.rendererBasis?.bindings[key];
      if(!rendererBasis||rendererBasis.sourceSha256!==spec.geo.sourceSha256||typeof rendererBasis.basisConversionEnabled!=='boolean'||rendererBasis.extraScale218!==1)
        throw Error('Native NPC renderer skin-basis binding required');
      const poseAxes=rendererBasis.basisConversionEnabled?'native-skinned-post-basis':'native-z-up';
      this.templates.set(key,{spec,root,clips,binding,controller,rendererBasis,poseAxes,sourceHeight:rendererBasis.basisConversionEnabled?bounds.max.y:bounds.max.z,
        sourcePoseBounds:[bounds.min.toArray(),bounds.max.toArray()]});
    }
  }
  releaseExcept(ids){for(const [id,entity]of this.entities)if(!ids.has(id)){entity.group.visible=false;entity.healthBar.visible=false;this.entities.delete(id);if(!this.free.has(entity.key))this.free.set(entity.key,[]);this.free.get(entity.key).push(entity);}}
  acquire(id,key){
    let entity=this.entities.get(id);
    if(entity?.key!==key){
      if(entity){entity.group.visible=false;entity.healthBar.visible=false;this.entities.delete(id);if(!this.free.has(entity.key))this.free.set(entity.key,[]);this.free.get(entity.key).push(entity);}
      entity=this.free.get(key)?.pop();
      if(!entity){
        const template=this.templates.get(key),root=cloneSkeleton(template.root),group=new THREE.Group(),defaults=new WeakMap(),clones=new Map();
        root.traverse(node=>{
          if(node.isMesh)applyNativeMainDepthRange(node,3);
          defaults.set(node,node.matrix.clone());if(node.isMesh)node.frustumCulled=false;
          const original=materialsOf(node);if(original.length){const mapped=original.map(material=>{
            if(!clones.has(material)){const copy=material.clone();for(const [name,uniform]of Object.entries(material.uniforms??{}))if(uniform.value?.isTexture)copy.uniforms[name].value=uniform.value;clones.set(material,copy);}return clones.get(material);
          });node.material=Array.isArray(node.material)?mapped:mapped[0];}
        });
        group.add(root);group.visible=false;group.matrixAutoUpdate=false;this.scene.add(group);
        const barCanvas=document.createElement('canvas');barCanvas.width=256;barCanvas.height=48;
        const barTexture=new THREE.CanvasTexture(barCanvas),healthBar=new THREE.Sprite(new THREE.SpriteMaterial({map:barTexture,depthTest:false,depthWrite:false}));healthBar.scale.set(2.1,.4,1);healthBar.visible=false;this.scene.add(healthBar);
        entity={key,spec:template.spec,clips:template.clips,template,root,group,defaults,pairs:new WeakMap(),barCanvas,barTexture,healthBar};this.created.add(entity);
      }
      this.entities.set(id,entity);
    }
    return entity;
  }
  setFrame(frame,{map,direction,cameraFlip=false}){
    // A dead summon (Minion_* / Minion_Building, character type 3/4) stays in the snapshots for a few ticks at 0 HP;
    // its body goes away at the death edge, where its DeathEffect starts (battle-deployable-death-fx.mjs).
    const dead=object=>Number.isInteger(object.health)&&object.health<=0&&object.maxHealth>0&&[3,4].includes(object.renderState?.characterType);
    const candidates=this.ready&&frame?.preview!==true?(frame.objects??[]).filter(object=>!dead(object)).map(object=>({object,key:pairOf(object),reference:sampleNpcReferenceHistory(this.referenceHistory,frame,object.objectId)})).filter(row=>row.reference&&this.templates.has(row.key)&&mapPosition(row.object,map,direction)&&Number.isFinite(row.object.position?.z)):[];
    this.releaseExcept(new Set(candidates.map(row=>row.object.objectId)));this.diagnostics.objects={};
    for(const {object,key,reference}of candidates){
      const entity=this.acquire(object.objectId,key),point=mapPosition(object,map,direction),age=reference.referenceAgeSeconds;
      resetNpcAim(entity);
      const characterType=entity.template.binding.effectiveCharacterTypes?.includes(object.renderState?.characterType)
        ?object.renderState.characterType:entity.template.binding.characterType;
      const displayPosition=Boolean(frame.presentationMotion?.fraction>0&&frame.presentationMotion.fraction<1);
      const transform=displayPosition?interpolatedNpcModelMatrix:nativeNpcModelMatrix;
      const native=transform({hasAnimationController:entity.template.controller.hasAnimationController,
        logicPosition:[object.position.x,object.position.y,object.position.z],spawnFactor:reference.state.spawnFactor29c,
        ...(characterType===13?{trainUpperAngle:reference.state.trainUpperAngle}:{}),
        ...(entity.template.controller.hasAnimationController?{modelAngle:reference.state.modelAngle??0,modelScaleField1f0:reference.state.modelScaleField1f0}:{}),
        viewVisualOffsets714_718:addViewOffsets(hitBodyOffset(object.characterHitPulse,frame.presentationTimeMs??frame.timeMs),
          recoilKickOffset(object.characterRecoilKick,frame.presentationTimeMs??frame.timeMs))??[0,0],itemReference:null,characterType,petRotatable:false,environmentFlip:cameraFlip&&characterType===6});
      const presentationScale=this.presentationScale(),scale=native.geometryWorldScale/300*presentationScale;
      const rendererMatrix=nativeNpcRendererMatrix(native.matrix3x4ColumnMajor,entity.template.rendererBasis);
      const role=reference.state.motionRole??'idle',source=entity.template.clips.get(role);
      const clipTime=Math.max(0,age-(reference.state.roleStartMs??0)/1000);
      const bossPoses=reference.state.bossLayerPoses,bossPose=bossPoses?.find(p=>p.role===role);
      const sample=bossPose?{frame:bossPose.frame}:source?animationSample(entity.spec.clips[role],clipTime):null;
      if(bossPoses){
        this.applyBossLayers(entity,bossPoses);
      }else if(source&&sample){
        if(source.action){source.action.enabled=true;source.action.paused=false;source.mixer.setTime(Math.min(sample.seconds,source.clip.duration));}
        this.copyPose(entity.root,source.root,entity);
      }else entity.root.traverse(node=>{node.matrix.copy(entity.defaults.get(node));node.matrixAutoUpdate=false;node.matrixWorldNeedsUpdate=true;});
      const splitterHeadMask=applySplitterLegsHeadMask(entity,object);
      entity.group.matrix.fromArray(npcRendererMatrixToViewer(rendererMatrix,map,direction,{presentationScale}));
      entity.group.matrixWorldNeedsUpdate=true;entity.group.position.setFromMatrixPosition(entity.group.matrix);entity.group.scale.setScalar(scale);entity.group.visible=true;
      let turretAim,duplicateAim,petGhostAim;
      if(entity.template.binding.stationaryAutoAttack&&Number.isFinite(reference.state.turretViewAttack)){
        const viewAttack=reference.state.turretViewAttack;
        const request=nativeTurretBoneRequest({rootForwardXY:rendererMatrix.slice(0,2),viewAttack});
        turretAim=applyNpcAim(entity,rendererMatrix,[request],{viewAttack,angleDegrees:request.angleDegrees});
      }
      let bossAim;
      if(reference.state.bossAngles){
        const angles=reference.state.bossAngles,requests=nativeCharacterBoneRequests({angles,shouldEncodePetStatus:false,disableHeadRotation:false});
        bossAim=applyNpcAim(entity,rendererMatrix,requests,{angles});
      }
      if(reference.state.petGhostAngles){
        const angles=reference.state.petGhostAngles;
        const requests=nativeCharacterBoneRequests({angles,shouldEncodePetStatus:false,disableHeadRotation:false});
        petGhostAim=applyNpcAim(entity,rendererMatrix,requests,{angles});
      }
      if(reference.state.duplicateAngles){
        const requests=nativeCharacterBoneRequests({angles:reference.state.duplicateAngles,shouldEncodePetStatus:false,disableHeadRotation:false});
        duplicateAim=applyNpcAim(entity,rendererMatrix,requests,{angles:reference.state.duplicateAngles});
      }
      // Character::update 879d64..879d9c sets the impostor alpha by ownership.
      entity.group.userData.impostorAlphaByte=entity.template.binding.uniquePropertySource==='IS_STACKER_PET'
        &&Number.isInteger(this.ownPlayerIndex)&&this.ownPlayerIndex!==object.playerIndex?127:255;
      entity.healthBar.visible=false;
      // Screen-space health UI receives the original values after camera selection.
      this.materials.setPresentationOffset(entity.root,entity.group.position.toArray());this.materials.setAnimationTime(entity.root,(frame.presentationTimeMs??frame.timeMs??0)/1000);
      this.diagnostics.objects[object.objectId]={resourceId:object.resourceId,skinId:object.skinOverride.id,sourceName:entity.spec.sourceName,characterType,position:point,
        health:object.health,maxHealth:object.maxHealth,scale,referenceAgeSeconds:age,referenceScaleState:reference.state,referenceSampleTimeMs:reference.sampleTimeMs,
        hasAnimationController:entity.template.controller.hasAnimationController,poseAxes:entity.template.poseAxes,nativeModelMatrix:native.matrix3x4ColumnMajor,nativeRendererMatrix:rendererMatrix,
        sourcePoseBounds:entity.template.sourcePoseBounds,referenceWorldModelTop:entity.template.sourceHeight*scale,
        animation:sample?{role:role+'-reference',csvName:entity.spec.clips[role].csvName,frame:sample.frame}:{role:'source-static-pose'},
        ...(bossAim?{bossAim}:{}),...(turretAim?{turretAim}:{}),...(petGhostAim?{petGhostAim,skinShader:'ghost'}:{}),...(duplicateAim?{duplicateAim,duplicateShader:this.duplicateGhost?'ghost':'duplicate'}:{}),
        ...(splitterHeadMask?{splitterHeadMask}:{}),
        decodedAttackHeadingRadians:object.attackHeadingRadians??null,headingApplied:reference.state.modelAngle!==undefined||characterType===13,
        ...(characterType===13?{trainUpperAngle:reference.state.trainUpperAngle}:{}),
        modelAngle:reference.state.modelAngle,positionSource:displayPosition?'interpolated':'received'};
    }
    this.diagnostics.visible=this.entities.size;this.diagnostics.pooledInstances=this.created.size;
  }
  dispose(){
    const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
    const collect=root=>root.traverse(node=>{if(node.geometry)geometries.add(node.geometry);if(node.skeleton)skeletons.add(node.skeleton);for(const material of materialsOf(node)){materials.add(material);if(material.map)textures.add(material.map);for(const uniform of Object.values(material.uniforms??{}))if(uniform.value?.isTexture)textures.add(uniform.value);}});
    for(const entity of this.created){collect(entity.root);collect(entity.healthBar);entity.group.removeFromParent();entity.healthBar.removeFromParent();textures.add(entity.barTexture);}
    for(const template of this.templates.values()){collect(template.root);for(const clip of template.clips.values()){clip.mixer.stopAllAction();clip.mixer.uncacheRoot(clip.root);collect(clip.root);}}
    for(const resource of [...geometries,...materials,...textures,...skeletons])resource.dispose();this.entities.clear();this.templates.clear();this.created.clear();this.free.clear();
  }
}
