// Current ordinary upward popup phase. All onset, seed, camera and text-metric
// inputs are explicit; this module cannot create an event from an HP difference.
const f=Math.fround, fm=(a,b,c)=>f(a*b+c), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const finite=(x,name)=>{if(!Number.isFinite(x))throw new TypeError(`Explicit ${name} required`);return f(x);};
const vector=(v,n,name)=>{if(!Array.isArray(v)||v.length!==n||!v.every(Number.isFinite))throw new TypeError(`Explicit ${name} required`);return v.map(f);};
const amount=(v,name)=>{if(!Number.isInteger(v)||v<0||v>0x7fffffff)throw new TypeError(`Native ${name} required`);return v;};
const clampOrMiddle=(value,low,high)=>low>high?f(f(low+high)*.5):clamp(value,low,high);

/** Fresh ctor sets all amount fields to the target and count-up to its duration. */
export function nativeDamageFreshCountUp(targetAmount,countUpSeconds){
  amount(targetAmount,'target amount');const duration=finite(countUpSeconds,'count-up duration');
  if(!(duration>0))throw new RangeError('Positive count-up duration required');
  return{fromAmount:targetAmount,targetAmount,elapsedSeconds:duration};
}

/** Invoke only after native grouping accepted a merge; previous is the displayed
 * value. This resets count-up, not the separate lifetime/movement/pop clocks. */
export function nativeDamageMergedCountUp(previousDisplayedAmount,targetAmount){
  amount(previousDisplayedAmount,'previous displayed amount');amount(targetAmount,'target amount');
  return{fromAmount:previousDisplayedAmount,targetAmount,elapsedSeconds:0};
}

export function nativeDamageCountUpStep(state,deltaSeconds,countUpSeconds){
  amount(state.fromAmount,'count-up origin');amount(state.targetAmount,'target amount');
  const duration=finite(countUpSeconds,'count-up duration'),dt=finite(deltaSeconds,'delta seconds'),old=finite(state.elapsedSeconds,'count-up elapsed');
  if(!(duration>0)||dt<0||old<0)throw new RangeError('Invalid count-up clock');
  const elapsedSeconds=Math.min(duration,f(old+dt)),q=f(1-f(elapsedSeconds/duration)),ease=f(1-q*q);
  const displayedAmount=elapsedSeconds>=duration?state.targetAmount:Math.trunc(state.fromAmount+(state.targetAmount-state.fromAmount)*ease);
  return{...state,elapsedSeconds,displayedAmount};
}

/** 84c548 ->84cc70 fresh normal path, with native post-layout text bounds.
 * Transform uses pre-step age; finished is tested after adding this step's dt. */
export function nativeUpwardDamagePhase(input,config){
  if(config?.normalPopEnabled!==false)throw new TypeError('This native path requires normal pop disabled');
  const age=finite(input.ageSeconds,'render age'),dt=finite(input.deltaSeconds,'render delta'),life=finite(input.lifetimeSeconds,'lifetime'),base=finite(input.baseScale,'base scale'),
    drop=finite(input.gravityDrop,'gravity drop'),anchor=vector(input.anchor,2,'projected App-stage anchor'),start=vector(input.startOffset,2,'start offset'),end=vector(input.endOffset,2,'end offset'),
    viewport=vector(input.viewport,4,'App-stage viewport'),bounds=vector(input.textBounds,4,'post-layout text bounds'),
    initial=finite(config.initialScale,'initial scale'),spawn=finite(config.spawnScaleSeconds,'spawn duration'),fade=finite(config.fadeSeconds,'fade duration'),
    power=finite(config.movementEaseExponent,'movement exponent'),gravityStart=finite(config.gravityStartFraction,'gravity start fraction'),padding=finite(config.viewportPadding,'viewport padding');
  if(age<0||dt<0||!(life>0&&base>0&&spawn>0&&fade>0)||gravityStart<0||gravityStart>=1||viewport[2]<=viewport[0]||viewport[3]<=viewport[1])throw new RangeError('Invalid explicit damage phase');
  // A grouped popup keeps its spawn clock and movement progress across merges;
  // fresh popups leave both inputs unset (spawn age = age, movement start 0).
  const spawnAge=input.spawnAgeSeconds===undefined?age:finite(input.spawnAgeSeconds,'spawn age');
  const movementStart=input.movementStart===undefined?0:clamp(finite(input.movementStart,'movement start'),0,1);
  const x=clamp(f(spawnAge/spawn),0,1),spawnFactor=fm(f(x*f(initial-1)),f(x-2),initial),scale=f(base*spawnFactor);
  const eased=f(1-f(Math.pow(f(1-clamp(f(age/life),0,1)),power)));
  const movement=movementStart?fm(f(1-movementStart),eased,movementStart):eased;
  const offsets=start.map((v,i)=>fm(f(end[i]-v),movement,v));
  const gravityDuration=f(f(1-gravityStart)*life),gravityAge=f(age-f(life*gravityStart)),gravityFraction=clamp(f(gravityAge/gravityDuration),0,1);
  const gravity=f(f(gravityFraction*gravityFraction)*drop);
  const position=[f(anchor[0]+offsets[0]),f(f(anchor[1]+offsets[1])+gravity)];
  for(let axis=0;axis<2;axis++){
    const leading=f(viewport[axis]+padding),maximum=viewport[axis+2],initialPosition=f(anchor[axis]+start[axis]);
    const baseLow=f(leading-bounds[axis]*base),baseHigh=f(maximum-fm(bounds[axis+2],base,padding));
    const anchorCorrection=f(clampOrMiddle(initialPosition,baseLow,baseHigh)-initialPosition);
    const low=f(leading-bounds[axis]*scale),high=f(maximum-fm(bounds[axis+2],scale,padding));
    position[axis]=clampOrMiddle(f(position[axis]+anchorCorrection),low,high);
  }
  const alpha=clamp(f(f(life-age)/fade),0,1),alphaByte=Math.trunc(f(alpha*255)),ageAfter=f(age+dt);
  return{finished:ageAfter>life,ageAfter,matrix:[scale,0,0,scale,...position],alphaByte,clipVisible:true,displayedAmount:amount(input.amount,'event amount')};
}

export function nativeDamageAppParentMatrix(stagePointSize,margins){
  const point=finite(stagePointSize,'App Stage point size'),[left,top]=vector(margins,2,'App Stage margins');
  if(!(point>0))throw new RangeError('Positive App Stage point size required');
  return[point,0,0,point,left,top];
}

/** c44b38..c44b90 after the ordinary positive-W projection branch.
 * logicalSize is Stage+2bc/2c0; margins are physical Stage+4c/+54 values. */
export function nativeDamageAnchorFromNdc({ndc,clipW,stagePointSize,logicalSize,margins}){
  const point=finite(stagePointSize,'App Stage point size'),w=finite(clipW,'projected clip W'),xy=vector(ndc,2,'NDC anchor'),
    size=vector(logicalSize,2,'App Stage logical size'),safe=vector(margins,2,'App Stage margins');
  if(!(point>0)||size.some(v=>v<=0))throw new RangeError('Positive App Stage dimensions required');
  if(w<=0)return{known:false,anchor:null,reason:'nonpositive-clip-W-branch-not-staged'};
  const inverse=f(1/point),nx=fm(xy[0],.5,.5),ny=f(.5-xy[1]*.5);
  return{known:true,anchor:[f(nx*size[0]-f(safe[0]*inverse)),f(ny*size[1]-f(safe[1]*inverse))]};
}

/** A guarded UI contract for an existing semantic event; no camera-team fallback. */
export function nativeNormalDamagePresentation({event,phase,source,viewTeamIndex,stagePointSize,stageMargins}){
  const unknown=reason=>({known:false,text:null,reason});
  if(!event)return unknown('no-source-event');
  if(!['raw.entries_288','damageNumberEvents'].includes(event.source))return unknown('unbound-event-source');
  if(event.critical!==false||event.healing!==false||event.immune!==false||event.angle!==-1||!(event.amount>0))return unknown('outside-fresh-normal-upward-scope');
  if(!Number.isInteger(viewTeamIndex)||viewTeamIndex<0||!Number.isInteger(event.teamIndex)||event.teamIndex<0)return unknown('explicit-observer-team-required');
  if(source?.format!=='bsinfo-native-damage-ui-source')return unknown('bound-source-graph-required');
  if(!phase||phase.merged!==false||phase.amount!==event.amount)return unknown('explicit-fresh-popup-state-required');
  const state=nativeUpwardDamagePhase(phase,source.phaseDefaults),parentMatrix=nativeDamageAppParentMatrix(stagePointSize,stageMargins);
  return{known:true,text:String(state.displayedAmount),...state,visible:state.clipVisible&&!state.finished&&state.alphaByte>0,
    parentMatrix,sourceTextField:source.textField,childMatrix:source.childMatrix,rasterScale:f(stagePointSize),
    color:event.teamIndex===viewTeamIndex?source.colors.friendlyDamage:source.colors.damage,
    pixelSnap:false,sourceEventId:event.id,originalOnsetRecovered:false,originalRenderCadenceRecovered:false,
    originalRandomSeedRecovered:false,mergeGeometryRefreshSupported:false};
}
