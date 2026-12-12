// Mode name and rule line of the pre-card intro: battle_intro mode_text / description_text.
// libg 70.757 97c680..97c8ec (mailbox 0437, 0439, 0440):
//   - title = the received GameModeVariation's IntroText (+0x220), translated;
//   - description = IntroDescText (+0x230), or IntroDescText2 (+0x240) when
//       variation 2 or 7 and the viewing team (0x10adde8) is not 0, or
//       variation 0, 33, 46 or 65 on a map with two or more mine markers (map code 56);
//   - variations 61, 69, 77 and 84 first replace the title with the boss's BossModeNameTID.
//     The viewer does not receive the boss, so those titles stay empty (every shipped boss has a name);
//   - event modifier 15 replaces the title with TID_EVENT_MODIFIER_15 last.
// Both fields are placed on SC frames 0..177 (60 fps); the SC graph keeps that timing.

const SECOND_FOR_VIEW_TEAM = new Set([2, 7]);
const SECOND_FOR_MINES = new Set([0, 33, 46, 65]);
const BOSS_TITLE = new Set([61, 69, 77, 84]);

export function introModeTexts(table, {gameMode, mapId = null, viewTeam = null, eventModifiers = null, lang = 'jp'} = {}) {
  const row = Number.isInteger(gameMode) ? table?.variations?.[String(gameMode)] : null;
  if (!row) return {modeText: null, descriptionText: null, basis: 'variation-not-in-table'};
  const english = !['jp', 'ja'].includes(lang);
  const pick = entry => (entry ? (english ? entry.en : entry.jp) : null) || null;

  let modeText = BOSS_TITLE.has(gameMode) ? null : pick(row.mode);
  const showdownPlus = Array.isArray(eventModifiers) && eventModifiers.includes(15);
  if (showdownPlus) modeText = pick(table.modifier15);

  let second = false;
  if (SECOND_FOR_VIEW_TEAM.has(gameMode)) second = Number.isInteger(viewTeam) && viewTeam !== 0;
  else if (SECOND_FOR_MINES.has(gameMode)) second = Array.isArray(table.multiMineMaps) && table.multiMineMaps.includes(mapId);
  const descriptionText = pick(second ? row.description2 : row.description);

  return {
    modeText,
    descriptionText,
    basis: {
      title: showdownPlus ? 'modifier-15' : BOSS_TITLE.has(gameMode) ? 'boss-name-not-received' : 'intro-text',
      description: second ? 'intro-desc-text-2' : 'intro-desc-text',
    },
  };
}
