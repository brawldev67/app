// Pure data mapping for the match-end stats screen (no DOM, no WebGL).
//
// Inputs accepted by endScreenModel(result, roster):
//   - the session API JSON ({data: {result, loading}}): publicBattleResult names
//   - publicBattleResult data itself ({players: [...], gameModeVariation, ...})
//   - the raw end-fields capture ({result: {players, progression, field_a0, ...}})
// roster: loading players ({index, tag, brawlers}), bootstrap players
// ({tag, accountId, characters}), or viewer roster rows ({playerIndex, tag, ...}).
//
// Rules (from Astra): the end array order is never a playerIndex. Players are
// joined to the roster by tag (or accountId) plus brawler. Unconfirmed fields
// keep raw names. A missing value stays null (drawn empty), never 0.

import {resultStartAnimation} from './battle-end-pose-clock.mjs';

const integer = value => Number.isSafeInteger(value) ? value : null;
const cell = (value, source) => (value === null || value === undefined) ? {value: null, source: null} : {value, source};

// Native stats rows (v70 0x9dbf70..0x9dc390, 'stat_%d_player_%d'):
// row 1 '%d / %d' kills/deaths, row 2 damage, row 3 healing, row 4 damage taken,
// row 5 the game-mode stat (GMV type from progression +184).
export const STAT_ROWS = Object.freeze([
  {row: 1, key: 'killsDeaths', basis: 'native: "%d / %d" with entry+6c (kills) and +70 (deaths)'},
  {row: 2, key: 'damageDealt', basis: 'native: entry+74 = player+90'},
  {row: 3, key: 'healing', basis: 'native: entry+78 = player+94'},
  {row: 4, key: 'damageTaken', basis: 'native: entry+7c = player+98'},
  {row: 5, key: 'gameModeStat', basis: 'native: entry+80 = player+a0; type 3 divided by 20 before formatting'},
]);

/** Normalise any accepted result shape to {meta, players[]} with source paths. */
export function normaliseResult(input) {
  if (!input || typeof input !== 'object') throw Error('Battle result object required');
  const api = input.data?.result ? input.data : null;
  if (api) return {...publicShape(api.result, 'data.result'), loading: api.loading?.players ?? null};
  if (input.result?.players && input.result?.progression) return {...rawShape(input.result, 'result'), loading: null};
  if (Array.isArray(input.players)) return {...publicShape(input, ''), loading: null};
  throw Error('Unknown battle result shape');
}

function join(prefix, key) {
  return prefix ? prefix + '.' + key : key;
}

function publicShape(result, prefix) {
  const meta = {
    gameType: cell(integer(result.gameType), join(prefix, 'gameType')),
    resultCode: cell(integer(result.resultCode), join(prefix, 'resultCode')),
    roundResultCode: cell(integer(result.ranked?.roundResultCode), join(prefix, 'ranked.roundResultCode')),
    gameModeVariation: cell(integer(result.gameModeVariation), join(prefix, 'gameModeVariation')),
    gameModeStatType: cell(integer(result.gameModeStatType), join(prefix, 'gameModeStatType')),
    durationSeconds: cell(integer(result.durationSeconds), join(prefix, 'durationSeconds')),
    mapId: cell(integer(result.map?.id), join(prefix, 'map.id')),
    displayRank: cell(typeof result.displayRank === 'boolean' ? result.displayRank : null, join(prefix, 'displayRank')),
    statsDecoded: result.statsDecoded === true,
  };
  const players = result.players.map((player, at) => {
    const base = join(prefix, `players[${at}]`);
    return {
      endArrayPosition: at,
      tag: typeof player.tag === 'string' ? player.tag : null,
      accountId: null,
      name: cell(typeof player.name === 'string' ? player.name : null, base + '.name'),
      brawlerId: cell(integer(player.brawlers?.[0]?.id), base + '.brawlers[0].id'),
      skinId: cell(integer(player.skins?.[0]?.id), base + '.skins[0].id'),
      powerLevel: cell(integer(player.powerLevels?.[0]), base + '.powerLevels[0]'),
      isLocalPlayer: cell(typeof player.isLocalPlayer === 'boolean' ? player.isLocalPlayer : null, base + '.isLocalPlayer'),
      isEnemy: cell(typeof player.isEnemy === 'boolean' ? player.isEnemy : null, base + '.isEnemy'),
      isMvp: cell(typeof player.isMvp === 'boolean' ? player.isMvp : null, base + '.isMvp'),
      kills: cell(integer(player.stats?.kills), base + '.stats.kills'),
      deaths: cell(integer(player.stats?.deaths), base + '.stats.deaths'),
      damageDealt: cell(integer(player.stats?.damageDealt), base + '.stats.damageDealt'),
      healing: cell(integer(player.stats?.healing), base + '.stats.healing'),
      damageTaken: cell(integer(player.stats?.damageTaken), base + '.stats.damageTaken'),
      gameModeStat: cell(integer(player.gameModeStat?.value), base + '.gameModeStat.value'),
      bannedBrawlerId: cell(integer(player.bannedBrawler?.id) || null, base + '.bannedBrawler.id'),
      equipment: player.equipment && typeof player.equipment === 'object' ? player.equipment : null,
      // Raw-named and not displayed: trophies/rankedRank are not confirmed as what the screen shows.
      raw: {trophies: player.trophies ?? null, rankedRank: player.rankedRank ?? null, scoreChanges: player.scoreChanges ?? null},
    };
  });
  return {meta, players};
}

function rawShape(result, prefix) {
  const progression = result.progression ?? {};
  const meta = {
    gameType: cell(integer(result.field_a0), join(prefix, 'field_a0')),
    resultCode: cell(integer(result.field_a4), join(prefix, 'field_a4')),
    roundResultCode: cell(null, null),
    gameModeVariation: cell(integer(progression.field_168), join(prefix, 'progression.field_168')),
    gameModeStatType: cell(integer(progression.field_184), join(prefix, 'progression.field_184')),
    durationSeconds: cell(integer(progression.field_238), join(prefix, 'progression.field_238')),
    mapId: cell(integer(progression.reference_188?.id) || null, join(prefix, 'progression.reference_188.id')),
    displayRank: cell(typeof result.flag_109 === 'boolean' ? result.flag_109 : null, join(prefix, 'flag_109')),
    statsDecoded: result.statsDecoded === true,
  };
  const players = result.players.map((player, at) => {
    const base = join(prefix, `players[${at}]`);
    return {
      endArrayPosition: at,
      tag: typeof player.tag === 'string' ? player.tag : null,
      accountId: Array.isArray(player.accountId) ? player.accountId.join(':') : null,
      name: cell(typeof player.name === 'string' ? player.name : null, base + '.name'),
      brawlerId: cell(integer(player.characters?.[0]?.id), base + '.characters[0].id'),
      skinId: cell(integer(player.skins?.[0]?.id), base + '.skins[0].id'),
      powerLevel: cell(integer(player.powerLevels?.[0]), base + '.powerLevels[0]'),
      isLocalPlayer: cell(typeof player.flag_00 === 'boolean' ? player.flag_00 : null, base + '.flag_00 (isLocalPlayer)'),
      isEnemy: cell(typeof player.flag_01 === 'boolean' ? player.flag_01 : null, base + '.flag_01 (isEnemy)'),
      isMvp: cell(typeof player.flag_02 === 'boolean' ? player.flag_02 : null, base + '.flag_02 (isMvp)'),
      kills: cell(integer(player.stats?.kills), base + '.stats.kills'),
      deaths: cell(integer(player.stats?.deaths), base + '.stats.deaths'),
      damageDealt: cell(integer(player.stats?.damageDealt), base + '.stats.damageDealt'),
      healing: cell(integer(player.stats?.healing), base + '.stats.healing'),
      damageTaken: cell(integer(player.stats?.damageTaken), base + '.stats.damageTaken'),
      gameModeStat: cell(integer(player.field_a0), base + '.field_a0 (gameModeStat)'),
      bannedBrawlerId: cell(integer(player.reference_110?.id) || null, base + '.reference_110.id'),
      raw: {trophies: player.trophies ?? null, field_58: player.field_58 ?? null, values_38: player.values_38 ?? null},
    };
  });
  return {meta, players};
}

const rosterBrawler = row => integer(row?.brawlers?.[0]?.id ?? row?.characters?.[0]?.character?.id ?? row?.characters?.[0]?.id ?? row?.brawlerId ?? row?.characterId);
const rosterAccount = row => Array.isArray(row?.accountId) ? row.accountId.join(':') : (typeof row?.accountId === 'string' ? row.accountId : null);

/** Join one end player to the roster. Returns {playerIndex, basis} or nulls. */
export function joinRoster(player, roster) {
  if (!Array.isArray(roster) || !roster.length) return {playerIndex: null, basis: 'no-roster'};
  const candidates = roster.map((row, position) => ({row, position})).filter(({row}) =>
    (player.tag && row.tag === player.tag) || (player.accountId && rosterAccount(row) === player.accountId));
  if (!candidates.length) return {playerIndex: null, basis: 'no-tag-or-account-match'};
  const brawler = player.brawlerId.value;
  const matching = brawler === null ? [] : candidates.filter(({row}) => rosterBrawler(row) === brawler);
  const chosen = matching.length === 1 ? matching[0] : null;
  if (!chosen) {
    return {playerIndex: null, basis: matching.length > 1 ? 'ambiguous-tag+brawler' : 'tag-matched-but-brawler-differs-or-missing'};
  }
  const row = chosen.row;
  const index = integer(row.playerIndex) ?? integer(row.index);
  const key = player.tag && row.tag === player.tag ? 'tag' : 'accountId';
  return index !== null
    ? {playerIndex: index, basis: `${key}+brawler; roster ${Number.isInteger(row.playerIndex) ? 'playerIndex' : 'index'}`}
    : {playerIndex: chosen.position, basis: `${key}+brawler; roster array position (no explicit index in roster row)`};
}

// gameModeStatType the fixed reader decoded from real 23456 messages, per
// gameModeVariation (private/end-mode-icons-0376/decoded-examples.json):
// Gem Grab 5, Heist 4, Bounty 2, Brawl Ball 1, Hot Zone 3, Knockout 0.
const OBSERVED_STAT_TYPES = Object.freeze({0: 5, 2: 4, 3: 2, 5: 1, 17: 3, 20: 0});

/** Per-player rows for the screen. Every value carries its source field. */
export function endScreenModel(result, roster, {mapId = null, defaultSkins = null} = {}) {
  const {meta, players, loading} = normaliseResult(result);
  const rosterRows = roster ?? loading ?? null;
  // The received result carries no map; the running scene knows it.
  if (meta.mapId.value === null && Number.isInteger(mapId)) meta.mapId = cell(mapId, 'scene.mapId');
  // Results saved before the 23456 reader was fixed (2026-11-19 15:16 JST) lack the
  // stat type although each player's gameModeStat value is present.
  const observedType = OBSERVED_STAT_TYPES[meta.gameModeVariation.value];
  if (meta.gameModeStatType.value === null && observedType !== undefined && players.some(player => player.gameModeStat.value !== null)) {
    meta.gameModeStatType = cell(observedType, `type read from received 23456 for gameModeVariation ${meta.gameModeVariation.value} (older saved result without the field)`);
  }
  const statType = meta.gameModeStatType.value;
  const rows = players.map(player => {
    const joined = joinRoster(player, rosterRows);
    const rosterRow = Array.isArray(rosterRows) ? rosterRows.find(row => integer(row.playerIndex ?? row.index) === joined.playerIndex) : null;
    const heroBrawlerId = integer(rosterRow?.brawlerId) ?? player.brawlerId.value;
    // Appearance depends on the reported brawler, including anonymous result rows.
    // Keep identity binding and the packet's actual skin as separate data.
    const heroSkinId = defaultSkins ? integer(defaultSkins[heroBrawlerId]) : integer(rosterRow?.skinId) ?? player.skinId.value;
    const team = player.isEnemy.value === true ? 'red' : player.isEnemy.value === false ? 'blue' : null;
    let gmvDisplay = player.gameModeStat.value;
    if (gmvDisplay !== null && statType === 3) gmvDisplay = Math.trunc(gmvDisplay / 20);
    const both = player.kills.value !== null && player.deaths.value !== null;
    return {
      playerIndex: joined.playerIndex,
      joinBasis: joined.basis,
      endArrayPosition: player.endArrayPosition,
      tag: player.tag,
      team,
      isEnemy: player.isEnemy,
      teamSource: player.isEnemy.source ? player.isEnemy.source + ' (packet perspective, not the viewer)' : null,
      name: player.name,
      brawlerId: player.brawlerId,
      skinId: player.skinId,
      heroSkinId,
      heroBrawlerId,
      powerLevel: player.powerLevel,
      isLocalPlayer: player.isLocalPlayer,
      isMvp: player.isMvp,
      bannedBrawlerId: player.bannedBrawlerId,
      // Gadget, star power, hypercharge and gears ({gadget:{id}, starPower:{id}, ...}).
      equipment: player.equipment ?? (rosterRow?.equipment && typeof rosterRow.equipment === 'object' ? rosterRow.equipment : null),
      stats: {
        kills: player.kills,
        deaths: player.deaths,
        damageDealt: player.damageDealt,
        healing: player.healing,
        damageTaken: player.damageTaken,
        gameModeStat: player.gameModeStat,
      },
      // Strings as the native rows format them; empty when the value is absent.
      display: {
        1: both ? `${player.kills.value} / ${player.deaths.value}` : '',
        2: player.damageDealt.value === null ? '' : String(player.damageDealt.value),
        3: player.healing.value === null ? '' : String(player.healing.value),
        4: player.damageTaken.value === null ? '' : String(player.damageTaken.value),
        5: gmvDisplay === null || !statType ? '' : String(gmvDisplay),
      },
      raw: player.raw,
    };
  });
  markHighlights(rows);
  const teamSizes = {};
  for (const row of rows) if (row.team) teamSizes[row.team] = (teamSizes[row.team] ?? 0) + 1;
  return {
    format: 'bsinfo-end-screen-model',
    meta,
    teamSizes,
    statRows: statType ? 5 : 4,
    statRowsBasis: statType
      ? 'gameModeStatType != 0: fifth row shown (bg label 5_rows); provisional'
      : 'gameModeStatType 0 or absent: bg label 4_rows; provisional',
    // Ranked/round finality is not decoded. The caller decides whether this
    // result is a "final match" stats screen.
    finality: {
      finalMatchStatsConfirmed: false,
      reason: 'ranked round/finality conditions are not confirmed; gameType/resultCode kept raw',
      gameType: meta.gameType,
      resultCode: meta.resultCode,
    },
    // Team modes, packet perspective: 0 own team won, 1 lost (matches ownTeamWins/enemyTeamWins over saved ranked rounds).
    outcome: {value: OUTCOMES[meta.roundResultCode.value ?? meta.resultCode.value] ?? null, basis: 'roundResultCode or resultCode: 0 victory, 1 defeat, 2 draw'},
    players: rows,
  };
}

/** Highlight (stat cell label "mvp") when a value equals the maximum among
 * players and is > 0. Rows 2-4 compare with popup+1d8/1dc/1e0 in native code;
 * those being maxima is inferred. Rows 1 and 5 are provisional. */
function markHighlights(rows) {
  const keyFor = {1: 'kills', 2: 'damageDealt', 3: 'healing', 4: 'damageTaken', 5: 'gameModeStat'};
  for (const [row, key] of Object.entries(keyFor)) {
    const values = rows.map(entry => entry.stats[key].value).filter(value => value !== null);
    const maximum = values.length ? Math.max(...values) : null;
    for (const entry of rows) {
      entry.highlight ??= {};
      const value = entry.stats[key].value;
      entry.highlight[row] = maximum !== null && maximum > 0 && value === maximum;
    }
  }
}

/** Pick SC parts per mode from game_mode_variations.csv layout columns. */
export function selectEndLayout(model, layoutsTable) {
  const variation = model.meta.gameModeVariation.value;
  const row = variation === null ? null : layoutsTable?.byVariation?.[String(variation)] ?? null;
  const cards = row?.BattleEndPopupInfoCardsLayout || null;
  const containers = row?.BattleEndPopupBrawlerContainersLayout || null;
  const teamSize = Number(row?.TeamSize) || null;
  let stats = null;
  if (cards === 'player_info_cards') stats = teamSize === 1 ? 'stats_duels' : 'stats_3v3';
  else if (cards === 'player_info_cards_2v2') stats = 'stats_2v2';
  else if (cards === 'player_info_cards_5v5') stats = 'stats_5v5';
  return {
    variation,
    modeName: row?.Name ?? null,
    modeTid: row?.TID ?? null,
    teamSize,
    teamCount: Number(row?.TeamCount) || null,
    infoCardsLayout: cards,
    brawlerContainersLayout: containers,
    statsLayout: stats,
    view: stats ? 'stats' : cards ? 'info-card' : null,
    basis: 'csv BattleEndPopupInfoCardsLayout/TeamSize -> stats_screen_center child; native selection of stats_2v2/3v3/5v5/duels not traced (provisional)',
  };
}

// ---- SC selection for the end screen (graph only; no DOM/WebGL) ----

export const OUTCOMES = ['victory', 'defeat', 'draw'];
const RESULT_TIDS = {victory: 'TID_BATTLE_END_TITLE_VICTORY', defeat: 'TID_BATTLE_END_TITLE_DEFEAT', draw: 'TID_BATTLE_END_TITLE_DRAW'};
const MATCH_TYPE_TIDS = {ranked: 'TID_BATTLE_LOG_RANKED', trophy: 'TID_BATTLE_LOG_TROPHY_MATCH', challenge: 'TID_BATTLE_LOG_CHALLENGE'};

// Info-card children that need data the viewer does not bind.
const CARD_AWAITING = ['score_container', 'rank_score_container', 'pro_league_container', 'player_kudos', 'kudos_button',
  'player_title_prestige', 'player_title', 'stat_extra', 'stat_achievement', 'badge_ph', 'add_icon',
  'tagteam_trophy_counter_anim', 'tagteam_mastery_counter_anim', 'report_player_button', 'brawler_hit_area'];

const childEntries = node => (node?.children ?? []).map(([id, name], index) => ({id, index, name: name || '#' + index}));

export const labelIndex = (node, label) => {
  for (const [frame, name] of Object.entries(node?.labels ?? {})) if (name === label) return Number(frame);
  return -1;
};

export function resolvePath(graph, exportName, path) {
  let node = graph.nodes[graph.exports[exportName]];
  if (!path) return node;
  for (const name of path.split('/')) {
    const entry = childEntries(node).find(child => child.name === name);
    if (!entry) return null;
    node = graph.nodes[entry.id];
  }
  return node;
}

function textOf(texts, lang, tid) {
  return texts?.texts?.[lang]?.[tid] ?? texts?.texts?.en?.[tid] ?? '';
}

/** Selection for the stats view: frames, hide, texts, loops per export. */
// e4e5c4 measures hero_ph with its translation cleared. e4e7e4 adds the
// new ModelNode directly to hero_area after that placeholder, at the parent origin.
function heroPlaceholderSize(graph, area, boundsForNode) {
  const ph = childEntries(area).find(entry => entry.name === 'hero_ph');
  const placed = area?.frames?.[0]?.find(entry => entry[0] === ph?.index);
  const m = graph.matrices?.[placed?.[1]];
  if (!ph || !m || !boundsForNode) return null;
  const [left,top,right,bottom] = boundsForNode(graph,ph.id);
  const width = Math.abs(m[0])*(right-left)+Math.abs(m[2])*(bottom-top);
  const height = Math.abs(m[1])*(right-left)+Math.abs(m[3])*(bottom-top);
  return width > 0 && height > 0 ? {width,height} : null;
}

const EQUIPMENT_SLOTS = [['gadget', 'gadget', 'item_ph'], ['starPower', 'sp', 'sp_ph'], ['gear1', 'gear1', 'gear1_ph'], ['gear2', 'gear2', 'gear2_ph']];
const equipmentId = value => {
  const id = typeof value === 'object' && value !== null ? value.id : value;
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

/** equip_player_N: the equipment_items_group label names the owned slots
 * (gadget_sp_gear1_gear2, gadget_sp, ...); each slot's icon_ph shows the card
 * icon. icons: end-ui/equipment-icons.json (tools/prepare-end-equipment-icons.py). */
export function equipmentSelection(equipment, icons) {
  const shown = [];
  for (const [key, label, slot] of EQUIPMENT_SLOTS) {
    const id = equipmentId(equipment?.[key]);
    const isGear = key.startsWith('gear');
    const entry = id === null ? null : isGear ? icons?.gears?.[id] : icons?.cards?.[id];
    const icon = typeof entry === 'string' ? entry : entry?.icon;
    if (icon) shown.push({key, label, slot, id, icon, level: isGear ? entry.level : null});
  }
  return {shown, label: shown.map(row => row.label).join('_'), hypercharge: equipmentId(equipment?.hypercharge) !== null};
}

function bindEquipment(base, equipment, equipmentIcons, {graph, frames, images, imageFit, add, urls}) {
  const group = `${base}/equipment_items_group`;
  const selection = equipmentSelection(equipment, equipmentIcons);
  const frame = labelIndex(resolvePath(graph, 'stats_screen_center', group), selection.label);
  if (!selection.shown.length || frame < 0) add(group, equipment ? 'no equipment label for ' + (selection.label || 'none') : 'equipment absent');
  else {
    frames[group] = frame;
    add(`${group}/temp_brawler_mode`, 'not a temporary brawler mode');
    for (const row of selection.shown) {
      const slot = `${group}/${row.slot}`;
      const url = new URL(`./end-ui/icons/${row.icon}.png`, import.meta.url).href;
      images[`${slot}/icon_ph`] = url;
      imageFit[`${slot}/icon_ph`] = 'contain';
      urls.push(url);
      if (row.level) {
        const level = labelIndex(resolvePath(graph, 'stats_screen_center', `${slot}/bg_gear`), row.level);
        if (level >= 0) frames[`${slot}/bg_gear`] = level;
      } else {
        frames[slot] = Math.max(0, labelIndex(resolvePath(graph, 'stats_screen_center', slot), 'active'));
        add(`${slot}/icon_dimmed`, 'active item');
        if (row.slot === 'item_ph') add(`${slot}/notification`, 'no notification on the stats screen');
      }
    }
  }
  if (!selection.hypercharge) add(`${base}/overcharge`, 'no hypercharge equipped');
}

// 9da918 -> 9c862c. Each side starts in BattleEnd order. On the blue
// side the local member is last in small teams, or swaps with the first in 5v5.
export function statsTeamMembers(players, team, variation) {
  const members = players.filter(row => row.team === team);
  if (team !== 'blue' || variation === 24) return members;
  const local = Math.max(0, members.findIndex(row => row.isLocalPlayer?.value === true));
  if (members.length === 2 || members.length === 3) members.push(members.splice(local, 1)[0]);
  else if (members.length === 5) [members[0], members[local]] = [members[local], members[0]];
  return members;
}

export function buildStatsSelection(graphs, model, layout, {outcome = null, lang = 'jp', texts = null, matchType = null, ranked = null, hasHero = null, modeIcons = null, equipmentIcons = null, bannedPins = null, boundsForNode = null, homeScale = null} = {}) {
  const center = graphs.stats_screen_center;
  const heroes = [], images = {}, imageFit = {}, imageBounds = {}, matrices = {}, equipmentUrls = [], banPinUrls = [], banTargets = {};
  const parts = {};
  const notes = [];
  const awaiting = [];
  const statsLayout = layout.statsLayout;
  const icons = modeIcons?.modes?.[layout.variation];
  const statType = model.meta.gameModeStatType.value;
  const fiveRows = model.statRows === 5 && !modeIcons?.disabledStatPairs?.some(([type,mode]) =>
    (type===null || type===statType) && (mode===null || mode===layout.variation));

  // stats_screen_center
  {
    const frames = {}, hide = [], text = {}, loops = {}, reasons = {};
    const add = (path, reason) => {
      hide.push(path);
      reasons[path] = reason;
    };
    const root = center.graph.nodes[center.graph.exports.stats_screen_center];
    for (const entry of childEntries(root)) if (entry.name !== statsLayout) add(entry.name, 'layout-not-selected');
    const assignments = [];
    for (const [teamClip, team] of [['stats_blue_team', 'blue'], ['stats_red_team', 'red']]) {
      const teamPath = `${statsLayout}/${teamClip}`;
      const teamNode = resolvePath(center.graph, 'stats_screen_center', teamPath);
      if (!teamNode) {
        notes.push('missing ' + teamPath);
        continue;
      }
      const slotCount = childEntries(teamNode).filter(entry => /^player_name_txt_\d+$/.test(entry.name)).length;
      const members = statsTeamMembers(model.players, team, layout.variation);
      if (members.length > slotCount) notes.push(`${members.length - slotCount} ${team} player(s) exceed ${slotCount} slot(s)`);
      const bgNode = resolvePath(center.graph, 'stats_screen_center', teamPath + '/bg');
      const bgFrame = labelIndex(bgNode, fiveRows ? '5_rows' : '4_rows');
      if (bgFrame >= 0) frames[teamPath + '/bg'] = bgFrame;
      for (let slot = 1; slot <= slotCount; slot++) {
        const player = members[slot - 1];
        const slotParts = [`player_brawler_${slot}`, `mvp_container_${slot}`, `player_name_txt_${slot}`,
          `equip_player_${slot}`, `banned_brawler_player_${slot}`, ...[1, 2, 3, 4, 5].map(row => `stat_${row}_player_${slot}`)];
        if (!player) {
          for (const name of slotParts) add(`${teamPath}/${name}`, 'slot-unassigned (viewer choice)');
          continue;
        }
        assignments.push({team, slot, playerIndex: player.playerIndex, tag: player.tag, joinBasis: player.joinBasis});
        text[`${teamPath}/player_name_txt_${slot}`] = player.name.value ?? '';
        for (let row = 1; row <= 5; row++) {
          const cellPath = `${teamPath}/stat_${row}_player_${slot}`;
          if (row === 5 && !fiveRows) {
            add(cellPath, '4_rows: no game-mode stat');
            continue;
          }
          const cellNode = resolvePath(center.graph, 'stats_screen_center', cellPath);
          const label = player.highlight[row] ? 'mvp' : 'no_mvp';
          const frame = labelIndex(cellNode, label);
          if (frame >= 0) frames[cellPath] = frame;
          loops[cellPath + '/spotlight_loop'] = true;
          text[cellPath + '/txt'] = player.display[row];
        }
        const mvpPath = `${teamPath}/mvp_container_${slot}`;
        if (player.isMvp.value === true) {
          const mvpNode = resolvePath(center.graph, 'stats_screen_center', mvpPath);
          const field = childEntries(mvpNode).find(entry => entry.name.startsWith('TID_BATTLE_END_MVP'));
          if (field) text[`${mvpPath}/${field.name}`] = textOf(texts, lang, 'TID_BATTLE_END_MVP');
          loops[mvpPath + '/spotlight_loop'] = true;
        } else {
          add(mvpPath, player.isMvp.value === false ? 'not MVP (players[].isMvp)' : 'isMvp absent');
        }
        const heroPath = `${teamPath}/player_brawler_${slot}/hero_area/hero_ph`;
        const heroSize = hasHero?.(player.heroSkinId) ? heroPlaceholderSize(center.graph, resolvePath(center.graph, 'stats_screen_center',
          `${teamPath}/player_brawler_${slot}/hero_area`), boundsForNode) : null;
        const resultAnimationId = resultStartAnimation(model.meta.resultCode.value, player.isEnemy.value);
        if (resultAnimationId && heroSize) {
          const instanceKey = `end-${team}-${slot}-${player.heroBrawlerId}-${player.heroSkinId}-${resultAnimationId}`;
          images[heroPath] = 'hero:' + instanceKey;
          imageFit[heroPath] = 'fill';
          matrices[heroPath] = [1,0,0,1,0,0];
          // EndScreenScale (75-100 %) with the portrait camera drew the models about a third of the in-game
          // size (user 11/23, 11/29). The team result's HomeScreenScale (225-260 %) is used instead (暫定:
          // the stats popup's own camera is not traced).
          const scalePercent = homeScale?.[player.heroBrawlerId];
          heroes.push({instanceKey, resultAnimationId, heroSize, skinId: player.heroSkinId, brawlerId: player.heroBrawlerId, path: heroPath,
            ...(Number.isInteger(scalePercent) ? {scalePercent} : {})});
        } else add(`${teamPath}/player_brawler_${slot}/hero_area`, 'brawler model unavailable');
        bindEquipment(`${teamPath}/equip_player_${slot}`, player.equipment, equipmentIcons,
          {graph: center.graph, frames, images, imageFit, add, urls: equipmentUrls});
        const banPath = `${teamPath}/banned_brawler_player_${slot}`;
        const ban = player.bannedBrawlerId.value;
        if (!ban) add(banPath, 'no banned brawler');
        else {
          const pinPath = banPath + '/banned_brawler_pin';
          const pin = bannedPins?.players?.[ban], holder = resolvePath(center.graph, 'stats_screen_center', pinPath);
          if (pin && holder && boundsForNode && pin.sourceBounds[3] > pin.sourceBounds[1]) {
            const box = boundsForNode(center.graph, holder.id);
            const scale = (box[3] - box[1]) / (pin.sourceBounds[3] - pin.sourceBounds[1]);
            const url = new URL('./end-ui/' + pin.icon, import.meta.url).href;
            images[pinPath] = url;
            imageFit[pinPath] = 'fill';
            imageBounds[pinPath] = pin.bounds.map(value => value * scale);
            banTargets[pinPath] = ban;
            banPinUrls.push(url);
          } else add(pinPath, 'banned brawler pin unavailable');
        }
        if (player.powerLevel.value !== null) text[`${teamPath}/equip_player_${slot}/power_txt`] = String(player.powerLevel.value);
        else add(`${teamPath}/equip_player_${slot}`, 'powerLevel absent');
      }
    }
    const statIcon = `${statsLayout}/stat_icons/stat_5/icon_ph`;
    if (fiveRows && icons?.stat) images[statIcon] = 'sc:sc/ui.sc#' + icons.stat;
    else add(statIcon, fiveRows ? 'mode stat export unavailable' : '4_rows');
    if (!fiveRows) add(`${statsLayout}/stat_icons/stat_5`, '4_rows');
    parts.stats_screen_center = {anchor: 'centre', frames, hide, reasons, text, loops, assignments, images, imageFit, imageBounds, matrices, banTargets};
  }

  // stats_screen_hud_top: mode name and location.
  {
    const hide = ['game_mode/modifier_name', 'game_mode/modifier_icon_ph'];
    const reasons = {
      'game_mode/modifier_name': 'awaiting-data: modifiers',
      'game_mode/modifier_icon_ph': 'awaiting-data: modifiers',
    };
    const frames = {}, text = {};
    const modeTid = layout.modeTid;
    if (modeTid) text['game_mode/details_container/gamemode_txt'] = textOf(texts, lang, modeTid);
    const mapId = model.meta.mapId.value;
    const locationTid = mapId === null ? null : texts?.locationTids?.[String(mapId)];
    if (locationTid) text['game_mode/details_container/location_txt'] = textOf(texts, lang, locationTid);
    const graph = graphs.stats_screen_hud_top.graph;
    const matchNode = resolvePath(graph, 'stats_screen_hud_top', 'game_mode/match_type');
    if (matchType && labelIndex(matchNode, matchType) >= 0) {
      frames['game_mode/match_type'] = labelIndex(matchNode, matchType);
      text['game_mode/match_type/' + MATCH_TYPE_TIDS[matchType]] = textOf(texts, lang, MATCH_TYPE_TIDS[matchType]);
      // 9db368: ranked_rounds is shown when the popup data's ranked flag (+0x50) is set, and
      // ranked_round_<n>_blue / _red when the blue (+0x48) / red (+0x4c) round wins reach n.
      // The subtitle is TID_STATS_RANKED_SUBTITLE_MATCH for a selected round (+0x44 >= 1), else
      // TOTALS. The match-end screen shows the totals (provisional: +0x44 source not traced).
      const wins = [ranked?.ownTeamWins, ranked?.enemyTeamWins];
      if (matchType === 'ranked' && wins.every(value => Number.isInteger(value) && value >= 0)) {
        text['game_mode/match_type/ranked_subtitle_text'] = textOf(texts, lang, 'TID_STATS_RANKED_SUBTITLE_TOTALS');
        for (const [team, count] of [['blue', wins[0]], ['red', wins[1]]]) {
          for (const round of [1, 2]) {
            if (count >= round) continue;
            const path = `game_mode/match_type/ranked_rounds/round_${round}_${team}`;
            hide.push(path);
            reasons[path] = `${team} team won ${count} round(s)`;
          }
        }
      } else {
        hide.push('game_mode/match_type/ranked_rounds', 'game_mode/match_type/ranked_subtitle_text');
        reasons['game_mode/match_type/ranked_rounds'] = 'ranked round wins unavailable';
        reasons['game_mode/match_type/ranked_subtitle_text'] = 'ranked round wins unavailable';
      }
    } else {
      hide.push('game_mode/match_type');
      reasons['game_mode/match_type'] = 'match type (ranked/trophy/challenge) not decoded; caller may pass matchType';
    }
    // battle_stats_popup.ui maps event_mode_icon to the room icon placeholder.
    const headerImages = icons?.header ? {'game_mode/event_mode/event_ph':'sc:sc/ui.sc#'+icons.header} : null;
    if (!headerImages) {hide.push('game_mode/event_mode');reasons['game_mode/event_mode']='mode header export unavailable';}
    parts.stats_screen_hud_top = {anchor: 'top-centre', frames, hide, reasons, text, loops: {}, ...(headerImages?{images:headerImages}:{})};
  }

  // stats_screen_hud_top_left: VICTORY / DEFEAT / DRAW title.
  {
    const frames = {}, hide = [], reasons = {}, text = {};
    if (OUTCOMES.includes(outcome)) {
      const graph = graphs.stats_screen_hud_top_left.graph;
      for (const path of ['result_container/result_bg', 'result_container/result']) {
        frames[path] = Math.max(0, labelIndex(resolvePath(graph, 'stats_screen_hud_top_left', path), outcome));
      }
      text[`result_container/result/${outcome}_txt`] = textOf(texts, lang, RESULT_TIDS[outcome]);
    } else {
      hide.push('result_container');
      reasons.result_container = 'outcome not supplied by caller';
    }
    parts.stats_screen_hud_top_left = {anchor: 'top-left', frames, hide, reasons, text, loops: {}};
  }

  parts.stats_screen_hud_top_right = {anchor: 'top-right', frames: {}, hide: [], reasons: {}, text: {}, loops: {}};
  const entry = resolvePath(center.graph, 'stats_screen_center', statsLayout);
  const slideFrame = labelIndex(entry, 'sfx_stats_screen_slide');
  const entrySound = slideFrame >= 0 && entry?.fps > 0
    ? {sound: 'Stats_Screen_Slide', frame: slideFrame, seconds: slideFrame / entry.fps} : null;
  return {view: 'stats', parts, notes, awaiting, heroes, equipmentUrls, banPinUrls, entrySound};
}

// ---- Team result (BattleEndPopup state 1), 3v3 modes ----
// Sources: private/team-result-layout-0472 (Astra 0476/0477) and result-access-0472.

export const TEAM_EXPORTS = Object.freeze(['battle_end_bg', ...OUTCOMES.flatMap(outcome =>
  [`brawler_containers_${outcome}`, `player_info_cards_${outcome}`]),
'battle_end_top_left', 'battle_end_player_top_right', 'battle_end_bottom_right']);
// Background, models and cards run from label "start" to "team" (frame 30 at 60 fps) and stop.
const TEAM_FRAME = 30;
// The result title stops before its shift_right label (frame 30).
const TITLE_HOLD_FRAME = 29;
// Native seats (native.json memberIndicesInResultOrder): key is the local player's position
// among the allies in result order (-1 none), value the member slot of each ally in that order.
const MEMBER_SEATS = Object.freeze({'-1': [3, 1, 2], 0: [3, 1, 2], 1: [1, 3, 2], 2: [1, 2, 3]});
const TEAM_YAW = {member: 10, enemy: -10};
const TEAM_ENTRY_SECONDS = .5;
// Card parts the spectator view does not bind (trophies, rank, kudos, title, report and the
// tag-team counters). Kills and deaths are bound from the received stats (user 11/28-29: the cards were empty
// before the stats button; 暫定, the native spectator binding is not traced).
const TEAM_CARD_HIDDEN = ['score_container', 'rank_score_container', 'pro_league_container', 'player_kudos', 'kudos_button',
  'player_title_prestige', 'player_title', 'stat_extra', 'stat_achievement', 'brawler_hit_area',
  'badge_ph', 'add_icon', 'tagteam_trophy_counter_anim', 'tagteam_mastery_counter_anim', 'report_player_button'];

/** 3v3 two-team modes whose containers layout is brawler_containers, with a known outcome. */
export function teamResultAvailable(model, layout) {
  return layout?.brawlerContainersLayout === 'brawler_containers' && layout.infoCardsLayout === 'player_info_cards'
    && layout.teamSize === 3 && layout.teamCount === 2 && model.teamSizes?.blue === 3 && model.teamSizes?.red === 3
    && model.players.length === 6 && OUTCOMES.includes(model.outcome?.value);
}

/** Allies to member_1..3 by the native seat table, enemies to enemy_1..3 in result order. */
export function teamSeats(players) {
  const allies = players.filter(row => row.team === 'blue'), enemies = players.filter(row => row.team === 'red');
  const local = allies.findIndex(row => row.isLocalPlayer?.value === true);
  const seats = MEMBER_SEATS[local] ?? MEMBER_SEATS[-1];
  return [...allies.map((player, index) => ({player, side: 'member', slot: `member_${seats[index]}`})),
    ...enemies.map((player, index) => ({player, side: 'enemy', slot: `enemy_${index + 1}`}))];
}

function placedMatrix(graph, node, frame, name) {
  const entry = node?.frames?.[frame]?.find(([index]) => node.children[index]?.[1] === name);
  return entry ? graph.matrices[entry[1]] : null;
}

/** Top-level child bounds in its export's space (hit areas for the DOM buttons). */
export function childBounds(graph, exportName, name, boundsForNode) {
  const root = graph.nodes[graph.exports[exportName]];
  const row = root?.frames?.[0]?.find(([index]) => root.children[index]?.[1] === name);
  if (!row || !boundsForNode) return null;
  const [index, matrix] = row, [a, b, c, d, x, y] = graph.matrices[matrix];
  const [l, t, r, bottom] = boundsForNode(graph, root.children[index][0]);
  const px = [a*l+c*t+x, a*r+c*t+x, a*l+c*bottom+x, a*r+c*bottom+x];
  const py = [b*l+d*t+y, b*r+d*t+y, b*l+d*bottom+y, b*r+d*bottom+y];
  return [Math.min(...px), Math.min(...py), Math.max(...px), Math.max(...py)];
}

export function buildTeamSelection(graphs, model, layout, {lang = 'jp', texts = null, hasHero = null, homeScale = null,
  statsAvailable = false, brawlTv = false, boundsForNode = null} = {}) {
  const outcome = model.outcome.value, notes = [];
  const parts = {}, heroes = [];
  const hider = () => {
    const hide = [], reasons = {};
    return {hide, reasons, add: (path, reason) => { hide.push(path); reasons[path] = reason; }};
  };

  // battle_end_bg: bg_<outcome> only.
  {
    const {hide, reasons, add} = hider();
    const root = graphs.battle_end_bg.graph.nodes[graphs.battle_end_bg.graph.exports.battle_end_bg];
    for (const entry of childEntries(root)) if (entry.name !== `bg_${outcome}`) add(entry.name, 'other result background');
    parts.battle_end_bg = {anchor: 'centre', frames: {}, hide, reasons, text: {}, loops: {}, holds: {[`bg_${outcome}`]: TEAM_FRAME}};
  }

  const seats = teamSeats(model.players);
  // brawler_containers_<outcome>: the 3D model in each member/enemy frame.
  {
    const name = `brawler_containers_${outcome}`, graph = graphs[name].graph;
    const root = graph.nodes[graph.exports[name]];
    const {hide, reasons, add} = hider();
    const images = {}, imageFit = {}, imageBounds = {}, matrices = {};
    for (const {player, side, slot} of seats) {
      add(`${slot}/button_skin_selector`, 'skin selector is for the own player');
      add(`${slot}/player_score_contest_ph`, 'no score contest');
      const sizeNode = resolvePath(graph, name, `${slot}/hero_size`), imageNode = resolvePath(graph, name, `${slot}/image_ph`);
      const memberNode = resolvePath(graph, name, slot);
      const placedImage = placedMatrix(graph, memberNode, 0, 'image_ph');
      const [l, t, r, b] = sizeNode?.bounds ?? [];
      const heroSize = r > l && b > t ? {width: r - l, height: b - t} : null;
      const resultAnimationId = resultStartAnimation(model.meta.resultCode.value, player.isEnemy.value);
      const scalePercent = homeScale?.[player.heroBrawlerId] ?? null;
      if (!heroSize || !imageNode || !placedImage || !resultAnimationId || !Number.isInteger(scalePercent) || !hasHero?.(player.heroSkinId)) {
        add(`${slot}/image_ph`, 'brawler model unavailable');
        continue;
      }
      // The model node sits at the image_ph depth, origin (0, image_ph Y + its 36 high child) = (0, 4).
      const [, top, , bottom] = boundsForNode ? boundsForNode(graph, imageNode.id) : [0, 0, 0, 0];
      const origin = [placedImage[4], placedImage[5] + (bottom - top)];
      const path = `${slot}/image_ph`;
      const placedSlot = placedMatrix(graph, root, TEAM_FRAME, slot);
      const instanceKey = `team-${slot}-${player.heroBrawlerId}-${player.heroSkinId}-${resultAnimationId}`;
      images[path] = 'hero:' + instanceKey;
      imageFit[path] = 'fill';
      matrices[path] = [1, 0, 0, 1, origin[0], origin[1]];
      heroes.push({instanceKey, resultAnimationId, heroSize, skinId: player.heroSkinId, brawlerId: player.heroBrawlerId, path,
        scalePercent, yawDegrees: TEAM_YAW[side], entrySeconds: TEAM_ENTRY_SECONDS,
        slotScale: placedSlot ? Math.hypot(placedSlot[0], placedSlot[1]) : 1});
    }
    parts[name] = {anchor: 'centre', frames: {}, hide, reasons, text: {}, loops: {}, holds: {'': TEAM_FRAME},
      images, imageFit, imageBounds, matrices};
  }

  // player_info_cards_<outcome>: team colour, name and MVP.
  {
    const name = `player_info_cards_${outcome}`, graph = graphs[name].graph;
    const root = graph.nodes[graph.exports[name]];
    const {hide, reasons, add} = hider();
    const text = {}, loops = {}, assignments = [];
    const seated = new Set(seats.map(seat => seat.slot));
    for (const entry of childEntries(root)) if (!seated.has(entry.name)) add(entry.name, 'not a 3v3 player card');
    for (const {player, side, slot} of seats) {
      assignments.push({slot, playerIndex: player.playerIndex, tag: player.tag, joinBasis: player.joinBasis});
      add(`${slot}/${side === 'member' ? 'bg_red' : 'bg_blue'}`, 'team colour');
      for (const part of TEAM_CARD_HIDDEN) add(`${slot}/${part}`, 'not bound in the spectator team result');
      for (const stat of ['kills', 'deaths']) {
        const value = player.stats?.[stat]?.value;
        if (Number.isInteger(value)) text[`${slot}/stat_${stat}/amount_txt`] = String(value);
        else add(`${slot}/stat_${stat}`, stat + ' absent');
      }
      const playerName = player.name.value ?? '';
      if (player.isMvp.value === true) {
        // The MVP container carries its own name field below the MVP label.
        text[`${slot}/mvp_container/txt`] = textOf(texts, lang, 'TID_BATTLE_END_MVP');
        text[`${slot}/mvp_container/player_name_txt`] = playerName;
        loops[`${slot}/mvp_container/spotlight_loop`] = true;
        add(`${slot}/player_name`, 'name drawn in mvp_container');
      } else {
        add(`${slot}/mvp_container`, player.isMvp.value === false ? 'not MVP' : 'isMvp absent');
        text[`${slot}/player_name`] = playerName;
      }
    }
    parts[name] = {anchor: 'centre', frames: {}, hide, reasons, text, loops, assignments, holds: {'': TEAM_FRAME}};
  }

  // battle_end_top_left: VICTORY / DEFEAT / DRAW.
  {
    const name = 'battle_end_top_left', graph = graphs[name].graph;
    const root = graph.nodes[graph.exports[name]];
    const {hide, reasons, add} = hider();
    for (const entry of childEntries(root)) if (entry.name !== 'result_container') add(entry.name, 'normal team result title');
    const frames = {};
    for (const path of ['result_container/result_bg', 'result_container/result']) {
      frames[path] = Math.max(0, labelIndex(resolvePath(graph, name, path), outcome));
    }
    for (const path of ['result_container/underdog', 'result_container/winstreak', 'result_container/result/progress_txt',
      'result_container/result/icon_trophy']) add(path, 'not bound for spectators');
    parts[name] = {anchor: 'top-left', frames, hide, reasons, loops: {},
      text: {[`result_container/result/${outcome}_txt`]: textOf(texts, lang, RESULT_TIDS[outcome])},
      holds: {result_container: TITLE_HOLD_FRAME}};
  }

  // battle_end_player_top_right: stats_button only (report and share are off while spectating).
  {
    const {hide, reasons, add} = hider();
    add('report_player_button', 'reporting is off while spectating');
    add('share_replay_button', 'sharing is off while spectating');
    const text = {};
    if (statsAvailable && !brawlTv) text['stats_button/stats_label/TID_STATS_BUTTON'] = textOf(texts, lang, 'TID_STATS_BUTTON');
    else add('stats_button', brawlTv ? 'BrawlTV hides stats_button' : 'stats unavailable');
    parts.battle_end_player_top_right = {anchor: 'top-right', frames: {}, hide, reasons, text, loops: {}};
  }

  // battle_end_bottom_right: the exit button (9bd2ec..9bd34c sets its txt for spectators).
  // BrawlTV natively reads TID_BRAWL_TV_OFF_RETURN_HOME and turns TV off; this button only
  // closes the overlay, so it keeps TID_BATTLE_END_RETURN_HOME in both cases (viewer choice).
  {
    const graph = graphs.battle_end_bottom_right.graph;
    const root = graph.nodes[graph.exports.battle_end_bottom_right];
    // The viewer hides the exit (ok_button) too: the result stays over the battle until playback moves on
    // (user request 2026-11-28). Escape still closes the overlay.
    const {hide, reasons, add} = hider();
    for (const entry of childEntries(root)) add(entry.name, entry.name === 'ok_button' ? 'exit button removed in the viewer' : 'spectator exit uses ok_button');
    parts.battle_end_bottom_right = {anchor: 'bottom-right', frames: {}, hide, reasons, loops: {}, text: {}};
  }

  const buttons = {};
  if (statsAvailable && !brawlTv) {
    buttons.stats = {part: 'battle_end_player_top_right',
      bounds: childBounds(graphs.battle_end_player_top_right.graph, 'battle_end_player_top_right', 'stats_button', boundsForNode)};
  }
  return {view: 'team', outcome, parts, heroes, notes, awaiting: TEAM_CARD_HIDDEN, buttons, seats: seats.map(({player, slot}) =>
    ({slot, playerIndex: player.playerIndex, tag: player.tag, brawlerId: player.heroBrawlerId}))};
}

/** Selection for the info-card view (solo modes): the local player's card. */
export function buildCardSelection(graphs, model, layout, {outcome = null, lang = 'jp', texts = null} = {}) {
  const exportName = `${layout.infoCardsLayout}_${outcome === 'victory' ? 'victory' : 'defeat'}`;
  const notes = [];
  if (!graphs[exportName]) return {view: 'info-card', parts: {}, notes: ['export not in bank: ' + exportName], awaiting: []};
  const graph = graphs[exportName].graph;
  const root = graph.nodes[graph.exports[exportName]];
  const card = childEntries(root)[0]?.name;
  const player = model.players.find(row => row.isLocalPlayer.value === true) ?? null;
  const hide = [], reasons = {}, text = {};
  const add = (path, reason) => {
    hide.push(path);
    reasons[path] = reason;
  };
  if (!player) {
    add(card, 'no players[].isLocalPlayer row');
    notes.push('no local player row');
  } else {
    text[`${card}/player_name`] = player.name.value ?? '';
    text[`${card}/stat_kills/amount_txt`] = player.stats.kills.value === null ? '' : String(player.stats.kills.value);
    text[`${card}/stat_deaths/amount_txt`] = player.stats.deaths.value === null ? '' : String(player.stats.deaths.value);
    if (player.isMvp.value === true) text[`${card}/mvp_container/txt`] = textOf(texts, lang, 'TID_BATTLE_END_MVP');
    else add(`${card}/mvp_container`, 'not MVP');
    add(`${card}/bg_red`, 'viewer choice: local player card uses bg_blue');
    for (const name of CARD_AWAITING) add(`${card}/${name}`, 'awaiting-data or interactive part not bound');
  }
  if (outcome === 'draw') notes.push('no draw card export; defeat card used (viewer choice)');
  return {
    view: 'info-card',
    exportName,
    holdLabel: 'team',
    parts: {[exportName]: {anchor: 'centre', frames: {}, hide, reasons, text, loops: {}, player: player?.tag ?? null}},
    notes,
    awaiting: CARD_AWAITING.map(name => `${card}/${name}`),
  };
}
