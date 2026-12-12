import {sharedBytes, sharedJson} from './battle-shared-bytes.mjs';
import {BattleBanPopover} from './battle-ban-popover.mjs';
import * as THREE from '/assets/vendor/three/build/three.module.js';
import {boundsFor, collect} from '/assets/native-sc-graph.mjs';
import {BattleScSprites} from './battle-sc-sprites.mjs';
import {ScDrawBatcher} from './battle-sc-batch.mjs';
import {nativeStageViewport} from './battle-native-stage.mjs';
import {NativeHudText} from './battle-native-text.mjs';
import {nativeTextRasterScale} from './battle-native-text-raster.mjs';
import {sha256Hex} from './battle-digest.mjs';
import {CardImageCache, ScImageSampler} from './battle-card-content.mjs';
import {OUTCOMES, TEAM_EXPORTS, buildCardSelection, buildStatsSelection, buildTeamSelection, childBounds, endScreenModel,
  labelIndex, resolvePath, selectEndLayout, teamResultAvailable} from './battle-end-ui-model.mjs';

export {buildCardSelection, buildStatsSelection, buildTeamSelection, endScreenModel, selectEndLayout};

// Match-end screens from ui.sc:
//  - team: the 3v3 team result (BattleEndPopup state 1) with battle_end_bg, brawler_containers_*,
//    player_info_cards_* and the edge clips; its stats_button opens the stats screen on top.
//  - stats: BattleStatsPopup (stats_screen_center/hud_top/hud_top_left/hud_top_right).
//  - info-card: the solo info card (player_info_cards_solo_*) for modes without stats.
// Shapes come from the source SC graph and atlas via BattleScSprites; text is drawn on a 2D canvas.
// Patterns follow battle-intro-ui.mjs.

const KEY = name => 'sc/ui.sc#' + name;
// MovieClipHelper 0xe59e50 places the exports within the available viewport.
const ANCHORS = {
  centre: (width, height) => [width / 2, height / 2],
  'top-centre': width => [width / 2, 0],
  'top-left': () => [0, 0],
  'top-right': width => [width, 0],
  'bottom-right': (width, height) => [width, height],
};
// Browser capture window around each team model's 380x380 lens (feet at the lens centre). The
// native view is not cropped to the lens; the models stand above the origin and their win/loss
// clips move them up and sideways (skinned bounds are not usable to size this per model).
const TEAM_CAPTURE = [-420, -620, 420, 160];
// The 0.5 s entry starts when the models are drawn; a model that never loads stops waiting after this.
const HERO_WAIT_MS = 5000;

const argbChannels = value => {
  const color = Number(value) >>> 0;
  return {alpha: color >>> 24, red: color >>> 16 & 255, green: color >>> 8 & 255, blue: color & 255};
};
const hexByte = value => Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, '0');
const transformedHex = (channels, tint) => '#' +
  hexByte(channels.red * tint[0] + (tint[4] ?? 0) * 255) +
  hexByte(channels.green * tint[1] + (tint[5] ?? 0) * 255) +
  hexByte(channels.blue * tint[2] + (tint[6] ?? 0) * 255);

const STATS_EXPORTS = ['stats_screen_center', 'stats_screen_hud_top', 'stats_screen_hud_top_left', 'stats_screen_hud_top_right',
  'player_info_cards_solo_victory', 'player_info_cards_solo_defeat'];
const ALL_EXPORTS = [...STATS_EXPORTS, ...TEAM_EXPORTS];

// A held clip stops on its label while its children keep their own clocks from their birth frames.
const births = new WeakMap();
function heldTimeline(graph, exportName, holds, time) {
  const frames = {}, ages = {};
  for (const [path, frame] of Object.entries(holds ?? {})) {
    const node = resolvePath(graph, exportName, path);
    if (!node?.fps || !node.frames?.[frame] || time * node.fps < frame) continue;
    frames[path] = frame;
    let table = births.get(node);
    if (!table) {
      table = new Map();
      births.set(node, table);
    }
    for (const [index] of node.frames[frame]) {
      if (!table.has(index)) table.set(index, node.frames.findIndex(entries => entries.some(entry => entry[0] === index)));
      const name = node.children[index][1] || '#' + index;
      ages[path ? path + '/' + name : name] = Math.max(0, time - table.get(index) / node.fps);
    }
  }
  return {frames, ages};
}

function overlayButton(label, zIndex) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'battle-end-button';
  button.hidden = true;
  button.setAttribute('aria-label', label);
  Object.assign(button.style, {position:'absolute', zIndex:String(zIndex), pointerEvents:'auto',
    background:'transparent', border:'0', borderRadius:'0', margin:'0', padding:'0', minWidth:'0', minHeight:'0',
    boxSizing:'border-box', cursor:'pointer', touchAction:'manipulation', outlineOffset:'2px'});
  return button;
}

export class BattleEndUI {
  constructor(surface, options = {}) {
    this.surface = surface;
    this.options = {
      assetBase: new URL('./end-ui/', import.meta.url).href,
      zIndex: 7,
      maxPixelRatio: 2,
      childTiming: 'independent',
      playOnce: true,
      lang: 'jp',
      brawlTv: false,
      ...options,
    };
    this.disposed = false;
    this.visible = false;
    this.pending = null;
    this.selection = null;
    this.screens = new Map();
    this.active = null;
    this.heroTextures = new Map();

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'battle-end-overlay';
    this.textCanvas = document.createElement('canvas');
    this.textCanvas.className = 'battle-end-text-overlay';
    for (const [index, canvas] of [this.canvas, this.textCanvas].entries()) {
      canvas.setAttribute('aria-hidden', 'true');
      Object.assign(canvas.style, {
        position: 'absolute', inset: '0', width: '100%', height: '100%',
        pointerEvents: 'none', zIndex: String(this.options.zIndex + index), display: 'none',
      });
      surface.append(canvas);
    }
    const en = this.options.lang === 'en', zButton = this.options.zIndex + 2;
    this.closeButton = overlayButton(en ? 'Close battle stats' : 'バトルスタッツを閉じる', zButton);
    this.closeButton.classList.add('battle-end-close');
    this.statsButton = overlayButton(en ? 'Show battle stats' : '戦績を表示', zButton);
    this.exitButton = overlayButton(en ? 'Close the result' : '結果を閉じる', zButton);
    this.buttons = {close: this.closeButton, stats: this.statsButton, exit: this.exitButton};
    this.closeEvents = new AbortController();
    const signal = this.closeEvents.signal;
    this.banPopover = new BattleBanPopover(surface, this.options.assetBase, this.options.lang, this.options.zIndex+2);
    this.closeButton.addEventListener('click', event => {event.stopPropagation(); this.closeResult();}, {signal});
    this.exitButton.addEventListener('click', event => {event.stopPropagation(); this.closeResult();}, {signal});
    this.statsButton.addEventListener('click', event => {event.stopPropagation(); this.openStats();}, {signal});
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && this.visible && Object.values(this.buttons).some(button => !button.hidden)) {
        if (this.banPopover.dismiss()) {event.preventDefault();event.stopPropagation();return;}
        event.preventDefault(); event.stopPropagation(); this.closeResult();
      }
    }, {capture:true, signal});
    for (const button of Object.values(this.buttons)) surface.append(button);
    this.context = this.textCanvas.getContext('2d');

    this.renderer = new THREE.WebGLRenderer({canvas: this.canvas, alpha: true, antialias: true, stencil: true});
    this.renderer.setClearColor(0, 0);
    this.renderer.setPixelRatio(this.pixelRatio());
    this.scene = new THREE.Scene();
    // Consecutive SC shapes share one draw, as in the battle view (about 40 ms a frame on an F-52E before).
    this.scBatch = ScDrawBatcher.install(this.renderer, this.scene);
    this.camera = new THREE.OrthographicCamera(0, 1, 0, 1, -100, 100);
    this.camera.position.z = 10;

    this.fontFamily = 'BSInfoEndLilita, BSInfoEndFallback, sans-serif';
    this.text = new NativeHudText({fontFamily: this.fontFamily, maxEntries: 160});
    this.fonts = [];

    this.diagnostics = {
      status: 'loading',
      source: 'sc/ui.sc battle_end_* (team result) and stats_screen_* (stats popup), player_info_cards_solo_*: original SC graph and atlas',
      choice: '3v3 brawler_containers modes open the team result (state 1) first; stats_button overlays stats_screen_* (BattleStatsPopup)',
      view: null,
      layout: null,
      anchoring: {
        assumption: 'browser surface uses zero device-specific safe margins',
        source: '70.757 MovieClipHelper 0xe59e50..0xe5a060 uses the available viewport after safe margins',
        evidence: [
          'stats_3v3 content without bg spans x -481..487, y -112..278 (fits a 1024x576 Stage around the centre); bg spans +-1100 (full-screen backdrop)',
          'stats_screen_hud_top_right button_close spans x -83..-14 (left of a right-edge origin)',
          'stats_screen_hud_top_left result text bounds x 188..469, y 2..86',
          '0xe85b00 binds top to hud_top, whose origin is half width and zero height at 0xe59fec; center uses half of both axes at 0xe59f6c',
        ],
        placement: 'root matrix = [cssScale,0,0,cssScale,anchorX,anchorY] in CSS px (nativeStageViewport point size); no safe-area margins',
        nativeConfirmed: false,
      },
      referenceTime: 'reference clock: seconds since the screen opened; child clips start at their authored birth frame',
      provisional: [],
      finality: null,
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

  async json(file) {
    const response = await fetch(new URL(file, this.options.assetBase));
    if (!response.ok) throw Error(`End UI ${file} HTTP ${response.status}`);
    return response.json();
  }

  async load() {
    const manifest = await this.json('effects/sprite-manifest.json');
    [this.layouts, this.texts, this.modeIcons] = await Promise.all([this.json('end-layouts.json'), this.json('texts.json'), this.json('mode-icons.json')]);
    // Gadget/star power/gear icons are optional: the screen still draws without them.
    this.equipmentIcons = await this.json('equipment-icons.json').catch(error => {
      this.diagnostics.equipmentIconError = error.message;
      return null;
    });
    // Without the HomeScreenScale table the team result is skipped (stats screen as before).
    this.teamResult = await this.json('team-result.json').then(data => data?.format === 'bsinfo-end-team-result' ? data : null, error => {
      this.diagnostics.teamResultError = error.message;
      return null;
    });
    this.iconImages = new CardImageCache();
    this.bannedPins = await this.json('banned-pins.json').catch(error => {
      this.diagnostics.bannedPinError = error.message;
      return null;
    });
    if (this.layouts.format !== 'bsinfo-end-layouts' || this.texts.format !== 'bsinfo-end-texts') throw Error('Unknown end UI data files');
    if(this.modeIcons.assetVersion!==manifest.assetVersion)throw Error('End mode icon asset version differs');
    Object.assign(manifest.sprites,this.modeIcons.sprites);Object.assign(manifest.files,this.modeIcons.files);
    this.bank = new BattleScSprites(manifest, {assetBase: new URL('effects/', this.options.assetBase).href,
      allowEmptyText: true, stencilMasks: true, mandatoryHiddenPathsByKey: {}});
    const fontTask = this.loadFonts().catch(error => {
      this.diagnostics.fontError = error.message;
    });
    this.graphs = {};
    await Promise.all(ALL_EXPORTS.filter(name => manifest.sprites[KEY(name)]).map(async name => {
      this.graphs[name] = await this.bank.prepare(KEY(name));
    }));
    if (!TEAM_EXPORTS.every(name => this.graphs[name])) this.teamResult = null;
    this.closeBounds = childBounds(this.graphs.stats_screen_hud_top_right.graph, 'stats_screen_hud_top_right', 'button_close', boundsFor);
    await fontTask;
    if (this.options.heroModels && !this.disposed) {
      try {
        const {BattleEndHeroPortraits} = await import('./battle-end-hero-portrait.mjs');
        const heroes = new BattleEndHeroPortraits({renderer: this.renderer, ...this.options.heroModels, portraitContext:'result'});
        await heroes.ready;
        if (this.disposed) heroes.dispose(); else this.heroes = heroes;
      } catch (error) {
        this.diagnostics.heroError = error.message;
      }
    }
    if (this.disposed) return false;
    this.diagnostics.status = 'ready';
    if (this.pending) this.apply(...this.pending);
    return true;
  }

  async loadFonts() {
    const lilitaBytes = await sharedBytes(new URL('./health-ui/LilitaOne-Regular.ttf', import.meta.url), 'End Lilita font');
    const lilita = new FontFace('BSInfoEndLilita', lilitaBytes);
    await lilita.load();
    const fallbackManifest = await sharedJson(new URL('./goal-ui/fallback-font.json', import.meta.url), 'End fallback font manifest');
    const fallbackBytes = await sharedBytes(new URL('./goal-ui/' + fallbackManifest.file, import.meta.url), 'End fallback font');
    if (fallbackBytes.byteLength !== fallbackManifest.bytes || await sha256Hex(fallbackBytes) !== fallbackManifest.sha256) {
      throw Error('End fallback font hash differs');
    }
    const fallback = new FontFace('BSInfoEndFallback', fallbackBytes);
    await fallback.load();
    if (this.disposed) return;
    for (const face of [lilita, fallback]) {
      document.fonts.add(face);
      this.fonts.push(face);
    }
  }

  /** model: endScreenModel(...). mode: gameModeVariation override. outcome: victory/defeat/draw (caller decides). */
  show(model, {mode = null, outcome = null, matchType = null, ranked = null, lang = this.options.lang, hidden = false} = {}) {
    this.pending = [model, {mode, outcome, matchType, ranked, lang}];
    for (const button of Object.values(this.buttons)) button.hidden = true;
    // hidden: loads and mounts the screens (assets, hero models) without showing them; reveal() shows them.
    if (hidden) {
      this.visible = false;
      for (const canvas of [this.canvas, this.textCanvas]) canvas.style.display = 'none';
    } else this.reveal();
    if (this.diagnostics.status === 'ready') this.apply(model, {mode, outcome, matchType, ranked, lang});
    return this.selection;
  }

  reveal() {
    if (!this.visible) this.returnFocus = document.activeElement;
    this.visible = true;
    for (const canvas of [this.canvas, this.textCanvas]) canvas.style.display = '';
  }

  apply(model, {mode, outcome, matchType, ranked = null, lang}) {
    const effective = Number.isInteger(mode)
      ? {...model, meta: {...model.meta, gameModeVariation: {value: mode, source: 'show({mode}) override'}}}
      : model;
    const layout = selectEndLayout(effective, this.layouts);
    for (const screen of this.screens.values()) this.unmount(screen);
    this.screens.clear();
    this.active = null;
    this.clock = null;
    const team = Boolean(this.teamResult) && teamResultAvailable(effective, layout);
    // The title comes from the received team result unless the caller decides.
    outcome = outcome ?? (layout.view === 'stats' ? model.outcome?.value ?? null : null);
    const statsAvailable = layout.view === 'stats' && effective.players.every(player => player.stats.kills.value !== null);
    this.build = {effective, layout, outcome, matchType, ranked, lang, statsAvailable};
    if (team) {
      this.mount('team', buildTeamSelection(this.graphs, effective, layout, {lang, texts: this.texts, homeScale: this.teamResult.homeScalePercent,
        statsAvailable, brawlTv: this.options.brawlTv, boundsForNode: boundsFor,
        hasHero: skinId => Boolean(this.heroes?.resultModels?.[skinId])}));
    } else this.mount(layout.view === 'info-card' ? 'info-card' : 'stats', this.buildStats());
    this.retainHeroes();

    Object.assign(this.diagnostics, {
      layout,
      outcome: {value: outcome, basis: OUTCOMES.includes(outcome) ? 'caller or received result' : 'absent: result title hidden'},
      finality: model.finality,
      teamResult: team ? 'state 1 team result first; stats via stats_button' : this.teamResult ? 'layout is not 3v3 brawler_containers or outcome absent' : 'team-result.json unavailable',
      provisional: [
        'stats layout picked from csv BattleEndPopupInfoCardsLayout + TeamSize (native stats_2v2/3v3/5v5/duels selection not traced)',
        'team colours from players[].isEnemy (packet perspective): isEnemy false = stats_blue_team',
        'stat cell mvp/no_mvp = value equals the maximum over all players and > 0 (rows 2-4 compare with popup+1d8/1dc/1e0 natively; maxima inferred; rows 1 and 5 provisional)',
        '0x9daf80 selects five rows for a nonzero received gameModeStatType when its mode pair is enabled in client_globals',
        'row 5 type 3 shows value/20 as a plain integer; native passes it to 0xe74268 (format not traced)',
        'match_type (ranked/trophy/challenge) hidden unless the caller passes matchType',
        'spotlight_loop clips loop; all other stats child clips play once and clamp (native looping not confirmed)',
        'info-card view (solo modes): local player card held at label "team"; bg_blue chosen; brawler_containers (3D models) not drawn',
        'team result: entry 42/43 drawn with each model\'s default idle clip; cards show name and MVP only (kills/deaths, trophies, titles hidden)',
        'team result: MVP name in mvp_container/player_name_txt; ok_button with TID_BATTLE_END_RETURN_HOME closes the overlay',
        'anchors by export name (see anchoring); safe-area margins none',
        'texts drawn on a separate 2D canvas above all SC shapes; browser TTF raster (Lilita One + droid_sans_fallback)',
        'TextField align 0/1/2 = left/right/centre, top = bounds top (as battle-intro-ui.mjs)',
        'text wider than its TextField bounds is shrunk to fit (native auto-size rule not audited)',
      ],
    });
  }

  buildStats() {
    const {effective, layout, outcome, matchType, ranked, lang} = this.build;
    const options = {outcome, lang, texts: this.texts, matchType, ranked, modeIcons:this.modeIcons, equipmentIcons: this.equipmentIcons,
      bannedPins: this.bannedPins, boundsForNode: boundsFor, homeScale: this.teamResult?.homeScalePercent ?? null,
      hasHero: skinId => Boolean(this.heroes?.resultModels?.[skinId])};
    return layout.view === 'stats' ? buildStatsSelection(this.graphs, effective, layout, options)
      : layout.view === 'info-card' ? buildCardSelection(this.graphs, effective, layout, options)
        : {view: null, parts: {}, notes: ['no end layout for gameModeVariation ' + layout.variation], awaiting: []};
  }

  /** Create a screen's SC instances and hero slots, and make it the drawn one. */
  mount(name, selection) {
    // The screen's clock starts at its first drawn frame, once its models are ready (or after HERO_WAIT_MS).
    const screen = {name, selection, instances: new Map(), heroSlots: [], startSeconds: null, mountedAt: performance.now(), holdSeconds: null};
    for (const url of selection.equipmentUrls ?? []) this.iconImages.request(url);
    for (const url of selection.banPinUrls ?? []) this.iconImages.request(url);
    this.banPopover.reset();
    if (selection.banPinUrls?.length) this.banPopover.load();
    for (const part of Object.keys(selection.parts)) {
      let instance;
      if (selection.parts[part].images) {
        const sampler = new ScImageSampler(this.bank, this.graphs[part]);
        for(const value of Object.values(selection.parts[part].images))if(value.startsWith('sc:'))sampler.requestExport(value.slice(3));
        instance = {root: sampler.root, sampler, dispose: () => {
          sampler.root.removeFromParent();
          sampler.root.traverse(node => node.material?.dispose());
        }};
      } else instance = this.bank.createPrepared(KEY(part));
      instance.root.visible = false;
      this.scene.add(instance.root);
      screen.instances.set(part, instance);
    }
    for (const hero of selection.heroes ?? []) {
      const slot = {...hero, ready: false};
      screen.heroSlots.push(slot);
      this.heroes.prepareHero({skinId: hero.skinId, brawlerId: hero.brawlerId, instanceKey: hero.instanceKey, resultAnimationId: hero.resultAnimationId,
        scalePercent: hero.scalePercent ?? null, yawDegrees: hero.yawDegrees ?? 0, entrySeconds: hero.entrySeconds ?? 0})
        .then(() => { slot.ready = true; })
        .catch(error => { slot.failed = true; (this.diagnostics.heroErrors ??= {})[hero.instanceKey] = error.message; });
    }
    if (selection.holdLabel) {
      const graph = this.graphs[selection.exportName].graph;
      const node = graph.nodes[graph.exports[selection.exportName]];
      screen.holdSeconds = labelIndex(node, selection.holdLabel) / node.fps;
    }
    this.screens.set(name, screen);
    this.activate(name);
    return screen;
  }

  unmount(screen) {
    for (const instance of screen.instances.values()) instance.dispose();
    screen.instances.clear();
  }

  activate(name) {
    const previous = this.screens.get(this.active);
    if (previous) for (const instance of previous.instances.values()) instance.root.visible = false;
    this.active = name;
    const screen = this.screens.get(name);
    this.selection = screen ? {...screen.selection, entrySound: screen.entrySound ?? null} : null;
    if (screen?.startSeconds === null && screen.selection.entrySound) this.selection.entrySound = null;
    for (const button of Object.values(this.buttons)) button.hidden = true;
    this.buttonViewport = null;
    this.diagnostics.view = screen?.selection.view ?? null;
    this.diagnostics.parts = screen ? Object.fromEntries(Object.entries(screen.selection.parts).map(([part, value]) => [part, {
      anchor: value.anchor, frames: value.frames, holds: value.holds, hidden: value.reasons, texts: value.text, assignments: value.assignments}])) : null;
    this.diagnostics.awaitingData = screen?.selection.awaiting ?? [];
    this.diagnostics.notes = screen?.selection.notes ?? [];
    this.diagnostics.seats = screen?.selection.seats ?? null;
  }

  retainHeroes() {
    this.heroes?.retainResultHeroes([...this.screens.values()].flatMap(screen => screen.selection.heroes ?? []));
  }

  /** stats_button: BattleStatsPopup over the team result. */
  openStats() {
    if (!this.visible || this.active !== 'team' || !this.build?.statsAvailable) return;
    this.mount('stats', this.buildStats());
    this.retainHeroes();
  }

  renderHeroes(screen, seconds, pixelRatio, part) {
    for (const slot of screen.heroSlots) {
      if (!slot.ready) continue;
      try {
        const team = screen.name === 'team';
        const image = this.heroes.renderHeroPortrait({skinId: slot.skinId, brawlerId: slot.brawlerId, instanceKey: slot.instanceKey,
          seconds, ...slot.heroSize, pixelRatio: Math.min(2, Math.max(.5, pixelRatio * (slot.slotScale ?? 1))),
          ...(team ? {captureBounds: TEAM_CAPTURE} : {})});
        this.heroTextures.set('hero:' + slot.instanceKey, image.texture);
        part.imageBounds[slot.path] = image.bounds;
      } catch (error) {
        slot.ready = false;
        (this.diagnostics.heroErrors ??= {})[slot.instanceKey] = error.message;
      }
    }
  }

  positionButtons(screen, width, height, scale) {
    const key = [screen.name, width, height, scale].join(':');
    if (this.buttonViewport === key) return;
    this.buttonViewport = key;
    const shown = screen.name === 'team'
      ? Object.entries(screen.selection.buttons ?? {}).map(([name, row]) => [this.buttons[name], row.part, row.bounds])
      : [[this.closeButton, 'stats_screen_hud_top_right', this.closeBounds]];
    let first = null;
    for (const [button, partName, bounds] of shown) {
      const part = screen.selection.parts[partName];
      if (!button || !part || !bounds) continue;
      const [x,y] = ANCHORS[part.anchor](width, height), [l,t,r,b] = bounds;
      Object.assign(button.style, {left:(x+l*scale)+'px', top:(y+t*scale)+'px', width:((r-l)*scale)+'px', height:((b-t)*scale)+'px'});
      if (button.hidden && !first) first = button;
      button.hidden = false;
    }
    const focus = screen.name === 'team' ? this.exitButton : this.closeButton;
    if (first && !focus.hidden && (document.activeElement === this.returnFocus || document.activeElement === document.body
      || Object.values(this.buttons).includes(document.activeElement) && document.activeElement.hidden)) focus.focus({preventScroll:true});
  }

  closeResult() {
    if (!this.visible) return;
    // The stats popup closes back to the team result it was opened from.
    if (this.active === 'stats' && this.screens.has('team')) {
      this.banPopover.reset();
      this.unmount(this.screens.get('stats'));
      this.screens.delete('stats');
      this.retainHeroes();
      this.activate('team');
      return;
    }
    this.hide();
    if (this.returnFocus?.isConnected && this.returnFocus !== document.body && !Object.values(this.buttons).includes(this.returnFocus)) {
      this.returnFocus.focus?.({preventScroll:true});
    }
    this.options.onClose?.();
  }

  hide() {
    this.banPopover.reset();
    for (const button of Object.values(this.buttons)) button.hidden = true;
    this.visible = false;
    for (const canvas of [this.canvas, this.textCanvas]) canvas.style.display = 'none';
  }

  render(seconds, {width, height} = {}) {
    const screen = this.screens.get(this.active);
    if (this.diagnostics.status !== 'ready' || !screen || !this.visible) return null;
    width = width ?? this.surface.clientWidth;
    height = height ?? this.surface.clientHeight;
    if (!(width > 0 && height > 0)) return null;
    this.clock = Math.max(0, Number(seconds) || 0);
    if (screen.startSeconds === null) {
      const waiting = screen.heroSlots.filter(slot => !slot.ready && !slot.failed).length;
      if (waiting && performance.now() - screen.mountedAt < HERO_WAIT_MS) {
        this.diagnostics.waitingHeroes = waiting;
        return null;
      }
      screen.startSeconds = this.clock;
      // The stats slide sound belongs to each opening of the stats screen.
      if (screen.selection.entrySound) {
        screen.entrySound = {...screen.selection.entrySound, seconds: screen.startSeconds + screen.selection.entrySound.seconds};
        if (this.active === screen.name) this.selection.entrySound = screen.entrySound;
      }
    }
    const ratio = this.pixelRatio();
    if (ratio !== this.renderer.getPixelRatio()) this.renderer.setPixelRatio(ratio);
    const stage = nativeStageViewport({width, height, pixelRatio: ratio});
    const scale = stage.cssScale;
    this.positionButtons(screen, width, height, scale);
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
    let time = Math.max(0, this.clock - screen.startSeconds);
    if (screen.holdSeconds !== null) time = Math.min(time, screen.holdSeconds);

    this.context.setTransform(1, 0, 0, 1, 0, 0);
    this.context.clearRect(0, 0, this.textCanvas.width, this.textCanvas.height);
    const rasterScale = nativeTextRasterScale(stage.pointSize);
    const team = screen.name === 'team';
    let draws = 0, texts = 0, partIndex = 0;
    for (const [name, part] of Object.entries(screen.selection.parts)) {
      const instance = screen.instances.get(name);
      const [originX, originY] = ANCHORS[part.anchor](width, height);
      instance.root.visible = true;
      instance.root.position.set(originX, originY, 0);
      instance.root.scale.set(scale, scale, 1);
      instance.root.updateMatrixWorld(true);
      const held = part.holds ? heldTimeline(this.graphs[name].graph, name, part.holds, time) : null;
      // Team result clips loop their children (rays, MVP spotlight) under the held label.
      const options = {childTiming: this.options.childTiming, playOnce: team ? false : this.options.playOnce,
        frames: held ? {...part.frames, ...held.frames} : part.frames, ages: held?.ages, hide: part.hide, loops: part.loops};
      if (instance.sampler) {
        if (screen.heroSlots.length && (name === 'stats_screen_center' || part.images && team)) this.renderHeroes(screen, time, ratio * scale, part);
        Object.assign(options, {images: part.images, imageFit: part.imageFit, imageBounds: part.imageBounds, matrices: part.matrices});
        draws += instance.sampler.sample(time, options, {get: src => this.heroTextures.get(src) ?? this.iconImages?.get(src) ?? null}).draws;
      } else draws += instance.sampleReference(time, options).draws;
      const offset = partIndex * 100000;
      instance.root.traverse(node => {
        if (node.isMesh) node.renderOrder += offset;
      });
      texts += this.drawTexts(name, part, time, options, {ratio, scale, originX, originY, rasterScale});
      partIndex++;
    }
    this.renderer.render(this.scene, this.camera);
    this.context.setTransform(1, 0, 0, 1, 0, 0);
    this.diagnostics.lastRender = {screen: screen.name, seconds: time, draws, texts, rasterScale,
      stage: {pointSize: stage.pointSize, cssScale: scale, logicalWidth: stage.logicalWidth, logicalHeight: stage.logicalHeight}};
    return this.diagnostics.lastRender;
  }

  drawTexts(name, part, time, options, {ratio, scale, originX, originY, rasterScale}) {
    if (!Object.keys(part.text).length) return 0;
    const source = this.graphs[name];
    const commands = collect(source.graph, source.spec.export, time, {
      ...options,
      hide: [...source.mandatoryHidden, ...options.hide],
      text: part.text,
    });
    if (part.banTargets) this.banPopover.update(commands, part.banTargets, originX, originY, scale);
    const context = this.context;
    let drawn = 0;
    for (const {node, m, color, text} of commands) {
      if (node.kind!=='text') continue;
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
      const [left, top, right] = node.bounds;
      let fontSize = node.size;
      let measured = this.text.raster(text, {...style, fontSize});
      let textWidth = measured.textWidth / rasterScale;
      // Shrink to the field width (names and big numbers); native auto-size rule not audited.
      if (textWidth > right - left && right > left) {
        fontSize *= (right - left) / textWidth;
        measured = this.text.raster(text, {...style, fontSize});
        textWidth = measured.textWidth / rasterScale;
      }
      const centreX = node.align === 2 ? (left + right) / 2 : node.align === 1 ? right - textWidth / 2 : left + textWidth / 2;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.transform(scale * m[0], scale * m[1], scale * m[2], scale * m[3], originX + scale * m[4], originY + scale * m[5]);
      this.text.draw(context, text, centreX, top, {...style, fontSize});
      drawn++;
    }
    return drawn;
  }

  dispose() {
    this.disposed = true;
    this.closeEvents.abort();
    this.banPopover.dispose();
    for (const button of Object.values(this.buttons)) button.remove();
    for (const screen of this.screens.values()) this.unmount(screen);
    this.screens.clear();
    this.heroes?.dispose();
    this.bank?.dispose();
    this.iconImages?.dispose();
    this.renderer.dispose();
    this.canvas.remove();
    this.textCanvas.remove();
    this.text.dispose();
    for (const face of this.fonts) document.fonts.delete(face);
    this.fonts = [];
    this.diagnostics.status = 'disposed';
  }
}
