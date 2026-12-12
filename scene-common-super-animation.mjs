// Initial Surge / Chester only. Native70.757 and source70.820.1 bindings.
import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationStep} from './scene-character-animation.mjs';
import {nativeCharacterField424Observation} from './scene-mortis-animation.mjs';
const SOURCES={
  "16000038": {
    "resourceId": 16000038,
    "skinId": 29000184,
    "confName": "PowerLevelerDefault",
    "uniqueProperty": 58,
    "weaponSkillId": 20000107,
    "geo": {
      "file": "surge_geo-8fe3ee714720.glb.gz",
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
      "super": {
        "file": "surge_super-ed6eb262e71c.glb.gz",
        "source": "sc3d/surge_super.glb",
        "sourceSha256": "e5ca77121cbafd5fbd91b403ec1a472d4280482ebc8beb17ca2f66c171632939",
        "sha256": "d93efcf9db8cd446d9b1d5fa5fe88ff8e637ab8e52bdf2a351089d666c614573",
        "csvName": "SurgeSecondary",
        "sourceColumn": "SecondarySkillAnim",
        "startFrame": 0,
        "endFrame": 38,
        "speed": 1,
        "looping": false,
        "priority": "4",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 38,
          "frameRate": 30,
          "keyframeCount": 39,
          "staticPose": false
        }
      },
      "superOvercharged": {
        "file": "surge_super-ed6eb262e71c.glb.gz",
        "source": "sc3d/surge_super.glb",
        "sourceSha256": "e5ca77121cbafd5fbd91b403ec1a472d4280482ebc8beb17ca2f66c171632939",
        "sha256": "d93efcf9db8cd446d9b1d5fa5fe88ff8e637ab8e52bdf2a351089d666c614573",
        "csvName": "SurgeSecondary",
        "sourceColumn": "OverchargedSecondarySkillAnim",
        "startFrame": 0,
        "endFrame": 38,
        "speed": 1,
        "looping": false,
        "priority": "4",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 38,
          "frameRate": 30,
          "keyframeCount": 39,
          "staticPose": false
        }
      }
    },
    "csv": {
      "idle": {
        "Looping": "true",
        "Name": "SurgeIdle",
        "FileName": "surge_idle.glb",
        "StartFrame": "",
        "EndFrame": "38",
        "FaceFreezeFrame": "",
        "Speed": "",
        "FadingTimeMs": "100",
        "TransitionInMs": "100",
        "TransitionOutMs": "100",
        "AutoFadeMs": "",
        "Humanoid": "",
        "Priority": "1"
      },
      "walk": {
        "Looping": "true",
        "Name": "SurgeWalk",
        "FileName": "surge_walk.glb",
        "StartFrame": "",
        "EndFrame": "21",
        "FaceFreezeFrame": "",
        "Speed": "75",
        "FadingTimeMs": "100",
        "TransitionInMs": "100",
        "TransitionOutMs": "100",
        "AutoFadeMs": "",
        "Humanoid": "",
        "Priority": "1"
      },
      "super": {
        "Looping": "",
        "Name": "SurgeSecondary",
        "FileName": "surge_super.glb",
        "StartFrame": "",
        "EndFrame": "38",
        "FaceFreezeFrame": "",
        "Speed": "",
        "FadingTimeMs": "250",
        "TransitionInMs": "",
        "TransitionOutMs": "",
        "AutoFadeMs": "250",
        "Humanoid": "",
        "Priority": "4"
      },
      "superOvercharged": {
        "Looping": "",
        "Name": "SurgeSecondary",
        "FileName": "surge_super.glb",
        "StartFrame": "",
        "EndFrame": "38",
        "FaceFreezeFrame": "",
        "Speed": "",
        "FadingTimeMs": "250",
        "TransitionInMs": "",
        "TransitionOutMs": "",
        "AutoFadeMs": "250",
        "Humanoid": "",
        "Priority": "4"
      }
    }
  },
  "16000063": {
    "resourceId": 16000063,
    "skinId": 29000595,
    "confName": "JesterDefault",
    "uniqueProperty": 11,
    "weaponSkillId": 20000190,
    "geo": {
      "file": "chester_geo-558c7988a276.glb.gz",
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
      "super": {
        "file": "chester_attack-9de0b9f80b1c.glb.gz",
        "source": "sc3d/chester_attack.glb",
        "sourceSha256": "014f423808a3ad2946b5cb92c7b04f170ca085ceb8f5c81963e84c239ee4b1ec",
        "sha256": "2a1f877b06348090bbb6ab33092dfa4f43657cfc1db39923dd5266beb06aa773",
        "csvName": "JesterDefaultSecondary",
        "sourceColumn": "SecondarySkillAnim",
        "startFrame": 11,
        "endFrame": 42,
        "speed": 1,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
        "animation": {
          "firstFrame": 0,
          "lastFrame": 42,
          "frameRate": 30,
          "keyframeCount": 43,
          "staticPose": false
        }
      },
      "superOvercharged": {
        "file": "chester_attack-9de0b9f80b1c.glb.gz",
        "source": "sc3d/chester_attack.glb",
        "sourceSha256": "014f423808a3ad2946b5cb92c7b04f170ca085ceb8f5c81963e84c239ee4b1ec",
        "sha256": "2a1f877b06348090bbb6ab33092dfa4f43657cfc1db39923dd5266beb06aa773",
        "csvName": "JesterDefaultSecondary",
        "sourceColumn": "OverchargedSecondarySkillAnim",
        "startFrame": 11,
        "endFrame": 42,
        "speed": 1,
        "looping": false,
        "priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0",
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
      "idle": {
        "Looping": "true",
        "Name": "JesterDefaultIdle",
        "FileName": "chester_idle.glb",
        "StartFrame": "1",
        "EndFrame": "31",
        "FaceFreezeFrame": "",
        "Speed": "",
        "FadingTimeMs": "100",
        "TransitionInMs": "100",
        "TransitionOutMs": "100",
        "AutoFadeMs": "",
        "Humanoid": "",
        "Priority": ""
      },
      "walk": {
        "Looping": "true",
        "Name": "JesterDefaultWalk",
        "FileName": "chester_run.glb",
        "StartFrame": "1",
        "EndFrame": "31",
        "FaceFreezeFrame": "",
        "Speed": "170",
        "FadingTimeMs": "100",
        "TransitionInMs": "100",
        "TransitionOutMs": "100",
        "AutoFadeMs": "",
        "Humanoid": "",
        "Priority": "1"
      },
      "super": {
        "Looping": "",
        "Name": "JesterDefaultSecondary",
        "FileName": "chester_attack.glb",
        "StartFrame": "11",
        "EndFrame": "42",
        "FaceFreezeFrame": "",
        "Speed": "",
        "FadingTimeMs": "10",
        "TransitionInMs": "",
        "TransitionOutMs": "",
        "AutoFadeMs": "10",
        "Humanoid": "",
        "Priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0"
      },
      "superOvercharged": {
        "Looping": "",
        "Name": "JesterDefaultSecondary",
        "FileName": "chester_attack.glb",
        "StartFrame": "11",
        "EndFrame": "42",
        "FaceFreezeFrame": "",
        "Speed": "",
        "FadingTimeMs": "10",
        "TransitionInMs": "",
        "TransitionOutMs": "",
        "AutoFadeMs": "10",
        "Humanoid": "",
        "Priority": "hips_s#3+L_upperLeg_s#0+R_upperLeg_s#0"
      }
    }
  }
};
const SKILLS={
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
  },
  "20000109": {
    "name": "PowerLevelerUlti",
    "equipType": 2,
    "behaviorType": 2,
    "castingTime": 0,
    "defaultSkin": "",
    "attackAnimationSpeed": 100,
    "overchargedVersionId": 20000110
  },
  "20000110": {
    "name": "PowerLevelerUltiOvercharged",
    "equipType": 2,
    "behaviorType": 2,
    "castingTime": 0,
    "defaultSkin": "",
    "attackAnimationSpeed": 100,
    "overchargedVersionId": null
  },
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
  },
  "20000192": {
    "name": "JesterUltiExploding",
    "equipType": 2,
    "behaviorType": 0,
    "castingTime": 0,
    "defaultSkin": "",
    "attackAnimationSpeed": 100,
    "overchargedVersionId": null
  },
  "20000193": {
    "name": "JesterUltiStunning",
    "equipType": 2,
    "behaviorType": 0,
    "castingTime": 0,
    "defaultSkin": "",
    "attackAnimationSpeed": 100,
    "overchargedVersionId": null
  },
  "20000194": {
    "name": "JesterUltiPoisoning",
    "equipType": 2,
    "behaviorType": 0,
    "castingTime": 0,
    "defaultSkin": "",
    "attackAnimationSpeed": 100,
    "overchargedVersionId": null
  },
  "20000195": {
    "name": "JesterUltiDamageArea",
    "equipType": 2,
    "behaviorType": 0,
    "castingTime": 0,
    "defaultSkin": "",
    "attackAnimationSpeed": 100,
    "overchargedVersionId": null
  },
  "20000196": {
    "name": "JesterUltiHeal",
    "equipType": 2,
    "behaviorType": 15,
    "castingTime": 0,
    "defaultSkin": "",
    "attackAnimationSpeed": 100,
    "overchargedVersionId": null
  },
  "20000198": {
    "name": "JesterGadgetSkillBoxBuddy",
    "equipType": 5,
    "behaviorType": 0,
    "castingTime": 0,
    "defaultSkin": "",
    "attackAnimationSpeed": 100,
    "overchargedVersionId": null
  },
  "20000298": {
    "name": "JesterOverchargedUlti",
    "equipType": 3,
    "behaviorType": 0,
    "castingTime": 0,
    "defaultSkin": "",
    "attackAnimationSpeed": 100,
    "overchargedVersionId": null
  }
};
const clipFields=['file','source','sourceSha256','sha256','csvName','sourceColumn','startFrame','endFrame','speed','looping','priority'];
function sourceModel(object,model){
  const b=SOURCES[object?.resourceId],context=model?.animationContext;
  if(!b||object.kind!=='character'||object.heroForm||object.shadowClone||object.skinOverride?.id!==b.skinId||
      model?.brawlerId!==b.resourceId||model.skinId!==b.skinId||model.confName!==b.confName||
      model.geo?.file!==b.geo.file||model.geo.sha256!==b.geo.sha256||object.renderState?.characterType!==0||
      context?.characterType!==0||context.uniqueProperty!==b.uniqueProperty||context.weaponSkillId!==b.weaponSkillId||context.hasSkillOverrides!==false)return null;
  for(const role of ['idle','walk','super','superOvercharged']){const a=model.clips?.[role],c=b.clips[role];
    if(!a||!clipFields.every(k=>a[k]===c[k])||!Object.keys(c.animation).every(k=>a.animation?.[k]===c.animation[k]))return null;}
  return b;
}
function ids(skill){const values=skill?.skillDataCandidates??(Number.isInteger(skill?.skillDataId)?[skill.skillDataId]:[]);return Array.isArray(values)&&values.length?values:null;}
function boundSkill(skill,allowed,data){
  const values=ids(skill);if(!values||!values.every(id=>allowed.includes(id))||!Number.isInteger(skill.field_10)||skill.field_10<0||
      !Number.isInteger(skill.field_14)||skill.field_14<0||typeof skill.flag_21!=='boolean'||typeof skill.flag_22!=='boolean'||typeof skill.flag_26!=='boolean')return false;
  return values.every(id=>{const expected=SKILLS[id],row=data?.[id];return expected&&row&&Object.keys(expected).every(k=>row[k]===expected[k]);});
}
const inactive=skill=>skill&&skill.field_10===0&&skill.flag_21===false;
/** Preserve unknown current pointers. Only the requested source is shared by all supported alternatives. */
export function selectCommonSuperAnimation(object,model,data){
  const b=sourceModel(object,model),s=object?.renderState;if(!b||object.health<=0||object.statusEffectState?.stasis!==false||
      s.flag_241!==false||typeof s.flag_346!=='boolean'||s.field_394>0||
      nativeCharacterField424Observation({hasField424:s.hasField_424,field424:s.field_424})!==0||!Array.isArray(s.skills))return null;
  const noGadget=s.hasFlags_240===false?s.flag_240===false&&s.flag_2df!==true:s.hasFlags_240===true&&s.flag_2df===false;
  if(!noGadget)return null;
  const weapon=s.skills[0],ultimate=s.skills[1];let role,phase,catchup=0,skillCandidates;
  if(b.resourceId===16000038){
    if(![1,2,3].includes(s.field_358)||!boundSkill(weapon,[20000107],data)||!boundSkill(ultimate,[20000109],data)||
        ![20000108,20000110].every(id=>data?.[id]&&Object.keys(SKILLS[id]).every(k=>data[id][k]===SKILLS[id][k]))||
        !inactive(weapon)||!inactive(ultimate)||s.skills.slice(2).some(x=>x&&!inactive(x)))return null;
    if(s.flag_240===true){
      if(s.hasFlags_240!==true||s.flag_2de!==true||s.field_a8!==1||s.field_250!==9||s.field_254!==2||
          !Number.isInteger(s.field_2e8_wire)||s.field_2e8_wire<0||s.field_2e8_wire>255)return null;
      role='super';phase='Surge-charge';catchup=s.field_2e8_wire*50;skillCandidates=[20000109];
    }else{
      if(s.flag_240!==false||![0,1].includes(s.field_a8)||typeof object.isMoving!=='boolean')return null;
      role=object.isMoving?'walk':'idle';phase='Surge-quiet-source';skillCandidates=[];
    }
  }else{
    if(s.field_358>0||![2,3].includes(s.field_a8)||s.hasFlags_240!==true||s.flag_240!==false||s.flag_2de!==true||
        !boundSkill(weapon,[20000190],data)||!inactive(weapon)||
        !boundSkill(ultimate,[20000192,20000193,20000194,20000195,20000196],data)||ultimate.flag_21!==false||
        ultimate.field_10<1||ultimate.field_10>150||ultimate.field_14!==150||s.skills.slice(2).some(x=>x&&!inactive(x)))return null;
    skillCandidates=ids(ultimate);
    // Equal ordinary Attack rows already have the existing selector. Rescue only the proven Attack/Heal disagreement.
    const behaviors=new Set(skillCandidates.map(id=>data[id].behaviorType));if(!(behaviors.has(0)&&behaviors.has(15))||behaviors.size!==2)return null;
    role='super';phase='Jester-common-super';
  }
  return {role:null,reason:phase+'-source-reference',commonSuperSource:true,sourceRole:role,sourcePhase:phase,sourceCatchupMs:catchup,
    sourceSkillCandidateIds:[...skillCandidates],sourceClockSpeed:b.clips[role].speed,basicSourceClipReference:true,
    nativeSelectorUnavailable:phase==='Surge-quiet-source'?'skill-overlay-or-transform-family':'native-current-or-hyper-latch-unobserved',
    ...(role==='super'?{nativeMainCandidates:[25,26]}:{}),requestedNativeMainKnown:false,originalDispatchHistoryRecovered:false};
}
function identity(o){return [o.objectId,o.resourceId,o.playerIndex,o.teamIndex,o.skinOverride.id].join(':');}
function valid(frame,o,model,assetVersion,generation){return assetVersion==='70.820.1'&&sourceModel(o,model)&&Number.isInteger(o.health)&&o.health>0&&
  [o.objectId,o.playerIndex,o.teamIndex,frame?.tick].every(Number.isSafeInteger)&&frame.complete===true&&frame.preview!==true&&
  Number.isFinite(frame.timeMs)&&frame.timeMs>=0&&(typeof generation==='number'&&Number.isFinite(generation)||typeof generation==='string'&&generation.length>0)&&
  (o.statusEffectState?.stasis===false||o.statusEffectState?.stasis===true&&o.statusEffectState.stasisUpdateAnimation===false);}
function step(layer,seconds){let next={...layer},remaining=seconds;while(remaining>1e-12){const dt=Math.min(1/60,remaining);next=nativeCharacterAnimationStep(next,dt);remaining-=dt;}return next;}
const elapsed=(layer,speed)=>Math.max(0,(layer.frame-layer.startFrame)/(layer.fps*speed));
export function advanceCommonSuperClock({frame,object,model,selection,previous,generation,assetVersion}){
  if(!valid(frame,object,model,assetVersion,generation))return null;
  const key=identity(object),continuous=previous?.complete===true&&previous.tick===frame.tick-1&&previous.generation===generation&&previous.identity===key&&
    Number.isFinite(previous.timeMs)&&frame.timeMs>=previous.timeMs&&frame.timeMs-previous.timeMs<=1000,old=continuous?previous:null;
  const frozen=object.statusEffectState.stasis===true&&object.statusEffectState.stasisUpdateAnimation===false;
  const base={identity:key,generation,tick:frame.tick,timeMs:frame.timeMs,complete:true,frozen,active:false};
  if(frozen)return old&&(old.active||old.continueWalk)?{...old,...base,active:old.active,...(old.layer?{layer:{...old.layer}}:{})}:null;
  if(!selection?.commonSuperSource)return {...base,continueWalk:Boolean(old&&(old.active||old.continueWalk)&&selection?.role==='walk'&&object.isMoving===true)};
  const b=sourceModel(object,model),role=selection.sourceRole,clip=b.clips[role];
  if(!['super','idle','walk'].includes(role)||!clip||selection.sourceClockSpeed!==clip.speed||!Number.isInteger(selection.sourceCatchupMs)||selection.sourceCatchupMs<0||selection.sourceCatchupMs>12750)return null;
  const phaseKey=selection.sourcePhase+':'+role;let layer;
  if(old?.active&&old.phaseKey===phaseKey)layer=step(old.layer,old.frozen?0:(frame.timeMs-old.timeMs)/1000);
  else{
    layer=nativeNewCharacterAnimationLayer({animation:clip.animation,csv:b.csv[role]});
    layer={...layer,weight:1,fadeFrom:1,fadeTo:1,fadeProgress:1,fadeRate:1};
    if(selection.sourceCatchupMs>0)layer=nativeCharacterAnimationStep(layer,Math.fround(Math.fround(selection.sourceCatchupMs)*Math.fround(.001)));
  }
  return {...base,active:true,resourceId:b.resourceId,skinId:b.skinId,role,phaseKey,layer,sourceSpeed:clip.speed,elapsedSeconds:elapsed(layer,clip.speed)};
}
export function commonSuperClockPayload(clock){return clock?.active?{resourceId:clock.resourceId,skinId:clock.skinId,sourceRole:clock.role,sourceSpeed:clock.sourceSpeed,
  layer:{...clock.layer},phase:'common-source-clock-reference-not-original-dispatch-history'}:null;}
export function sampleCommonSuperClock(clock,extraSeconds=0){
  const b=SOURCES[clock?.resourceId],clip=b?.clips?.[clock?.sourceRole];if(!b||clock.skinId!==b.skinId||!clip||!['super','idle','walk'].includes(clock.sourceRole)||
      clock.sourceSpeed!==clip.speed||!Number.isFinite(extraSeconds)||extraSeconds<0||extraSeconds>60)return null;
  const layer=step(clock.layer,extraSeconds);return {frame:layer.frame,elapsedSeconds:elapsed(layer,clock.sourceSpeed),rate:layer.speed};
}
