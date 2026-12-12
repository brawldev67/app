import {ballCarryableReference as source} from './ball-ui/ball-carryable-reference.mjs';
import {nativeBallViewerQuaternion,nativeLaserBallRollStep} from './scene-ball-roll.mjs';

const rows=new Map(source.records.map(row=>[row[0],row]));
// Bind by the original packet-ready receive identity as well as tick/object ID.
// No nearest-player inference or mutation of normalized object/frame values.
export function ballCarryablePresentation(frame,object){
  const unknown=reason=>({known:false,reason,held:null,originalQuaternionRecovered:false});
  if(frame?.preview===true||object?.kind!=='ball'||object.resourceId!==source.resourceId)return unknown('outside-source-ball-recording');
  const live=frame.ballPresentation;
  if(live?.objectId===object.objectId&&live.sourceTick===frame.tick){
    const span=live.following,fraction=frame.presentationMotion?.fraction;
    if(span&&frame.presentationMotion?.nextTick===span.tick&&fraction>0&&fraction<1){
      const position=fraction*(span.poses.length-1),index=Math.floor(position),from=span.poses[index],to=span.poses[index+1];
      let dot=from.reduce((sum,v,i)=>sum+v*to[i],0);const sign=dot<0?-1:1;dot=Math.min(1,Math.abs(dot));
      const t=position-index,theta=Math.acos(dot),den=Math.sin(theta);
      const a=den<1e-6?1-t:Math.sin((1-t)*theta)/den,b=den<1e-6?t:Math.sin(t*theta)/den;
      const q=from.map((v,i)=>a*v+sign*b*to[i]),norm=Math.hypot(...q);
      const nativeQuaternion=q.map(v=>v/norm);return{...live,nativeQuaternion,viewerQuaternion:nativeBallViewerQuaternion(nativeQuaternion)};
    }
    return live;
  }
  const row=rows.get(frame.tick),context=frame.source;
  if(!row||row[3]!==object.objectId||context?.format!=='bsrec-v1'||context.elapsedMs!==row[1]||context.receivedAt!==row[2])return unknown('recording-receive-identity-mismatch');
  const carrier=row[7]===null?null:frame.objects.find(o=>o.objectId===row[7]&&o.kind==='character'&&o.playerIndex===row[8]);
  if(row[7]!==null&&!carrier)return unknown('source-carrier-not-in-frame');
  return{known:true,held:row[7]!==null,carrierObjectId:row[7],carrierPlayerIndex:row[8],
    state300:row[4],state304:row[5],flag30c:row[6],nativeQuaternion:row[9],viewerQuaternion:nativeBallViewerQuaternion(row[9]),
    rotationPolicy:row[11],sourceTick:row[0],sourcePosition:row[10],sourceRecordingSha256:source.recordingSha256,
    carrierEvidence:'native fa35f4 Hero.field2d8 == Ball.instanceId',
    originalQuaternionRecovered:false,originalRenderCadenceRecovered:false,referenceCadence:source.reference.cadence,
    nativeWholeFrameParity:false};
}

export class LaserBallMotionHistory {
  append(frame){
    const ball=frame.objects?.find(o=>o.kind==='ball'&&o.resourceId===16000128&&o.carryableType==='LaserBall');
    const wire=ball?.ballState,p=ball?.position,t=frame.source?.elapsedMs;
    if(frame.complete===false||!Number.isFinite(t)||!p||![p.x,p.y,p.z].every(Number.isFinite)||!wire||
        !Number.isInteger(wire.field_300)||!Number.isInteger(wire.field_304)||typeof wire.flag_30c!=='boolean'){
      this.previous=null;return;
    }
    const prev=this.previous,position=[p.x,p.y,p.z],same=prev&&prev.id===ball.objectId&&prev.tick+1===frame.tick&&t>prev.time&&t-prev.time<=150;
    let motion=same?prev.motion:{quaternion:[0,0,0,1],angularVelocity:[0,0,0],verticalVelocity:-1,phase:'observed-start'};
    if(same){
      const seconds=(t-prev.time)/1000,steps=Math.max(1,Math.ceil(seconds*60)),dt=seconds/steps;
      let prior=prev.position,state=prev.state;const poses=[prev.motion.quaternion];
      for(let i=1;i<=steps;i++){
        const next=prev.position.map((v,k)=>Math.round(v+(position[k]-v)*i/steps));
        motion=nativeLaserBallRollStep({...motion,previousPosition:prior,position:next,deltaSeconds:dt,previousState:state,state:wire.field_300,characterScale:Math.fround(179*Math.fround(.01))});prior=next;state=wire.field_300;poses.push(motion.quaternion);
      }
      prev.pose.following={tick:frame.tick,poses};
    }
    frame.ballPresentation={known:true,objectId:ball.objectId,sourceTick:frame.tick,sourcePosition:position,
      held:wire.carrierObjectId===null?false:Number.isSafeInteger(wire.carrierObjectId)?true:null,carrierObjectId:wire.carrierObjectId,carrierPlayerIndex:wire.carrierPlayerIndex,
      state300:wire.field_300,state304:wire.field_304,flag30c:wire.flag_30c,nativeQuaternion:motion.quaternion,viewerQuaternion:nativeBallViewerQuaternion(motion.quaternion),
      rotationPolicy:motion.phase,originalQuaternionRecovered:false,originalRenderCadenceRecovered:false,referenceCadence:'adjacent received positions at up to 1/60 s steps'};
    this.previous={id:ball.objectId,tick:frame.tick,time:t,position,state:wire.field_300,motion,pose:frame.ballPresentation};
  }
}
