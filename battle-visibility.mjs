// Current v70 fa3d08..fa3d4c, corroborated by the named iOS getter.
// This getter is only one input to Character's render/alpha decisions.
export function nativeFullInvisible({invisibilityLevel, hideCharacterVisuals, flag240, field250, field258} = {}) {
  if (invisibilityLevel === 3 || hideCharacterVisuals === true) return true;
  const charge = flag240 === false ? false : flag240 === true && Number.isInteger(field250)
    ? field250 !== 24 ? false : Number.isInteger(field258) ? field258 === 23 : null : null;
  if (charge === true) return true;
  if (!Number.isInteger(invisibilityLevel) || typeof hideCharacterVisuals !== 'boolean' || charge === null) return null;
  return false;
}

export function assessCharacterVisibility(object, model) {
  const state = object.renderState ?? {}, status = object.statusEffectState;
  const fullInvisible = nativeFullInvisible({...status, flag240: state.flag_240, field250: state.field_250, field258: state.field_258});
  const unresolved = ['spectator-alpha-and-composite-gates'];
  if (!status) unresolved.push('active-status-metadata');
  if (typeof state.flag_240 !== 'boolean') unresolved.push('charge-state-unavailable');
  if (state.flag_240 === true && state.field_250 === 24 && !Number.isInteger(state.field_258)) unresolved.push('derived-charge-substate-258');
  if (model?.animationContext?.uniqueProperty === 21) unresolved.push('fly-jump-render-window');
  return {policy: 'show-observed-object', nativeFullInvisible: fullInvisible, statusEffectState: status ?? null,
    finalSpectatorVisibilityRecovered: false, unresolved};
}
