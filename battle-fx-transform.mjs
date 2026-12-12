const f=Math.fround;
// 8650e0..865104 applies the scene's vertical factor before placing an SCW rocket.
export const nativeProjectileModelZ = z => f(f(z)*f(.6));
const renderingEnums=new Map([['Use360Frames',1],['UseZFrames',2],['DoNotRotateClip',3],['UseVerticalMirroring',4]]);
export const nativeProjectileRendering=value=>renderingEnums.get(value)??0;

export function nativeProjectileSizePercent({logicScaleStart,logicScaleEnd,progress,wireStart,wireEnd,traitPercent}) {
  if(![logicScaleStart,logicScaleEnd,progress,wireStart,wireEnd,traitPercent].every(Number.isInteger))throw Error('Explicit native projectile size inputs required');
  const start=wireStart>0&&wireEnd>0?wireStart:logicScaleStart||100,end=wireStart>0&&wireEnd>0?wireEnd:logicScaleEnd||100;
  let percent=start===100&&end===100?100:(Math.trunc(Math.imul(start,1000-progress)/1000)+Math.trunc(Math.imul(end,progress)/1000))|0;
  if(traitPercent!==0)percent=Math.trunc(Math.imul(percent,(100+traitPercent)|0)/100);
  return percent;
}

export function nativeNormalProjectileAngle(worldDegrees,table) {
  if(!Number.isInteger(worldDegrees)||worldDegrees<0||worldDegrees>=360||table?.length!==360||!Number.isInteger(table[worldDegrees]))throw Error('Audited integer normal-view angle lookup required');
  return table[worldDegrees];
}

export function nativeProjectileLocalMatrix({skinScalePercent,modifiedSizePercent,rendering,nativeViewAngleDegrees}) {
  if(![skinScalePercent,modifiedSizePercent,rendering,nativeViewAngleDegrees].every(Number.isInteger)||rendering<0||rendering>4)throw Error('Explicit native projectile local transform inputs required');
  const scale=f(f(Math.imul(skinScalePercent,modifiedSizePercent))*f(.0001));
  return {scale,matrix:projectileSpriteMatrix(scale,rendering,nativeViewAngleDegrees)};
}

// Projectile::update calls c44cd4 using the current camera flip. The
// ordinary camera adds 180 degrees before writing view+214. Rotation type 1
// uses that angle as a frame number; type 3 explicitly keeps its clip still.
export function projectileSpriteMatrix(scale,rendering,nativeViewAngleDegrees) {
  const sy=rendering===4&&nativeViewAngleDegrees>=91&&nativeViewAngleDegrees<270?-scale:scale;
  const radians=f(f(rendering===1||rendering===3?0:nativeViewAngleDegrees)*f(Math.PI/180));
  const sin=f(Math.sin(radians)),cos=f(Math.cos(radians));
  const matrix=[f(cos*scale),f(sin*scale),f(-sin*sy),f(cos*sy),0,0].map(value=>value===0?0:value);
  return matrix;
}
