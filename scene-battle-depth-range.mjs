// Current89dd74 main Scene passes only. Not a compiled-FX/nativeSC layer enum.
export function nativeMainSceneDepthRange(layer,transparent){
  if(!Number.isInteger(layer)||typeof transparent!=='boolean')throw Error('Explicit main Scene layer and pass required');
  // Environment members retain the environment viewport range when their
  // authored material is transparent (e.g. BBArena goal/net). Falling back to
  // [0,1] puts that mesh behind the foreground world despite its true depth.
  // Native898e74 also configures layer8 transparent LEQUAL/write=false.
  if(layer===3||layer===5||layer===8||layer===7&&transparent)return [.015625,.25];
  if(layer===2)return [.25,.5];
  if(layer===1||layer===6)return [.5,.75];
  if(layer===0||layer===4)return [.75,1];
  throw Error('Main Scene layer/pass is outside this current native producer scope');
}
