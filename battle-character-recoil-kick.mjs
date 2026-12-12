// Body kick of every shot (libg 70.757), for every character with a RecoilAmount.
//  - 87f4a0 runs on each immediate fire (the 882cd8 branch, the same gate as the attack FX):
//    view+6cc=1, view+b04=-trunc(RecoilAmount*sin1024(angle+90)/1024), view+b08=-trunc(RecoilAmount*sin1024(angle)/1024),
//    where angle is the logic attack angle (+b4, tag 0x53) and sin1024 is 60c8b0.
//  - 876498 lowers view+6cc by 3 per second (clamped at 0).
//  - 87a0c4..87a10c adds (b04,b08)*sinf(6cc*pi)*0.02 to the view offset +714/+718 while 6cc>=0.001.
// The view offset is the same one a hit moves (battle-character-hit-feedback.mjs).
//
// Weapon bones while attacking (model+0x238, AttackingWeaponScale*0.01 = A):
//  - c08f54..c08f80: in actor state 2/3 on the primary branch, s=min(s+2A*dt, A).
//  - c09cbc..c09d20: outside state 2/3, s above 1 falls by 2A*dt to 1; s at or below 1 rises by 4*dt to 1.
//  - c0d3c8..c0dbd8: the first of RGunBone/R_gunbone_01_s and of RGunBone_hc/R_gunbone_01_s_hc (left: L...) get a
//    uniform bone scale of s when s>1 or the side's UseThrowing*WeaponBoneScaling flag is set (+471 left, +472 right), else 1.
//  c09d24's received ammo<1000 reset is applied only to three exact initial appearances.
//  model+23c's independent timer reset, model+2a0's final-bone +1.5, and full super routing remain unresolved.
import {RECOIL_AMOUNTS,WEAPON_SCALES} from './battle-character-recoil-amounts.mjs';
import {characterFxRenderState} from './battle-character-fx-state.mjs';
import {nativeCharacterImmediateEffectGate} from './scene-battle-character-effects.mjs';

const f=Math.fround;
// 60c8b0's table at 0x23647e: round(sin(degree)*1024) for 0..90.
const QUARTER=Object.freeze([0,18,36,54,71,89,107,125,143,160,178,195,213,230,248,265,282,299,316,333,350,367,384,400,416,433,449,465,481,496,512,
  527,543,558,573,587,602,616,630,644,658,672,685,698,711,724,737,749,761,773,784,796,807,818,828,839,849,859,868,878,887,896,904,912,920,928,
  935,943,949,956,962,968,974,979,984,989,994,998,1002,1005,1008,1011,1014,1016,1018,1020,1022,1023,1023,1024,1024]);
export function nativeSine1024(degrees){
  let m=degrees%360;if(m<0)m+=360;
  let q=m>179?m-180:m;if(q>90)q=180-q;
  return m>179?0-QUARTER[q]:QUARTER[q];
}

/** The kick a fire starts, or null when the character has no RecoilAmount or no attack angle. */
export function recoilKickStart(resourceId,angle,timeMs){
  const amount=RECOIL_AMOUNTS[resourceId-16000000];
  if(!amount||!Number.isInteger(angle))return null;
  return {timeMs,angle,amount,x:-Math.trunc(amount*nativeSine1024(angle+90)/1024)||0,y:-Math.trunc(amount*nativeSine1024(angle)/1024)||0};
}

/**
 * One frame of the fire gate. The latch is unknown until a received d0>=1 (as in the ordinary primary path),
 * so a window that opens mid-attack does not invent a shot.
 */
export function nextRecoilKick(object,prior,timeMs){
  const raw=characterFxRenderState(object),status=object.statusEffectState;
  const kept={kick:prior?.kick??null,latch:prior?.latch};
  if(!raw||!Number.isInteger(raw.field_a8)||!Number.isInteger(raw.field_d0)||!Number.isInteger(object.health))return {kick:kept.kick,latch:undefined};
  let latch=kept.latch;
  if(latch===undefined&&raw.field_d0>=1)latch=false;
  if(latch===undefined)return {kick:kept.kick,latch};
  const gate=nativeCharacterImmediateEffectGate({visualReady:true,health:object.health,actorState:raw.field_a8,rawFieldD0:raw.field_d0,
    alreadyTriggered:latch,scheduledEffectMode:false,stasis:status?.stasis===true,stasisUpdateAnimation:status?.stasisUpdateAnimation!==false});
  const kick=gate.immediateEffectRequested?recoilKickStart(object.resourceId,object.attackAngle,timeMs):kept.kick;
  return {kick,latch:gate.triggeredAfter};
}

// Initial Cactus/Barkeep/IceDude CharacterData columns agree in native70.757 and assets70.820.1.
// fa3c28: with a WeaponSkill, first SkillClient+1c <1000 is sufficient for false.
// c09d24..c09d5c: a throwing side then resets model+238 to 0, after rise/hold/settle.
const INITIAL_THROWING_WEAPONS=Object.freeze({
  16000005:{skinId:29000010,weaponIds:[20000010,20000440],ultimateIds:[20000011]},
  16000006:{skinId:29000012,weaponIds:[20000012],ultimateIds:[20000013]},
  16000041:{skinId:29000231,weaponIds:[20000132,20000133],ultimateIds:[20000134]}});
/** Current received sufficient condition only; no model+23c timer or shot history is inferred. */
export function receivedThrowingWeaponReset(object,frame){
  const binding=INITIAL_THROWING_WEAPONS[object?.resourceId],raw=object?.renderState,row=WEAPON_SCALES[object?.resourceId-16000000];
  if(!binding||object.kind!=='character'||object.skinOverride?.id!==binding.skinId||object.heroForm||object.shadowClone||
      object.bodyComplete!==true||raw?.characterType!==0||!Number.isInteger(object.health)||object.health<=0||
      object.statusEffectState?.stasis!==false||frame?.complete!==true||frame.preview===true||
      !Number.isSafeInteger(frame.tick)||!Number.isFinite(frame.timeMs)||frame.timeMs<0||
      ![object.objectId,object.playerIndex,object.teamIndex].every(Number.isSafeInteger)||
      !row||row[0]!==100||row[1]!==1||row[2]!==1||!Array.isArray(raw.skills))return null;
  const valid=skill=>skill&&Number.isInteger(skill.field_10)&&skill.field_10>=0&&typeof skill.flag_21==='boolean';
  const bound=(skill,allowed)=>{const ids=skill?.skillDataCandidates??(Number.isInteger(skill?.skillDataId)?[skill.skillDataId]:[]);
    return valid(skill)&&Array.isArray(ids)&&ids.length>0&&ids.every(id=>allowed.includes(id));};
  if(!bound(raw.skills[0],binding.weaponIds))return null;
  // c09484..c09630 clears model+2a0 for a non-Ww active skill (or no active skill).
  // Every normal/overcharged row above has BehaviorType Attack. Unknown active extras are not treated as zero bonus.
  if(raw.skills.slice(1).some((skill,index)=>skill&&(!valid(skill)||
      (skill.field_10>0||skill.flag_21)&&(index!==0||!bound(skill,binding.ultimateIds)))))return null;
  const ammo=raw.skills?.[0]?.field_1c;
  if(!Number.isInteger(ammo)||ammo<0||ammo>=1000)return null;
  return {kind:'received-initial-thrower-ammo-below-one',ammo1000:ammo,skinId:binding.skinId,
    source:'70.757-fa3c28-c09d24',nativeScaleZeroProven:true,model23cKnown:false};
}

function stepWeaponScale(value,mode,target,seconds){
  if(!(seconds>0)||mode==='hold')return value;
  if(mode==='rise')return Math.min(f(f(f(2*target)*f(seconds))+value),target);
  if(value>1){const next=f(value-f(f(2*target)*f(seconds)));return next<1?1:next;}
  const next=f(f(4*f(seconds))+value);return next>1?1:next;
}

/**
 * The model+0x238 weapon scale after this frame. The value advances with the previous frame's mode
 * (the state the view saw until this frame arrived); this frame's mode carries it on until the next one.
 */
export function nextWeaponScale(object,prior,timeMs){
  const row=WEAPON_SCALES[object.resourceId-16000000];
  const actorState=characterFxRenderState(object)?.field_a8??object.renderState?.field_a8;
  if(!row||!Number.isInteger(actorState))return null;
  const target=f(f(row[0])*f(.01));
  const value=prior&&prior.target===target?stepWeaponScale(prior.value,prior.mode,target,(timeMs-prior.timeMs)/1000):1;
  const attacking=(actorState&~1)===2,primary=attacking&&object.renderState?.skills?.[0]?.field_10>0;
  return {timeMs,value,target,mode:primary?'rise':attacking?'hold':'settle',left:row[1]===1,right:row[2]===1};
}

/** The displayed {left,right} gun-bone scales at timeMs, or null while both stay 1. */
export function weaponBoneScales(state,timeMs){
  if(!state)return null;
  const referenceValue=stepWeaponScale(state.value,state.mode,state.target,Math.min(1,Math.max(0,(timeMs-state.timeMs)/1000)));
  // This observation is rebuilt per frame and never enters the retained scale integrator.
  // When it is unavailable, the existing presentation fallback remains in use; timer recovery is not claimed.
  const value=state.throwingReset?.nativeScaleZeroProven===true?0:referenceValue;
  const left=value>1||state.left?value:1,right=value>1||state.right?value:1;
  return left===1&&right===1?null:{left,right};
}

const GUN_BONES={right:[['RGunBone','R_gunbone_01_s'],['RGunBone_hc','R_gunbone_01_s_hc']],
  left:[['LGunBone','L_gunbone_01_s'],['LGunBone_hc','L_gunbone_01_s_hc']]};
/** Scale the posed gun bones' local matrices (called after the pose is written for this frame). */
export function applyWeaponBoneScales(actor,scales){
  if(!scales)return false;
  if(!actor.weaponBones){
    const byName=new Map();
    actor.root.traverse(node=>{if(node.name&&!byName.has(node.name))byName.set(node.name,node);});
    actor.weaponBones=Object.fromEntries(Object.entries(GUN_BONES).map(([side,pairs])=>
      [side,pairs.map(names=>names.map(name=>byName.get(name)).find(Boolean)).filter(Boolean)]));
  }
  let changed=false;
  for(const [side,nodes] of Object.entries(actor.weaponBones)){
    const s=scales[side];
    if(s===1)continue;
    for(const node of nodes){
      const e=node.matrix.elements;
      for(const i of [0,1,2,4,5,6,8,9,10])e[i]*=s;
      node.matrixAutoUpdate=false;node.matrixWorldNeedsUpdate=true;changed=true;
    }
  }
  if(changed)actor.root.updateMatrixWorld(true);
  return changed;
}

/** Sum of view offsets that may each be null (hit shake and shot kick share +714/+718). */
export function addViewOffsets(...offsets){
  const present=offsets.filter(Boolean);
  if(!present.length)return null;
  return present.reduce((sum,[x,y])=>[sum[0]+x,sum[1]+y],[0,0]);
}

/** The view offset (+714/+718) the kick adds at timeMs, or null once it has settled. */
export function recoilKickOffset(kick,timeMs){
  if(!kick)return null;
  const elapsed=(timeMs-kick.timeMs)/1000;
  if(!(elapsed>=0))return null;
  const weight=Math.max(0,f(1-f(3*elapsed)));
  if(weight<f(.001))return null;
  const scale=f(f(Math.sin(f(weight*f(Math.PI))))*f(.02));
  return [f(kick.x*scale),f(kick.y*scale)];
}
