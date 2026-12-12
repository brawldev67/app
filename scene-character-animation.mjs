// Current Character-derived animation layer c02ccc, not generic base86ee40.
// Pure kernels: phase, deltas and transition requests must be explicit inputs.
const f=Math.fround;
const numeric=['frame','fps','speed','fadeInSeconds','fadeOutSeconds','autoFadeField28','fadeProgress','fadeRate','fadeFrom','fadeTo','weight'];
function checked(state){
  if(!state||typeof state.looping!=='boolean'||![state.startFrame,state.endFrame].every(v=>Number.isInteger(v)&&v>=0&&v<=65535)||
      !numeric.every(k=>Number.isFinite(state[k])&&Math.abs(state[k])<=1e7))throw Error('Complete bounded animation layer state required');
  return {...state,...Object.fromEntries(numeric.map(k=>[k,f(state[k])]))};
}
export function nativeNewCharacterAnimationLayer(source){
  const row=source?.csv,meta=source?.animation;
  if(!row||!meta||!Number.isInteger(meta.keyframeCount)||meta.keyframeCount<1||meta.keyframeCount>65535||!Number.isFinite(meta.frameRate))
    throw Error('Fingerprint-bound source row and frame metadata required');
  const integer=k=>{const value=Number(row[k]||0);if(!Number.isInteger(value))throw Error('Integer animation source field required');return value;};
  const last=meta.keyframeCount-1,start=integer('StartFrame'),end=integer('EndFrame'),speed=integer('Speed'),fade=integer('FadingTimeMs');
  const startFrame=start<0?0:Math.min(last,start&65535),endFrame=end<0?last:Math.min(last,end&65535);
  return {looping:String(row.Looping).toLowerCase()==='true',startFrame,endFrame,frame:f(startFrame),fps:f(meta.frameRate),
    speed:speed===0?1:f(f(speed)*f(.01)),fadeInSeconds:f(f(fade)*f(.001)),fadeOutSeconds:f(f(fade)*f(.001)),
    autoFadeField28:0,fadeProgress:0,fadeRate:0,fadeFrom:0,fadeTo:0,weight:0};
}
export function nativeCharacterAnimationFade(state,direction,durationSeconds){
  const x=checked(state);if(!['in','out'].includes(direction)||!Number.isFinite(durationSeconds))throw Error('Explicit fade request required');
  let duration=f(durationSeconds);if(duration<0)duration=direction==='in'?x.fadeInSeconds:x.fadeOutSeconds;
  const target=direction==='in'?1:0,distance=direction==='in'?f(1-x.weight):x.weight;
  if(duration>0&&distance>0){x.fadeProgress=0;x.fadeRate=f(1/f(distance*duration));x.fadeFrom=x.weight;x.fadeTo=target;}
  else{x.fadeProgress=1;x.fadeRate=1;x.fadeFrom=target;x.fadeTo=target;x.weight=target;}
  return x;
}
export function nativeCharacterAnimationStep(state,deltaSeconds){
  let x=checked(state);if(!Number.isFinite(deltaSeconds)||deltaSeconds<0||deltaSeconds>60)throw Error('Explicit bounded render delta required');
  const dt=f(deltaSeconds),target=x.fadeTo;
  if(x.fadeProgress<1){
    x.fadeProgress=Math.min(1,f(x.fadeRate*dt+x.fadeProgress));
    x.weight=x.fadeFrom===target?x.fadeFrom:Math.max(0,Math.min(1,f(f(target-x.fadeFrom)*x.fadeProgress+x.fadeFrom)));
  }else x.weight=target;
  x.frame=f(f(x.speed*dt)*x.fps+x.frame);
  if(x.endFrame<=x.startFrame)x.frame=x.startFrame;
  if(x.frame>x.endFrame){
    if(x.looping){
      const limit=f(x.endFrame+1);
      if(x.endFrame>=x.startFrame&&x.frame>limit){
        const difference=f(x.startFrame-limit);let count=0;
        do{x.frame=f(x.frame+difference);if(++count>100000)throw Error('Animation clock exceeds bounded wrap work');}while(x.frame>limit);
      }
    }else{x.frame=x.endFrame;if(target!==0)x=nativeCharacterAnimationFade(x,'out',-1);}
  }else if(x.endFrame<=x.startFrame&&!x.looping&&x.fadeOutSeconds>0){x.frame=x.endFrame;if(target!==0)x=nativeCharacterAnimationFade(x,'out',-1);}
  return x;
}

// c0be24 ordinary main dispatch. Idle1 and recoil16 are not started here;
// recoil has a separate view counter/event path. Walk2 is an independent layer.
export function nativeCharacterAnimationMainTransition(layers,{oldId,newId,elapsedMs,durationMs,speedOverride}){
  if(![1,8,16].includes(oldId)||![1,8,16].includes(newId)||oldId===newId||
      ![elapsedMs,durationMs].every(v=>Number.isInteger(v)&&Math.abs(v)<1e6)||!Number.isFinite(speedOverride))
    throw Error('Scoped changed main IDs and explicit start context required');
  const out=Object.fromEntries(Object.entries(layers).map(([k,v])=>[k,checked(v)]));
  if(!out[oldId]||!out[newId])throw Error('Requested native main layer is unavailable');
  if(oldId===8)out[oldId]=nativeCharacterAnimationFade(out[oldId],'out',-1);
  if(newId===8){
    let x={...out[newId],frame:out[newId].startFrame};x=nativeCharacterAnimationFade(x,'in',-1);
    if(durationMs>0){
      const seconds=f(f(durationMs)*f(.001)),span=(x.endFrame+Number(x.looping)-x.startFrame)&65535;
      x.speed=x.fps>0?f(f(span)/f(x.fps*seconds)):0;
    }else if(f(speedOverride)>0)x.speed=f(speedOverride);
    if(elapsedMs>0)x=nativeCharacterAnimationStep(x,f(f(elapsedMs)*f(.001)));
    out[newId]=x;
  }
  return out;
}

// 87f4c4 reset, then 882c6c integer-ms increment at the end of the view update.
export function nativeCharacterRecoilClockStep({previousElapsedMs,immediateFire,deltaSeconds}){
  if(!Number.isInteger(previousElapsedMs)||previousElapsedMs< -1||previousElapsedMs>1e6||typeof immediateFire!=='boolean'||
      !Number.isFinite(deltaSeconds)||deltaSeconds<0||deltaSeconds>60)throw Error('Explicit previous recoil clock and view update required');
  let elapsed=immediateFire?0:previousElapsedMs,clearSkillReference=immediateFire;
  if(elapsed>=0){elapsed+=Math.trunc(f(f(deltaSeconds)*1000));if(elapsed>=1000){elapsed=-1;clearSkillReference=true;}}
  return {elapsedMs:elapsed,clearSkillReference};
}
export function nativeCharacterRecoilEdge({viewElapsedMs,previousModelElapsedMs,controllerAvailable}){
  if(![viewElapsedMs,previousModelElapsedMs].every(Number.isInteger)||typeof controllerAvailable!=='boolean')throw Error('Explicit recoil consumer history required');
  const eligible=viewElapsedMs>=0&&controllerAvailable;
  return {recoilDue:eligible&&viewElapsedMs<previousModelElapsedMs,modelElapsedAfter:eligible?viewElapsedMs:previousModelElapsedMs};
}
export function nativeCharacterPrimaryRecoilStart(state,{attackLocksAttackAngle,previousAimReference}){
  if(typeof attackLocksAttackAngle!=='boolean'||!Array.isArray(previousAimReference)||previousAimReference.length!==2||!previousAimReference.every(Number.isInteger))
    throw Error('Source AimLock flag and explicit prior reference required');
  let x=checked(state);x={...x,frame:x.startFrame,fadeProgress:1,fadeRate:1,fadeFrom:0,fadeTo:0,weight:0};
  x=nativeCharacterAnimationFade(x,'in',-1);
  return {state:x,modelRecoilHold23c:f(.45),aimReference2d4_2d8:attackLocksAttackAngle?[16,8]:[...previousAimReference],viewSnapRequested:attackLocksAttackAngle};
}

function normalizedQuaternion(q,pairwise){
  let square;
  if(pairwise){const s=q.map(v=>f(v*v));square=f(f(s[0]+s[1])+f(s[2]+s[3]));}
  else{square=f(q[0]*q[0]);for(let i=1;i<4;i++)square=f(q[i]*q[i]+square);}
  if(square<=0)return [0,0,0,1];
  const inverse=f(1/f(Math.sqrt(square)));return q.map(v=>f(v*inverse));
}
// Native682cb0/6829f4/68287c over the current loader's normalized int16 table.
// The end..end+1 loop interval interpolates END→START. It is not a held end pose.
// Quaternion interpolation uses sign-aware nlerp of quantized components.
export function nativeCharacterAnimationSample(source,{trackIndex,frame,startFrame,endFrame}){
  if(!source||!Array.isArray(source.tracks)||!Array.isArray(source.valuesI16)||!Number.isInteger(trackIndex)||trackIndex<0||trackIndex>=source.tracks.length||
      !Number.isFinite(frame)||![startFrame,endFrame,source.keyframeCount,source.strideI16].every(Number.isInteger)||
      startFrame<0||endFrame<startFrame||endFrame>=source.keyframeCount||frame>endFrame+1||source.valuesI16.length<source.keyframeCount*source.strideI16)
    throw Error('Bounded native source track and current clip frame/range required');
  const track=source.tracks[trackIndex],flags=track.flags>>>0,value=f(frame),mask=flags&0x70000;
  if(![track.baseRotationI16,track.baseTranslation,track.baseScale].every(Array.isArray))throw Error('Native source record required');
  if(value<=0||mask===0)return {rotation:normalizedQuaternion(track.baseRotationI16,false),translation:track.baseTranslation.map(f),scale:track.baseScale.map(f),sampleKind:'base'};
  let a,b,t,interpolate=true;
  if(value>endFrame){a=endFrame;b=startFrame;t=f(value-f(endFrame));}
  else if(value>=source.keyframeCount-1){a=source.keyframeCount-1;b=a;t=0;interpolate=false;}
  else{a=Math.trunc(value);b=a+1;t=f(value-f(a));}
  let ai=a*source.strideI16+(flags&65535),bi=b*source.strideI16+(flags&65535);
  const short=index=>{const v=source.valuesI16[index];if(!Number.isInteger(v)||v< -32768||v>32767)throw Error('Native normalized sample index invalid');return v;};
  let rotation;
  if(flags&0x10000){
    const qa=Array.from({length:4},(_,i)=>short(ai+i)),qb=Array.from({length:4},(_,i)=>short(bi+i));ai+=4;bi+=4;
    if(interpolate){
      const products=qa.map((v,i)=>f(v*qb[i])),dot=f(f(products[0]+products[1])+f(products[2]+products[3]));
      rotation=normalizedQuaternion(qa.map((v,i)=>dot<0?f(f(qb[i]+v)*t-v):f(f(qb[i]-v)*t+v)),true);
    }else rotation=normalizedQuaternion(qa,false);
  }else rotation=normalizedQuaternion(track.baseRotationI16,interpolate);
  const translation=track.baseTranslation.map(f),scale=track.baseScale.map(f);
  const component=()=>{const v=short(ai++),w=short(bi++);return interpolate?f(f(w-v)*t+v):v;};
  if(flags&0x20000)for(let i=0;i<3;i++)translation[i]=f(component()*f(track.translationQuantization)+translation[i]);
  if(flags&0x40000){
    scale[0]=f(component()*f(track.scaleQuantization)+scale[0]);
    if(flags&0x80000)for(let i=1;i<3;i++)scale[i]=f(component()*f(track.scaleQuantization)+scale[i]);
    else scale[1]=scale[2]=scale[0];
  }
  return {rotation,translation,scale,sampleKind:interpolate?'interpolated':'key',frameA:a,frameB:b,alpha:t};
}

// Pinned Penny/Rico ordinary branch only. This supplies the stack24/W27 flag
// and main-start parameters, not an original phase or the prior recoil state.
export function nativePennyRicoMainAnimationInputs(x,sourceSkills){
  if(!x||![[16000019,29000848],[16000004,29000026]].some(([id,skin])=>id===x.resourceId&&skin===x.skinId))
    return {supported:false,reason:'outside-source-scope'};
  if(![x.actorState,x.field394,x.field424].every(Number.isInteger)||!Array.isArray(x.skills)||
      ![x.flag240,x.flag241,x.flag2df,x.characterOvercharged].every(v=>typeof v==='boolean'))
    return {supported:false,reason:'missing-explicit-state'};
  if(x.flag240||x.flag241||x.flag2df||x.field394>0||x.field424>0||![0,1,2,3,4].includes(x.actorState))
    return {supported:false,reason:'special-or-overlay'};
  for(const skill of x.skills){
    if(skill===null)continue;
    if(!skill||!Number.isInteger(skill.skillDataId)||!Number.isInteger(skill.field_10)||![skill.flag_21,skill.flag_22,skill.flag_26].every(v=>typeof v==='boolean'))
      return {supported:false,reason:'missing-skill-state'};
    let asset=sourceSkills?.[skill.skillDataId];if(!asset)return {supported:false,reason:'missing-source-skill'};
    if(asset.overchargedVersionId&&(skill.flag_22||x.characterOvercharged)&&([2,3].includes(asset.equipType)||skill.flag_26))asset=sourceSkills[asset.overchargedVersionId];
    if(!asset)return {supported:false,reason:'missing-effective-skill'};
    if((skill.flag_21||skill.field_10>0)&&(![1,2,3].includes(asset.equipType)||asset.defaultSkin||asset.lowHealthSpeedupPercent!==0||asset.castingTime!==0||asset.attackAnimationSpeed!==0))
      return {supported:false,reason:'active-skill-outside-scope'};
  }
  return {supported:true,renderAttackFlag:(x.actorState&~1)===2,elapsedMs:0,durationMs:0,speedOverride:0};
}
