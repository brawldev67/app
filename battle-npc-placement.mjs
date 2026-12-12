import {particleWorldMatrixToViewer} from './battle-particle-placement.mjs';

const valid=matrix=>Array.isArray(matrix)&&matrix.length===12&&matrix.every(Number.isFinite);

// Setter6e4564 -> virtual+40/8985b4. Native skin-palette presence controls
// renderer20f bit1; controller existence is a separate source condition.
export function nativeNpcRendererMatrix(matrix3x4,{basisConversionEnabled,extraScale218}){
  if(!valid(matrix3x4)||typeof basisConversionEnabled!=='boolean'||!Number.isFinite(extraScale218))throw Error('Explicit native renderer basis context required');
  const f=Math.fround;
  const columns=[matrix3x4.slice(0,3),matrix3x4.slice(3,6),matrix3x4.slice(6,9)];
  const basis=basisConversionEnabled?[columns[0],columns[2],columns[1].map(value=>-value)]:columns;
  return [...basis.flatMap(column=>column.map(value=>f(f(value)*f(extraScale218)))),...matrix3x4.slice(9)];
}

// This converts the post-callback native renderer matrix into map tile units.
// Native origin13a/13b are explicitzero; later origin writers remain unaudited.
export function npcRendererMatrixToViewer(matrix3x4,map,direction,{presentationScale=1}={}){
  if(!valid(matrix3x4)||!Number.isFinite(presentationScale)||presentationScale<=0)throw Error('Explicit finite NPC renderer matrix required');
  const native=[0,3,6].flatMap(at=>[...matrix3x4.slice(at,at+3).map(value=>value*presentationScale),0]);
  native.push(...matrix3x4.slice(9),1);
  return particleWorldMatrixToViewer(native,map,direction);
}
