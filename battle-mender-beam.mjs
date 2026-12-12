import {nativeFullInvisible} from './battle-visibility.mjs';

const f=Math.fround;

// 1e0/1e1 resolves a character's object instance modulo 1,000,000, not its roster slot.
export function menderBeamPlan(resource,projectile,frame,context,hidden,prior){
  const source=resource.nativeMetadata?.branches?.menderTargetedBeam;
  if(!source||resource.visualResourceId!==6001868||frame.complete!==true||frame.preview||hidden)return null;
  const wire=projectile.fxState?.wire,serial=wire?.field_a0;
  if(wire?.hasField_a0!==true||!Number.isInteger(serial)||serial<0||serial>65535||context?.teamPolicy!=='native-non-br')return null;
  const owner=frame.objects.find(o=>o.objectId===1000000+serial&&o.kind==='character');
  if(owner?.resourceId!==16000101||owner.skinOverride?.id!==29001400||owner.renderState?.characterType!==0||!(owner.health>0))return null;
  const s=owner.renderState;
  if(nativeFullInvisible({...owner.statusEffectState,flag240:s.flag_240,field250:s.field_250,field258:s.field_258})!==false)return null;
  const override=context.playerTeamOverrides?.[owner.playerIndex],team=override===-1?owner.teamIndex:override;
  if(!Number.isInteger(team)||!Number.isInteger(context.viewTeam))return null;
  const blue=team===context.viewTeam,paint=source[blue?'blue':'red'];
  const same=prior?.tick===frame.tick-1&&prior.generation===frame.generation&&prior.resourceId===projectile.resourceId&&prior.beam;
  // An existing native handle keeps its parent. A different received parent cannot redirect it.
  if(same&&(same.ownerId!==owner.objectId||same.unresolved))return {ownerId:owner.objectId,unresolved:true};
  return {ownerId:owner.objectId,player:owner.playerIndex,blue,key:paint.key,startTimeMs:same?same.startTimeMs:frame.timeMs};
}

// 85d2d0..85d330 forms the target delta. 85d6c4..85d864 stretches the first
// ground-basis axis to the current SC width, sets the second across it, and centers the packet.
export function menderBeamMatrices(origin,target,width,scale,boneScale){
  if(![...origin,...target,width,boneScale].every(Number.isFinite)||width<=0||boneScale<=0)return null;
  const delta=[f(target[0]-origin[0]),f(origin[1]-target[1]),f(target[2]-origin[2])];
  const [x,y,z]=delta,square=f(z*z+f(f(x*x)+f(y*y))),length=f(Math.sqrt(square));
  if(!(length>0))return null;
  const inverse=f(1/length),span=f(f(f(length*300)*6.25)/f(width*6.25));
  const axis=delta.map(d=>f((square>1e-10?f(d*inverse):d)*span));
  const lateralSquare=f(f(axis[1]*axis[1])+f(axis[0]*axis[0])),norm=lateralSquare>1e-10?f(1/f(Math.sqrt(lateralSquare))):1;
  const across=[f(f(axis[1]*norm)*6.25),f(f(-axis[0]*norm)*6.25),0];
  const mid=[f(origin[0]+f(x*.5)),f(origin[1]+f(-y*.5)),f(origin[2]+f(z*.5))];
  return {world:[...axis,0,...across,0,0,0,0,0,f(mid[0]*300),f(mid[1]*-300),f(mid[2]*180),1],
    local:[f(boneScale*scale[0]),0,0,f(boneScale*scale[1]),0,0]};
}
