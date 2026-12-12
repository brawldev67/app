// Pure projection of the native contracts in mailbox0229. No clocks, history,
// drawing, I/O or mutation. Team indexes stay0/1; the view chooses their order.
// The four-team HUD (65) has three opponent panels. Gem Heist (90) has a separate target.
export function hasTwoTeamGemHUD(mode){return mode===0||mode===33||mode===46;}
const KINDS = Object.freeze({0:'gemGrab',33:'gemGrab',46:'gemGrab',2:'heist',3:'bounty',5:'brawlBall',17:'hotZone',51:'hotZone',20:'knockout',35:'knockout',43:'knockout',50:'knockout'});
const TWO_BASE_HEALTH_MODES = new Set([2, 11, 70, 87, 88, 89]);

// These variations receive both structure HP values and use structure_health_1/2.
export function hasTwoBaseHealthHUD(gameMode) {
  return TWO_BASE_HEALTH_MODES.has(gameMode);
}

const integer = value => Number.isSafeInteger(value);
const uint = (value, maximum) => integer(value) && value >= 0 && value <= maximum ? value : null;
const flag = value => typeof value === 'boolean' ? value : null;
const teamIndex = value => value === 0 || value === 1 ? value : null;

function uniquePlayers(rows) {
  const result = new Map();
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!integer(row?.playerIndex) || row.playerIndex < 0) continue;
    result.set(row.playerIndex, result.has(row.playerIndex) ? null : row);
  }
  return result;
}

function observedPlayerScore(update) {
  // fddde18/fddea4: the absent optional score explicitly writes0. An absent
  // update row, absent presence flag or missing present value remains unknown.
  if (update?.hasField_192 === false) return 0;
  return update?.hasField_192 === true ? uint(update.field_193, 255) : null;
}

function knownSum(values) {
  return values && values.length && values.every(value => value !== null)
    ? values.reduce((sum, value) => sum + value, 0) : null;
}

function knownAny(values) {
  if (!values?.length) return null;
  if (values.some(value => value === true)) return true;
  return values.every(value => value === false) ? false : null;
}

function nativePercent(score, target) {
  if (score === null || target === null || target <= 0) return null;
  // fdb7b4..fdb884: f32(sum*100), f32 division, f32+0.5, truncation.
  const f = Math.fround;
  return Math.trunc(f(f(f(f(score) * f(100)) / f(target)) + f(0.5)));
}

/**
 * scene: projected live scene or timeline ({gameMode, roster, modeData}).
 * frame: projected frame ({hudState, objects}). Missing observations return null.
 *
 * Common: {gameMode, kind, supported, teams:[{teamIndex,score}], players, characters}.
 * mode0/3/5: teams[].score and players[].score are observed snapshot totals.
 * mode17: teams[].percent, zoneScores[].scores[team], targetScore.
 * mode2: teams[].percent is already the safe HP percentage.
 * mode3: teams/players[].hasSpecialStar, characters[].bountyStars (by objectId).
 * mode20: roundIndex/roundNumber/roundCount/rounds, eliminationMarksEnabled,
 *         teams[].score=known round wins, teams[].aliveCount, players[].alive.
 * Brawl Ball's existing goal animation and clock remain separate.
 */
export function deriveSixModeHudState(scene, frame) {
  const gameMode = integer(scene?.gameMode) ? scene.gameMode : null;
  const kind = KINDS[gameMode] ?? (hasTwoBaseHealthHUD(gameMode) ? 'baseHealth' : null);
  const state = {gameMode, kind, supported:kind !== null, teams:[], players:[], characters:[]};
  if (!state.supported) return state;

  const hud = frame?.hudState ?? {}, mode = hud.mode ?? {};
  const sourceRoster = Array.isArray(scene?.roster) ? scene.roster : [];
  const rosterMap = uniquePlayers(sourceRoster);
  const rosterKnown = sourceRoster.length > 0 && rosterMap.size === sourceRoster.length
    && sourceRoster.every(row => rosterMap.get(row?.playerIndex) === row && teamIndex(row?.teamIndex) !== null);
  const roster = rosterKnown ? sourceRoster : [];
  const updates = uniquePlayers(hud.playerUpdates), playerStates = uniquePlayers(hud.playerState);
  const teams = [0,1].map(team => ({teamIndex:team, score:null}));
  state.teams = teams;
  const members = team => {
    const rows = state.players.filter(row => row.teamIndex === team);
    return rosterKnown && rows.length ? rows : null;
  };

  if (hasTwoTeamGemHUD(gameMode) || gameMode === 3 || gameMode === 5) {
    state.scoreKind = hasTwoTeamGemHUD(gameMode) ? 'gems' : gameMode === 3 ? 'stars' : 'goals';
    state.players = roster.map(row => ({playerIndex:row.playerIndex, teamIndex:row.teamIndex,
      score:observedPlayerScore(updates.get(row.playerIndex)),
      ...(gameMode === 3 ? {hasSpecialStar:flag(playerStates.get(row.playerIndex)?.flag_15c)} : {})}));
    for (const team of teams) {
      const rows = members(team.teamIndex);
      team.score = knownSum(rows?.map(row => row.score));
      if (gameMode === 3) team.hasSpecialStar = knownAny(rows?.map(row => row.hasSpecialStar));
    }
  }

  if (hasTwoTeamGemHUD(gameMode)) {
    const deadline = uint(mode.field_12b, 65535);
    state.countdown = {active:deadline === null ? null : deadline !== 0,
      endTick:deadline === null || deadline === 0 ? null : deadline};
  }

  if (hasTwoBaseHealthHUD(gameMode)) {
    const pair = Array.isArray(mode.field_17b) && mode.field_17b.length === 2 ? mode.field_17b : null;
    for (const team of teams) team.percent = pair ? uint(pair[team.teamIndex],127) : null;
  }

  if (gameMode === 17 || gameMode === 51) {
    state.scoreKind = 'zonePoints';
    const count = uint(mode.field_12c,7), values = mode.entries_12d;
    const zonesKnown = count !== null && Array.isArray(values) && values.length === count;
    const maximum = uint(scene?.modeData?.field_e0,0x7fffffff);
    const divisor = count === null ? null : Math.max(count,1);
    const target = maximum !== null && maximum > 0 && divisor !== null
      ? Math.trunc(maximum/divisor)*divisor : null;
    state.zoneCount = count;
    state.targetScore = target !== null && target > 0 ? target : null;
    state.zoneScores = zonesKnown ? values.map((pair,index) => ({zoneIndex:index,
      scores:[0,1].map(team => Array.isArray(pair) && pair.length === 2 ? uint(pair[team],127) : null)})) : [];
    for (const team of teams) {
      // An explicitly received zero objective count has a known sum of zero.
      team.score = !zonesKnown ? null : count === 0 ? 0 : knownSum(state.zoneScores.map(zone => zone.scores[team.teamIndex]));
      team.percent = nativePercent(team.score,state.targetScore);
    }
  }

  if (gameMode === 3) {
    state.characters = (Array.isArray(frame?.objects) ? frame.objects : [])
      .filter(object => (object?.kind === 'character' || object?.classId === 0) && integer(object.objectId))
      .map(object => {
        const score = uint(object.renderState?.field_274,255);
        return {objectId:object.objectId,
          playerIndex:integer(object.playerIndex) && object.playerIndex >= 0 ? object.playerIndex : null,
          teamIndex:teamIndex(object.teamIndex), bountyStars:score === null ? null : score+2};
      });
  }

  if (kind === 'knockout') {
    state.scoreKind = 'roundWins';
    const count = uint(scene?.modeData?.field_3a0,100), values = mode.entries_134;
    state.roundCount = count !== null && count > 0 ? count : null;
    state.roundIndex = uint(mode.field_132,7);
    state.roundNumber = state.roundIndex !== null && state.roundCount !== null && state.roundIndex < state.roundCount
      ? state.roundIndex+1 : null;
    state.rounds = Array.isArray(values) ? values.map((value,index) => ({roundIndex:index,
      isCurrent:state.roundIndex === null ? null : state.roundIndex === index,
      outcome:value === -1 ? 'unresolved' : value === 100 ? 'draw' : teamIndex(value) !== null ? 'teamWin' : null,
      winnerTeamIndex:teamIndex(value)})) : [];
    state.roundResultsAvailable = state.roundCount !== null && state.rounds.length === state.roundCount
      && state.rounds.every(round => round.outcome !== null);
    state.eliminationMarksEnabled = flag(mode.field_131);
    state.players = roster.map(row => {
      const alive = state.eliminationMarksEnabled === true ? flag(playerStates.get(row.playerIndex)?.flag_150) : null;
      return {playerIndex:row.playerIndex, teamIndex:row.teamIndex, alive, eliminated:alive === null ? null : !alive};
    });
    for (const team of teams) {
      team.score = state.roundResultsAvailable ? state.rounds.filter(round => round.winnerTeamIndex === team.teamIndex).length : null;
      team.aliveCount = knownSum(members(team.teamIndex)?.map(row => row.alive === null ? null : Number(row.alive)));
    }
  }
  return state;
}
