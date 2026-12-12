// Native 70.757 Character event producer -> floating-number consumer contract.
// No health-difference fallback. Decoded frames and their raw fields are read only.
export const NATIVE_DAMAGE_DEFAULTS = Object.freeze({
  damageMin: 500, damageMax: 5000, easeOutQuadratic: true,
  groupingWindowTicks: 4, groupingMaxAngleDegrees: 45,
  countUpSeconds: .07, refreshLifetimeFraction: .05, refreshMovementFraction: .15,
  sizeMin: .8, sizeMax: 1.3, criticalSizeBonus: .1,
  lifetimeMinSeconds: .8, lifetimeMaxSeconds: 1, criticalLifetimeBonusSeconds: .08,
  initialScale: .6, spawnScaleSeconds: .2, fadeSeconds: .36,
  normalPopEnabled: false, criticalPopEnabled: true,
  normalPopPeakMultiplier: 1.12, criticalPopPeakMultiplier: 1.25,
  popPeakSeconds: .105, popSettleSeconds: .285,
  updatePopPeakMultiplier: 1.15, updatePopPeakSeconds: .08, updatePopSettleSeconds: .12,
  criticalShakeDelaySeconds: .05, criticalShakeSeconds: .18,
  criticalShakeFrequencyHz: 30, criticalShakeHorizontalAmplitude: 6, criticalShakeVerticalAmplitude: 1,
  distanceMinMultiplier: .5, distanceMaxMultiplier: .65, distanceRandomFraction: .3,
  directionalEndDistance: 70, movementEaseExponent: 16,
  upwardDistance: 20, upwardHealthBarFactor: .75, upwardOffsetY: -45,
  upwardSpacing: 15, directionalSpacing: 10, spacingResetSeconds: .5,
  gravityDropMin: 12.544, gravityDropMax: 19.6, gravityStartFraction: .3,
  viewportPadding: 12, clampToViewport: true,
  healingColor: '#22cc22', friendlyDamageColor: '#f03f3f', friendlyCriticalColor: '#cc2222',
  criticalColor: '#ffaa00', damageColor: '#eeeeee',
});

export const NATIVE_DAMAGE_EVIDENCE = Object.freeze({
  librarySha256: '341f52e5b6b3ef7647a527477c56403e356469bbb167c9198355c92a740affaf',
  decoder: '0x1006984', characterConsumer: '0x87e29c', popupProducer: '0x8831d4',
  groupPredicate: '0x84c2c0', defaultConstructor: '0x885f04',
  configuration: 'compiled-defaults; original-session remote overrides unavailable',
  fullAnimationParity: false,
});

const signed15 = value => Number.isInteger(value) && value >= -32767 && value <= 32767;

export function extractNativeDamageEvents(frame, {viewTeamIndex = null} = {}) {
  if (!Number.isInteger(frame?.tick)) throw Error('Native damage requires a source frame tick');
  const events = [], absent = [], empty = [];
  for (const object of frame.objects ?? []) {
    if (object.kind !== 'character') continue;
    const list = object.raw?.entries_288;
    if (!list && object.damageNumberEvents !== undefined) {
      const named = object.damageNumberEvents;
      if (!Array.isArray(named) || named.length > 4096) throw Error('Invalid projected damage event list');
      if (!named.length) empty.push(object.objectId);
      for (const [index, row] of named.entries()) {
        if (!Number.isInteger(row?.amount) || row.amount < 0 || row.amount > 32767 ||
            !['healing','immune','critical'].every(key=>typeof row[key]==='boolean') || row.immune !== (row.amount===0) ||
            row.healing && row.immune || !Number.isSafeInteger(row.group) || row.group < 0 ||
            !(row.angle===-1 || Number.isInteger(row.angle) && row.angle>=0 && row.angle<=381 && row.angle%3===0))
          throw Error('Invalid projected damage event');
        events.push({id:`${frame.tick}:${object.objectId}:${index}`,tick:frame.tick,actorId:object.objectId,
          playerIndex:object.playerIndex,teamIndex:object.teamIndex,
          amount:row.amount,healing:row.healing,immune:row.immune,critical:row.critical,group:row.group,angle:row.angle,
          signedNativeValue:row.healing?row.amount:-row.amount,
          friendly:Number.isInteger(viewTeamIndex)&&Number.isInteger(object.teamIndex)?object.teamIndex===viewTeamIndex:null,
          source:'damageNumberEvents',rawIndex:index});
      }
      continue;
    }
    if (!list) {absent.push(object.objectId); continue;}
    if (!Number.isInteger(list.count) || !Array.isArray(list.entries) || list.count !== list.entries.length)
      throw Error(`Invalid native damage event list for ${object.objectId}`);
    if (!list.count) empty.push(object.objectId);
    for (let index = 0; index < list.entries.length; index++) {
      const row = list.entries[index];
      if (!signed15(row.field_f9) || typeof row.flag_fa !== 'boolean' || !Number.isInteger(row.field_fe)
          || row.field_fe < 0 || typeof row.hasField_fc !== 'boolean'
          || row.hasField_fc && (!Number.isInteger(row.field_fc) || row.field_fc < 0 || row.field_fc > 127))
        throw Error(`Invalid native damage event ${object.objectId}/${index}`);
      const amount = Math.abs(row.field_f9), healing = row.field_f9 < 0, immune = row.field_f9 === 0;
      events.push({id: `${frame.tick}:${object.objectId}:${index}`, tick: frame.tick, actorId: object.objectId,
        playerIndex: object.playerIndex, teamIndex: object.teamIndex, amount, healing, immune, critical: row.flag_fa,
        signedNativeValue: -row.field_f9, group: row.field_fe,
        angle: row.hasField_fc ? row.field_fc * 3 : -1,
        friendly: Number.isInteger(viewTeamIndex) && Number.isInteger(object.teamIndex) ? object.teamIndex === viewTeamIndex : null,
        source: 'raw.entries_288', rawIndex: index});
    }
  }
  return {events, diagnostics: {tick: frame.tick, eventCount: events.length, absentActorIds: absent, emptyActorIds: empty,
    healthDifferenceFallback: false, nativeAnimationParity: false}};
}

/** Exact native grouping predicate. The caller supplies surviving popup states;
 * lifetime progression is deliberately not inferred from packet cadence. */
export function nativeDamageCanGroup(previous, event, config = NATIVE_DAMAGE_DEFAULTS) {
  if (!previous || previous.immune || event.immune || previous.actorId !== event.actorId
      || previous.group !== event.group || previous.healing !== event.healing) return false;
  const ticks = event.tick - previous.tick;
  if (ticks < 0 || ticks > config.groupingWindowTicks || (previous.angle < 0) !== (event.angle < 0)) return false;
  if (event.angle < 0) return true;
  let angle = (previous.angle - event.angle) % 360;
  if (angle > 180) angle -= 360;
  if (angle < -180) angle += 360;
  return Math.abs(angle) <= config.groupingMaxAngleDegrees;
}

export function nativeDamageColor(event, config = NATIVE_DAMAGE_DEFAULTS) {
  if (event.healing) return config.healingColor;
  if (event.friendly === true) return event.critical ? config.friendlyCriticalColor : config.friendlyDamageColor;
  if (event.friendly === false) return event.critical ? config.criticalColor : config.damageColor;
  return null; // A camera-selected team must not silently become the spectator team.
}

/** A packet-backed display cue. No lifetime/render-history/remote-config claims. */
export function nativeDamageCue(event, config = NATIVE_DAMAGE_DEFAULTS) {
  const linear = Math.max(0, Math.min(event.amount, config.damageMax) - config.damageMin) / (config.damageMax - config.damageMin);
  const fraction = config.easeOutQuadratic ? 1 - (1 - linear) * (1 - linear) : linear;
  return {...event, color: nativeDamageColor(event, config), text: event.immune ? null : String(event.amount),
    textLocalizationKey: event.immune ? 'TID_IMMUNE' : event.critical ? 'TID_CRITICAL_DAMAGE_NUMBER' : null,
    size: config.sizeMin + (config.sizeMax - config.sizeMin) * fraction + (event.critical ? config.criticalSizeBonus : 0),
    lifetimeSeconds: config.lifetimeMinSeconds + (config.lifetimeMaxSeconds - config.lifetimeMinSeconds) * fraction
      + (event.critical ? config.criticalLifetimeBonusSeconds : 0),
    sourceExport: 'damage_number', sourceTextField: 'txt',
    numberPolicy: 'target amount; native count-up render clock is a separate consumer',
    configurationSource: NATIVE_DAMAGE_EVIDENCE.configuration};
}

export function mergeNativeDamageCue(previous, event, config = NATIVE_DAMAGE_DEFAULTS) {
  if (!nativeDamageCanGroup(previous, event, config)) return null;
  const largestHit = previous.largestHit ?? previous.amount, replaceDirection = event.amount > largestHit;
  const amount = Math.min(0x7fffffff, previous.amount + event.amount);
  return nativeDamageCue({...previous, amount, tick: event.tick, critical: previous.critical || event.critical,
    angle: replaceDirection ? event.angle : previous.angle, largestHit: Math.max(largestHit, event.amount),
    memberIds: [...(previous.memberIds ?? [previous.id]), event.id]}, config);
}
