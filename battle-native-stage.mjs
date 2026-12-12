const f=Math.fround;

/** App initial/resize point-size producer0x7c473c/0x7c7c10.
 * All inputs here are native framebuffer pixels, including safe margins. */
export function nativeStagePointScale({width,height,left=0,right=0,top=0,bottom=0}) {
  if(![width,height,left,right,top,bottom].every(Number.isInteger)||width<=left+right||height<=0)
    throw new TypeError('Positive native pixel viewport and integer margins required');
  const candidate=f((width-left-right)/1024),heightAtCandidate=Math.ceil(f(f(height)/candidate));
  const pointSize=heightAtCandidate<576?f(f(height)*f(1/576)):candidate;
  return {pointSize,logicalWidth:Math.ceil(f(f(width)/pointSize)),logicalHeight:Math.ceil(f(f(height)/pointSize)),
    matrix:[pointSize,0,0,pointSize,left,top],width,height,margins:{left,right,top,bottom},
    basis:'current App point-size and Stage main-sprite matrix',minimumScaleClamp:false};
}

/** Browser viewport mapping is explicit: CSS dimensions/margins become rounded
 * framebuffer pixels, then native point-size is converted back into CSS units. */
export function nativeStageViewport({width,height,pixelRatio=1,left=0,right=0,top=0,bottom=0}) {
  if(!Number.isFinite(pixelRatio)||pixelRatio<=0)throw new TypeError('Positive browser pixel ratio required');
  const native=nativeStagePointScale(Object.fromEntries(Object.entries({width,height,left,right,top,bottom}).map(([key,value])=>[key,Math.round(value*pixelRatio)])));
  return {...native,cssScale:native.pointSize/pixelRatio,cssMatrix:native.matrix.map(value=>value/pixelRatio),pixelRatio,
    viewportMapping:'caller CSS viewport and safe-area margins; original device viewport not captured'};
}
