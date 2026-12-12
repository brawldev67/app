// Current c0cc50..c0d1d8 Carryable matrix path. This is the final native
// translation-Z coefficient (global144f190 ->23b38c), not a model-scale factor.
export function nativeCharacterWorldZ(logicZ){
  if(!Number.isFinite(logicZ))throw Error('Explicit Character logic Z required');
  return Math.fround(Math.fround(logicZ)*Math.fround(.6));
}
export function nativeCarryableWorldZ(logicZ,zOffset){
  if(![logicZ,zOffset].every(Number.isFinite))throw Error('Explicit Carryable logic Z and source ZOffset required');
  return nativeCharacterWorldZ(logicZ+zOffset);
}
