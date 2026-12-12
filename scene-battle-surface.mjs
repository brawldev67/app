// Current native numeric surface kernels only. All device/camera/history inputs
// are explicit; this module does not select a renderer or claim pass parity.
const f=Math.fround;
const bits=value=>new Float32Array(new Uint32Array([value]).buffer)[0];
const vec3=value=>Array.isArray(value)&&value.length===3&&value.every(Number.isFinite);
export function nativeBattleOutlineScreenScale(width,height){
  if(![width,height].every(v=>Number.isInteger(v)&&v>0&&v<=32768))throw Error('Native device pixel viewport required');
  return f(height/width)>f(9/16)?f(f(width)*bits(0x3a800000)):f(f(height)*bits(0x3ae38e39));
}
export function nativeBattleOutlineRadii({worldPosition,cameraPosition,projectionFactor7a8}){
  if(!vec3(worldPosition)||!vec3(cameraPosition)||!Number.isFinite(projectionFactor7a8)||projectionFactor7a8<0)throw Error('Explicit native actor/camera and projection coefficient required');
  const d=worldPosition.map((v,i)=>f(f(v)-f(cameraPosition[i]))),square=f(d[2]*d[2]+f(f(d[0]*d[0])+f(d[1]*d[1]))),distance=f(Math.sqrt(square));
  if(!(distance>0))throw Error('Nonzero camera distance required');
  const scale=f(f(f(projectionFactor7a8)*12000)/distance),radii=[f(scale*f(1.6)),f(scale*2)];
  return {nativePixelRadii:radii,nativePadding544:Math.ceil(radii[1])};
}
export function nativeImpostorAtlasGrowth(existing,requested){
  if(!Array.isArray(requested)||requested.length!==2||!requested.every(v=>Number.isInteger(v)&&v>=16&&v<=16384)||
      !(existing===null||(Array.isArray(existing)&&existing.length===2&&existing.every(v=>Number.isInteger(v)&&v>=16&&v<=16384))))throw Error('Explicit existing and requested bounded native atlas sizes required');
  const size=requested.map((v,i)=>Math.max(v,existing?.[i]??0));
  return {nativeTargetSize:size,resizeRequired:existing===null||size.some((v,i)=>v!==existing[i])};
}
// Ordinary non-debug/non-reverse source branch, no OutlineShader override.
// Settings+1ac is the target MSAA sample count, not a graphics-quality enum.
export function nativeBattleImpostorShader({sampleCount,forcedMask,resolvedOpacityTexture,hasSkinPalette}){
  if(!Number.isInteger(sampleCount)||sampleCount<1||sampleCount>64||![forcedMask,resolvedOpacityTexture,hasSkinPalette].every(v=>typeof v==='boolean'))
    throw Error('Explicit native sample count, mask, resolved opacity and skin flags required');
  const mask=forcedMask||(sampleCount>=2&&resolvedOpacityTexture);
  return {shader:`shader/impostor_outline${mask?'_mask':sampleCount>=2?'_opaque':''}.vsh`,nativeMaskFlag:mask,nativeSkinFlag:hasSkinPalette};
}
export function nativeBattleImpostorCrop({viewport,screenRectangle}){
  if(!Array.isArray(viewport)||viewport.length!==2||!viewport.every(v=>Number.isInteger(v)&&v>0)||
      !Array.isArray(screenRectangle)||screenRectangle.length!==4||!screenRectangle.every(Number.isFinite)||screenRectangle.slice(2).some(v=>v<=0))
    throw Error('Explicit native device viewport and positive actor rectangle required');
  const scale=viewport.map((v,i)=>f(f(v)/f(screenRectangle[i+2]))),translation=viewport.map((v,i)=>f(f(f(f(v)-f(screenRectangle[i+2]))-f(f(screenRectangle[i])+f(screenRectangle[i])))/f(screenRectangle[i+2])));
  return {clipTransform:[scale[0],0,0,0,0,scale[1],0,0,0,0,1,0,translation[0],translation[1],0,1]};
}
export function nativeBattleOutlineColor({viewOutlineColorBytes}){
  if(!Array.isArray(viewOutlineColorBytes)||viewOutlineColorBytes.length!==4||!viewOutlineColorBytes.every(v=>Number.isInteger(v)&&v>=0&&v<=255))throw Error('Explicit native view+b40 RGBA bytes required');
  return {nativeOutlineColor:viewOutlineColorBytes.map(v=>f(v*bits(0x3b808081)))};
}
export function nativeBattleShadowDirection({environmentFlip,eventModifier65}){
  if(typeof environmentFlip!=='boolean'||typeof eventModifier65!=='boolean')throw Error('Explicit native environment flag and source event modifier required');
  let xy=eventModifier65?[0,f(-1.2)]:[-1,-1];if(environmentFlip)xy=xy.map(v=>f(-v));
  const inverse=f(1/f(Math.sqrt(f(f(f(xy[0]*xy[0])+f(xy[1]*xy[1]))+9))));
  return [f(xy[0]*inverse),f(xy[1]*inverse),f(-3*inverse)];
}
export function nativeBattleShadowTarget({viewport,gpuMaximum,boundsMin,boundsMax}){
  if(!Array.isArray(viewport)||viewport.length!==2||!viewport.every(v=>Number.isInteger(v)&&v>0&&v<=32768)||
      !Number.isInteger(gpuMaximum)||gpuMaximum<1||gpuMaximum>32768||!vec3(boundsMin)||!vec3(boundsMax)||boundsMax[0]<=boundsMin[0]||boundsMax[1]<=boundsMin[1])
    throw Error('Explicit native static-scene bounds, device viewport and GPU limit required');
  const [w,h]=viewport,wide=f(f(w)*9)>f(f(h)*16),factor=f((wide?bits(0x3909de4b):bits(0x389b1a15))*f(wide?h:w));
  const span=[f(f(boundsMax[0])-f(boundsMin[0])),f(f(boundsMax[1])-f(boundsMin[1]))];
  let [width,height]=span.map(v=>Math.max(1,(Math.trunc(f(v*factor))>>>0)&0xfffffffe)).reverse();
  const limit=Math.min(gpuMaximum,4096);
  if(width>limit){height=(Math.trunc((Math.imul(height,limit)>>>0)/width)>>>0)&0xfffffffe;width=limit;}
  if(height>limit){width=(Math.trunc((Math.imul(width,limit)>>>0)/height)>>>0)&0xfffffffe;height=limit;}
  width=Math.max(1,width);height=Math.max(1,height);
  return {nativeSize:[width,height],nativeTexelsPerWorldX:f(f(height)/span[0])};
}
const fma=(a,b,c)=>f(a*b+c);
const transform=(m,p)=>[0,1,2].map(i=>f(fma(m[i+6],p[2],fma(m[i+3],p[1],f(m[i]*p[0])))+m[i+9]));
// Base static shadow projection. The source basis is captured from current
// lookAt + inverse execution for the explicitly chosen native light context.
// Dirty-rectangle/caster-point cropping is not part of this helper.
export function nativeBattleShadowProjection(x,sourceBasis){
  const target=nativeBattleShadowTarget(x),view=sourceBasis?.viewMatrix3x4,inverse=sourceBasis?.inverseViewMatrix3x4;
  const context=sourceBasis?.context??sourceBasis?.input;
  if(![view,inverse].every(m=>Array.isArray(m)&&m.length===12&&m.every(Number.isFinite)))throw Error('Current-native source shadow basis required');
  if(typeof x.environmentFlip!=='boolean'||typeof x.eventModifier65!=='boolean'||context?.environmentFlip!==x.environmentFlip||context?.eventModifier65!==x.eventModifier65)
    throw Error('Shadow basis must match the explicit native environment context');
  const points=[];for(const z of [x.boundsMin[2],x.boundsMax[2]])for(const y of [x.boundsMin[1],x.boundsMax[1]])for(const xx of [x.boundsMin[0],x.boundsMax[0]])points.push(transform(view,[f(xx),f(y),f(z)]));
  const min=[0,1,2].map(i=>Math.min(...points.map(p=>p[i]))),max=[0,1,2].map(i=>Math.max(...points.map(p=>p[i])));
  const span=[0,1].map(i=>f(max[i]-min[i])),center=[0,1].map(i=>f(f(max[i]+min[i])*.5)),step=span.map((v,i)=>f(v/target.nativeSize[i]));
  if(step.some(v=>!(v>0)))throw Error('Nonempty projected shadow range required');
  const snapped=center.map((v,i)=>f(v-f(v%step[i]))),half=span.map(v=>f(v*.5)),low=snapped.map((v,i)=>f(v-half[i])),high=snapped.map((v,i)=>f(v+half[i]));
  const startZ=min[2],endZ=max[2],start=[6,7,8].map(i=>f(startZ*inverse[i])),delta=[6,7,8].map((i,j)=>f(endZ*inverse[i]-start[j]));
  const inverseDelta=f(1/delta[2]),depths=[];
  for(const yy of [low[1],high[1]])for(const xx of [low[0],high[0]]){
    const a=[0,1,2].map(i=>f(fma(yy,inverse[i+3],fma(xx,inverse[i],inverse[i+9]))+start[i]));
    for(const z of [x.boundsMin[2],x.boundsMax[2]]){
      const t=f(f(f(z)-a[2])*inverseDelta),p=a.map((v,i)=>fma(t,delta[i],v));
      depths.push(fma(p[2],view[8],fma(p[0],view[2],fma(p[1],view[5],view[11]))));
    }
  }
  const args=[low[0],high[0],low[1],high[1],f(-Math.max(...depths)),f(-Math.min(...depths))];
  const [left,right,bottom,top,near,far]=args,dx=f(right-left),dy=f(top-bottom),dz=f(far-near);
  const projection=[f(2/dx),0,0,0,f(2/dy),0,0,0,f(-2/dz),f(-f(right+left)/dx),f(-f(top+bottom)/dy),f(-f(far+near)/dz)];
  const combined=[];
  for(let col=0;col<4;col++)for(let row=0;row<3;row++){
    let v=fma(projection[6+row],view[col*3+2],fma(projection[3+row],view[col*3+1],f(projection[row]*view[col*3])));
    if(col===3)v=f(v+projection[9+row]);combined.push(v);
  }
  return {...target,viewMatrix3x4:[...view],projectionMatrix3x4:projection,projectionViewMatrix3x4:combined,viewSpaceBounds:{min,max},orthographicArguments:args};
}
// Exact source SHADOWMAP receiver expression, before later color transforms.
export function nativeBattleShadowReceiverFactor({depthVisibility,shadowFacing,enableWorldSpaceOverride}){
  if(![depthVisibility,shadowFacing].every(Number.isFinite)||depthVisibility<0||depthVisibility>1||typeof enableWorldSpaceOverride!=='boolean')throw Error('Explicit source shadow comparison, facing and material specialization required');
  const visibility=Math.min(f(depthVisibility),Math.max(0,Math.min(1,f(f(3*f(shadowFacing))+f(.1))))),base=f(enableWorldSpaceOverride?.85:.75);
  return {visibility,multiplier:f(base+f(f(1-base)*visibility))};
}
const vector4=(m,p)=>[0,1,2,3].map(i=>fma(m[12+i],p[3],fma(m[8+i],p[2],fma(m[4+i],p[1],f(m[i]*p[0])))));
const dot3=(a,b)=>fma(a[2],b[2],fma(a[1],b[1],f(a[0]*b[0])));
// Current8acee4: the composited impostor lies on a vertical plane through its
// origin, facing the camera horizontally. It is not a post-occlusion edge mask.
// The same per-frame camera is passed for every actor row: its four matrices are checked once.
const checkedImpostorCameras=new WeakSet();
const impostorCameraValid=camera=>{
  if(checkedImpostorCameras.has(camera))return true;
  const valid=[camera?.cameraProjection,camera?.projectionViewMatrix,camera?.inverseProjectionViewMatrix,camera?.cameraInverseView]
    .every(a=>Array.isArray(a)&&a.length===16&&a.every(Number.isFinite));
  if(valid)checkedImpostorCameras.add(camera);
  return valid;
};
export function nativeBattleImpostorQuad(x,camera){
  const p=camera?.cameraProjection,pv=camera?.projectionViewMatrix,inverse=camera?.inverseProjectionViewMatrix,world=camera?.cameraInverseView;
  if(!impostorCameraValid(camera)||!vec3(x?.worldOrigin)||!vec3(x.originOffset)||
      !Array.isArray(x.screenRectangle)||x.screenRectangle.length!==4||!x.screenRectangle.every(Number.isFinite)||
      !Array.isArray(x.viewport)||x.viewport.length!==2||!x.viewport.every(v=>Number.isInteger(v)&&v>0)||typeof x.renderOutputFlip!=='boolean')
    throw Error('Explicit native projection/view matrices, origin and rectangle required');
  const origin=x.worldOrigin.map((v,i)=>f(f(v)+f(x.originOffset[i]))),eye=world.slice(12,15).map(f),forward=world.slice(8,11).map(v=>f(-v)),normal=[forward[0],forward[1],0];
  if(normal[0]===0&&normal[1]===0)throw Error('Degenerate vertical impostor plane');
  const planeD=f(-f(fma(origin[0],normal[0],f(origin[1]*normal[1]))+f(origin[2]*normal[2])));
  const clip=vector4(pv,[...origin,1]),z=clip[3]!==0?f(clip[2]/clip[3]):clip[2],zHalf=f(z*.5),weights=[f(.5-zHalf),f(zHalf+.5)];
  const [rx,ry,rw,rh]=x.screenRectangle.map(f),ndc=(v,size)=>f(f(f(v+v)/f(size))-1);
  const left=ndc(rx,x.viewport[0]),right=ndc(f(rx+rw),x.viewport[0]),bottom=ndc(ry,x.viewport[1]),top=ndc(f(ry+rh),x.viewport[1]);
  const perspective=p[3]!==0||p[7]!==0||p[11]!==0,corners=[];
  for(const xy of [[left,bottom],[right,bottom],[right,top],[left,top]]){
    const a=vector4(inverse,[...xy,-1,1]),b=vector4(inverse,[...xy,1,1]),blend=a.map((v,i)=>fma(b[i],weights[1],f(v*weights[0])));
    const projected=blend.slice(0,3).map(v=>blend[3]!==0?f(v/blend[3]):v),rayOrigin=perspective?eye:projected,rayDirection=perspective?projected.map((v,i)=>f(v-eye[i])):forward;
    const denominator=dot3(rayDirection,normal);if(Math.abs(denominator)<=bits(0x3727c5ac))throw Error('Parallel impostor ray is outside current nondegenerate scope');
    const parameter=f(-f(dot3(rayOrigin,normal)+planeD)/denominator);
    corners.push(...rayOrigin.map((v,i)=>fma(rayDirection[i],parameter,v)));
  }
  return {nativeWorldCorners:corners};
}
export function nativeBattleImpostorAtlasTransform({screenRectangle,atlasSize,atlasOffset,viewport,renderOutputFlip,pixelRadii}){
  if(!Array.isArray(screenRectangle)||screenRectangle.length!==4||!screenRectangle.every(Number.isFinite)||
      ![atlasSize,atlasOffset,viewport,pixelRadii].every(a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite))||
      atlasSize.some(v=>!Number.isInteger(v)||v<1)||typeof renderOutputFlip!=='boolean')throw Error('Explicit native atlas rectangle/offset/radii and output convention required');
  const inverse=atlasSize.map(v=>f(1/f(v))),x=f(f(atlasOffset[0])-f(screenRectangle[0]));
  let y=f(f(screenRectangle[1])-f(atlasOffset[1]));
  if(renderOutputFlip)y=f(f(-f(atlasSize[1])-y)+f(viewport[1]));
  const transform=[inverse[0],0,f(x*inverse[0]),0,inverse[1],f(f(-y)*inverse[1])];
  return {viewportTransform:transform,nativeRadiiUV:pixelRadii.flatMap(v=>inverse.map(s=>f(f(v)*s)))};
}
