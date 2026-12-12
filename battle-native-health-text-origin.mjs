// Current ordinary health TextField origin. The world UI Stage point size is1;
// glyph shaping/atlas pixels and arbitrary bent/rotated text are separate.
const f=Math.fround;
export function nativeHealthTextOrigin(matrix,bounds,{pixelSnapping=false}={}) {
  if(!Array.isArray(matrix)||matrix.length!==6||!matrix.every(Number.isFinite)||
     !Array.isArray(bounds)||bounds.length!==4||!bounds.every(Number.isFinite)||typeof pixelSnapping!=='boolean')
    throw new TypeError('Explicit health text matrix/bounds and snap flag required');
  const m=matrix.map(f),x=f(bounds[0]),y=f(bounds[1]);
  const raw=[f(f(m[2]*y+f(m[0]*x))+m[4]),f(f(m[3]*y+f(m[1]*x))+m[5])];
  const origin=pixelSnapping?raw.map(Math.ceil):raw;
  const offset=origin.map((value,index)=>f(value-raw[index]));
  // Preserve the authored basis. For these source HP/name matrices the native
  // .01 near-unit adjustment does not alter either basis component.
  const drawMatrix=matrix.slice();drawMatrix[4]+=offset[0];drawMatrix[5]+=offset[1];
  return {matrix:drawMatrix,rawOrigin:raw,drawOrigin:origin,offset,pixelSnapping};
}
