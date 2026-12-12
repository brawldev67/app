// Current native packet/geometry kernels; the caller still chooses a reference camera.
const f=Math.fround;
const vector=(value,length)=>{if(!Array.isArray(value)||value.length!==length||!value.every(Number.isFinite))throw Error('Explicit finite particle vector required');return value.map(f);};
export const PARTICLE_PACKET_POSITION_SCALE=[300,-300,180];
export const PARTICLE_PACKET_ANGLE=180;
export const PARTICLE_GROUND_BASIS=[6.25,0,0,0,-6.25,0];

export function nativeAreaEffectPosition(logicPosition){return vector(logicPosition,3).map(value=>f(value*f(1/300)));}
export function nativeParticleWorldPosition(scaledEffectPosition){return vector(scaledEffectPosition,3).map((value,index)=>f(value*PARTICLE_PACKET_POSITION_SCALE[index]));}
export function nativeParticleCameraBasis(right,up){
  const normalize=(value,scale)=>{
    const v=vector(value,3);let squared=f(v[0]*v[0]);squared=f(squared+v[1]*v[1]);squared=f(squared+v[2]*v[2]);
    const inverse=v.some(component=>component!==0)?f(1/f(Math.sqrt(squared))):1;
    return v.map(value=>f(f(value*inverse)*f(scale)));
  };
  return [...normalize(right,6.25),...normalize(up,-6.25)];
}
export function nativeParticleWorldMatrix({basis,scaledEffectPosition,parentScale,extraScale,fixedXY=false}){
  basis=vector(basis,6);if(![parentScale,extraScale].every(Number.isFinite))throw Error('Explicit native particle basis scales required');
  const a=basis.slice(0,3),b=basis.slice(3),cross=[f(a[1]*b[2]-f(a[2]*b[1])),f(a[2]*b[0]-f(a[0]*b[2])),f(a[0]*b[1]-f(a[1]*b[0]))];
  const scale=f(f(parentScale)*f(extraScale)),position=nativeParticleWorldPosition(scaledEffectPosition);
  // 71c8e0 -> 71c9d0 takes fixed game X/-Y/+Z unit axes when no scale is inherited.
  if(fixedXY)return [scale,0,0,0,0,-scale,0,0,0,0,scale,0,...position,1];
  return [...a.map(value=>f(value*scale)),0,...b.map(value=>f(value*scale)),0,...cross.map(value=>f(value*scale)),0,...position,1];
}
export function nativeParticleLocalMatrix({particleScale,angleDegrees,stretch}){
  stretch=vector(stretch,2);if(![particleScale,angleDegrees].every(Number.isFinite))throw Error('Explicit native particle local scale and angle required');
  const radians=f(f(angleDegrees)*f(Math.PI/180)),co=f(Math.cos(radians)),si=f(Math.sin(radians));
  const sx=f(stretch[0]*f(particleScale)),sy=f(stretch[1]*f(particleScale));
  return [f(co*sx),f(si*sy),f(-sx*si),f(co*sy),0,0];
}
export function nativeCompiledClipMatrices({basis,effectPosition,scale,parentScale,extraScale,angleDegrees}){
  basis=vector(basis,6);scale=vector(scale,2);
  if(![parentScale,extraScale,angleDegrees].every(Number.isFinite))throw Error('Explicit native compiled clip scalar context required');
  const position=nativeParticleWorldPosition(effectPosition);
  const world=[...basis.slice(0,3),0,...basis.slice(3),0,0,0,0,0,...position,1];
  const sx=f(f(f(parentScale)*scale[0])*f(extraScale)),sy=f(f(f(parentScale)*scale[1])*f(extraScale));
  const child=nativeParticleLocalMatrix({particleScale:1,angleDegrees,stretch:[1,1]});
  return {world,local:[f(sx*child[0]),f(sy*child[1]),f(sx*child[2]),f(sy*child[3]),0,0]};
}
export function nativeParticleLoopFrame(age,fps,frames){
  if(!Number.isFinite(age)||age<0||!Number.isFinite(fps)||fps<=0||!Number.isInteger(frames)||frames<=0)throw Error('Explicit native particle clock inputs required');
  return Math.floor(f(f(age)*f(fps)))%frames;
}

export function particleWorldMatrixToViewer(matrix,map,direction){
  if(!['row-down','row-up'].includes(direction)||map.unitsPerTile!==300)throw Error('Explicit recorded map convention required');
  const sign=direction==='row-up'?1:-1,result=[];
  for(let column=0;column<4;column++){
    const at=column*4;result.push(matrix[at]/300,matrix[at+2]/300,sign*matrix[at+1]/300,matrix[at+3]);
  }
  result[12]-=map.width/2;result[14]+=sign*map.height/2;
  return result;
}

export function particleCameraBasisFromViewer(viewMatrix,direction){
  const sign=direction==='row-up'?1:-1,m=viewMatrix;
  return nativeParticleCameraBasis([m[0],sign*m[8],m[4]],[m[1],sign*m[9],m[5]]);
}
