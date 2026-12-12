import {NATIVE_DAMAGE_DEFAULTS,nativeDamageCue,nativeDamageColor} from './battle-native-damage.mjs';

// 70.820.1 localization/jp.csv (SHA67bf48f7..): these are source strings,
// not an interpretation of observed HP deltas as hits or critical damage.
export const DAMAGE_SOURCE_JA=Object.freeze({immune:'無効',critical:'<DAMAGE>！',
  sourceSha256:'67bf48f7dcfe222c1cafed0c0c95b8949c0f68130cea0a2a02492214bf6873d8'});

export function damageDisplayText(event) {
  if(event.kind==='observed-hp-change')return event.amount>0?'+'+event.amount:'−'+Math.abs(event.amount);
  if(event.immune)return DAMAGE_SOURCE_JA.immune;
  return event.critical?DAMAGE_SOURCE_JA.critical.replace('<DAMAGE>',String(event.amount)):String(event.amount);
}

export function damageDisplayColor(event,viewTeamIndex) {
  const friendly=Number.isInteger(viewTeamIndex)&&viewTeamIndex>=0&&Number.isInteger(event.teamIndex)
    ?viewTeamIndex===event.teamIndex:null;
  if(event.kind!=='observed-hp-change')return nativeDamageColor({...event,friendly})??NATIVE_DAMAGE_DEFAULTS.damageColor;
  // A palette choice for a signed net HP value, not a fabricated healing flag.
  return event.amount>0?NATIVE_DAMAGE_DEFAULTS.healingColor:friendly===true
    ?NATIVE_DAMAGE_DEFAULTS.friendlyDamageColor:NATIVE_DAMAGE_DEFAULTS.damageColor;
}

/** Keep original events untouched. Geometry belongs to each cue, so a later
 * event never changes an already moving number's spacing index. */
export function buildDamagePresentationPlan(events,config=NATIVE_DAMAGE_DEFAULTS) {
  return new DamagePresentationAccumulator(config).append(events);
}

export class DamagePresentationAccumulator {
  constructor(config=NATIVE_DAMAGE_DEFAULTS){this.config=config;this.spacing=new Map();}
  append(events){
  const {config,spacing}=this;
  return events.map(event=>{
    const observed=event.kind==='observed-hp-change',magnitude=observed?Math.abs(event.amount):event.amount;
    const normalized=Math.max(0,Math.min(magnitude,config.damageMax)-config.damageMin)/(config.damageMax-config.damageMin);
    const fraction=config.easeOutQuadratic?1-(1-normalized)**2:normalized;
    const sourceCue=observed?null:nativeDamageCue(event,config);
    const baseScale=sourceCue?.size??config.sizeMin+(config.sizeMax-config.sizeMin)*fraction;
    const lifetimeSeconds=sourceCue?.lifetimeSeconds??config.lifetimeMinSeconds+(config.lifetimeMaxSeconds-config.lifetimeMinSeconds)*fraction;
    const old=spacing.get(event.actorId),counter=old&&event.identity===old.identity&&event.timeMs-old.timeMs<config.spacingResetSeconds*1000?old.counter:0;
    const index=counter%5,step=config.upwardSpacing;
    const offsets=[[0,0],[step,-step],[step,step],[-step,step],[-step,-step]][index];
    spacing.set(event.actorId,{timeMs:event.timeMs,counter:counter+1,identity:event.identity});
    const distance=config.distanceMinMultiplier+(config.distanceMaxMultiplier-config.distanceMinMultiplier)*fraction;
    return {event,text:damageDisplayText(event),magnitude,baseScale,lifetimeSeconds,spacingIndex:index,
      startOffset:offsets,endOffset:[offsets[0],offsets[1]-config.upwardDistance*distance],
      gravityDrop:config.gravityDropMin+(config.gravityDropMax-config.gravityDropMin)*fraction,
      phaseScope:observed?'reference net-HP presentation using ordinary source phase'
        :event.critical||event.healing||event.immune||event.angle!==-1?'source text/color; ordinary phase is a reference for this event kind'
        :'ordinary upward source phase with reference anchor/onset/spacing',
      referenceRandomFactor:1,originalSpacingClockRecovered:false};
  });
  }
  prune(timeMs){if(!Number.isFinite(timeMs))return;
    for(const [key,value]of this.spacing)if(timeMs-value.timeMs>=this.config.spacingResetSeconds*1000)this.spacing.delete(key);}
}

export function damageGlyphBounds(source,glyph,ink) {
  const b=source.textField.bounds,m=source.childMatrix,ratio=glyph.rasterScale;
  const x=(b[0]+b[2])/2-(glyph.textWidth/2+glyph.padding)/ratio,y=b[1]-glyph.padding/ratio;
  const bounds=[x+ink[0]/ratio,y+ink[1]/ratio,x+ink[2]/ratio,y+ink[3]/ratio];
  const points=[[bounds[0],bounds[1]],[bounds[2],bounds[1]],[bounds[0],bounds[3]],[bounds[2],bounds[3]]]
    .map(([x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]]);
  return [Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];
}
