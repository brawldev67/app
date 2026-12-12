// Which side a health badge shows.
// Player+0x2a8 (tags 0x155/0x156, projected as playerTeamOverrides) holds the side a controlled Hero currently
// fights for, e.g. while Willow's Super controls it; -1 keeps the original team.
// The native game switches the bar of the local player only (Pro 0498, 0x877d8c); the spectator viewer shows the
// current side for every Hero. This is a viewer display policy, not native spectator parity.
const validTeam = value => Number.isInteger(value) && value >= 0;

export function frameTeamOverrides(frame) {
  return (frame?.projectileOwnerContext ?? frame?.projectileContext)?.playerTeamOverrides ?? null;
}

export function healthBarTeam(object, {kind = 'player', row = null, overrides = null} = {}) {
  const original = validTeam(object?.teamIndex) ? object.teamIndex : kind === 'player' && validTeam(row?.teamIndex) ? row.teamIndex : null;
  const override = kind === 'player' && Number.isInteger(object?.playerIndex) ? overrides?.[object.playerIndex] : undefined;
  return validTeam(override) && validTeam(original) && override !== original
    ? {team: override, original, source: 'player-team-override'}
    : {team: original, original, source: null};
}
