// v70.757 CharacterView 876d70..876dc8: ordinary intact-forest target is
// .5, except attack/charge/reveal. 876818 takes min(baseAlpha, target).
// The complete reveal producer (Character+159) is not in the wire contract;
// keep that limitation explicit instead of inventing an enemy-hide decision.
export const NATIVE_BUSH_OPACITY = .5;
export const REFERENCE_BUSH_OPACITY = NATIVE_BUSH_OPACITY;
// 876760..876770: a received renderState.flag_264 (Leon's super, the buddy lollipop's
// LeonBuddyInvisibilityStatusEffect) sets the target to .2 before the forest rule.
// 876780..8767b0: baseAlpha = min(1, characterFx.base.field_48 / 5); 876818 keeps the smaller.
// Shown to the spectator on both teams (mailbox 0452/0454, private/leon-invisibility-0450).
export const NATIVE_INVISIBLE_OPACITY = .2;
// status_effects_skin rows GhostIncorporeal, GhostIncorporealOvercharged, MutantGhostIncorporeal and
// MegaBossGhostIncorporeal (UseColorMod, add 255/255/255). The 0.5 body alpha is provisional (暫定): the
// native alpha source for this state has not been read in libg.
const GHOST_INCORPOREAL_STATUS = new Set([156, 157, 248, 358]);
const GHOST_INCORPOREAL_OPACITY = .5;

export function bushPresentationContext(map, frame) {
  return {map, frame, open: new Set(frame?.openTiles ?? []),
    tileStateKnown: Array.isArray(frame?.openTiles) && typeof frame?.tileOriginalOpen === 'string'};
}

function forestPresentation(context, object, opacity) {
  const normal = reason => ({insideBush: false, opacity: 1, reason});
  if (context.frame?.preview === true || object?.kind !== 'character') return normal('outside-recorded-character');
  const {map} = context, position = object.position;
  if (!map || !(map.unitsPerTile > 0) || ![position?.x, position?.y].every(Number.isFinite)) return normal('foot-position-unavailable');
  const column = Math.floor(position.x / map.unitsPerTile), row = Math.floor(position.y / map.unitsPerTile);
  if (column < 0 || row < 0 || column >= map.width || row >= map.height) return normal('outside-map');
  const index = row * map.width + column, code = map.rows[row]?.[column], tile = map.tileTypes?.[code];
  if (tile?.forest !== true) return {...normal('not-forest'), column, row, index, code};
  if (!context.tileStateKnown) return {...normal('bush-destruction-state-unavailable'), column, row, index, code};
  const destroyed = context.open.has(index) || context.frame.tileOriginalOpen[index] === '1';
  const state = object.renderState ?? object.raw ?? {};
  const revealed = state.flag_240 === true || state.flag_241 === true || state.flag_265 === true
    || state.flag_159 === true || object.statusEffectState?.forceShow === true;
  return {insideBush: !destroyed, opacity: destroyed || revealed ? 1 : opacity,
    reason: destroyed ? 'destroyed-forest' : revealed ? 'observed-reveal-or-attack' : 'intact-forest-at-foot',
    column, row, index, code, tileType: tile.name, destroyed,
    opacitySource: 'native ordinary forest target 0.5; complete reveal history unavailable',
    nativeAlphaTargetRecovered: true, nativeVisibilityRecovered: false};
}

export function actorBushPresentation(context, object, opacity = REFERENCE_BUSH_OPACITY) {
  const presentation = forestPresentation(context, object, opacity);
  if (context.frame?.preview === true || object?.kind !== 'character') return presentation;
  const state = object.renderState ?? object.raw ?? {}, invisible = state.flag_264 === true;
  const field48 = object.characterFx?.base?.field_48;
  let baseAlpha = Number.isInteger(field48) ? Math.min(1, field48 / 5) : 1;
  // Shade's incorporeal super (GhostIncorporeal* rows): the white status colour is drawn see-through.
  if ((object.statusEffectEntries ?? []).some(entry => GHOST_INCORPOREAL_STATUS.has(entry?.statusEffectIndex)))
    baseAlpha = Math.min(baseAlpha, GHOST_INCORPOREAL_OPACITY);
  const target = invisible ? NATIVE_INVISIBLE_OPACITY : presentation.opacity;
  if (!invisible && baseAlpha >= 1) return presentation;
  return {...presentation, opacity: Math.min(baseAlpha, target), invisible, baseAlpha,
    reason: invisible ? 'received-invisibility-flag-264' : presentation.reason,
    opacitySource: invisible ? 'native flag_264 target 0.2 before the forest rule; min(field_48/5)' : presentation.opacitySource};
}
