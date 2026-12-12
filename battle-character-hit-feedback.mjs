// Character::handleHealthChanges updates the body colour separately from both
// recipient one-shots and from the attacker's projectile terminal effect.
// libg 70.757: 0x87e984..0x87ed18 starts the pulse, 0x876464 decays it,
// 0x87ced0..0x87cf30 feeds health_bar, 0x879ec8..0x87a0bc moves the 3D body.

// Defaults stored at 0x1457920 (damage_min, jitter_*_ms, jitter_amplitude_*, jitter_frequency_*_hz).
const HIT_JITTER={damageMin:500,damageMax:3000,durationMs:[100,200],amplitudeX:[40,120],amplitudeY:[20,40],frequencyHz:2};
const ALTERNATE_AMPLITUDE=200,ALTERNATE_CYCLES=3;
const lerp=([from,to],t)=>from+(to-from)*t;

export function nextCharacterHit(object,source,previous,timeMs){
  if(!source||!Number.isInteger(object.health)||object.bodyComplete===false)return null;
  const previousPulse=previous?.pulse;
  const retained=previousPulse&&heroHitRed(previousPulse,timeMs)>0?previousPulse:null;
  if(!previous||previous.health<=0||object.health>previous.health||previous.health===object.health)return retained;
  const loss=previous.health-object.health;
  if(object.health<=0&&object.deathState?.flag_380!==false||loss===-source.regenerate)return retained;
  // 1030cb4 returns zero for a zero passive-loss base regardless of the
  // additive percentage from trait 322. All 134 source Hero rows have base 0.
  if(source.naturalLoss||source.unique==='IS_COCOON')return retained;
  if(loss<151&&source.unique!=='TRIGGER_OWNER_CHAIN_BULLET')return retained;
  // Saved recordings may lack the 27c bit; the ordinary response is the one that applies then.
  const alternate=object.hitState?.alternateResponse===true;
  const rate=alternate?1.3:loss>=601?1.5:3.2;
  const angle=object.deathState?.field_2c8;
  return {timeMs,rate,loss,alternate,angle:Number.isInteger(angle)?angle:null};
}

/** The native +0x6c0 value: 1 on the hit, falling to 0 at the pulse rate. */
export function hitPulse(pulse,timeMs){
  if(!pulse)return 0;
  const elapsed=Math.fround((timeMs-pulse.timeMs)/1000);
  if(elapsed < -1e-9)return 0;
  return Math.max(0,Math.fround(1-Math.fround(Math.max(0,elapsed)*Math.fround(pulse.rate))));
}

export function heroHitRed(pulse,timeMs){
  return Math.trunc(Math.fround(160*hitPulse(pulse,timeMs)));
}

/** The view offset +0x714/+0x718 caused by a hit. The model matrix adds it times 5 to the logic position. */
export function hitBodyOffset(pulse,timeMs){
  if(!pulse||!Number.isInteger(pulse.angle))return null;
  const elapsed=(timeMs-pulse.timeMs)/1000;
  if(!(elapsed>=0))return null;
  const radians=pulse.angle*Math.PI/180,directionX=-Math.cos(radians),directionY=-Math.sin(radians);
  if(pulse.alternate){
    const value=hitPulse(pulse,timeMs);
    if(value<.5)return null;
    const wave=Math.sin(value*4*Math.PI*ALTERNATE_CYCLES)*.04*ALTERNATE_AMPLITUDE;
    return [directionX*wave,directionY*wave];
  }
  const t=Math.max(0,Math.min(1,(pulse.loss-HIT_JITTER.damageMin)/(HIT_JITTER.damageMax-HIT_JITTER.damageMin)));
  const duration=lerp(HIT_JITTER.durationMs,t)/1000;
  if(elapsed>=duration)return null;
  const decay=1-elapsed/duration,phase=2*Math.PI*HIT_JITTER.frequencyHz*elapsed;
  const along=-.2*lerp(HIT_JITTER.amplitudeX,t)*decay*Math.cos(phase);
  const across=-.2*lerp(HIT_JITTER.amplitudeY,t)*decay*Math.sin(phase);
  return [directionX*along-directionY*across,directionY*along+directionX*across];
}

export function recipientHitRequests(object,scene,frame,sources){
  const hit=object.hitState,out=[];
  if(!hit||object.kind!=='character'||object.bodyComplete===false)return out;
  const viewTeam=scene.observerContext?.loadingOwnPlayerTeam;
  if(!Number.isInteger(viewTeam))return out;
  if(hit.projectile){
    const {id,team}=hit.projectile,name=sources.projectiles[id-6000000];
    out.push({name,blue:viewTeam===team,team,role:'projectile-hit-character',sourceId:id});
  }
  if(hit.melee){
    const {skinId,overcharged,ultimate}=hit.melee,row=sources.skins[skinId-29000000];
    const name=row?.[overcharged?(ultimate?2:1):0];
    // This caller passes target.isOwnedByOwnTeam() as the effect's ENEMY flag.
    // The independent projectile path above compares the transmitted source team.
    {
      const override=frame.projectileContext?.playerTeamOverrides?.[object.playerIndex];
      const effective=hit.melee.effectiveTeam??(override===-1?object.teamIndex:override);
      // 11075c8 with the real spectator's negative own-player slot takes 1107658.
      const blue=scene.gameMode===83?(scene.observerContext?.ownPlayerIndex===-1&&Number.isInteger(object.teamIndex)?object.teamIndex!==0:null)
        :Number.isInteger(effective)?effective!==viewTeam:null;
      out.push({name,blue,meleeVariant:overcharged?(ultimate?2:1):0,role:'melee-hit-character',sourceId:skinId});
    }
  }
  return out;
}

/** TakeDamageEffect or the hit's own override, started by the view on a new hit (0x87ea5c..0x87ead8).
 * The override id stays on later frames, so it counts only together with a new pulse. Healing particles live in battle-live-effects.mjs. */
export function takeDamageRequests(object,source,previous,pulse,viewTeam,overrides={}){
  if(!pulse||pulse===previous?.pulse)return [];
  const name=overrides[object.hitState?.overrideEffectId]??source?.damage;
  if(!name)return [];
  const blue=Number.isInteger(viewTeam)?object.teamIndex===viewTeam:true;
  return [{name,blue,role:'character-take-damage',sourceId:object.resourceId,visualId:object.resourceId}];
}

