import {sharedBytes, sharedJson} from './battle-shared-bytes.mjs';
import * as THREE from 'three';
import {assetUrl} from './asset-runtime.mjs';
const {collect} = await import(assetUrl('/assets/native-sc-graph.mjs'));
import {BattleScSprites} from './battle-sc-sprites.mjs';
import {ScDrawBatcher} from './battle-sc-batch.mjs';
import {nativeStageViewport} from './battle-native-stage.mjs';
import {NativeHudText} from './battle-native-text.mjs';
import {nativeTextRasterScale} from './battle-native-text-raster.mjs';
import {sha256Hex} from './battle-digest.mjs';
import {CardImageCache, ScImageSampler, cardContent, nativeGradientGlyphColors} from './battle-card-content.mjs';
import {introModeTexts} from './battle-intro-mode-text.mjs';

// Battle intro (ui.sc clip 25506 "battle_intro") drawn from the source SC graph.
// Stage 1: layout/team/card-state selection and player names only. Every part
// that needs per-player card data stays hidden and is listed in diagnostics.

export const INTRO_SPRITE_KEY = 'sc/ui.sc#battle_intro';
const MODE_ICON_PATH = 'game_mode/game_mode_icon_ph';

const TEAM_SIZE_KEYWORDS = {1: 'one', 2: 'two', 3: 'three', 5: 'five'};
const SIDES = ['you', 'teammate', 'enemy'];
const LANGUAGE_VARIANTS = ['eng', 'cns', 'cnt'];

// Card children that show per-player data the viewer does not have yet.
// Matched by name so suffixed duel names (hero_item_2, emote_3, ...) are caught.
// Only named children are hidden; "#n" siblings can be stencil modifiers.
const AWAITING_CARD_DATA = /^(?:frame_ph|frame_front_ph|frame_front_levels_ph|hero_item(?:_\d+)?|mastery(?:_\d+)?|rank_icon|emblem_icon|emblem(?:_\d+)?|emote(?:_\d+)?|player_title|player_title_prestige|player_image_\d+_ph|fame_tier_ph|fame_tier_top_ph|collab_item_lobby|player_icon_ph)$/;
const AWAITING_MINI_CARD_PATHS = ['player_char/char'];
// emote_ph (clip 3933) authoring pin shape 2840; its sibling TextField is not art.
const PIN_BOUNDS = [-25, -24, 26.75, 24.4];
// 0191/0194 (native 974048..97416c): the hero renderer is added to hero_area right
// after hero_ph (#5085), which is hidden; size = that hero_ph's bounds difference.
// hero_rotate, pet areas/shadows and skin_source_icon are not used by the card path.
const HERO_PH = 'hero_item/hero_area/hero_ph';
const HERO_SIZE = {width: 320, height: 322};
const HERO_UNUSED = ['hero_item/hero_area/hero_rotate', 'hero_item/pet_area', 'hero_item/hero_pet_area',
  'hero_item/hero_pet_shadow', 'hero_item/pet_shadow', 'hero_item/skin_source_icon'];
const IDENTITY = [1, 0, 0, 1, 0, 0];

// Root children hidden by default because they need match data (viewer choice).
const DEFAULT_ROOT_HIDDEN = {
  modifiers_container: 'awaiting-match-data: modifier icons',
  modifiers_text: 'awaiting-match-data: modifier text',
  underdog: 'awaiting-match-data: underdog flag',
  ranked_round: 'ranked round hidden by Loading data',
  search_destroy_banner: 'awaiting-match-data: attacker/defender role',
  'brawl/roguelite': 'mode variant: not selected',
};

// "Match starts in 5..1" (root child countdown, clip 25326).
// 974708..974904: the digit fields are filled once from their names ("one".."five" -> 1..5) and the clip starts hidden.
// 975544..9755a0: each update puts its origin at half the available stage size (bottom right of the centred root).
// 9755c4..975638: with s = the intro's remaining seconds, it is hidden at s <= 1. The first update with 1 < s <= 6
// shows it and plays from frame max(0, trunc((1 - s * 0.16713) * frames)). That frame is 0 at s = 6, so the clip
// frame is (6 - s) * fps here.
const COUNTDOWN_PATH = 'countdown';
const COUNTDOWN_DIGITS = ['one', 'two', 'three', 'four', 'five'];
const COUNTDOWN_TITLE_PATH = 'countdown/match_starts_in/TID_BATTLE_INTRO_COUNTDOWN_TITLE';
const COUNTDOWN_START_SECONDS = 6;
const COUNTDOWN_END_SECONDS = 1;

/** Countdown clip frame for the intro's remaining seconds, or null while it is hidden. */
export function introCountdownFrame(remainingSeconds, frameCount, fps = 60) {
  if (!(remainingSeconds > COUNTDOWN_END_SECONDS && remainingSeconds <= COUNTDOWN_START_SECONDS)) return null;
  if (!(frameCount > 0)) return null;
  return Math.min(frameCount - 1, Math.max(0, Math.floor((COUNTDOWN_START_SECONDS - remainingSeconds) * fps + 1e-7)));
}

const childEntries = node => (node.children ?? []).map(([id, name, blend], index) => ({id, index, blend, name: name || '#' + index}));

// hero_area's origin is the bottom centre of the card (hero_ph #5085 spans y -322..0 there). The portrait image
// is centred on its own origin, so it goes to the centre of hero_ph; at the origin it sat half a card too low.
function heroPlaceholderCenter(graph, area) {
  const index = childEntries(area ?? {}).find(entry => entry.name === 'hero_ph')?.index;
  const placed = area?.frames?.[0]?.find(entry => entry[0] === index);
  const box = graph.nodes[area?.children?.[index]?.[0]]?.bounds, matrix = graph.matrices?.[placed?.[1]];
  if (!box || !matrix) return IDENTITY;
  const x = (box[0] + box[2]) / 2, y = (box[1] + box[3]) / 2;
  return [1, 0, 0, 1, matrix[0] * x + matrix[2] * y + matrix[4], matrix[1] * x + matrix[3] * y + matrix[5]];
}

// f41f4c: the first fame tier whose cumulative FameToNext exceeds the points, else
// the last tier. 973e90 leaves fame_tier_ph empty below 1 point.
function fameTierStars(tiers, points) {
  if (!Array.isArray(tiers) || !tiers.length || !Number.isInteger(points) || points < 1) return null;
  let total = 0;
  for (const tier of tiers) {
    if (tier.fameToNext + total > points) return tier.stars;
    total += tier.fameToNext;
  }
  return tiers.at(-1).stars;
}

// 641b94 puts the SC object in the placeholder's place; 5f9d54/5f9d60/5f9d68 then
// set its scale (0.15 for both fame icons). Translation stays the placeholder's.
function scaledPlaceholder(graph, parent, frame, name, scale) {
  const index = childEntries(parent).find(entry => entry.name === name)?.index;
  const placed = parent?.frames?.[frame]?.find(entry => entry[0] === index);
  const matrix = graph.matrices?.[placed?.[1]];
  return matrix ? [scale, 0, 0, scale, matrix[4], matrix[5]] : null;
}

const labelIndex = (node, label) => {
  for (const [frame, name] of Object.entries(node?.labels ?? {})) if (name === label) return Number(frame);
  return -1;
};

const brawlerNumber = path => {
  const match = /\/brawler_(\d+)$/.exec(path);
  return match ? Number(match[1]) : /\/brawlers$/.test(path) ? 1 : 0;
};

const teamOfPath = path => {
  const color = /\/team_(red|blue)(?:\/|$)/.exec(path);
  if (color) return {team: color[1], order: color[1] === 'blue' ? 0 : 1};
  const numbered = /\/team_(\d+)(?:\/|$)/.exec(path);
  if (numbered) return {team: 'team_' + numbered[1], order: Number(numbered[1])};
  return {team: null, order: 0};
};

/** Visible child paths of a clip for a selection. A forced (state) clip only
 * exposes the children of its selected frame; other clips expose every child
 * that appears in any authored frame. */
function visibleChildren(node, path, frames) {
  const entries = childEntries(node);
  if (!Object.hasOwn(frames, path)) return entries;
  const present = new Set((node.frames[frames[path]] ?? []).map(entry => entry[0]));
  return entries.filter(entry => present.has(entry.index));
}

function walkVisible(graph, id, path, frames, hidden, visit, depth = 0) {
  if (depth > 48 || hidden.has(path)) return;
  const node = graph.nodes[id];
  if (!node) throw Error('Missing SC node ' + id);
  if (visit(node, path, id) === false || node.kind !== 'clip') return;
  for (const child of visibleChildren(node, path, frames)) {
    walkVisible(graph, child.id, path ? path + '/' + child.name : child.name, frames, hidden, visit, depth + 1);
  }
}

const normaliseTeamSize = teamSize => {
  if (typeof teamSize === 'string' && Object.values(TEAM_SIZE_KEYWORDS).includes(teamSize)) return teamSize;
  const keyword = TEAM_SIZE_KEYWORDS[Number(teamSize)];
  return keyword ?? null;
};

/** Pure selection builder (no DOM, no WebGL). Returns the collect() frames,
 * hide paths and name-text bindings for one layout/team/player configuration. */
export function buildIntroSelection(graph, exportName, config = {}) {
  const rootId = graph.exports[exportName];
  if (rootId === undefined) throw Error('Missing SC export ' + exportName);
  const root = graph.nodes[rootId];
  const layoutsEntry = childEntries(root).find(entry => entry.name === 'layouts');
  if (!layoutsEntry) throw Error('battle_intro has no layouts child');
  const layoutNames = childEntries(graph.nodes[layoutsEntry.id]).map(entry => entry.name);
  const layout = config.layout ?? 'team_versus_team';
  if (!layoutNames.includes(layout)) throw Error(`Unknown intro layout ${layout} (have ${layoutNames.join(', ')})`);
  const lang = LANGUAGE_VARIANTS.includes(config.lang) ? config.lang : 'eng';
  const sizeKeyword = normaliseTeamSize(config.teamSize ?? 3);
  const players = Array.isArray(config.players) ? config.players : [];
  const reveal = new Set(config.revealPaths ?? []);

  const frames = {};
  const hidden = new Set();
  const hiddenReasons = {};
  const hide = (path, reason) => {
    if (reveal.has(path) || hidden.has(path)) return;
    hidden.add(path);
    hiddenReasons[path] = reason;
  };
  const frameNotes = {};
  const awaitingCardData = [];
  const notes = [];

  // 1. Root children that need match data, and the other layouts.
  const rankedRound=Number.isInteger(config.introRoundNumber)&&config.introRoundNumber>=1;
  for (const [path, reason] of Object.entries(DEFAULT_ROOT_HIDDEN)) {
    if(path!=='ranked_round'||!rankedRound)hide(path,reason);
  }
  if (!config.modeIconKey) hide(MODE_ICON_PATH, 'mode icon export unavailable');
  for (const name of layoutNames) if (name !== layout) hide('layouts/' + name, 'layout-not-selected');
  const layoutPath = 'layouts/' + layout;

  // 2. Team state clips (team_red/team_blue: three/two/five/one) inside the layout.
  walkVisible(graph, rootId, '', frames, hidden, (node, path) => {
    if (!path.startsWith(layoutPath) || node.kind !== 'clip' || !node.labels) return;
    if (!/\/team_[^/]+$/.test(path)) return;
    const labels = Object.values(node.labels);
    if (!labels.length) return;
    if (sizeKeyword && labels.includes(sizeKeyword)) {
      frames[path] = labelIndex(node, sizeKeyword);
      frameNotes[path] = {label: sizeKeyword, basis: 'team size from caller'};
    } else {
      const fallback = labels.includes('default') ? 'default' : node.labels[0] ?? null;
      frames[path] = fallback ? labelIndex(node, fallback) : 0;
      frameNotes[path] = {label: fallback, basis: 'team size label absent; provisional default'};
    }
  });

  // 3. Card slots: a clip with a "shake" child is a full card, one with a
  //    "player_char" child is a mega-layout mini card.
  const cards = [];
  walkVisible(graph, rootId, '', frames, hidden, (node, path, id) => {
    if (!path.startsWith(layoutPath) || node.kind !== 'clip') return;
    const names = new Set(childEntries(node).map(entry => entry.name));
    if (names.has('shake')) {
      cards.push({path, id, kind: 'card', ...teamOfPath(path), number: brawlerNumber(path)});
      return false;
    }
    if (names.has('player_char')) {
      cards.push({path, id, kind: 'mini', ...teamOfPath(path), number: brawlerNumber(path)});
      return false;
    }
  });
  cards.sort((a, b) => a.order - b.order || a.number - b.number);

  // 4. Assign players to cards.
  const colourTeams = cards.some(card => card.team === 'red' || card.team === 'blue');
  const assignments = new Map();
  if (colourTeams) {
    for (const team of ['blue', 'red']) {
      const slots = cards.filter(card => card.team === team);
      // The game fills each team row from the right: the lowest player index takes the last slot
      // (in-game replay of save b0328c61 round 2, user video 2026-11-23: R.I.P./人生/Artemis over
      // よお/Eggman/IGM for player indices 5/4/3 over 2/1/0).
      const members = players.filter(player => player.team === team).reverse();
      members.forEach((player, index) => {
        if (index < slots.length) assignments.set(slots[index].path, player);
      });
      if (members.length > slots.length) notes.push(`${members.length - slots.length} ${team} player(s) exceed the ${slots.length} card slot(s)`);
    }
  } else {
    players.forEach((player, index) => {
      if (index < cards.length) assignments.set(cards[index].path, player);
    });
    if (players.length > cards.length) notes.push(`${players.length - cards.length} player(s) exceed the ${cards.length} card slot(s)`);
  }

  const textPaths = {};
  const images = {};
  const imageBounds = {};
  const styles = {};
  const textGradients = {};
  const exportClocks = {};
  const subTexts = {};
  const imageFit = {};
  const matrices = {};
  if (config.modeIconKey) {
    images[MODE_ICON_PATH] = 'sc:'+config.modeIconKey;
    // The source's game_mode placement has identity scale and rotation.
    // The native intro positions its origin for the current stage on every frame.
    matrices.game_mode = [...IDENTITY];
  }
  const heroes = [];
  const slots = [];
  const cardTimers = [];
  const rootFps = root.fps || 60, brawlerIntroFrame = labelIndex(root, 'Brawler_intro');
  for (const card of cards) {
    const player = assignments.get(card.path);
    if (!player) {
      hide(card.path, 'slot-unassigned (viewer choice: unused slots hidden)');
      slots.push({path: card.path, kind: card.kind, team: card.team, assigned: false});
      continue;
    }
    const cardNode = graph.nodes[card.id];
    const slot = {path: card.path, kind: card.kind, team: card.team, assigned: true, name: String(player.name ?? ''), side: player.side ?? null};

    // Card clip: default/shake_start/shake_end. Hold "default" (shake trigger unbound).
    const defaultFrame = labelIndex(cardNode, 'default');
    if (defaultFrame >= 0) {
      frames[card.path] = defaultFrame;
      frameNotes[card.path] = {label: 'default', basis: 'provisional: shake trigger not native-bound'};
    }

    let fieldParent = card.path;
    if (card.kind === 'card') {
      const shakeEntry = childEntries(cardNode).find(entry => entry.name === 'shake');
      const shakePath = card.path + '/shake';
      const shakeNode = graph.nodes[shakeEntry.id];
      const side = SIDES.includes(player.side) ? player.side : (card.team === 'red' ? 'enemy' : 'teammate');
      const sideFrame = labelIndex(shakeNode, side);
      frames[shakePath] = sideFrame >= 0 ? sideFrame : 0;
      frameNotes[shakePath] = {label: sideFrame >= 0 ? side : null, basis: SIDES.includes(player.side) ? 'player side from caller' : 'side missing; provisional from team'};
      slot.shakeLabel = sideFrame >= 0 ? side : null;
      const content = cardContent(player, config.cardData, config.textLang ?? 'jp', config.cardImageBase);
      const shown = new Set();
      content.icons.forEach((url, index) => {
        const name = `player_image_${index + 1}_ph`;
        if (!url || !resolvePath(graph, rootId, shakePath + '/' + name)) return;
        images[shakePath + '/' + name] = url;
        shown.add(name);
      });
      if (content.pin && resolvePath(graph, rootId, shakePath + '/emote/emote_ph')) {
        images[shakePath + '/emote/emote_ph'] = content.pin;
        imageBounds[shakePath + '/emote/emote_ph'] = PIN_BOUNDS;
        shown.add('emote');
      }
      // 9732dc..973520: a prestige title (title data +0x70) hides player_title and shows player_title_prestige,
      // whose txt/txt_top and txt/txt_outline/txt_1..txt_10 take the plain title text (their own SC colours, no gradient).
      const prestigeText = shakePath + '/player_title_prestige/txt';
      if (content.title?.prestige && resolvePath(graph, rootId, prestigeText + '/txt_top')?.kind === 'text') {
        textPaths[prestigeText + '/txt_top'] = content.title.text;
        for (let index = 1; index <= 10; index++) {
          const path = `${prestigeText}/txt_outline/txt_${index}`;
          if (resolvePath(graph, rootId, path)?.kind === 'text') textPaths[path] = content.title.text;
        }
        shown.add('player_title_prestige');
      } else if (content.title && resolvePath(graph, rootId, shakePath + '/player_title/txt')?.kind === 'text') {
        textPaths[shakePath + '/player_title/txt'] = content.title.text;
        if (content.title.color !== null) styles[shakePath + '/player_title/txt'] = {color: content.title.color};
        // 973328..973330: a title with a gradient becomes a gradient text field (914ffc), coloured per glyph in drawTexts.
        if (content.title.animatedGradient) textGradients[shakePath + '/player_title/txt'] = content.title.animatedGradient;
        shown.add('player_title');
      }
      // Frame (table 85): CSV bg/front/levels exports in place of the three placeholders.
      // front holds its layout label; bg/levels play ani_in and hold ani_idle.
      const frontLabel = layout.startsWith('showdown') ? 'showdown' : layout === 'duels' ? 'duels' : 'team';
      // 9773d4: a card with a CSV frame gets one serial sequence (977468..977ddc): a wait of
      // DelayMilliseconds/1000 + order * 0.3 s, then bg ani_in->ani_idle, the card's
      // shake_start->shake_end and levels ani_in->ani_idle in parallel. 975854..9759e4 starts
      // every card's sequence on the update after the root reaches Brawler_intro (its sound
      // plays on the update before), so the clock runs from Brawler_intro + 2 root frames.
      // order: i+1 in the first half of n players, n-i in the second (977518..977528); the
      // player index used here is the viewer's card order (own team first), provisional.
      const sequenceStart = Number.isInteger(content.frame?.delayMs) &&
        (Number.isFinite(config.cardSequenceStartSeconds) || brawlerIntroFrame >= 0)
        ? (() => {
          const i = players.indexOf(player), n = players.length;
          const order = layout === 'team_versus_team' ? (i < Math.trunc(n / 2) ? i + 1 : n - i) : i + 1;
          const baseSeconds = Number.isFinite(config.cardSequenceStartSeconds)
            ? config.cardSequenceStartSeconds : (brawlerIntroFrame + 2) / rootFps;
          return baseSeconds + content.frame.delayMs / 1000 + order * .3;
        })() : null;
      const sequenced = Number.isFinite(sequenceStart) ? {from: sequenceStart} : {parentStateClock: true};
      if (Number.isFinite(sequenceStart) && !config.cardNoEntry) {
        const shakeStart = labelIndex(cardNode, 'shake_start'), shakeEnd = labelIndex(cardNode, 'shake_end');
        if (shakeStart >= 0 && shakeEnd > shakeStart && defaultFrame >= 0) {
          cardTimers.push({path: card.path, defaultFrame, shakeStart, shakeEnd, fps: cardNode.fps || rootFps, startSeconds: sequenceStart});
          frameNotes[card.path] = {label: 'default', basis: 'native card sequence: default, then shake_start..shake_end'};
        }
        slot.sequenceStartSeconds = sequenceStart;
      }
      for (const [part, name, clock] of [
        ['bg', 'frame_ph', config.cardNoEntry ? {label: 'ani_in', hold: 'ani_idle', from: 0, audio: true} : {label: 'ani_in', hold: 'ani_idle', ...sequenced, audio: true}],
        ['front', 'frame_front_ph', {label: frontLabel}],
        // emblem/levels_txt stop at the player's level (Player+0x2dc, 9773d4). Until the
        // live roster carries it, level 0 (label 1) is shown instead of the last frame.
        ['levels', 'frame_front_levels_ph', {...(config.cardNoEntry ? {label: 'ani_in', hold: 'ani_idle', from: 0, audio: true} : {label: 'ani_in', hold: 'ani_idle', ...sequenced, audio: true}),
          levels: {emblem: content.frameLevel ?? 0, levels_txt: content.frameLevel ?? 0}}],
      ]) {
        let key = content.frame?.[part];
        // Fame/Prestige bg exports have a *_bg_duels variant for the duels layout.
        if (key && layout === 'duels' && config.hasExport?.(key + '_duels')) key += '_duels';
        if (!key || !config.hasExport?.(key)) continue;
        images[shakePath + '/' + name] = 'sc:' + key;
        exportClocks[shakePath + '/' + name] = clock;
        if (part === 'levels') {
          // Ranked: levels_txt shows its TID-named field ("x2 Pro"). Prestige: emblem/txt is Player+0x2e0.
          const paths = content.frame?.type === 'Prestige' && content.emblemNumber !== null ? {'emblem/txt': String(content.emblemNumber)} : {};
          subTexts[shakePath + '/' + name] = {paths, tids: content.levelTexts};
        }
        shown.add(name);
      }
      // Fame icons (tools/prepare-battle-card-fame-icons.py): a Fame frame shows its row's
      // IconOnTop at fame_tier_top_ph (977e30); a Ranked frame shows the player's fame tier
      // stars at fame_tier_ph (9773d4 -> 973e90).
      const fame = config.fameIcons;
      if (fame) {
        const top = content.frame?.type === 'Fame' ? fame.frameTopIcons?.[content.frameId] : null;
        const stars = content.frame?.type === 'Ranked' ? fameTierStars(fame.tiers, player.famePoints) : null;
        for (const [name, exportName] of [['fame_tier_top_ph', top], ['fame_tier_ph', stars]]) {
          const key = exportName ? 'sc/ui.sc#' + exportName : null;
          const matrix = key && fame.sprites?.[key] ? scaledPlaceholder(graph, shakeNode, frames[shakePath], name, fame.scale) : null;
          if (!matrix) continue;
          images[shakePath + '/' + name] = 'sc:' + key;
          matrices[shakePath + '/' + name] = matrix;
          exportClocks[shakePath + '/' + name] = {loop: true};
          shown.add(name);
        }
      }
      // 3D hero (Astra's BattleHeroPortraits): drawn at hero_area's origin with the
      // helper's returned bounds, inside the card's SC transform and masks.
      if (player.skinId && config.hasHero?.(player.skinId) && resolvePath(graph, rootId, shakePath + '/' + HERO_PH)) {
        const key = 'card-' + slots.length;
        const path = shakePath + '/' + HERO_PH;
        images[path] = 'hero:' + key;
        imageFit[path] = 'fill';
        matrices[path] = heroPlaceholderCenter(graph, resolvePath(graph, rootId, shakePath + '/hero_item/hero_area'));
        heroes.push({instanceKey: key, skinId: player.skinId, brawlerId: player.brawlerId, path});
        for (const relative of HERO_UNUSED) hide(shakePath + '/' + relative, 'hero card path: not used (native 974048)');
        shown.add('hero_item');
      }
      slot.content = {icons: content.icons, pin: content.pin, title: content.title?.text ?? null, frame: content.frame, hero: shown.has('hero_item'), shown: [...shown]};
      for (const child of childEntries(shakeNode)) {
        if (!AWAITING_CARD_DATA.test(child.name) || shown.has(child.name)) continue;
        const path = shakePath + '/' + child.name;
        if (!hidden.has(path)) awaitingCardData.push(path);
        hide(path, 'awaiting-card-data');
      }
      fieldParent = shakePath;
    } else {
      for (const child of childEntries(cardNode)) {
        if (!AWAITING_CARD_DATA.test(child.name)) continue;
        const path = card.path + '/' + child.name;
        if (!hidden.has(path)) awaitingCardData.push(path);
        hide(path, 'awaiting-card-data');
      }
      for (const relative of AWAITING_MINI_CARD_PATHS) {
        const path = card.path + '/' + relative;
        if (!hidden.has(path)) awaitingCardData.push(path);
        hide(path, 'awaiting-card-data (authoring placeholder portrait)');
      }
    }

    const textPath = fieldParent + '/player_name/txt';
    if (resolvePath(graph, rootId, textPath)?.kind === 'text') {
      textPaths[textPath] = slot.name;
      slot.textPath = textPath;
    } else {
      notes.push('No player_name/txt TextField under ' + fieldParent);
    }
    slots.push(slot);
  }

  // 5. Language variants (eng/cns/cnt art) anywhere in the visible tree.
  walkVisible(graph, rootId, '', frames, hidden, (node, path) => {
    if (node.kind !== 'clip') return;
    const names = childEntries(node).map(entry => entry.name);
    if (!names.includes(lang) || names.filter(name => LANGUAGE_VARIANTS.includes(name)).length < 2) return;
    for (const name of names) {
      if (LANGUAGE_VARIANTS.includes(name) && name !== lang) hide(path ? path + '/' + name : name, `language-variant: ${lang} selected (viewer choice)`);
    }
  });

  if (config.modeText) {
    if (resolvePath(graph, rootId, 'mode_text')?.kind === 'text') textPaths.mode_text = String(config.modeText);
    else notes.push('mode_text TextField not found');
  }
  if (config.descriptionText) {
    if (resolvePath(graph, rootId, 'description_text')?.kind === 'text') textPaths.description_text = String(config.descriptionText);
    else notes.push('description_text TextField not found');
  }
  // 97c974..97c9cc supplies the original localized label to the authored child.
  if(rankedRound&&resolvePath(graph,rootId,'ranked_round/label_txt')?.kind==='text'){
    const jp=['jp','ja'].includes(config.textLang??'jp');
    textPaths['ranked_round/label_txt']=jp?'ラウンド'+config.introRoundNumber:'ROUND '+config.introRoundNumber;
  }
  // The countdown is shown and hidden per render (BattleIntroUI.render); its texts are fixed.
  let countdown = null;
  if (resolvePath(graph, rootId, COUNTDOWN_PATH)?.kind === 'clip') {
    COUNTDOWN_DIGITS.forEach((name, index) => {
      const path = `${COUNTDOWN_PATH}/${name}/txt`;
      if (resolvePath(graph, rootId, path)?.kind === 'text') textPaths[path] = String(index + 1);
    });
    if (config.countdownTitle && resolvePath(graph, rootId, COUNTDOWN_TITLE_PATH)?.kind === 'text') {
      textPaths[COUNTDOWN_TITLE_PATH] = String(config.countdownTitle);
    } else {
      notes.push('countdown title text unavailable');
    }
    countdown = {path: COUNTDOWN_PATH, frameCount: resolvePath(graph, rootId, COUNTDOWN_PATH).frames.length};
  }

  // 6. Diagnostics: labelled clips still running on their own clock.
  const unboundStateClips = [];
  walkVisible(graph, rootId, '', frames, hidden, (node, path) => {
    if (node.kind === 'clip' && path && node.labels && Object.keys(node.labels).length && !Object.hasOwn(frames, path)) {
      unboundStateClips.push({path, labels: Object.values(node.labels)});
    }
  });

  return {
    layout,
    layouts: layoutNames,
    teamSize: sizeKeyword,
    lang,
    frames,
    frameNotes,
    hide: [...hidden],
    hiddenReasons,
    textPaths,
    images,
    imageBounds,
    styles,
    textGradients,
    exportClocks,
    subTexts,
    imageFit,
    matrices,
    heroes,
    slots,
    cardTimers,
    countdown,
    awaitingCardData,
    unboundStateClips,
    notes,
  };
}

/** Node at a collect() path ("a/b/#3"), following the first matching child. */
export function resolvePath(graph, rootId, path) {
  let node = graph.nodes[rootId];
  if (!path) return node;
  for (const name of path.split('/')) {
    const entry = childEntries(node).find(child => child.name === name);
    if (!entry) return null;
    node = graph.nodes[entry.id];
  }
  return node;
}

const argbChannels = value => {
  const color = Number(value) >>> 0;
  return {alpha: color >>> 24, red: color >>> 16 & 255, green: color >>> 8 & 255, blue: color & 255};
};

const hexByte = value => Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, '0');

/** SC colour transform [rMul,gMul,bMul,aMul,rAdd,gAdd,bAdd] applied to an
 * ARGB TextField colour. Add terms are in 0..1 units, as in the SC shader. */
const transformedHex = (channels, tint) => '#' +
  hexByte(channels.red * tint[0] + (tint[4] ?? 0) * 255) +
  hexByte(channels.green * tint[1] + (tint[5] ?? 0) * 255) +
  hexByte(channels.blue * tint[2] + (tint[6] ?? 0) * 255);

export class BattleIntroUI {
  constructor(surface, options = {}) {
    this.surface = surface;
    this.options = {
      assetBase: '/intro-ui/effects/',
      manifestFile: 'sprite-manifest.json',
      key: INTRO_SPRITE_KEY,
      zIndex: 5,
      maxPixelRatio: 2,
      childTiming: 'independent',
      playOnce: true,
      lang: 'eng',
      textLang: 'jp',
      // Profile icon / pin images by reference ID. The local viewer CSP allows
      // same-origin images only, so callers there pass a same-origin mirror.
      cardImageBase: 'https://cdn.bsinfox.com',
      ...options,
    };
    this.disposed = false;
    this.config = null;
    this.selection = null;

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'battle-intro-overlay';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.textCanvas = document.createElement('canvas');
    this.textCanvas.className = 'battle-intro-text-overlay';
    this.textCanvas.setAttribute('aria-hidden', 'true');
    for (const [index, canvas] of [this.canvas, this.textCanvas].entries()) {
      Object.assign(canvas.style, {
        position: 'absolute', inset: '0', width: '100%', height: '100%',
        pointerEvents: 'none', zIndex: String(this.options.zIndex + index),
      });
      surface.append(canvas);
    }
    this.context = this.textCanvas.getContext('2d');

    this.renderer = new THREE.WebGLRenderer({canvas: this.canvas, alpha: true, antialias: true, stencil: true});
    this.renderer.setClearColor(0, 0);
    this.renderer.setPixelRatio(this.pixelRatio());
    this.scene = new THREE.Scene();
    // Consecutive SC shapes share one draw, as in the battle view. Portrait scenes are not registered.
    this.scBatch = ScDrawBatcher.install(this.renderer, this.scene);
    // Optional 3D heroes: {modelManifest, modelBaseURL, portraitBaseURL}. Shares this renderer.
    // Loaded on demand: a server without the portrait modules still shows the cards.
    this.heroes = null;
    this.heroTextures = new Map();
    this.heroErrors = {};
    this.camera = new THREE.OrthographicCamera(0, 1, 0, 1, -100, 100);
    this.camera.position.z = 10;

    this.fontFamily = 'BSInfoIntroLilita, BSInfoIntroFallback, sans-serif';
    this.text = new NativeHudText({fontFamily: this.fontFamily, maxEntries: 96});
    this.fonts = [];

    this.diagnostics = {
      status: 'loading',
      source: 'sc/ui.sc battle_intro (clip 25506): original SC graph and atlas',
      layout: null,
      teamSize: null,
      selectedFrames: {},
      hiddenPaths: [],
      awaitingCardData: [],
      referenceTime: 'reference clock only: seconds map to root frames at the graph fps; start/stop ticks not native-confirmed',
      childTiming: null,
      anchoring: null,
      provisional: [],
      text: null,
    };
    this.ready = this.load().catch(error => {
      this.diagnostics.status = 'error';
      this.diagnostics.error = error.message;
      return false;
    });
  }

  pixelRatio() {
    return Math.min(this.options.maxPixelRatio, globalThis.devicePixelRatio || 1);
  }

  async load() {
    const base = this.options.assetBase;
    const response = await fetch(base + this.options.manifestFile);
    if (!response.ok) throw Error('Intro sprite manifest HTTP ' + response.status);
    const manifest = await response.json();
    this.bank = new BattleScSprites(manifest, {assetBase: base, allowEmptyText: true, stencilMasks: true, mandatoryHiddenPathsByKey: {}});
    const modeIconsTask = sharedJson(assetUrl('/end-ui/mode-icons.json'),'Mode icons').catch(() => null);
    const fameIconsTask = sharedJson(assetUrl('/intro-ui/fame-icons.json'), 'Fame icons').catch(() => null);
    const modeTextsTask = sharedJson(assetUrl('/intro-ui/mode-texts.json'), 'Intro mode texts').catch(() => null);
    const cardDataTask = fetch(assetUrl('/intro-ui/card-data.json'))
      .then(response => response.ok ? response.json() : null)
      .catch(() => null);
    this.images = new CardImageCache();
    const fontTask = this.loadFonts().catch(error => {
      this.diagnostics.fontError = error.message;
    });
    this.source = await this.bank.prepare(this.options.key);
    await fontTask;
    if (this.disposed) return false;
    this.graph = this.source.graph;
    this.exportName = this.source.spec.export;
    this.rootNode = this.graph.nodes[this.graph.exports[this.exportName]];
    this.instance = new ScImageSampler(this.bank, this.source);
    this.scene.add(this.instance.root);
    const [cardData, modeIcons, fameIcons, modeTexts] = await Promise.all([cardDataTask,modeIconsTask,fameIconsTask,modeTextsTask]);
    this.cardData = cardData;
    // Localized strings of the same asset version only.
    if (modeTexts?.assetVersion === manifest.assetVersion) this.modeTexts = modeTexts;
    if (fameIcons?.assetVersion === manifest.assetVersion) {
      this.fameIcons = fameIcons;
      // fame_big_tier_* hold stencil masks (MODIFIER_STATE_2..4), drawn by ScImageSampler.
      this.fameBank = new BattleScSprites(fameIcons, {assetBase: base, allowEmptyText: true, stencilMasks: true});
    }
    if (this.disposed) return false;
    if (modeIcons?.assetVersion === manifest.assetVersion) {
      this.modeIcons = modeIcons.modes;
      this.modeIconBank = new BattleScSprites(modeIcons,{assetBase:assetUrl('/end-ui/effects/'),allowEmptyText:true});
    }
    if (this.options.heroModels) {
      try {
        const {BattleHeroPortraits} = await import('./battle-live-hero-portrait.mjs');
        const heroes = new BattleHeroPortraits({renderer: this.renderer, ...this.options.heroModels});
        await heroes.ready;
        if (this.disposed) heroes.dispose();
        else this.heroes = heroes;
      } catch (error) {
        this.diagnostics.heroError = error.message;
      }
      if (this.disposed) return false;
    }
    if (this.disposed) return false;
    this.fps = this.rootNode.fps;
    this.frameCount = this.rootNode.frames.length;
    this.duration = (this.frameCount - 1) / this.fps;
    this.diagnostics.status = 'ready';
    this.diagnostics.fps = this.fps;
    this.diagnostics.frameCount = this.frameCount;
    this.diagnostics.labels = this.labels();
    this.diagnostics.anchoring = {
      assumption: 'battle_intro export origin = Stage centre',
      evidence: [
        'root children are authored around (0,0): mode_text x=-256 with 516-wide bounds, vs_text x=-210.7*0.924 scale of 475-wide bounds',
        'team_versus_team settles with team_red at (71.45,-149.45) and team_blue at (-84.55,138.4); cards span roughly x +-460, y -280..+260',
        'CPU sweep at root frame 300 (visible unmasked shapes): team_versus_team three spans x -459..468, y -277..279; showdown_mega_long spans x -588..588, y -260..231; brawl/eng at frame 520 spans +-335',
      ],
      modePlacement: '97c6ac..97c714 and 9754dc..975540 set the game_mode origin to floor(-half the available stage size)',
      placement: 'root matrix = [cssScale,0,0,cssScale,width/2,height/2] in CSS px (nativeStageViewport point size)',
      safeAreaMargins: 'none supplied (viewer)',
      nativeConfirmed: false,
    };
    if (this.config) this.applyConfig();
    return true;
  }

  async loadFonts() {
    const lilitaUrl = new URL('./health-ui/LilitaOne-Regular.ttf', import.meta.url);
    const lilitaBytes = await sharedBytes(lilitaUrl, 'Intro Lilita font');
    const lilita = new FontFace('BSInfoIntroLilita', lilitaBytes);
    await lilita.load();

    const fallbackManifest = await sharedJson(assetUrl('/goal-ui/fallback-font.json'), 'Intro fallback font manifest');
    const fallbackBytes = await sharedBytes(assetUrl('/goal-ui/' + fallbackManifest.file), 'Intro fallback font');
    if (fallbackBytes.byteLength !== fallbackManifest.bytes || await sha256Hex(fallbackBytes) !== fallbackManifest.sha256) {
      throw Error('Intro fallback font hash differs');
    }
    const fallback = new FontFace('BSInfoIntroFallback', fallbackBytes);
    await fallback.load();
    if (this.disposed) return;
    for (const face of [lilita, fallback]) {
      document.fonts.add(face);
      this.fonts.push(face);
    }
  }

  labels() {
    const result = {};
    for (const [frame, label] of Object.entries(this.rootNode?.labels ?? {})) result[label] = Number(frame);
    return result;
  }

  /** Seconds at a root label (reference clock). */
  labelSeconds(label) {
    const frame = this.labels()[label];
    return Number.isFinite(frame) ? frame / this.fps : null;
  }

  configure({layout = 'team_versus_team', teamSize = 3, players = [], gameMode = null, modeText = null, introRoundNumber = null, revealPaths = [],
    mapId = null, viewTeam = null, eventModifiers = null} = {}) {
    this.config = {layout, teamSize, players: players.map(player => ({...player})), gameMode, modeText, introRoundNumber, revealPaths: [...revealPaths],
      mapId, viewTeam, eventModifiers: Array.isArray(eventModifiers) ? [...eventModifiers] : null};
    if (this.diagnostics.status === 'ready') this.applyConfig();
    return this.selection;
  }

  applyConfig() {
    // 97c72c reads GameModeIconName at +90, the same export used for a mode stat.
    const name = this.modeIcons?.[this.config.gameMode]?.stat;
    const modeIconKey = name ? 'sc/ui.sc#'+name : null;
    // An explicit modeText (intro-preview.html) wins; otherwise the variation's own intro texts.
    const modeTexts = this.modeTexts ? introModeTexts(this.modeTexts, {...this.config, lang: this.options.textLang}) : null;
    const modeText = this.config.modeText ?? modeTexts?.modeText ?? null;
    const descriptionText = modeTexts?.descriptionText ?? null;
    const countdownTitle = this.modeTexts?.countdownTitle?.[['jp', 'ja'].includes(this.options.textLang) ? 'jp' : 'en'] ?? null;
    this.selection = buildIntroSelection(this.graph, this.exportName, {
      ...this.config, modeText, descriptionText, countdownTitle, modeIconKey, lang: this.options.lang, textLang: this.options.textLang, cardData: this.cardData, cardImageBase: this.options.cardImageBase,
      fameIcons: this.fameIcons,
      hasExport: key => Boolean(this.bank.exports[key]),
      hasHero: skinId => Boolean(this.heroes?.manifest?.models?.[skinId]),
    });
    const selection = this.selection;
    this.cardAudioFrame = null;
    this.collectOptions = {
      childTiming: this.options.childTiming,
      playOnce: this.options.playOnce,
      frames: selection.frames,
      hide: selection.hide,
      images: selection.images,
      imageBounds: selection.imageBounds,
      exportClocks: selection.exportClocks,
      subTexts: selection.subTexts,
      imageFit: selection.imageFit,
      matrices: selection.matrices,
      // A forced countdown frame is a timeline position: its digit clips start where they enter it.
      frameClocks: selection.countdown ? {[selection.countdown.path]: 'timeline'} : {},
    };
    this.countdownHide = selection.countdown ? {shown: selection.hide, hidden: [...selection.hide, selection.countdown.path]} : null;
    if (this.countdownHide) this.collectOptions.hide = this.countdownHide.hidden;
    this.prepareHeroes(selection.heroes);
    for (const url of Object.values(selection.images)) {
      if (url.startsWith('sc:')) this.instance.requestExport(url.slice(3), url.slice(3)===modeIconKey ? this.modeIconBank
        : this.fameIcons?.sprites?.[url.slice(3)] ? this.fameBank : this.bank);
      else if (!url.startsWith('hero:')) this.images.request(url);
    }
    Object.assign(this.diagnostics, {
      layout: selection.layout,
      modeIcon: modeIconKey,
      modeTexts: modeTexts ? {mode: modeText, description: descriptionText, basis: modeTexts.basis} : {unavailable: 'mode-texts.json not loaded'},
      teamSize: selection.teamSize,
      lang: selection.lang,
      selectedFrames: Object.fromEntries(Object.entries(selection.frames).map(([path, frame]) => [path, {frame, ...selection.frameNotes[path]}])),
      hiddenPaths: selection.hide,
      hiddenReasons: selection.hiddenReasons,
      awaitingCardData: selection.awaitingCardData,
      slots: selection.slots,
      textPaths: selection.textPaths,
      unboundStateClips: selection.unboundStateClips,
      notes: selection.notes,
      childTiming: {
        mode: this.options.childTiming,
        playOnce: this.options.playOnce,
        basis: this.options.childTiming === 'independent'
          ? 'reference: each child clip starts at its first authored frame in the parent (birth); forced state clips pass the parent clock through'
          : 'reference: caller-selected collect() child timing',
        nativeConfirmed: false,
      },
      provisional: [
        'root anchored at Stage centre (see anchoring)',
        'card clips held on label "default"; shake_start..shake_end trigger not bound',
        'unused card slots hidden',
        `language variant "${selection.lang}" selected for brawl/vs art`,
        'match-data root parts hidden by default: ' + Object.keys(DEFAULT_ROOT_HIDDEN).join(', '),
        'players assigned to slots in caller order (team_blue/team_red by team, others by brawler_N number)',
        'child clips clamp at their last frame (playOnce); native looping not confirmed',
        'names are drawn on a separate 2D canvas above all SC shapes (display-list depth not kept)',
        'TextField align 0/1/2 = left/right/centre and top = bounds top, as in gacha-test native-sc-text.mjs',
        'outlineColor 0 drawn as opaque black (alpha byte 0 read as 255, as in native-sc-text scColor)',
        'browser TTF raster (Lilita One + droid_sans_fallback); not native glyph raster',
      ],
    });
  }

  get imageSource() {
    return this._imageSource ??= {get: src => src.startsWith('hero:') ? this.heroTextures.get(src) ?? null : this.images.get(src)};
  }

  prepareHeroes(list) {
    this.heroSlots = [];
    if (!this.heroes) return;
    for (const hero of list) {
      const slot = {...hero, ready: false};
      this.heroSlots.push(slot);
      this.heroes.prepareHero({skinId: hero.skinId, brawlerId: hero.brawlerId, instanceKey: hero.instanceKey, phaseStep: 0})
        .then(() => { slot.ready = true; })
        .catch(error => { this.heroErrors[hero.instanceKey] = error.message; });
    }
  }

  /** Render each ready card hero into its own target and set its quad bounds. */
  renderHeroes(seconds, pixelRatio) {
    for (const slot of this.heroSlots ?? []) {
      if (!slot.ready) continue;
      try {
        const image = this.heroes.renderHeroPortrait({
          skinId: slot.skinId, brawlerId: slot.brawlerId, instanceKey: slot.instanceKey,
          seconds, ...HERO_SIZE, pixelRatio: Math.min(2, Math.max(0.5, pixelRatio)),
        });
        this.heroTextures.set('hero:' + slot.instanceKey, image.texture);
        this.collectOptions.imageBounds[slot.path] = image.bounds;
        // 974154..97416c adds the native portrait at the hero_area origin (mailbox 0413/0414-astra);
        // only the reference poses use the hero_ph centre.
        if (image.nativeAnimationId === 45) this.collectOptions.matrices[slot.path] = IDENTITY;
      } catch (error) {
        slot.ready = false;
        this.heroErrors[slot.instanceKey] = error.message;
      }
    }
    this.diagnostics.heroes = {slots: this.heroSlots?.length ?? 0, ready: (this.heroSlots ?? []).filter(slot => slot.ready).length, errors: this.heroErrors};
  }

  render(seconds, {width, height} = {}) {
    if (this.diagnostics.status !== 'ready' || !this.selection) return null;
    width = width ?? this.surface.clientWidth;
    height = height ?? this.surface.clientHeight;
    if (!(width > 0 && height > 0)) return null;
    const ratio = this.pixelRatio();
    if (ratio !== this.renderer.getPixelRatio()) this.renderer.setPixelRatio(ratio);
    const stage = nativeStageViewport({width, height, pixelRatio: ratio});
    const scale = stage.cssScale;
    if (width !== this.width || height !== this.height || ratio !== this.ratio) {
      this.width = width;
      this.height = height;
      this.ratio = ratio;
      this.renderer.setSize(width, height, false);
      this.camera.right = width;
      this.camera.bottom = height;
      this.camera.updateProjectionMatrix();
      this.textCanvas.width = Math.round(width * ratio);
      this.textCanvas.height = Math.round(height * ratio);
    }
    const time = Math.min(Math.max(0, Number(seconds) || 0), this.duration);
    const frame = Math.min(this.frameCount - 1, Math.floor(time * this.fps));
    if (this.collectOptions.matrices.game_mode) {
      // 9754c8..9754d8 selects the parent's current frame, then 5f9d40
      // floors the origin. Leave the substituted child's authored tint and matrix intact.
      this.collectOptions.frames.game_mode = frame;
      this.collectOptions.matrices.game_mode[4] = Math.floor(-stage.logicalWidth / 2);
      this.collectOptions.matrices.game_mode[5] = Math.floor(-stage.logicalHeight / 2);
    }
    // Card shake from the native card sequence: default until its start, then
    // shake_start..shake_end once, then held on shake_end.
    for (const timer of this.selection.cardTimers ?? []) {
      const elapsed = time - timer.startSeconds;
      this.collectOptions.frames[timer.path] = elapsed < 0 ? timer.defaultFrame
        : Math.min(timer.shakeEnd, timer.shakeStart + Math.floor(elapsed * timer.fps));
    }
    const countdown = this.selection.countdown;
    let countdownFrame = null;
    if (countdown) {
      countdownFrame = introCountdownFrame(this.frameCount / this.fps - time, countdown.frameCount, this.fps);
      this.collectOptions.hide = countdownFrame === null ? this.countdownHide.hidden : this.countdownHide.shown;
      if (countdownFrame !== null) {
        this.collectOptions.frames[countdown.path] = countdownFrame;
        // 975594/97559c: half the available size (scvtf #1), floored by 5f9d40 as for game_mode.
        this.collectOptions.matrices[countdown.path] = [1, 0, 0, 1, Math.floor(stage.logicalWidth / 2), Math.floor(stage.logicalHeight / 2)];
      }
    }
    const originX = width / 2;
    const originY = height / 2;
    this.instance.root.position.set(originX, originY, 0);
    this.instance.root.scale.set(scale, scale, 1);
    this.instance.root.updateMatrixWorld(true);

    this.renderHeroes(time, ratio * scale);
    const shapes = this.instance.sample(time, this.collectOptions, this.imageSource);
    this.cardAudioFrame = {seconds: time, selection: this.selection, clips: shapes.cardClips};
    this.renderer.render(this.scene, this.camera);

    const textStats = this.drawTexts(time, {width, height, ratio, stage, scale, originX, originY}, shapes.texts);
    this.diagnostics.lastRender = {
      seconds: time,
      rootFrame: frame,
      draws: shapes.draws,
      images: shapes.images,
      texts: textStats.drawn,
      countdownFrame,
      stage: {pointSize: stage.pointSize, cssScale: scale, logicalWidth: stage.logicalWidth, logicalHeight: stage.logicalHeight},
    };
    this.diagnostics.text = textStats;
    return this.diagnostics.lastRender;
  }

  drawTexts(time, {width, height, ratio, stage, scale, originX, originY}, subTexts = []) {
    const context = this.context;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, this.textCanvas.width, this.textCanvas.height);
    const textPaths = this.selection.textPaths;
    const stats = {requested: Object.keys(textPaths).length + subTexts.length, drawn: 0, rasterScale: null, fontFamily: this.fontFamily, fontsLoaded: this.fonts.length};
    if (!stats.requested) return stats;
    // Root fields, then fields inside sub exports (frame levels), which sit above the card art.
    const commands = [...collect(this.graph, this.exportName, time, {
      ...this.collectOptions,
      hide: [...this.source.mandatoryHidden, ...this.collectOptions.hide],
      text: textPaths,
      styles: this.selection.styles,
    }).filter(command => command.node.kind === 'text'), ...subTexts];

    const rasterScale = nativeTextRasterScale(stage.pointSize);
    stats.rasterScale = rasterScale;
    for (const command of commands) {
      const {node, m, color, text} = command;
      const fill = argbChannels(node.color);
      const edge = argbChannels(node.outlineColor ?? 0);
      const fillAlpha = Math.min(1, Math.max(0, ((fill.alpha || 255) / 255) * color[3]));
      const outlineAlpha = Math.min(1, Math.max(0, ((edge.alpha || 255) / 255) * color[3]));
      if (fillAlpha <= 0 && outlineAlpha <= 0) continue;
      const style = {
        rasterScale,
        color: transformedHex(fill, color),
        outlineColor: transformedHex(edge, color),
        outline: Boolean(node.outline),
        fillAlpha,
        outlineAlpha,
      };
      // Gradient title: glyph colours replace the field colour, under the same colour transform.
      const gradient = this.selection.textGradients?.[command.path];
      if (gradient) {
        style.glyphColors = nativeGradientGlyphColors(gradient, String(text).length, time).map(argb => transformedHex(argbChannels(argb), color));
        stats.gradients = (stats.gradients ?? 0) + 1;
      }
      const [left, top, right, bottom] = node.bounds;
      // The countdown fields are verticalAlign 0x10 (centred) and the title is two lines ("マッチ開始\nまで：").
      // Lines step 1.1 x size as in gacha-test native-sc-text.mjs (provisional; compared with the user's video).
      const countdownField = String(command.path ?? '').startsWith(COUNTDOWN_PATH + '/');
      const lines = countdownField && node.multiline ? text.split('\n') : [text];
      let fontSize = node.size;
      const measure = () => lines.map(line => this.text.raster(line, {...style, fontSize}).textWidth / rasterScale);
      let widths = measure();
      let textWidth = Math.max(...widths);
      // Player names shrink to their field like autoSize fields: the in-game replay draws a 13-character
      // Japanese name smaller inside its card (user video 2026-11-23). Provisional: the native fitting
      // call for player_name/txt is not traced.
      const fit = node.autoSize || String(command.path ?? '').endsWith('/player_name/txt');
      if (fit && textWidth > right - left && right > left) {
        fontSize *= (right - left) / textWidth;
        widths = measure();
        textWidth = Math.max(...widths);
      }
      const lineHeight = fontSize * 1.1;
      const blockTop = countdownField && ((node.verticalAlign ?? 0) & 0xf0) === 0x10
        ? top + (bottom - top - fontSize - (lines.length - 1) * lineHeight) / 2 : top;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.transform(scale * m[0], scale * m[1], scale * m[2], scale * m[3], originX + scale * m[4], originY + scale * m[5]);
      lines.forEach((line, index) => {
        const width = widths[index];
        const centreX = node.align === 2 ? (left + right) / 2 : node.align === 1 ? right - width / 2 : left + width / 2;
        this.text.draw(context, line, centreX, blockTop + index * lineHeight, {...style, fontSize});
      });
      stats.drawn++;
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    return stats;
  }

  dispose() {
    this.disposed = true;
    this.instance?.dispose();
    this.images?.dispose();
    this.heroes?.dispose();
    this.modeIconBank?.dispose();
    this.fameBank?.dispose();
    this.bank?.dispose();
    this.renderer.dispose();
    this.canvas.remove();
    this.textCanvas.remove();
    this.text.dispose();
    for (const face of this.fonts) document.fonts.delete(face);
    this.fonts = [];
    this.diagnostics.status = 'disposed';
  }
}
