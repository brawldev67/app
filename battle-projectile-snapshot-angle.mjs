import {interpolateAreaAngle as interpolateSnapshotAngle} from './battle-area-parent-angle.mjs';

// 10acec8..10acee4 interpolates the two matched projectile +214 values into
// the displayed object's +218, using the same native function as area rotation.
export function projectileModelAngle(binding,object,frame,previous){
  const wire=object.fxState?.wire,id=object.resourceId;
  if(typeof wire?.flag_1fd!=='boolean')return null;
  let received;
  if(binding.omitted.includes(id)){
    if(wire.field_214!==undefined)return null;
    received=0; // fee9c4 initializes +214 and +218; feed10 skips tag 1ea for this wire skin.
  }else if(binding.transmitted.includes(id)&&Number.isInteger(wire.field_214)&&wire.field_214>=0&&wire.field_214<=511){
    received=wire.field_214;
  }else return null;
  const prior=previous?.modelAngle,matched=prior&&previous.complete&&frame.complete!==false&&
    previous.generation===frame.generation&&previous.tick+1===frame.tick&&frame.timeMs>previous.timeMs;
  if(matched)prior.next={received,timeMs:frame.timeMs};
  const retained=prior&&previous.generation===frame.generation?prior.displayDegrees:0;
  return {received,timeMs:frame.timeMs,displayDegrees:matched?interpolateSnapshotAngle(prior.received,received,1000):retained};
}

export function sampleProjectileModelAngle(angle,timeMs){
  if(!angle.next||timeMs<=angle.timeMs)return angle.displayDegrees;
  const span=angle.next.timeMs-angle.timeMs;
  const fraction=Math.max(0,Math.min(1000,Math.trunc(1000*(timeMs-angle.timeMs)/span)));
  return interpolateSnapshotAngle(angle.received,angle.next.received,fraction);
}
