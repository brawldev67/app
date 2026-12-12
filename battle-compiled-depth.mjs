// EnvironmentRenderer creates both descriptors at 899340..899414. The first
// member (+768) uses ALWAYS; the second (+778) uses LESS. Neither writes Z.
export function compiledFxDepthPolicy(layer) {
  if (!Number.isInteger(layer) || layer < 0 || layer > 6) throw Error('Invalid battle packet layer');
  return {depthTest:true, depthWrite:false, glDepthFunction:layer < 5 ? 0x201 : 0x207,
    nativeComparisonVerified:true, nativeDepthWriteVerified:true,
    comparisonBasis:'Battle descriptors 899340..899414, bound by 8a064c..8a1248',
    depthWriteBasis:'Both Battle descriptors set write=false'};
}
