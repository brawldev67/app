function bearing(a, b) {
  if (![a?.x, a?.y, b?.x, b?.y].every(Number.isFinite)) return null;
  const dx = b.x - a.x, dy = b.y - a.y;
  return dx || dy ? (Math.round(Math.atan2(dy, dx) * 180 / Math.PI) + 360) % 360 : null;
}

// Tag 1ea is absent for a DoNotRotateClip wire skin. When the default skin
// needs a heading, use the straight projectile's observed XY displacement.
export function remappedProjectileHeading(samples, resource, object, state, frame, nextFrame) {
  const visualId = resource.visualResourceId, logic = resource.logicSourceFields;
  const otis = visualId === 6001273 && object.resourceId === 6001283 && resource.nativeMetadata?.branches?.receivedTerminalFlag21c;
  if (!Number.isInteger(visualId) || visualId === object.resourceId || frame.complete !== true ||
      typeof state.flag_1fd !== 'boolean' || !object.position || !logic ||
      (!otis && (String(logic.ShotByHero).toLowerCase() !== 'true' || Number(logic.UniqueProperty))) ||
      Number(logic.TravelType) || Number(logic.BoomerangType) || Number(logic.SteerStrength) ||
      Number(logic.MaxDistanceBounces) || Number(logic.ChainBullets) ||
      [logic.IsHomingMissile, logic.IsFriendlyHomingMissile].some(value => String(value).toLowerCase() === 'true') ||
      String(logic.BooleanAttributes).split(';').includes('RotateTowardsAimDirection')) return null;
  const prior = samples.get(object.objectId);
  const continuous = prior?.generation === frame.generation && prior.tick + 1 === frame.tick && prior.resourceId === object.resourceId;
  let angle = continuous ? bearing(prior.position, object.position) ?? prior.angle : null;
  if (continuous && angle !== null && prior.angle !== null && Math.abs((angle - prior.angle + 540) % 360 - 180) <= 1) {
    angle = prior.angle;
  }
  if (angle === null && nextFrame?.complete && nextFrame.generation === frame.generation && nextFrame.tick === frame.tick + 1) {
    const next = nextFrame.objects?.find(row => row.objectId === object.objectId && row.resourceId === object.resourceId);
    angle = bearing(object.position, next?.position);
  }
  samples.set(object.objectId, {generation:frame.generation, tick:frame.tick, resourceId:object.resourceId, position:object.position, angle});
  return angle;
}
