// Effects a character view keeps from its current state: status list, skills and gadget.
// libg 70.757: status manager 0x895a78, charge skill 0x881994, loop names 0x880494, gadget 0x882110.
import {STATUS_EFFECTS,SKILL_EFFECTS,SKIN_CONF_EFFECTS,CARRYABLE_EFFECTS,MOVE_EFFECTS,SHIELD_EFFECTS,SPAWN_EFFECTS,BUILD_UP_EFFECTS} from './battle-state-effect-table.mjs';
// Default SkinConf AttackBuildUpLoopEffect / AttackBuildUpMaxEffect and the weapon skill CustomValue (70.820.1
// skin_confs.csv / skills.csv) of every character with an AttackBuildUpEffect. Hank has neither.
const BUILD_UP_HOLD_EFFECTS={
  16000079:{loop:'angelo_def_atk_charge_loop',max:'angelo_def_atk_max_charge',maxHold:45},
  16000107:{loop:'nori_def_atk_charge_loop',max:'nori_def_atk_max_charge',maxHold:50},
  16000423:{loop:'nori_def_atk_charge_loop',max:'nori_def_atk_max_charge',maxHold:0},
};
import {characterLoopStatus,stunOwnerVisible} from './battle-stun-status.mjs';
import {MINION_AUTO_ATTACKS} from './battle-minion-auto-attacks.mjs';
import {frogChargeLoop,isDefaultFrogWizard,isFrogChargeSkill} from './battle-frog-skill-fx.mjs';

const CONF={attackUse:0,attackOverchargedUse:1,attackEnd:2,attackLoop:3,attackLoop2:4,ultiUse:5,ultiOverchargedUse:6,ultiEnd:7,ultiLoop:8,ultiLoop2:9,ultiOverchargedLoop:10,ultiOverchargedLoop2:11};
// Shelly's dash has its own plan (battle-shelly-dash-plans.mjs).
const OWN_PLAN_SKILLS=new Set([20000492,20000493]);
const OWN_PLAN_LOOPS=new Set(['gadget_max_dash','shelly_def_buddy_gadget_dash']);
const SHELLY=16000000;
// 0x87aa8c, 0x1107e58: Knockout 5v5 and the two Loaded Showdown modes announce a change of the power count.
const POWER_COUNT_MODES=new Set([35,72,78]);

/** The received hold angle (Character+0xb8, sent only while field_394 > 0) in degrees, else 0. */
export const holdAngle=state=>Number.isInteger(state?.field_b8)&&state.field_b8>=0?state.field_b8%360:0;

// f7a188: the equip type a charge state asks for.
const chargeEquipType=value=>value===1||value===2?value:value===10?3:value===21?5:0;

/** The names this skill shows for this character. The default SkinConf wins over skills.csv (0x880494). */
export function skillEffects(skillId,resourceId,overcharged){
  const row=SKILL_EFFECTS[skillId];
  if(!row)return null;
  const [charge,equip,use,end,loop,loop2,ocUse,ocEnd,ocLoop,ocLoop2]=row,conf=SKIN_CONF_EFFECTS[resourceId]??[];
  const ulti=equip===2||equip===3,weapon=equip===1,pick=(index,own)=>index!==null&&conf[index]||own;
  const names=overcharged?{
    use:pick(ulti?CONF.ultiOverchargedUse:weapon?CONF.attackOverchargedUse:null,ocUse||use),end:ocEnd||end,
    loop:pick(ulti?CONF.ultiOverchargedLoop:null,ocLoop||loop),loop2:pick(ulti?CONF.ultiOverchargedLoop2:null,ocLoop2||loop2),
  }:{
    use:pick(ulti?CONF.ultiUse:weapon?CONF.attackUse:null,use),end:pick(ulti?CONF.ultiEnd:weapon?CONF.attackEnd:null,end),
    loop:pick(ulti?CONF.ultiLoop:weapon?CONF.attackLoop:null,loop),loop2:pick(ulti?CONF.ultiLoop2:weapon?CONF.attackLoop2:null,loop2),
  };
  return {...names,charge:charge===1,equip};
}

export function gadgetEffectsFor(object,gadget){
  const type=object.renderState?.characterType;
  return type===0||type===26?{use:gadget.use,loop:gadget.loop}:{use:gadget.petUse,loop:gadget.petLoop};
}

/** What this view should be showing now, compared with what it showed on the previous frame. */
export function characterStatePlan(object,{gadget=null,gadgetOn=false,gadgetUseActive=false,viewTeam,memo=null,gameMode=null,tick=null}={}){
  const own=Number.isInteger(viewTeam)?object.teamIndex===viewTeam:true,once=[],loops=new Map();
  const sourceId=object.resourceId,alive=object.health>0,state=object.renderState??{};
  const next={statuses:new Map(),skills:new Set(),gadgetOn:Boolean(gadgetOn),power:state.field_2e4??0};
  if(sourceId===16000011)next.mortisCharging=state.flag_240;
  const shot=(name,blue,role,angle)=>{if(name)once.push({name,blue,role,sourceId,visualId:sourceId,...(Number.isInteger(angle)?{angle}:{})});};
  const loop=(key,name,blue,extra={})=>{if(name&&!loops.has(key))loops.set(key,{name,blue,role:'character-state-loop',loopKey:key,sourceId,visualId:sourceId,removeNow:true,...extra});};

  // 0x895b18: a suppressed view drops its status handles without the end effect.
  const entries=Array.isArray(object.statusEffectEntries)?object.statusEffectEntries:[];
  const suppressed=!alive||!stunOwnerVisible(object,null);
  if(!suppressed)for(const entry of entries){
    const row=STATUS_EFFECTS[entry.statusEffectIndex];
    if(!row||!Number.isInteger(entry.field_00))continue;
    next.statuses.set(entry.field_00,entry.statusEffectIndex);
    const blue=Number.isInteger(viewTeam)?entry.field_18===viewTeam:true;
    if(!memo?.statuses.has(entry.field_00))shot(row[0],blue,'character-status-start');
    // Stun and poison on heroes already run in battle-live-effects.mjs.
    if(state.characterType===0&&characterLoopStatus(entry))continue;
    loop('status:'+row[1],row[1],blue,{removeNow:row[3]===1});
  }
  if(!suppressed&&memo)for(const [instance,index] of memo.statuses)
    if(!next.statuses.has(instance))shot(STATUS_EFFECTS[index]?.[2],true,'character-status-end');

  const overcharged=state.flag_346===true,chargeType=state.flag_240===true&&state.field_254!==4?chargeEquipType(state.field_254):null;
  for(const skill of alive&&Array.isArray(state.skills)?state.skills:[]){
    if(isDefaultFrogWizard(object)&&isFrogChargeSkill(skill?.skillDataId))continue;
    const id=skill?.skillDataId,names=Number.isInteger(id)&&!OWN_PLAN_SKILLS.has(id)?skillEffects(id,object.resourceId,overcharged):null;
    if(!names)continue;
    const active=names.charge?names.equip===chargeType:skill.field_10>0;
    if(active){
      next.skills.add(id);
      // 881994 checks the previous charge flag; 881a60..70 passes actor+b4 to the one-shot factory.
      if(sourceId===16000011&&(id===20000023||id===20000443)){
        if(memo?.mortisCharging===false&&Number.isInteger(object.attackAngle))shot(names.use,own,'character-skill-use',object.attackAngle);
      }else if(!memo?.skills.has(id))shot(names.use,own,'character-skill-use');
      // 0x881b08: charge loops follow the body and start from its move angle. The ordinary skill loop
      // factories do the same (882928/8829c4 -> 862560 -> 84aab8: parent CharacterView+8, forceFollow,
      // move angle), e.g. Carl's WhirlwindUlti whose loops are authored Follow Parent=false (mailbox 0468).
      const extra={forceFollow:true,angle:object.moveAngle,definitionLoop:true};
      loop(`skill:${id}:1`,names.loop,own,extra);
      loop(`skill:${id}:2`,names.loop2,own,extra);
    }else if(memo?.skills.has(id))shot(names.end,own,'character-skill-end');
  }
  const frogCharge=frogChargeLoop(object,memo?.frogCharge);
  if(frogCharge){
    next.frogCharge=frogCharge;
    loop('frog-charge:1',frogCharge.name,own,{forceFollow:true,angle:object.moveAngle,definitionLoop:true});
  }

  if(gadget){
    const {use,loop:gadgetLoop}=gadgetEffectsFor(object,gadget),on=Boolean(gadgetOn)&&alive;
    const useOn=alive&&(on||gadgetUseActive);
    next.gadgetOn=on;next.gadgetUseOn=useOn;
    if(useOn&&!(memo?.gadgetUseOn??memo?.gadgetOn))shot(use,own,'character-gadget-use');
    if(on&&!(object.resourceId===SHELLY&&OWN_PLAN_LOOPS.has(gadgetLoop)))loop('gadget',gadgetLoop,own);
  }
  if(POWER_COUNT_MODES.has(gameMode)&&memo&&memo.power!==next.power)shot('gadget_activate',own,'character-power-change');

  // 0x87a8a4..0x87a958 / 0x87b3d8..0x87b428: once per view, the first update in state 4 (+0xa8) plays
  // SpawnEffect (OverchargedSpawnEffect first while +0x346/+0x348 is set), e.g. Griff's piggy bank landing.
  // The screen gate before it (c46a44 +0x388/+0x482) is not received and is taken as passing (provisional).
  next.spawnSeen=memo?.spawnSeen===true||state.field_a8===4;
  if(state.field_a8===4&&memo?.spawnSeen!==true){
    const names=SPAWN_EFFECTS[sourceId],overchargedSpawn=state.flag_346===true||state.flag_348===true;
    shot((overchargedSpawn&&names?.[1])||names?.[0],own,'character-spawn');
  }

  // 0x877604 / 0x8776c8: a hero view plays "overchargestarted" once when flag_349 rises and
  // "overchargeended" once when flag_34a rises (f402cc / f40340; flag_468 picks the Buffy names).
  // The wire carries only flag_346 so far, so its rise and fall stand in for the two flags.
  next.overcharged=overcharged;
  if(state.characterType===0&&alive&&memo){
    const buffy=state.flag_468===true,blue=buffy?own:true;
    const started=typeof state.flag_349==='boolean'?state.flag_349&&!memo.started:overcharged&&memo.overcharged===false;
    const ended=typeof state.flag_34a==='boolean'?state.flag_34a&&!memo.ended:!overcharged&&memo.overcharged===true;
    if(started)shot(buffy?'overchargebuddystarted':'overchargestarted',blue,'character-overcharge-started');
    if(ended)shot(buffy?'overchargebuddyended':'overchargeended',blue,'character-overcharge-ended');
  }
  next.started=state.flag_349===true;next.ended=state.flag_34a===true;

  // 0x8792c0..0x879360: while the view moves it keeps one effect in slot 0x29, chosen when the
  // movement starts: HyperMoveEffect if overcharged then (and the hero has one), otherwise MoveEffect.
  // It is released when the movement stops; the dust already emitted fades out.
  // Shield slot 0xc (0x876a7c..0x876acc, 0x8782b4..0x8784cc): shown while Character+0x320 is set or the
  // consumable shield +0x378 is at least 1, unless the view is hidden (fa3d50). The name is the current
  // skin's SkinConf ShieldEffect, else consumable_shield (+0x378 >= 1) or buff_shield. The handle is made
  // once, so a later change of the inputs keeps the first name. Health 1 takes an earlier colour branch
  // that clears the flag (provisional); the status-count condition at 0x876a7c is not received.
  const consumable=state.hasFields_378===true&&state.field_378>=1;
  // A status loop of the same name is kept as the only one (provisional).
  if(!suppressed&&object.health>1&&(state.flag_320===true||consumable)){
    const name=memo?.shield??(SHIELD_EFFECTS[sourceId]||(consumable?'consumable_shield':'buff_shield'));
    next.shield=name;
    if(![...loops.values()].some(row=>row.name===name))loop('shield',name,own,{forceFollow:true,definitionLoop:true});
  }

  // 0x877814..0x8778c0: while Character+0x27d (flag_27d, damage boosted; getter 0xfa2a44) is set, slot 0xb keeps
  // buff_damage_up (0xf40438) made by 0x8511c0: parent the view, team version, looping forced on (vfunc +0x48, 1).
  // When it clears, 0x8759ac(slot 0xb, 0) stops it with its tail (slot mode 1 -> 0x84ae30). Every character view.
  // Provisional: the +0x365 branch after it (0x877830) is not handled.
  if(alive&&!suppressed&&state.flag_27d===true)loop('damage-up','buff_damage_up',own,{forceFollow:true,removeNow:false});

  // 0x881cd0..0x881e08: while the hold counter (Character+0x394, field_394) is at least 1, slot +0xcb4 shows the
  // SkinConf AttackBuildUpEffect (Hank's balloon, Angelo's and Nori's charge) through 0x862560 on the view.
  // 0x84e250 creates it already advanced by 250+20*hold ms in steps of at most 33 ms, with its sounds only while
  // hold < 3. Every update turns it to the hold angle (+0xb8, field_b8, 0x881df8); 0x84ac5c removes it when the
  // hold ends. The battle-running gate (game over code -1) is not checked here.
  const buildUp=BUILD_UP_EFFECTS[sourceId],hold=state.field_394;
  if(buildUp&&Number.isInteger(hold)&&hold>=1){
    const chunks=[];for(let left=250+20*hold;left>0;left-=33)chunks.push(Math.min(33,left));
    loop('build-up',buildUp,own,{forceFollow:true,definitionLoop:true,holdAngle:true,angle:holdAngle(state),
      catchupChunksMs:chunks,catchupSound:hold<3});
    // 0x881e0c..0x8820a4 (same update, user report 2026-11-28 "Nori's charge rod lacks effects"): the threshold is
    // the current weapon skill's +0x1f8 when non-zero, else 60 (0x3c). Below it slot +0xcb8 keeps SkinConf
    // AttackBuildUpLoopEffect (no angle update); from it on that slot is removed and slot +0xcbc keeps
    // AttackBuildUpMaxEffect, turned to the hold angle every update. +0x1f8 is taken as skills.csv CustomValue:
    // Nori's hold stops rising at exactly 50 = KatanaKidWeapon* CustomValue (Angelo 45). Provisional: the default
    // SkinConf names per character, not the equipped skin's (InsectManGreek etc. have their own).
    const extra=BUILD_UP_HOLD_EFFECTS[sourceId];
    if(extra){
      const max=extra.maxHold>0?extra.maxHold:60;
      if(hold<max){if(extra.loop)loop('build-up-loop',extra.loop,own,{forceFollow:true,definitionLoop:true});}
      else if(extra.max)loop('build-up-max',extra.max,own,{forceFollow:true,definitionLoop:true,holdAngle:true,angle:holdAngle(state)});
    }
  }

  // Summoned melee minions (Tara's gadget shadows, pets, ...): every swing plays the CharacterData
  // AutoAttackStartEffect (bear_attack = Mortis's white slash + tnt_attack sound) toward the attack angle. The
  // actor state field_a8 is 2/3 while attacking; a swing is the start of that state and then every
  // AutoAttackSpeedMs while it lasts (暫定: the native per-swing signal is not received).
  const autoAttack=MINION_AUTO_ATTACKS.get(sourceId);
  if(autoAttack&&Number.isInteger(tick)){
    const attacking=alive&&(state.field_a8===2||state.field_a8===3)&&state.flag_2de!==true;
    const last=memo?.autoAttackTick,interval=Math.max(1,Math.round(autoAttack[0]/50));
    if(attacking&&(!Number.isInteger(last)||tick<last||tick-last>=interval)){
      next.autoAttackTick=tick;
      if(autoAttack[1])shot(autoAttack[1],own,'character-skill-use',Number.isInteger(object.attackAngle)?object.attackAngle%360:undefined);
    }else if(attacking)next.autoAttackTick=last;
  }

  const moveNames=MOVE_EFFECTS[sourceId];
  if(moveNames&&alive&&!suppressed&&object.isMoving===true){
    const name=memo?.move??(overcharged&&moveNames[1]||moveNames[0]);
    // gen_move_fx is authored Loop=true / Follow Parent=false and its emitter bursts for ~0.12 s per cycle.
    // Kept at its start point, a hero that walks on from the spawn left a dust pile there for the whole
    // walk. The emitter follows the feet here; the puffs stay where they were born (Use Parent Space=false).
    // Provisional: 851354 passes no force-follow byte to 84aab8, and the native writer that moves the
    // slot-0x29 handle (84fbb4 sets effect+44..4c) has not been located.
    if(name){next.move=name;loop('move:'+name,name,own,{removeNow:false,forceFollow:true});}
  }
  return {once,loops,memo:next};
}

/** The catch effect on the new carrier, and the throw effect on the ball when it is kicked.
 * 0x8787c8: a rise of flag_30c in throw state 1 plays ThrowEffect on the ball's own view; a charge of 100 or a
 * super kick (state 2) plays ThrowEffectUlti instead, which belongs to the ball renderer. A dropped ball plays nothing. */
export function carryableRequests(ball,previous,objects,viewTeam){
  const state=ball.ballState,carrier=state?.carrierObjectId,effects=CARRYABLE_EFFECTS[ball.carryableType];
  if(!effects||carrier===undefined||!previous)return [];
  const character=id=>objects.find(row=>row.kind==='character'&&row.objectId===id);
  const isBlue=object=>Number.isInteger(viewTeam)&&object?object.teamIndex===viewTeam:true;
  const request=(name,blue,role)=>({name,blue,role,sourceId:ball.resourceId,visualId:ball.resourceId});
  const out=[];
  if(effects[1]&&state.flag_30c===true&&!previous.thrown&&state.field_300===1&&!(state.field_478>=100))
    out.push({object:ball,request:request(effects[1],isBlue(character(previous.carrier)),'carryable-throw')});
  const holder=carrier!==null&&carrier!==previous.carrier?character(carrier):null;
  if(holder&&effects[0])out.push({object:holder,request:request(effects[0],isBlue(holder),'carryable-catch')});
  return out;
}

const GHOST_INCORPOREAL_ROWS=new Set([156,157,248,358]);
/** 0x895ecc: the colour a status adds to the body. The last listed status wins. */
export function statusColorAdd(object){
  let add=null;
  for(const entry of object.statusEffectEntries??[]){
    // Shade's incorporeal rows (GhostIncorporeal*, add 255/255/255): in game the body keeps its colours and is only
    // see-through (user screenshot 2026-11-29); a full white add made it a near-invisible white blob (provisional).
    if(GHOST_INCORPOREAL_ROWS.has(entry.statusEffectIndex))continue;
    const value=STATUS_EFFECTS[entry.statusEffectIndex]?.[4];
    if(value)add=value;
  }
  return add;
}
