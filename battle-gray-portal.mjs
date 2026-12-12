// The v70.757 type-49 item view keeps its own transition latch at +1f4.
// Item+b4 selects the two clips. The server supplies b8; it is not a local timer.
export const isDefaultGrayPortal = (scene, object, skin) => scene?.defaultAppearance === true &&
  skin?.skinConf === 'DoorManDefault' &&
  (object.resourceId === 18000135 && skin.name === 'Portal' ||
    object.resourceId === 18000156 && skin.name === 'OverChargedPortal');

const cue = (frame, object) => ({tick:frame.tick, timeMs:frame.timeMs, position:{...object.position}});

export function updateGrayPortal(plans, object, selection, first, frame) {
  const state = first.portal ??= {latch:0, ready:null, active:null, finger:null};
  const wire = object.fxState?.wire, value = wire?.field_b4, counter = wire?.field_b8;
  if (!Number.isInteger(value) || value < 0 || value > 3 || !Number.isInteger(counter) || counter < 0 || counter > 63) {
    plans.skip('gray-portal-wire-state-unavailable');
    return {value:null, readyClip:false};
  }
  // 869b94/869f78: 0 clears the latch; 1 fires Active only from latch 0.
  // 869fe8/86ab6c: 2 restarts the ready clip/effect on entry. 3 leaves the latch alone.
  if (value === 0) state.latch = 0;
  if (value === 1 && state.latch === 0) {state.latch = 1; state.active = cue(frame, object);}
  if (value === 2 && state.latch !== 2) {state.latch = 2; state.ready = cue(frame, object);}
  for (const [key, name] of [['active', selection.skin.activeEffect], ['ready', selection.skin.readyEffect]]) {
    const pending = state[key];
    if (pending && name && !pending.started) pending.started = plans.startEffect(object, selection, pending, name, 'gray-portal-' + key);
  }
  // 86b4f0..86b59c: a playing ready effect releases the finger and active handles.
  const readyEffect = state.ready?.activation;
  if (value === 2 && readyEffect && !readyEffect.instance.finished) readyEffect.instance.advanceTo(frame.timeMs);
  if (value === 2 && readyEffect && !readyEffect.instance.finished) {
    const finger = plans.loops.get(object.objectId);
    if (finger) {plans.removeLoop(finger, frame); plans.loops.delete(object.objectId);}
    if (state.active?.activation) plans.removeLoop(state.active.activation, frame);
    state.active = null; state.finger = null;
  } else if ((value === 0 || value === 2) && !plans.loops.has(object.objectId)) {
    // 868b94..868d24: SpawnedItemLoopingEffect is attached only in these two states.
    state.finger ??= cue(frame, object);
    plans.startEffect(object, selection, state.finger, selection.skin.loopingEffect, 'item-loop');
  }
  return {value, counter, readyClip:value === 2, readyTimeMs:state.ready?.timeMs};
}

export function releaseGrayPortal(plans, first, frame, uncertain = false) {
  for (const effect of [first.portal?.active, first.portal?.ready]) {
    if (effect?.activation) plans.removeLoop(effect.activation, frame, uncertain);
  }
}
