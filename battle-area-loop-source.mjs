const f = Math.fround;

function ownerSizeBonus(frame, object, mapping, ownerId, diagnostic) {
  const owners = frame.objects.filter(actor => actor.kind === 'character' && actor.playerIndex === object.playerIndex &&
    actor.renderState?.characterType === 0);
  // The native lookup at 888fc4 may find no living owner, leaving the base scale.
  if (!owners.length) {
    if (frame.objects.some(actor => actor.kind === 'character' && actor.resourceId === ownerId &&
        actor.playerIndex === object.playerIndex)) throw Error(diagnostic+'-owner-state-unavailable');
    return 0;
  }
  const traits = owners[0].renderState.baseTraits;
  if (owners.length !== 1 || owners[0].resourceId !== ownerId || !Array.isArray(traits?.indices) ||
      typeof traits.flag_20 !== 'boolean') throw Error(diagnostic+'-owner-traits-unavailable');
  return areaSizeTraitPercent(traits, object.fxState.wire.encodedField_cc, mapping, diagnostic);
}

function areaSizeTraitPercent(traits, category, mapping, diagnostic) {
  if (!Number.isInteger(category) || category < 0 || category > 31) throw Error(diagnostic+'-category-unavailable');
  const secondaryKind = category === 1 ? 182 : category === 2 || category === 10 ? 183 : null;
  let generic = 0, secondary = 0, genericDone = false, secondaryDone = false;
  for (const id of traits.indices) {
    if (!Number.isInteger(id) || id < 0 || id >= mapping.traitCount) throw Error(diagnostic+'-owner-trait-unavailable');
    const trait = mapping.traits[id];
    if (!trait || trait.overchargeOnly && !traits.flag_20) continue;
    // Each native query returns its first non-stackable result or sums the stackable list.
    if (trait.kind === 181 && !genericDone) {
      // 102f5e8 compares each referenced skin's resolved Logic pointer (+0x68).
      // An empty list is unrestricted; exact consumer bindings supply the Logic name.
      if (trait.areaLogicNames?.length) {
        if (typeof mapping.areaLogicName !== 'string' || !mapping.areaLogicName)
          throw Error(diagnostic+'-area-logic-unavailable');
        if (!trait.areaLogicNames.includes(mapping.areaLogicName)) continue;
      }
      generic = trait.stackable ? generic + trait.percent : trait.percent;
      genericDone = !trait.stackable;
    } else if (trait.kind === secondaryKind && !secondaryDone) {
      secondary = trait.stackable ? secondary + trait.percent : trait.percent;
      secondaryDone = !trait.stackable;
    }
  }
  return generic + secondary;
}

export function initialAreaOwnerBonus(scene, frame, object, mapping) {
  const category = object.fxState?.wire?.encodedField_cc;
  if (scene.assetVersion !== '70.820.1' || category !== mapping.category ||
      !Number.isInteger(object.playerIndex) || object.playerIndex < 0 ||
      !scene.roster.some(player => player.playerIndex === object.playerIndex && player.brawlerId === mapping.ownerId)) return;

  // 887bd4 follows the player's actor reference. Saved frames expose actor
  // observations, so only a unique matching hero at activation is usable.
  const owners = frame.objects.filter(actor => actor.kind === 'character' && actor.playerIndex === object.playerIndex &&
    (actor.renderState?.characterType === 0 || !Number.isInteger(actor.renderState?.characterType)));
  const owner = owners[0];
  if (owners.length !== 1 || owner.resourceId !== mapping.ownerId || owner.teamIndex !== object.teamIndex ||
      owner.renderState?.characterType !== 0 || !(owner.health > 0)) return;
  const traits = owner.renderState.baseTraits;
  if (!Array.isArray(traits?.indices)) return;
  if (traits.present === false && traits.indices.length === 0) return 0;
  if (traits.present !== true || typeof traits.flag_20 !== 'boolean') return;
  return areaSizeTraitPercent(traits, category, mapping, 'initial-area');
}

export function observeAreaOwnerWrites(scene, frame, previous) {
  if (scene.assetVersion !== '70.820.1' || scene.nativeVersion !== '70.757' ||
      scene.observerContext?.ownPlayerIndex !== -1 || frame.complete !== true ||
      frame.generation !== scene.generation || !Array.isArray(scene.roster)) return;

  const actors = (frame.objects ?? []).filter(object => object.kind === 'character');
  const types = new Map(), owners = new Map();
  // player+70 keeps the id of its last writer across ticks (null: unknown writer).
  // Without an unbroken chain of observed ticks every slot is unknown.
  const lastWriters = new Map(previous?.tick === frame.tick - 1 ? previous.lastWriters : []);
  for (const actor of actors) {
    const type = actor.renderState?.characterType;
    const known = Number.isInteger(actor.objectId) && Number.isInteger(actor.resourceId) &&
      Number.isInteger(type) && type >= 0 && type <= 31 && actor.bodyComplete !== false;
    types.set(actor.objectId, known && !types.has(actor.objectId) ? {resourceId:actor.resourceId,type} : null);
  }

  // f9f938..f9f98c writes player+70 before applying the received type
  // override. Only a previous effective 0/26 writes at the current slot.
  // The last possible writer in received object order determines that slot.
  if (previous?.tick === frame.tick - 1) {
    const slots = new Set(scene.roster.map(player => player.playerIndex));
    for (const actor of actors) {
      const old = previous.types.get(actor.objectId);
      const known = old && old.resourceId === actor.resourceId && types.get(actor.objectId) != null;
      if (known && old.type !== 0 && old.type !== 26) continue;
      // A new actor: the constructor sets the override +0xc0 to -1 (f9f56c/f9f608), so f9f94c..f9f97c tests
      // its CharacterData type (data+0x304). That type is taken as the received one at birth (provisional: a
      // birth override is not visible). An 8-Bit turret (Minion_Building, 4) therefore leaves 8-Bit as owner.
      const born = types.get(actor.objectId)?.type;
      if (!old && Number.isInteger(born) && born !== 0 && born !== 26) continue;
      if (!Number.isInteger(actor.playerIndex)) {
        owners.clear();
        for (const slot of slots) lastWriters.set(slot, null);
      } else if (slots.has(actor.playerIndex)) {
        owners.set(actor.playerIndex, known ? actor : null);
        lastWriters.set(actor.playerIndex, known ? actor.objectId : null);
      }
    }
  }
  return {tick:frame.tick,types,owners,lastWriters};
}

// 887bd4 resolves player+70 through the object manager (fdf874) and returns 0
// when that object no longer exists: an area born after its owner's hero was
// removed keeps the base scale (Chester's and Spike's late areas).
export function goneAreaOwnerBonus(scene, frame, object, observation) {
  if (observation?.tick !== frame.tick || !Number.isInteger(object.playerIndex) || object.playerIndex < 0 ||
      scene.roster.filter(row => row.playerIndex === object.playerIndex).length !== 1) return;
  const writer = observation.lastWriters?.get(object.playerIndex);
  if (Number.isInteger(writer) && !frame.objects.some(row => row.objectId === writer)) return 0;
}

export function emptyObservedAreaOwnerBonus(scene, frame, object, observation) {
  const owner = observation?.owners.get(object.playerIndex);
  if (!owner || owner.renderState?.characterType !== 0 || !Number.isInteger(owner.health) || owner.health <= 0 ||
      !Number.isInteger(object.teamIndex) || owner.teamIndex !== object.teamIndex) return;
  const slots = scene.roster.filter(row => row.playerIndex === object.playerIndex);
  if (slots.length !== 1 || slots[0].brawlerId !== owner.resourceId) return;
  if (frame.objects.filter(row => row.kind === 'areaEffect' && row.objectId === object.objectId).length !== 1) return;
  const traits = owner.renderState.baseTraits;
  // 887bd4 reads the reconstructed primary trait list. The spectator's
  // secondary list is null in this client. An explicit empty list proves zero.
  if (traits?.present === false && Array.isArray(traits.indices) && traits.indices.length === 0) return 0;
}

export function scaledAreaLoopSource(scene, frame, object, resource, profile, current, ownerId, mapping, diagnostic, context = frame.projectileContext) {
  // A completed Hot Zone belongs to its capturing team. It has no player or player traits.
  const teamArea = ownerId === null;
  const ownerMatches = teamArea ? object.playerIndex === -1 && [0, 1].includes(object.teamIndex) :
    scene.roster.some(row => row.playerIndex === object.playerIndex && row.brawlerId === ownerId);
  const override = teamArea ? -1 : context?.playerTeamOverrides?.[object.playerIndex];
  const wire = object.fxState?.wire, scale = resource.loopingEffectScale, source = resource.loopingEffect;
  const endpoints = Number.isInteger(scale) ? [scale, scale] : scale;
  if (!ownerMatches || scene.observerContext?.ownPlayerIndex !== -1 ||
      !Number.isInteger(wire?.field_b0) || wire.field_b0 < 0 || wire.field_b0 > 1023 ||
      !Number.isInteger(wire.field_bc) || wire.field_bc < 0 || (!Array.isArray(endpoints) || endpoints.length !== 2 || !endpoints.every(Number.isInteger)) ||
      ![object.position?.x, object.position?.y, object.position?.z].every(Number.isInteger))
    throw Error(diagnostic+'-loop-input-unavailable');
  if (!current && (context?.teamPolicy !== 'native-non-br' || !Number.isInteger(context.viewTeam) ||
      !Number.isInteger(object.teamIndex) || !Number.isInteger(override))) throw Error(diagnostic+'-team-unavailable');
  const blue = current ? current.blue : (override === -1 ? object.teamIndex : override) === context.viewTeam;
  const effectName = blue ? source : profile.effects[source]?.['Enemy Version']?.name;
  if (!profile.effects[effectName] || (!blue && effectName !== source + '_red')) throw Error(diagnostic+'-loop-definition-unavailable');
  // f99820 uses the received 0–1000 progress, including its integer truncation.
  // 888f3c applies owner traits, then the positive wire override in thousandths.
  const percent = endpoints[0] + Math.trunc((endpoints[1] - endpoints[0]) * wire.field_b0 / 1000);
  const bonus = teamArea ? 0 : ownerSizeBonus(frame, object, mapping, ownerId, diagnostic);
  const scaled = bonus === 0 ? f(percent * f(.01)) : f(f(percent * f(.0001)) * (100 + bonus));
  return {blue, effectName, controllerScale: wire.field_bc > 0 ? f(scaled * f(wire.field_bc * f(.001))) : scaled};
}
