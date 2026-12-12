// Native 70.757 recorded Spray FX callers. No renderer, I/O or source mutation.
const f=Math.fround;
const colorUnit=new Float32Array(new Uint32Array([0x3b808081]).buffer)[0];
function validate(x){
  if(x?.ownTeam!==1||x?.ownPlayerIndex!==-1||![x.parentVisible,x.sourceAvailable].every(v=>typeof v==='boolean')||
      ![x.playerIndex,x.teamIndex,x.sprayIndex].every(Number.isInteger)||!Array.isArray(x.position)||x.position.length!==3||!x.position.every(Number.isInteger)||
      !x.source||typeof x.source.UseShineVFX!=='string'||!['EffectColorR','EffectColorG','EffectColorB'].every(k=>/^\d+$/.test(x.source[k])&&+x.source[k]<=255))
    throw Error('Explicit bound SprayData/current spectator context required');
}
function request(x,name){return {effectName:name,logicPosition:[...x.position],enemy:x.teamIndex!==1,ownPlayer:false,parentIsItemView:true,forceFollowParent:false,initialAngleDegrees:0};}
export function nativeSprayDeployFx(x){
  validate(x);
  if(!Number.isInteger(x.stateB4)||x.stateB4<0||x.stateB4>3||typeof x.previousDeployLatch!=='boolean')throw Error('Explicit native B4/latch required');
  const entered=x.stateB4===1&&!x.previousDeployLatch,selected=entered&&x.sourceAvailable,emitted=selected&&x.parentVisible;
  return {factoryRequests:emitted?[request(x,'spray_2x2_deploy')]:[],deployLatchAfter:x.previousDeployLatch||entered,
    zeroDeltaPreparationUpdates:emitted?[0]:[],rootLoopAfter:emitted?false:null,
    colorOverride:emitted?['EffectColorR','EffectColorG','EffectColorB'].map(k=>f(f(+x.source[k])*colorUnit)):null,
    sounds:selected?[{soundName:'Spray_Activate',nativeW2:0xffffffff,nativeW3:0xffffffff,nativeS0:1,nativeS1:0,nativeS2:1}]:[]};
}
export function nativeSprayPremiumFx(x){
  validate(x);
  if(!x.sourceAvailable||!Number.isInteger(x.effectHandle)||x.effectHandle<0)throw Error('Resolved source and explicit retained factory handle required');
  const emitted=x.parentVisible&&x.source.UseShineVFX.toLowerCase()==='true';
  return {factoryRequests:emitted?[request(x,'spray_sparkle_premium')]:[],retainedHandle:emitted?x.effectHandle:-1,loopSetterCalls:[],sourceLoop:false,sounds:[]};
}
export function nativeSprayOwnerStop({handle,previousRootLoop,previousInnerLoop,previousForcedDuration}){
  if(!Number.isInteger(handle)||handle< -1||![previousRootLoop,previousInnerLoop].every(v=>typeof v==='boolean')||!Number.isFinite(previousForcedDuration))
    throw Error('Explicit retained handle and current emitter stop state required');
  const active=handle!==-1;
  return {inputHandle:handle,stopCalls:active?[{managerFunction:'0x84ae30',handle}]:[],rootLoopAfter:active?false:previousRootLoop,
    innerLoopAfter:active?false:previousInnerLoop,innerForcedDurationAfter:active?f(.001):previousForcedDuration};
}

// Bind original packet timestamps by tick. Seeking never fabricates a new edge.
export function bindRecordedSprayFxEvents(timeline,plan){
  const binding=plan?.recordingBinding,frames=timeline?.frames;
  if(!binding||!Array.isArray(frames)||!frames.length)throw Error('Complete source-bound recorded timeline required');
  const sourceSha=timeline.source?.recordingSha256,decodedSha=timeline.source?.sourceFiles?.find(row=>row.role==='decoded')?.sha256;
  if(sourceSha!==binding.sourceSha256||decodedSha!==binding.decodedSha256||timeline.mapId!==binding.mapId||timeline.gameMode!==binding.gameMode||frames[0].tick!==binding.tickStart||frames.at(-1).tick!==binding.tickEnd)
    return {status:'recording-not-bound',events:[],sounds:[]};
  const byTick=new Map(frames.map(frame=>[frame.tick,frame]));
  const events=plan.events.map(row=>{
    const frame=byTick.get(row.tick),end=row.stopTick==null?null:byTick.get(row.stopTick);
    if(!frame||!Number.isFinite(frame.timeMs)||(row.stopTick!=null&&!end))throw Error('Missing source Spray FX time endpoint');
    const object=frame.objects?.find(value=>value.objectId===row.objectId&&value.resourceId===18000098);
    if(!object||['x','y','z'].some((key,index)=>object.position?.[key]!==row.logicPosition[index]))throw Error('Spray FX source object/position differs');
    return {...structuredClone(row),startTimeMs:frame.timeMs,stopEmittingTimeMs:end?.timeMs??null,removalTimeMs:end?.timeMs??null,
      recordingEndTimeMs:frames.at(-1).timeMs,observations:[{tick:row.tick,timeMs:frame.timeMs,position:{x:row.logicPosition[0],y:row.logicPosition[1],z:row.logicPosition[2]}}]};
  });
  const sounds=plan.sounds.map(row=>({...structuredClone(row),startTimeMs:byTick.get(row.tick).timeMs}));
  return {status:'ready',events,sounds};
}
