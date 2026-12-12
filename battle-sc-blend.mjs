// Current SC child flag mapping -> Stage pipeline -> OpenGL factors.
// These are SC child modes, not authored 3D-material or particle-render enums.
const factors={0:[1,0x303,1,0x303],3:[0x306,0x303,0x306,0x303],4:[1,0x301,1,0x301],8:[1,1,0,1]};
export function nativeScBlendState(mode){
  const value=factors[mode];if(!value)throw Error('SC blend needs a separate implementation');
  const [srcRGB,dstRGB,srcAlpha,dstAlpha]=value;
  return {srcRGB,dstRGB,equationRGB:0x8006,srcAlpha,dstAlpha,equationAlpha:0x8006};
}
