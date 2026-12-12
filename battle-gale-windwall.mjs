const effects = new Map([
  [18000094, ['WindWall', 'gadget_gale_windwall']],
  [18000095, ['WindWallBuddy', 'gale_def_buddy_gadget2_windwall']],
]);

export function isGaleWindWall(resourceId, skin) {
  const row = effects.get(resourceId);
  return Boolean(row && skin?.name === row[0] && skin.loopingEffect === row[1] &&
    !skin.export && !skin.exportEnemy && !skin.scw);
}

export function isGaleWindWallLoop(event) {
  const row = effects.get(event.resourceId);
  return Boolean(row && event.eventKind === 'item-loop' && event.effectiveLoop === true &&
    (event.effectName === row[1] || event.effectName === row[1] + '_red'));
}

export function galeWindWallStart(scene, frame, object, first) {
  const fade = object.fxState?.base?.field_48;
  // Native class-3 server-list insertion fe5024/fe50b4/fe5544 includes only
  // positive fade counters. Earlier observation-live frames omit the value.
  const fromList = fade === undefined && frame.complete === true && frame.source?.format === 'observation-live-v1';
  if (!fromList && !(Number.isInteger(fade) && fade >= 1 && fade <= 15)) return null;
  // The type-12 presentation delays the ordinary item visibility latch by y/2 ms.
  // All other modes set it unconditionally before testing the fade and loop handle.
  if (scene.gameMode === 12 && frame.timeMs - first.timeMs < Math.max(0, first.position.y * .5)) return null;
  return {tick:frame.tick, timeMs:frame.timeMs, position:{...object.position},
    visibilitySource:fromList ? 'received visible-item list' : 'received item base.field_48'};
}
