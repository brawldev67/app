// Initial Gladiator and Splitter source-bound primary presentation; native v70.757 / assets v70.820.1.
import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationStep} from './scene-character-animation.mjs';
import {nativeCharacterField424Observation} from './scene-mortis-animation.mjs';
const SOURCES={
  "16000066": {
    "resourceId": 16000066,
    "skinId": 29000627,
    "confName": "SplitterDefault",
    "uniqueProperty": 13,
    "weaponSkillId": 20000205,
    "weaponIds": [
      20000205,
      20000207
    ],
    "activeTimeMs": 150,
    "geo": {
      "file": "rt_geo-11b22fa38bfb.glb.gz",
      "sha256": "b49ac31c3f0bc050eaa85f789d893ff7ae341039e36c8895717a5d9b232cc1a9"
    },
    "clips": {
      "idle": {
        "file": "rt_idle-5182514dd8e3.glb.gz",
        "source": "sc3d/rt_idle.glb",
        "sourceSha256": "a17d341e3d32e78da1d86f17a1f165d6844211c28dfd350ead24adbfdbe146e6",
        "sha256": "b0128e2ecabbe8cec69bc70de6de41f63b8d7e1ebd614a5acb92c14e52f777f1",
        "decodedSha256": "5182514dd8e386ac9f55ae22a69b89bc7ac9fca45bd18ff549ddb47cb5925baf",
        "csvName": "SplitterDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 29,
        "speed": 1,
        "looping": true,
        "transitionInMs": 200,
        "transitionOutMs": 200,
        "priority": "",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 28,
          "frameRate": 30,
          "keyframeCount": 29,
          "staticPose": false
        }
      },
      "walk": {
        "file": "rt_walk-32e26aa6088e.glb.gz",
        "source": "sc3d/rt_walk.glb",
        "sourceSha256": "dc909100e72d58af4701ea0f8c59d3509436dffe9769c454254f96e715960765",
        "sha256": "9d5ca7f79b357bdba023efb4d70ba3f32c881967522637046796355375aebcc4",
        "decodedSha256": "32e26aa6088e9f20fff06e72c587202f2ce652e9a42db9ac6557b5cc9001d15e",
        "csvName": "SplitterDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 20,
        "speed": 1,
        "looping": true,
        "transitionInMs": 200,
        "transitionOutMs": 200,
        "priority": "1",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 21,
          "frameRate": 30,
          "keyframeCount": 22,
          "staticPose": false
        }
      },
      "attack": {
        "file": "rt_attack-3dc21bf86ff9.glb.gz",
        "source": "sc3d/rt_attack.glb",
        "sourceSha256": "3cd2de919d65ab6ae22888b905e7760bf9492f56659a11852431dcb8d788162d",
        "sha256": "87114b86c1ba050b75f2dc2d098b537606ad7ef813c592eb1a8b53395c82011f",
        "decodedSha256": "3dc21bf86ff929715affb75dd8d7dc609c172d42d6f59f053af9495ce94c0d2c",
        "csvName": "SplitterDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 1,
        "endFrame": 13,
        "speed": 0.8,
        "looping": false,
        "transitionInMs": 100,
        "transitionOutMs": 100,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 13,
          "frameRate": 30,
          "keyframeCount": 14,
          "staticPose": false
        }
      }
    },
    "csv": {
      "Looping": "",
      "Name": "SplitterDefaultAttack",
      "FileName": "rt_attack.glb",
      "StartFrame": "1",
      "EndFrame": "13",
      "Speed": "80",
      "FadingTimeMs": "300",
      "TransitionInMs": "100",
      "TransitionOutMs": "100",
      "AutoFadeMs": "300",
      "Priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0"
    }
  },
  "16000104": {
    "resourceId": 16000104,
    "skinId": 29001564,
    "confName": "GladiatorDefault",
    "uniqueProperty": 77,
    "weaponSkillId": 20000513,
    "weaponIds": [
      20000513
    ],
    "activeTimeMs": 200,
    "geo": {
      "file": "damian_geo-d59422972c4f.glb.gz",
      "sha256": "0a5c1503da73bf8dc090967b5121b9e6760c55c823339affcb6adfdd96567fa1"
    },
    "clips": {
      "idle": {
        "file": "damian_idle-ad146c4602be.glb.gz",
        "source": "sc3d/damian_idle.glb",
        "sourceSha256": "177fa21155aa80cb663f5d2e290d3dc97dc61009961498e1dcdf2bdf24617a1a",
        "sha256": "f699960fca270111678f743bb7b1d38557fa64a1f6fa1ae15f2dae5059bf3e8c",
        "decodedSha256": "ad146c4602be916431638867a5f7f11c3c82c6b51cb2f69be7a0f584f0ab2998",
        "csvName": "DamianDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 18,
        "speed": 1,
        "looping": true,
        "transitionInMs": 100,
        "transitionOutMs": 100,
        "priority": "",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 18,
          "frameRate": 30,
          "keyframeCount": 19,
          "staticPose": false
        }
      },
      "walk": {
        "file": "damian_walk-fa931ab63983.glb.gz",
        "source": "sc3d/damian_walk.glb",
        "sourceSha256": "868cb0289727de9206b90e2abfda88f83240e3a1005f24acd356ea1bb0bf7ccc",
        "sha256": "b386f9d1a70f77176eb97cb39cb54431b76aab3a293b914251315504e79d958d",
        "decodedSha256": "fa931ab63983ecafbc7c8435ae22bbb79a381ca40c076663aaea8e7eb7558abe",
        "csvName": "DamianDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 19,
        "speed": 1,
        "looping": true,
        "transitionInMs": 100,
        "transitionOutMs": 100,
        "priority": "4",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 19,
          "frameRate": 30,
          "keyframeCount": 20,
          "staticPose": false
        }
      },
      "attack": {
        "file": "damian_attack01-54e2a5b79b32.glb.gz",
        "source": "sc3d/damian_attack01.glb",
        "sourceSha256": "c2b7e3a15e5f733fda504b7e0c84921c6ae12d3079479ee514a10597158975ba",
        "sha256": "6ed12796892c1b5d10be9d4a2bd34d0e0bbb08e2374883c20c089fa248eae3b3",
        "decodedSha256": "54e2a5b79b320e66130923bfcd71f8ba771d4f625973207aaf9ec9dc081b1bea",
        "csvName": "DamianDefaultAttack",
        "sourceColumn": "PrimarySkillAnim",
        "startFrame": 3,
        "endFrame": 8,
        "speed": 1,
        "looping": false,
        "transitionInMs": 100,
        "transitionOutMs": 100,
        "priority": "4",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 11,
          "frameRate": 30,
          "keyframeCount": 12,
          "staticPose": false
        }
      }
    },
    "csv": {
      "Looping": "",
      "Name": "DamianDefaultAttack",
      "FileName": "damian_attack01.glb",
      "StartFrame": "3",
      "EndFrame": "8",
      "FaceFreezeFrame": "-1",
      "FadingTimeMs": "100",
      "TransitionInMs": "100",
      "TransitionOutMs": "100",
      "Priority": "4"
    }
  }
};
const clipFields=['file','source','sourceSha256','sha256','decodedSha256','csvName','sourceColumn','startFrame','endFrame','speed','looping','priority'];
function sourceModel(object,model){
 const b=SOURCES[object?.resourceId];if(!b||object.kind!=='character'||object.skinOverride?.id!==b.skinId||object.heroForm||object.shadowClone||
 model?.brawlerId!==b.resourceId||model.skinId!==b.skinId||model.confName!==b.confName||model.geo?.file!==b.geo.file||model.geo.sha256!==b.geo.sha256||
 object.renderState?.characterType!==0||model.animationContext?.characterType!==0||model.animationContext.uniqueProperty!==b.uniqueProperty||
 model.animationContext.weaponSkillId!==b.weaponSkillId||model.animationContext.hasSkillOverrides!==false)return null;
 for(const role of ['idle','walk','attack']){const a=model.clips?.[role],s=b.clips[role];
  if(!a||!clipFields.every(k=>a[k]===s[k])||!Object.keys(s.animation).every(k=>a.animation?.[k]===s.animation[k]))return null;}
 return b;
}
function candidateIds(skill){const ids=skill?.skillDataCandidates??(Number.isInteger(skill?.skillDataId)?[skill.skillDataId]:[]);return Array.isArray(ids)&&ids.length?ids:null;}
export function selectSpecialPrimaryAnimation(object,model,data){
 const b=sourceModel(object,model),s=object?.renderState;if(!b||object.statusEffectState?.stasis!==false||s.flag_346!==false||
 ![2,3].includes(s.field_a8)||s.flag_240!==false||s.flag_241!==false||
 nativeCharacterField424Observation({hasField424:s.hasField_424,field424:s.field_424})!==0||!Array.isArray(s.skills)||!s.skills[1])return null;
 if(s.hasFlags_240===false){if(s.flag_2df===true||s.flag_2de===true)return null;}
 else if(s.hasFlags_240!==true||s.flag_2df!==false||s.flag_2de!==false)return null;
 const weapon=s.skills[0],ids=candidateIds(weapon);if(!ids||!ids.every(id=>b.weaponIds.includes(id))||
 !Number.isInteger(weapon.field_10)||weapon.field_10<1||weapon.field_10>b.activeTimeMs||weapon.field_14!==b.activeTimeMs||
 weapon.flag_21!==false||weapon.flag_22!==false||weapon.flag_26!==false||s.skills.slice(1).some(x=>x&&(x.field_10!==0||x.flag_21!==false)))return null;
 if(!ids.every(id=>{const a=data?.[id];return a?.equipType===1&&a.behaviorType===0&&a.castingTime===0&&a.defaultSkin===''&&a.attackAnimationSpeed===100&&a.overchargedVersionId===null;}))return null;
 const evidence={specialPrimarySource:true,sourceRole:'attack',sourceNativeLayerId:8,skillCandidateIds:[...ids],effectiveSkillIds:[...ids],
  sourceClockSpeed:1,originalDispatchHistoryRecovered:false};
 if(b.resourceId===16000104)return {role:'attack',nativeId:8,nativeMainId:8,reason:'native-Gladiator-primary',...evidence};
 // Character+331 / view transform is unobserved. Every supported current and
 // transform request resolves to this same authored layer, but the requested
 // main and dispatch history remain unknown; do not label them as native ID8.
 return {role:null,reason:'native-Splitter-transform-main-unobserved',...evidence,basicSourceClipReference:true,
  nativeSelectorUnavailable:'native-Splitter-transform-main-unobserved',requestedNativeMainKnown:false};
}
function identity(o){return [o.objectId,o.resourceId,o.playerIndex,o.teamIndex,o.skinOverride.id].join(':');}
function valid(frame,object,model,assetVersion,generation){return assetVersion==='70.820.1'&&sourceModel(object,model)&&
 Number.isInteger(object.health)&&object.health>0&&[object.objectId,object.playerIndex,object.teamIndex,frame?.tick].every(Number.isSafeInteger)&&
 frame.complete===true&&frame.preview!==true&&Number.isFinite(frame.timeMs)&&frame.timeMs>=0&&
 (typeof generation==='number'&&Number.isFinite(generation)||typeof generation==='string'&&generation.length>0)&&
 (object.statusEffectState?.stasis===false||object.statusEffectState?.stasis===true&&object.statusEffectState.stasisUpdateAnimation===false);}
function step(layer,seconds){let result={...layer},left=seconds;while(left>1e-12){const dt=Math.min(1/60,left);result=nativeCharacterAnimationStep(result,dt);left-=dt;}return result;}
const elapsed=(layer,sourceSpeed)=>Math.max(0,(layer.frame-layer.startFrame)/(layer.fps*sourceSpeed));
export function advanceSpecialPrimaryClock({frame,object,model,selection,previous,generation,assetVersion}){
 if(!valid(frame,object,model,assetVersion,generation))return null;
 const key=identity(object),continuous=previous?.complete===true&&previous.tick===frame.tick-1&&previous.generation===generation&&previous.identity===key&&
 Number.isFinite(previous.timeMs)&&frame.timeMs>=previous.timeMs&&frame.timeMs-previous.timeMs<=1000,old=continuous?previous:null;
 const frozen=object.statusEffectState.stasis===true&&object.statusEffectState.stasisUpdateAnimation===false;
 const base={identity:key,generation,tick:frame.tick,timeMs:frame.timeMs,complete:true,frozen,active:false};
 if(frozen)return old&&(old.active||old.continueWalk)?{...old,...base,active:old.active,...(old.layer?{layer:{...old.layer}}:{})}:null;
 if(!selection?.specialPrimarySource)return {...base,continueWalk:Boolean(old&&(old.active||old.continueWalk)&&selection?.role==='walk'&&object.isMoving===true)};
 const b=sourceModel(object,model);if(selection.sourceRole!=='attack'||selection.sourceNativeLayerId!==8||selection.sourceClockSpeed!==1)return null;
 const selectionKey=JSON.stringify(selection.effectiveSkillIds),clip=b.clips.attack;let layer;
 if(old?.active&&old.selectionKey===selectionKey)layer=step(old.layer,old.frozen?0:(frame.timeMs-old.timeMs)/1000);
 else {layer=nativeNewCharacterAnimationLayer({animation:clip.animation,csv:b.csv});layer={...layer,speed:1,weight:1,fadeFrom:1,fadeTo:1,fadeProgress:1,fadeRate:1};}
 return {...base,active:true,resourceId:b.resourceId,skinId:b.skinId,selectionKey,layer,sourceSpeed:clip.speed,elapsedSeconds:elapsed(layer,clip.speed)};
}
export function specialPrimaryClockPayload(clock){return clock?.active?{resourceId:clock.resourceId,skinId:clock.skinId,sourceRole:'attack',
 sourceNativeLayerId:8,sourceSpeed:clock.sourceSpeed,layer:{...clock.layer},phase:'source-clock-reference-not-original-dispatch-history'}:null;}
export function sampleSpecialPrimaryClock(clock,extraSeconds=0){
 const b=SOURCES[clock?.resourceId];if(!b||clock.skinId!==b.skinId||clock.sourceRole!=='attack'||clock.sourceNativeLayerId!==8||
 clock.sourceSpeed!==b.clips.attack.speed||!Number.isFinite(extraSeconds)||extraSeconds<0||extraSeconds>60)return null;
 const layer=step(clock.layer,extraSeconds);return {frame:layer.frame,elapsedSeconds:elapsed(layer,clock.sourceSpeed),rate:layer.speed};
}
