// Current ground RollType=rotate kernel (c07738,c07b38..c07d24).
// The caller supplies reference history/cadence; this is not recorded rotation.
const f=Math.fround,fm=(a,b,c)=>f(a*b+c),bits=n=>new Float32Array(new Uint32Array([n]).buffer)[0];
const multiply=(a,b)=>{
  const [x,y,z,w]=a,[u,v,t,s]=b;
  const a7=fm(x,s,f(u*w)),a16=fm(y,s,-f(t*x)),a17=fm(t,w,-f(y*u)),a18=fm(z,t,f(x*u));
  return[fm(-v,z,fm(t,y,a7)),fm(v,w,fm(z,u,a16)),fm(v,x,fm(z,s,a17)),fm(s,w,-fm(v,y,a18))];
};
export function nativeGroundBallRollStep({previousPosition,position,deltaSeconds,characterScale,quaternion,angularVelocity}){
  const dt=f(deltaSeconds),scale=f(characterScale);
  if(!(dt>0&&scale>0)||![...previousPosition,...position,...quaternion,...angularVelocity].every(Number.isFinite))throw new Error('Explicit finite Ball roll state required');
  const inverse=f(1/dt),vx=f(f(f(position[0])-f(previousPosition[0]))*inverse),vy=f(f(f(position[1])-f(previousPosition[1]))*inverse),
    speedSquared=fm(vy,vy,f(vx*vx)),speed=f(Math.sqrt(speedSquared)),epsilon=bits(0x2edbe6fe),inv=speedSquared>epsilon?f(1/speed):0;
  const target=f(f(speed*bits(0x3f2a7efa))/scale),unit=[f(vy*inv),f(vx*inv),0];
  const next=unit.map((v,i)=>f(fm(target,v,f(angularVelocity[i]))*.5));
  return integrateRoll(next,quaternion,dt);
}
function integrateRoll(next,quaternion,dt){
  const epsilon=bits(0x2edbe6fe);
  if(!(f(fm(next[0],next[0],f(next[1]*next[1]))+f(next[2]*next[2]))>0))return{quaternion:quaternion.map(f),angularVelocity:next};
  const lengthSquared=fm(next[2],next[2],f(f(next[0]*next[0])+f(next[1]*next[1]))),length=lengthSquared>epsilon?f(Math.sqrt(lengthSquared)):0;
  const axis=length>0?next.map(v=>f(v*f(1/length))):next;
  const half=f(f(length*dt)*bits(0x3c0efa35)),sin=f(Math.sin(half)),delta=[...axis.map(v=>f(v*sin)),f(Math.cos(half))],q=multiply(delta,quaternion.map(f));
  const norm=f(Math.sqrt(fm(q[3],q[3],fm(q[2],q[2],fm(q[1],q[1],f(q[0]*q[0])))))),normalizer=f(1/norm);
  return{quaternion:q.map(v=>f(v*normalizer)),angularVelocity:next};
}

// c07afc..c07d64. LaserBall has RollType=rotate, CarryRoll and ShouldRoll,
// with ThrowOnTouch disabled. Airborne frames retain angular velocity while
// continuing to integrate orientation. A kick seeds 90 degrees per second.
export function nativeLaserBallRollStep(input){
  const {previousPosition:p,position:q,previousState,state,angularVelocity,quaternion,verticalVelocity}=input;
  const dt=f(input.deltaSeconds),inv=f(1/dt),vx=f(f(q[0]-p[0])*inv),vy=f(f(q[1]-p[1])*inv),vz=f(f(q[2]-p[2])*inv);
  let result,phase,lastVz=verticalVelocity;
  if(previousState===0&&state!==0){
    const speed2=fm(vy,vy,f(vx*vx)),scale=speed2>bits(0x2edbe6fe)?f(1/f(Math.sqrt(speed2))):0;
    result=integrateRoll([f(f(vy*scale)*90),f(f(vx*scale)*90),0],quaternion,dt);phase='kick';lastVz=-1;
  }else if(q[2]===0||(verticalVelocity<0&&vz>0)){
    result=nativeGroundBallRollStep(input);phase=q[2]===0?'ground':'bounce';
  }else{result=integrateRoll(angularVelocity,quaternion,dt);phase='air';}
  return {...result,verticalVelocity:vz!==0?vz:lastVz,phase};
}

// Native empty-skin-palette Carryable has no character Rx(+90) callback.
// Convert its native XYZ basis to viewer (X,Z,-Y) exactly once at the root.
export function nativeBallViewerQuaternion(q){
  return multiply([f(-Math.SQRT1_2),0,0,f(Math.SQRT1_2)],q.map(f));
}
