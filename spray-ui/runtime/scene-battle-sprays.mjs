// Scoped current Spray body/source/gate kernels, independent of THREE and I/O.
const f=Math.fround,bits=n=>new Float32Array(new Uint32Array([n]).buffer)[0];
export function nativeSprayPlacement({positionLogic,environmentFlip,worldYFlip}){
  if(!Array.isArray(positionLogic)||positionLogic.length!==3||!positionLogic.every(Number.isInteger)||positionLogic[2]!==0||typeof environmentFlip!=='boolean'||typeof worldYFlip!=='boolean')
    throw Error('Explicit observed Spray XYZ(Z0), environment flip and world-Y convention required');
  const tiles=positionLogic.map(v=>f(f(v)*bits(0x3b5a740e))),position=tiles.map(v=>f(v*300));position[2]=f(position[2]*bits(0x3f19999a));
  const angle=environmentFlip?180:0,r=f(angle*bits(0x3c8efa35)),s=f(Math.sin(r)),c=f(Math.cos(r));
  return {nativeViewTiles:tiles,nativeRotation120:angle,nativePosition108:position,nativeScale114:[300,300,300],
    nativeMatrix3x4:[f(c*300),f(s*300),0,f(-s*300),f(c*300),0,0,0,300,position[0],worldYFlip?f(-position[1]):position[1],position[2]]};
}
export function nativeSprayDeployState({stateB4,previousDeployLatch,sourceAvailable}){
  if(!Number.isInteger(stateB4)||stateB4<0||stateB4>3||typeof previousDeployLatch!=='boolean'||typeof sourceAvailable!=='boolean')throw Error('Explicit native item state/latch/source availability required');
  const enter=stateB4===1&&!previousDeployLatch;
  return {deployRequested:enter&&sourceAvailable,deployLatchAfter:previousDeployLatch||enter};
}
export function nativeRecordedSpraySource({resourceId,fieldD8},profile){
  if(resourceId!==18000098||!Number.isInteger(fieldD8))return {supported:false,reason:'outside-recorded-Spray-scope'};
  const row=profile?.sprays?.[String(68000000+fieldD8)];
  if(!row)return {supported:false,reason:'unbound-SprayData-reference'};
  return {supported:true,sprayId:row.sprayId,sourceName:row.name,spriteKey:row.source.FileName+'#'+row.source.ExportName,
    textureDescriptor:row.source.FileName+'#128,128,'+row.source.ExportName,textureSize:[128,128],mainSceneLayer:0,
    nativeMaterialBlendMode:5,sourceOpacity:f(.9),sourceMeshKey:'spray_2x2'};
}
