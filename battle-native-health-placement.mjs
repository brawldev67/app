const f=Math.fround;
export function nativeHealthBillboardBasis(viewMatrix) {
  if(!Array.isArray(viewMatrix)||viewMatrix.length!==16||!viewMatrix.every(Number.isFinite))throw new TypeError('Native camera view matrix required');
  return [0,4,8].map(index=>f(f(viewMatrix[index])*6.25)).concat([1,5,9].map(index=>f(f(viewMatrix[index])*-6.25)));
}
export function nativeHealthWorldMatrix({tilePosition,viewMatrix}) {
  const b=nativeHealthBillboardBasis(viewMatrix);
  return [b[0],b[1],b[2],0,b[3],b[4],b[5],0,0,0,0,0,f(f(tilePosition[0])*300),f(f(tilePosition[1])*-300),f(f(tilePosition[2])*180),1];
}
// Native SC unit6.25 / native tile300. A camera-facing plane has constant
// view depth, so its perspective projection is affine over the entire badge.
export function nativeHealthCssScale({viewDepth,verticalProjectionScale,viewportHeight,perspective=true}) {
  if(![viewDepth,verticalProjectionScale,viewportHeight].every(Number.isFinite)||viewDepth<=0||viewportHeight<=0)return null;
  return Math.abs(verticalProjectionScale)*viewportHeight/(2*48*(perspective?viewDepth:1));
}
