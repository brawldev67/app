// Fresh, ordinary upward damage seeds. Source events, render history, the
// HealthBar clip's local Y and the shared UI RNG state must be supplied.
import {nativeDamageAnchorFromNdc} from './battle-native-damage-phase.mjs';

const f=Math.fround,fm=(a,b,c)=>f(a*b+c);
const finite=(v,name)=>{if(!Number.isFinite(v)||!Number.isFinite(f(v)))throw new TypeError(`Explicit ${name} required`);return f(v);};
const integer=(v,name,min=-0x80000000,max=0x7fffffff)=>{if(!Number.isInteger(v)||v<min||v>max)throw new TypeError(`Explicit ${name} required`);return v;};
const vector=(v,n,name)=>{if(!Array.isArray(v)||v.length!==n)throw new TypeError(`Explicit ${name} required`);return v.map(x=>finite(x,name));};

// These are compiled defaults from 70.757, not observed server/global overrides.
// A caller chooses this profile explicitly; none of the functions default to it.
export const COMPILED_NATIVE_DAMAGE_SEED_CONFIG=Object.freeze({
  amountMinimum:500,amountMaximum:5000,easeOutQuadratic:true,
  sizeMinimum:f(.8),sizeMaximum:f(1.3),lifetimeMinimum:f(.8),lifetimeMaximum:1,
  distanceMinimum:f(.5),distanceMaximum:f(.65),distanceRandomFraction:f(.3),
  gravityDropMinimum:f(12.544),gravityDropMaximum:f(19.6),upwardDistance:20,
  healthBarFactor:f(.75),upwardOffsetY:-45,spacing:15,spacingResetSeconds:f(.5),
  provenance:'compiled-defaults',runtimeOverridesObserved:false,
  librarySha256:'341f52e5b6b3ef7647a527477c56403e356469bbb167c9198355c92a740affaf'
});

/** Source column -> Data+2b8 -> root creation. Game+8d4 is a different
 * field from battle mode variation. Constructor setPositionRounded floors Y. */
export function nativeDamageInitialHealthRootY(input){
  let y=f(integer(input.sourceHealthBarOffsetY,'CharacterData.HealthBarOffsetY'));
  const state=integer(input.gameState8d4,'Game+8d4 state'),mode=integer(input.modeVariation,'mode variation'),team=integer(input.actorTeam,'actor team');
  if(state===3)y=f(y-finite(input.state3Offset248,'state 3 view+248 offset'));
  if(state===4)y=f(y-finite(input.state4Offset250,'state 4 view+250 offset'));
  if(mode===7&&team===1)y=f(y-20);
  return{baseBeforeRounding:y,healthRootY:Math.floor(y)};
}

/** 875a54, with model and clip present. Data+341 is SecondaryPet, not Hero.
 * Component 101 is read only for types 3/4/23 or secondary/external pets;
 * on those paths unknown is not zero. baseY is cached constructor clip Y. */
export function nativeDamageHealthRootY({baseY,currentScale1f0,baselineScale1f4,characterType,secondaryPet,externalPet,uniqueProperty,component101}){
  const y=finite(baseY,'cached health root Y'),type=integer(characterType,'native character type'),unique=integer(uniqueProperty,'native unique property');
  if(typeof secondaryPet!=='boolean'||typeof externalPet!=='boolean')throw new TypeError('Explicit source pet flags required');
  const componentEligible=[3,4,23].includes(type)||secondaryPet||externalPet;
  const modifier=componentEligible?integer(component101,'resolved component 101'):0;
  if(modifier!==0)return f(y*fm(f(modifier),f(.01),1));
  const current=finite(currentScale1f0,'current model scale'),baseline=finite(baselineScale1f4,'baseline model scale');
  if(!(baseline>0))throw new RangeError('Positive model baseline scale required');
  return fm(f(1-f(current/baseline)),secondaryPet?10:unique===5?0:90,y);
}

/** 6b36cc: one draw from global150a6f0. This is shared client UI state, not
 * a per-actor seed or a seed encoded in the damage event. */
export function nativeDamageRandomStep({state,minimum,maximum}){
  integer(state,'shared UI random state',0,0xffffffff);
  const lo=finite(minimum,'random lower bound'),hi=finite(maximum,'random upper bound');
  if(hi<lo)throw new RangeError('Ordered random bounds required');
  const stateAfter=(Math.imul(state,0x015a4e35)+1)>>>0,sample15=(stateAfter>>>16)&0x7fff;
  const value=fm(f(f(hi-lo)*f(1/32767)),sample15,lo);
  return{stateAfter,sample15,value};
}

/** Runs before event handling each native health UI update. New construction
 * increments the counter and resets the timer; accepted merges do neither. */
export function nativeDamageSpacingStep({counter,secondsRemaining,deltaSeconds}){
  integer(counter,'spacing counter',0);
  const old=finite(secondsRemaining,'spacing timer'),dt=finite(deltaSeconds,'UI delta');
  if(dt<0)throw new RangeError('Nonnegative UI delta required');
  const seconds=f(old-dt);
  return{counter:seconds>0?counter:0,secondsRemaining:seconds};
}

/** 8832c8..883540 numeric consumer. healthRootY is the current root clip's
 * local Y (view+310 -> +a8 -> clip+24), never its projected screen Y.
 * This function does not synthesize or infer an event. */
export function nativeUpwardDamageSeed(input,config){
  const amount=integer(input.amount,'positive native damage amount',1),y=finite(input.healthRootY,'current HealthBar root local Y'),
    counter=integer(input.spacingCounter,'spacing counter',0,0x7ffffffe),state=integer(input.randomState,'shared UI random state',0,0xffffffff);
  if(!config||typeof config.easeOutQuadratic!=='boolean')throw new TypeError('Explicit damage configuration required');
  const v=name=>finite(config[name],`damage configuration ${name}`),lo=integer(config.amountMinimum,'damage minimum'),hi=integer(config.amountMaximum,'damage maximum');
  if(hi<=lo)throw new RangeError('Distinct damage range required');
  const linear=f(f(Math.max(0,Math.min(amount,hi)-lo))/f(hi-lo)),q=f(1-linear),n=config.easeOutQuadratic?f(1-q*q):linear;
  const lerp=(a,b)=>fm(f(v(b)-v(a)),n,v(a));
  const spacingIndex=counter%5,step=v('spacing');
  let x=0,startY=f(v('upwardOffsetY')+Math.trunc(f(v('healthBarFactor')*y)));
  if(spacingIndex===1||spacingIndex===2)x=step;
  if(spacingIndex===3||spacingIndex===4)x=f(-step);
  if(spacingIndex===1||spacingIndex===4)startY=f(startY-step);
  if(spacingIndex===2||spacingIndex===3)startY=f(startY+step);
  const fraction=v('distanceRandomFraction'),random=fraction>0?nativeDamageRandomStep({state,minimum:f(1-fraction),maximum:f(1+fraction)}):{stateAfter:state,sample15:null,value:1};
  const distance=f(lerp('distanceMinimum','distanceMaximum')*random.value);
  return{spacingIndex,startOffset:[x,startY],endOffset:[x,f(startY-v('upwardDistance')*distance)],
    baseScale:lerp('sizeMinimum','sizeMaximum'),lifetimeSeconds:lerp('lifetimeMinimum','lifetimeMaximum'),
    gravityDrop:lerp('gravityDropMinimum','gravityDropMaximum'),spacingCounterAfter:counter+1,spacingTimerAfter:v('spacingResetSeconds'),
    randomStateAfter:random.stateAfter,randomSample15:random.sample15,randomFactor:random.value};
}

/** Safe entry point for an existing source event. A reference RNG/cadence must
 * be named; omitting the provenance is not treated as original runtime data. */
export function nativeFreshNormalDamageSeed(input,config){
  const event=input?.event,unknown=reason=>({known:false,reason,seed:null});
  if(!event)return unknown('no-source-event');
  if(!['raw.entries_288','damageNumberEvents'].includes(event.source))return unknown('unbound-event-source');
  if(event.critical!==false||event.healing!==false||event.immune!==false||event.angle!==-1||event.amount<=0||event.signedNativeValue!==-event.amount)return unknown('outside-fresh-normal-upward-scope');
  if(input.fresh!==true)return unknown('explicit-fresh-construction-required');
  if(!['captured-native','reference-native-lcg'].includes(input.randomStateSource))return unknown('explicit-random-state-provenance-required');
  if(!['captured-native','reference-ui-cadence'].includes(input.spacingStateSource))return unknown('explicit-spacing-history-provenance-required');
  if(!Number.isFinite(input.healthRootY))return unknown('current-health-root-local-Y-required');
  if(!Number.isInteger(input.spacingCounter)||!Number.isInteger(input.randomState))return unknown('explicit-spacing-counter-and-random-state-required');
  return{known:true,seed:{amount:event.amount,merged:false,...nativeUpwardDamageSeed({...input,amount:event.amount},config)},
    sourceEventId:event.id,randomStateSource:input.randomStateSource,spacingStateSource:input.spacingStateSource,
    originalRandomStateRecovered:input.randomStateSource==='captured-native',originalRenderCadenceRecovered:input.spacingStateSource==='captured-native',
    configurationProvenance:config.provenance??'explicit-unlabelled',runtimeOverridesObserved:config.runtimeOverridesObserved===true};
}

/** Main sprite producer and damage-owner getters. Preserve float32 /300 then
 * *300/truncate; do not substitute the world health packet's Z*0.6 height. */
export function nativeDamageOwnerCoordinates({logicPosition,viewOffsetXY,viewOffsetZ}){
  if(!Array.isArray(logicPosition)||logicPosition.length!==3||!Array.isArray(viewOffsetXY)||viewOffsetXY.length!==2)throw new TypeError('Explicit logic XYZ and view XY offsets required');
  const raw=logicPosition.map(v=>integer(v,'logic coordinate')),xy=viewOffsetXY.map(v=>integer(v,'view XY offset')),
    z=integer(Math.trunc(finite(viewOffsetZ,'view Z offset')),'truncated view Z offset');
  const combined=[(raw[0]+xy[0])|0,(raw[1]+xy[1])|0,(raw[2]+z)|0];
  const ownerTilePosition=combined.map(v=>f(f(v)*f(1/300)));
  const projectionLogicPosition=ownerTilePosition.map(v=>integer(Math.trunc(f(v*300)),'projection coordinate'));
  return{ownerTilePosition,projectionLogicPosition};
}

/** Game+808 is column-major and takes (logicX,-logicY,logicZ,1). A Three.js
 * camera matrix is not interchangeable without the explicit world-basis and
 * logic-unit conversion. Only the already-recovered positive-W path is staged. */
export function nativeDamageProjectAnchor(input){
  if(!Array.isArray(input.projectionLogicPosition)||input.projectionLogicPosition.length!==3)throw new TypeError('Explicit integer projection XYZ required');
  const pos=input.projectionLogicPosition.map(v=>f(integer(v,'integer native projection coordinate'))),m=vector(input.clipMatrix,16,'Game+808 clip matrix'),p=[pos[0],f(-pos[1]),pos[2],1];
  const clip=[0,1,2,3].map(i=>fm(m[i+12],p[3],fm(m[i+8],p[2],fm(m[i+4],p[1],f(m[i]*p[0])))));
  if(!(clip[3]>0))return{known:false,anchor:null,reason:'nonpositive-clip-W-branch-not-staged',clip};
  const ndc=[f(clip[0]/clip[3]),f(clip[1]/clip[3])];
  return{...nativeDamageAnchorFromNdc({...input,ndc,clipW:clip[3]}),clip,ndc};
}
