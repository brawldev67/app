// Initial Surge/Chester source recoil. Native70.757/asset70.820.1; original main/aim history remains separate.
import {characterFxRenderState} from './battle-character-fx-state.mjs';
import {nativeCharacterImmediateEffectGate} from './scene-battle-character-effects.mjs';
import {nativeCharacterField424Observation} from './scene-mortis-animation.mjs';
import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationStep,nativeCharacterPrimaryRecoilStart,nativeCharacterRecoilClockStep,nativeCharacterRecoilEdge} from './scene-character-animation.mjs';
const SOURCES={
  "16000038": {
    "resourceId": 16000038,
    "skinId": 29000184,
    "confName": "PowerLevelerDefault",
    "weaponSkillId": 20000107,
    "context": {
      "characterType": 0,
      "uniqueProperty": 58,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000107
    },
    "geo": {
      "file": "surge_geo-8fe3ee714720.glb.gz",
      "sourceSha256": "df7ebaf11e80a015c0b5f2dbad2f5873ba8a7f73f27c7f699a8d783fa08378e7",
      "sha256": "7c28ae3e3191196a2fc21608bb75c6d76b064eba02e71afcfaff8c2a053498cd"
    },
    "clips": {
      "idle": {
        "file": "surge_idle-ec35c6694d80.glb.gz",
        "source": "sc3d/surge_idle.glb",
        "sourceSha256": "68b140011952dc028b897da87eb21209cf3411d11dfdb945abc9d2e473be485c",
        "sha256": "db7123a3d890f605db4af00f87db5cd329fa5b147083d2561325cf0f1e114c04",
        "csvName": "SurgeIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 0,
        "endFrame": 38,
        "speed": 1,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 38,
          "frameRate": 30,
          "keyframeCount": 39,
          "staticPose": false
        }
      },
      "walk": {
        "file": "surge_walk-a64dcb11de2c.glb.gz",
        "source": "sc3d/surge_walk.glb",
        "sourceSha256": "695c90fffe64f8e67780e319558c6726fdc1b4d300f870de5b230ea0d24afd3c",
        "sha256": "e7f9399d410d13b564b83533d647324bb6894aa881607f67dfeae4cbb597d619",
        "csvName": "SurgeWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 0,
        "endFrame": 21,
        "speed": 0.75,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 21,
          "frameRate": 30,
          "keyframeCount": 22,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "surge_attack-1e6b6c8364d8.glb.gz",
        "source": "sc3d/surge_attack.glb",
        "sourceSha256": "29801ec4d5112154552af59b8dbd14ce4f6a18ec815a82a667e7cb1379163252",
        "sha256": "c0b811bfc5057306f82b23056b987607ae661e060369416b29fd4dbe10ec4dc4",
        "csvName": "SurgeAttackRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 1,
        "endFrame": 28,
        "speed": 1,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 28,
          "frameRate": 30,
          "keyframeCount": 29,
          "staticPose": false
        }
      }
    },
    "csv": {
      "StartFrame": "1",
      "EndFrame": "28",
      "Speed": "",
      "FadingTimeMs": "100",
      "Looping": ""
    },
    "attackLocksAttackAngle": true,
    "skills": {
      "20000107": {
        "name": "PowerLevelerWeapon",
        "equipType": 1,
        "behaviorType": 0,
        "castingTime": 0,
        "defaultSkin": "",
        "attackAnimationSpeed": 100,
        "overchargedVersionId": 20000108
      },
      "20000108": {
        "name": "PowerLevelerWeaponOverchargedBuddy",
        "equipType": 1,
        "behaviorType": 0,
        "castingTime": 0,
        "defaultSkin": "",
        "attackAnimationSpeed": 100,
        "overchargedVersionId": null
      }
    }
  },
  "16000063": {
    "resourceId": 16000063,
    "skinId": 29000595,
    "confName": "JesterDefault",
    "weaponSkillId": 20000190,
    "context": {
      "characterType": 0,
      "uniqueProperty": 11,
      "hasSkillOverrides": false,
      "weaponSkillId": 20000190
    },
    "geo": {
      "file": "chester_geo-558c7988a276.glb.gz",
      "sourceSha256": "4da075f59bc0f924a15cc5319b26162c819d0e18bd2c4bb552865f7e366516c3",
      "sha256": "2fb2ff34e7a93c81df103e29e4c9121420fae5a7420f0b9b23a6e4bec7e36d4a"
    },
    "clips": {
      "idle": {
        "file": "chester_idle-8d5a3b6dbd0f.glb.gz",
        "source": "sc3d/chester_idle.glb",
        "sourceSha256": "590a7f01cfc9d3c1da50035b649b12aa7b124358c9869a5e2c09d2072222558c",
        "sha256": "1fd7fac90fd2272812e12ad5e72f966781cebb78513a16f00225ff910db755d9",
        "csvName": "JesterDefaultIdle",
        "sourceColumn": "IdleAnim",
        "startFrame": 1,
        "endFrame": 31,
        "speed": 1,
        "looping": true,
        "priority": "",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 31,
          "frameRate": 30,
          "keyframeCount": 32,
          "staticPose": false
        }
      },
      "walk": {
        "file": "chester_run-312e5e55c248.glb.gz",
        "source": "sc3d/chester_run.glb",
        "sourceSha256": "01879aaf813fe7c167eea5b95792bb17d012cb76599aaf9484ad1afbe355ba33",
        "sha256": "edfbddf77afdc2b9b25d4cefa5ac3e1e486b252cdfb3e8586ff4f865add70df2",
        "csvName": "JesterDefaultWalk",
        "sourceColumn": "WalkAnim",
        "startFrame": 1,
        "endFrame": 31,
        "speed": 1.7,
        "looping": true,
        "priority": "1",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 31,
          "frameRate": 30,
          "keyframeCount": 32,
          "staticPose": false
        }
      },
      "recoil": {
        "file": "chester_attack-9de0b9f80b1c.glb.gz",
        "source": "sc3d/chester_attack.glb",
        "sourceSha256": "014f423808a3ad2946b5cb92c7b04f170ca085ceb8f5c81963e84c239ee4b1ec",
        "sha256": "2a1f877b06348090bbb6ab33092dfa4f43657cfc1db39923dd5266beb06aa773",
        "csvName": "JesterDefaultRecoil",
        "sourceColumn": "PrimarySkillRecoilAnim",
        "startFrame": 28,
        "endFrame": 42,
        "speed": 1,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 42,
          "frameRate": 30,
          "keyframeCount": 43,
          "staticPose": false
        }
      },
      "recoil2": {
        "file": "chester_attack-9de0b9f80b1c.glb.gz",
        "source": "sc3d/chester_attack.glb",
        "sourceSha256": "014f423808a3ad2946b5cb92c7b04f170ca085ceb8f5c81963e84c239ee4b1ec",
        "sha256": "2a1f877b06348090bbb6ab33092dfa4f43657cfc1db39923dd5266beb06aa773",
        "csvName": "JesterDefaultRecoil2",
        "sourceColumn": "PrimarySkillRecoilAnim2",
        "startFrame": 28,
        "endFrame": 42,
        "speed": 1,
        "looping": false,
        "priority": "hips_s#4+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 42,
          "frameRate": 30,
          "keyframeCount": 43,
          "staticPose": false
        }
      }
    },
    "csv": {
      "StartFrame": "28",
      "EndFrame": "42",
      "Speed": "",
      "FadingTimeMs": "10",
      "Looping": ""
    },
    "attackLocksAttackAngle": false,
    "skills": {
      "20000190": {
        "name": "JesterWeapon",
        "equipType": 1,
        "behaviorType": 0,
        "castingTime": 0,
        "defaultSkin": "",
        "attackAnimationSpeed": 100,
        "overchargedVersionId": 20000191
      },
      "20000191": {
        "name": "JesterOverchargedWeapon",
        "equipType": 1,
        "behaviorType": 0,
        "castingTime": 0,
        "defaultSkin": "",
        "attackAnimationSpeed": 100,
        "overchargedVersionId": null
      }
    }
  }
};
const clipKeys=['file','source','sourceSha256','sha256','csvName','sourceColumn','startFrame','endFrame','speed','looping','priority'];
function source(object,model,assetVersion){
  const b=SOURCES[object?.resourceId],s=object?.renderState;
  if(assetVersion!=='70.820.1'||!b||object.kind!=='character'||object.heroForm||object.shadowClone||
      object.skinOverride?.id!==b.skinId||model?.skinId!==b.skinId||model.brawlerId!==b.resourceId||model.confName!==b.confName||
      s?.characterType!==0||!Object.keys(b.context).every(k=>model.animationContext?.[k]===b.context[k])||
      !Object.keys(b.geo).every(k=>model.geo?.[k]===b.geo[k]))return null;
  for(const role of Object.keys(b.clips)){
    const a=model.clips?.[role],c=b.clips[role];
    if(!a||!clipKeys.every(k=>a[k]===c[k])||!Object.keys(c.animation).every(k=>a.animation?.[k]===c.animation[k]))return null;
  }
  return b;
}
function primaryObservation(object,b,data,gadgetMain){
  const s=object.renderState,weapon=s.skills?.[0];
  const ids=weapon?.skillDataCandidates??(Number.isInteger(weapon?.skillDataId)?[weapon.skillDataId]:[]);
  const noGadget=s.hasFlags_240===false?s.flag_240===false&&s.flag_2df!==true:s.hasFlags_240===true&&s.flag_2df===false;
  const ownUltimate=s.hasFlags_240===false?false:s.flag_2de;
  if(gadgetMain||!noGadget||ownUltimate!==false||s.flag_240!==false||s.flag_241!==false||
      (s.field_394!==undefined&&(!Number.isInteger(s.field_394)||s.field_394!==0))||nativeCharacterField424Observation({hasField424:s.hasField_424,field424:s.field_424})!==0||
      ![2,3].includes(s.field_a8)||!Array.isArray(s.skills)||!Array.isArray(ids)||!ids.length||ids.some(id=>id!==b.weaponSkillId)||
      !Number.isInteger(weapon.field_10)||weapon.field_10<=0||!Number.isInteger(weapon.field_14)||weapon.field_14<0||
      weapon.flag_21!==false||typeof weapon.flag_22!=='boolean'||typeof weapon.flag_26!=='boolean'||typeof s.flag_346!=='boolean'||
      s.skills.findIndex(x=>x&&x.field_10>0)!==0)return false;
  if(b.resourceId===16000038&&![0,1,2,3].includes(s.field_358))return false;
  for(const [id,row] of Object.entries(b.skills))if(!data?.[id]||!Object.keys(row).every(k=>data[id][k]===row[k]))return false;
  return true;
}
function chesterGadgetObservation(object,b,data,gadgetMain){
  if(b.resourceId!==16000063||gadgetMain)return false;
  const s=object.renderState,skills=s.skills,weapon=skills?.[0],gadget=skills?.[3];
  const ids=weapon?.skillDataCandidates??(Number.isInteger(weapon?.skillDataId)?[weapon.skillDataId]:[]);
  if(s.field_a8!==3||s.hasFlags_240!==false||s.flag_240!==false||s.flag_241!==false||s.flag_2de===true||s.flag_2df===true||s.flag_346!==false||
      (s.field_394!==undefined&&(!Number.isInteger(s.field_394)||s.field_394!==0))||
      nativeCharacterField424Observation({hasField424:s.hasField_424,field424:s.field_424})!==0||
      !Array.isArray(skills)||!Array.isArray(ids)||!ids.length||ids.some(id=>id!==20000190)||
      weapon.field_10!==0||weapon.flag_21!==false||typeof weapon.flag_22!=='boolean'||typeof weapon.flag_26!=='boolean'||
      gadget?.skillDataId!==20000198||gadget.skillDataCandidates||!Number.isInteger(gadget.field_10)||gadget.field_10<1||gadget.field_10>150||
      gadget.field_14!==150||gadget.flag_21!==false||gadget.flag_22!==false||gadget.flag_26!==true||
      skills.some((skill,index)=>index!==3&&(!skill||skill.field_10!==0||skill.flag_21!==false)))return false;
  for(const [id,row] of Object.entries(b.skills))if(!data?.[id]||!Object.keys(row).every(k=>data[id][k]===row[k]))return false;
  const row={name:'JesterGadgetSkillBoxBuddy',castingTime:0,equipType:5,behaviorType:0,overchargedVersionId:null,defaultSkin:'',attackAnimationSpeed:100};
  return Object.keys(row).every(key=>data?.[20000198]?.[key]===row[key]);
}
function advance(layer,seconds){
  if(!layer)return null;
  let next={...layer},remaining=seconds;
  while(remaining>1e-12){const dt=Math.min(1/60,remaining);next=nativeCharacterAnimationStep(next,dt);remaining-=dt;}
  return next.fadeTo===0&&next.weight===0?null:next;
}
const identity=o=>[o.objectId,o.resourceId,o.playerIndex,o.teamIndex,o.skinOverride.id].join(':');
/** Exact default Surge/Chester source recoil from a received immediate gate, not a guessed main selection. */
export function advanceSourcePrimaryRecoil({frame,object,model,previous,assetVersion,generation,spectator,skillData,gadgetMain=null}){
  const b=source(object,model,assetVersion),raw=characterFxRenderState(object),status=object?.statusEffectState;
  if(!b||spectator!==true||frame?.complete!==true||frame.preview===true||!Number.isSafeInteger(frame.tick)||
      !Number.isFinite(frame.timeMs)||frame.timeMs<0||!([object.objectId,object.playerIndex,object.teamIndex].every(Number.isSafeInteger))||
      !Number.isInteger(object.health)||object.health<=0||typeof object.isMoving!=='boolean'||
      !((typeof generation==='number'&&Number.isFinite(generation))||(typeof generation==='string'&&generation.length>0))||
      !raw||!Number.isInteger(raw.field_d0)||raw.field_d0<0||raw.field_d0>63||raw.field_a8!==object.renderState.field_a8||
      !Number.isInteger(raw.field_a8)||typeof status?.stasis!=='boolean'||typeof status.stasisUpdateAnimation!=='boolean')return null;
  const key=identity(object),continuous=previous?.complete===true&&previous.tick===frame.tick-1&&previous.generation===generation&&previous.identity===key&&
      Number.isFinite(previous.timeMs)&&frame.timeMs>=previous.timeMs&&frame.timeMs-previous.timeMs<=1000;
  const old=continuous?previous:null,frozen=status.stasis===true&&status.stasisUpdateAnimation===false;
  const common={resourceId:b.resourceId,skinId:b.skinId,identity:key,generation,tick:frame.tick,timeMs:frame.timeMs,complete:true,frozen};
  if(frozen)return old?{...old,...common,fired:false,hand:undefined,handResetTick:null,layer:old.layer?{...old.layer}:null}:null;
  const dt=old&&!old.frozen?(frame.timeMs-old.timeMs)/1000:0;
  let layer=advance(old?.layer,dt),latch=old?.latch,viewMs=old?.viewMs??-1,modelMs=old?.modelMs??1000000;
  let observedShotTick=old?.observedShotTick??null,observedShotTimeMs=old?.observedShotTimeMs??null,starts=old?.starts??0;
  let hand=old?.hand,handResetTick=old?.handResetTick??null,sourceTrigger=old?.sourceTrigger??null;
  // 880edc/880f2c -> 880ef8 resets view+b64 only for the observed actor states 4/0.
  if(raw.field_a8===0||raw.field_a8===4){hand=0;handResetTick=frame.tick;}
  if(latch===undefined&&raw.field_d0>=1)latch=false;
  let fired=false;
  if(latch!==undefined){
    const gate=nativeCharacterImmediateEffectGate({visualReady:true,health:object.health,actorState:raw.field_a8,rawFieldD0:raw.field_d0,
      alreadyTriggered:latch,scheduledEffectMode:false,stasis:status.stasis,stasisUpdateAnimation:status.stasisUpdateAnimation});
    latch=gate.triggeredAfter;
    viewMs=nativeCharacterRecoilClockStep({previousElapsedMs:viewMs,immediateFire:gate.immediateEffectRequested,deltaSeconds:dt}).elapsedMs;
    const edge=nativeCharacterRecoilEdge({viewElapsedMs:viewMs,previousModelElapsedMs:modelMs,controllerAvailable:true});
    modelMs=edge.modelElapsedAfter;
    const primary=primaryObservation(object,b,skillData,gadgetMain),gadget=chesterGadgetObservation(object,b,skillData,gadgetMain);
    if(gate.immediateEffectRequested&&!primary&&!gadget){hand=undefined;handResetTick=null;layer=null;sourceTrigger=null;}
    // The bound primary sources are single-muzzle. Chester's two side clips are identical.
    // BoxBuddy also requests those ordinary sides in c08a70; it does not resolve an ultimate or native main.
    if(gate.immediateEffectRequested&&edge.recoilDue&&(primary||gadget)&&(b.resourceId!==16000038||hand===0)){
      layer=nativeCharacterPrimaryRecoilStart(nativeNewCharacterAnimationLayer({animation:b.clips.recoil.animation,csv:b.csv}),
        {attackLocksAttackAngle:b.attackLocksAttackAngle,previousAimReference:[0,0]}).state;
      observedShotTick=frame.tick;observedShotTimeMs=frame.timeMs;starts++;fired=true;
      sourceTrigger=gadget?{kind:'gadget-skill',skillId:20000198,skillSlot:3}:null;
    }
  }
  return {...common,latch,viewMs,modelMs,layer,starts,fired,hand,handResetTick,observedShotTick,observedShotTimeMs,
    baseRole:object.isMoving?'walk':'idle',nativeMainKnown:false,sourceReference:true,...(sourceTrigger?{sourceTrigger}: {})};
}
export function sourcePrimaryRecoilBaseRole(clock){
  return clock?.resourceId===16000038&&clock.layer&&(clock.baseRole==='walk'||clock.baseRole==='idle')?clock.baseRole:null;
}
export function sourcePrimaryRecoilPayload(clock){
  return clock?.layer?{resourceId:clock.resourceId,skinId:clock.skinId,sourceRole:'recoil',frozen:clock.frozen,layer:{...clock.layer},
    observedShotTick:clock.observedShotTick,observedShotTimeMs:clock.observedShotTimeMs,...(clock.sourceTrigger?{sourceTrigger:clock.sourceTrigger}: {}),
    basicSourceClipReference:true,originalDispatchHistoryRecovered:false,
    recoilSideBasis:clock.resourceId===16000038?'observed-actor-state-reset':'identical-source-side-clips',
    recoilSideResetTick:clock.resourceId===16000038?clock.handResetTick:null,
    phase:'received-immediate-recoil-source-reference',aimPolicy:'existing-orientation-reference; native snap/blend not reconstructed'}:null;
}
export function sampleSourcePrimaryRecoil(clock,extraSeconds=0){
  const b=SOURCES[clock?.resourceId];
  if(!b||clock.skinId!==b.skinId||clock.sourceRole!=='recoil'||!Number.isFinite(extraSeconds)||extraSeconds<0||extraSeconds>60)return null;
  const layer=advance(clock.layer,clock.frozen?0:extraSeconds);if(!layer)return null;
  return {role:'recoil',layer,elapsedSeconds:(layer.frame-layer.startFrame)/(layer.fps*layer.speed)};
}
