import {nativeNewCharacterOrientationState,nativeCharacterViewAngleStep,nativeCharacterModelAngleStep} from './scene-character-orientation.mjs';

// Follow Parent Angle reads 180 - CharacterModel[0x1e4] at 8835dc. The rolling quaternion is separate.
export function carryableParentAngle(object,frame,entry){
  if(object.renderState?.characterType!==17)return null;
  if(object.resourceId===16000128||object.resourceId===16000238){
    // The static LaserBall rows omit the two direction tags. Their constructed actor angles 90/90
    // become 180/180 in CharacterView, then zero in the model's body-angle slot.
    return (object.moveAngle==null||object.moveAngle===90)&&(object.attackAngle==null||object.attackAngle===90)?180:null;
  }
  if(object.resourceId!==16000383)return null;
  // ChargePuck has source Speed=1, no weapon and no ultimate skill. Omitted direction values
  // retain the previously decoded actor slots. The first sampled frame uses the native snap flags.
  const previous=entry.facing??nativeNewCharacterOrientationState();
  const moveAngle=object.moveAngle??previous.actorMoveAttackAngles[0],attackAngle=object.attackAngle??previous.actorMoveAttackAngles[1];
  if(![moveAngle,attackAngle].every(a=>Number.isInteger(a)&&a>=0&&a<360))return null;
  const dt=previous.timeMs===undefined?0:Math.max(0,(frame.timeMs-previous.timeMs)/1000),steps=Math.max(1,Math.ceil(dt*60));
  const charging=object.renderState.flag_240===true;
  let view=previous.view,model=previous.model;
  for(let i=0;i<steps;i++){
    view=nativeCharacterViewAngleStep({speed:1,deltaSeconds:dt/steps,moveAngle,attackAngle,charging,activeAttackFacing:null,
      previous:view,snapMove:view.snapMove,snapAttack:view.snapAttack,heldTarget:view.heldTarget});
    model=nativeCharacterModelAngleStep({speed:1,previous:model,viewMove:view.move,viewAttack:view.attack,charging,
      activeAttackFacing:null,renderAttackFlag:false,gamePresent:true,idleHeadTarget:0,animationAimBlend:null});
  }
  entry.facing={timeMs:frame.timeMs,actorMoveAttackAngles:[moveAngle,attackAngle],view,model};
  return Math.fround(180-model[0]);
}
