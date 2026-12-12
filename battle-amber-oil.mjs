const oilAreas = new Map([
  [17000381, 'FireDudeOverchargedPetrolDistributionArea'],
  [17000389, 'FireDudePetrolFireOvercharged'],
]);

// 8872dc -> 887bd4 reads the owning hero's traits 181/182/183 to build the area
// size bonus. An observed empty list resolves zero even when the trait gate is on.
export function amberOilSizeBonus(scene, frame, object, resource) {
  const sourceName = oilAreas.get(resource?.visualResourceId ?? resource?.resourceId);
  if (scene?.defaultAppearance !== true || scene.assetVersion !== '70.820.1' ||
      !sourceName || sourceName !== resource.sourceName || !Number.isInteger(object.playerIndex)) return;
  const owners = (frame.objects ?? []).filter(actor => actor.kind === 'character' &&
    actor.playerIndex === object.playerIndex && actor.renderState?.characterType === 0);
  if (owners.length !== 1 || owners[0].resourceId !== 16000040) return;
  const traits = owners[0].renderState.baseTraits;
  if (traits?.present === false && Array.isArray(traits.indices) && traits.indices.length === 0) return 0;
}

export function authoredAmberOilLoop(scene, object, resource, effectName, definition) {
  return scene.defaultAppearance === true && scene.assetVersion === '70.820.1' &&
    object.resourceId === 17000389 && resource.sourceName === oilAreas.get(object.resourceId) &&
    (effectName === 'amber_hc_ulti_oil_burning' || effectName === 'amber_hc_ulti_oil_burning_red') &&
    definition?.Loop === true && definition['Follow Parent'] === true;
}

export function isAmberOilLoop(event) {
  return event.eventKind === 'area-effect' && event.resourceId === 17000389 && event.effectiveLoop === true &&
    (event.effectName === 'amber_hc_ulti_oil_burning' || event.effectName === 'amber_hc_ulti_oil_burning_red');
}
