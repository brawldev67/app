import {sha256Hex} from './battle-digest.mjs';
const RECORDING='fde2159bd7f857e54ce2f113412167c02d6c3561aaf781f8bba6fe13b60956ab';
const DECODED='bb250c4562f031b24b571ab8f3962e8c4e143e0e01c8c4fc9ab7f294f8c16625';
let fallbackTask;
export async function loadHyperchargeStyleSidecar(timeline){
  if(timeline.source?.recordingSha256!==RECORDING||timeline.source?.sourceFiles?.find(row=>row.role==='decoded')?.sha256!==DECODED)return null;
  if(!fallbackTask)fallbackTask=(async()=>{
    const response=await fetch('/hyper-buffy-fx-ui/flag468.json');if(!response.ok)throw Error('Hypercharge style source HTTP '+response.status);
    const raw=await response.arrayBuffer();if(await sha256Hex(raw)!=='2d18f45758bb57d06f8c7391a9d8473a4dabcf0c6cc48afdeb56b0502deaf027')throw Error('Hypercharge style source hash differs');
    const value=JSON.parse(new TextDecoder().decode(raw));
    if(value.format!=='bsinfo-observed-hypercharge-style'||value.recordingSha256!==RECORDING||value.decodedSha256!==DECODED)throw Error('Hypercharge style binding differs');return value;
  })();return fallbackTask;
}

// 8772a0 -> f40318 selects the original normal/Buffy active effect from the
// transmitted Character.flag468 (wire tag118). Equipment alone is not this gate.
export function observedHyperchargeStyle(object,tick,sidecar){
  for(const [source,state]of [['normalized-flag468',object.renderState],['raw-flag468',object.raw]]){
    if(state&&Object.hasOwn(state,'flag_468'))return {known:typeof state.flag_468==='boolean',buffy:state.flag_468===true,source};
  }
  const row=sidecar?.actors?.[object.objectId];
  if(row?.resourceId===object.resourceId&&row.skinId===object.skinOverride?.id&&row.playerIndex===object.playerIndex&&tick>=row.firstTick&&tick<=row.lastTick){
    let state;for(const change of row.changes){if(change.tick>tick)break;state=change;}
    if(state)return {known:true,buffy:state.flag468,source:'original-decoded-flag468-sidecar'};
  }
  return {known:false,buffy:false,source:'flag468-unavailable'};
}
