// The ranked between-rounds screen, drawn from ui.sc itself (SC graph + atlas, as battle-end-ui.mjs draws the
// team result). Bank: tools/prepare-battle-rounds-bank.py -> replay-hud/rounds/effects/ and texts.json.
//
// libg 70.757:
// - BattleEndPopup (0x9b877c) creates this screen (0x9d5f4c) in its own stage sprite, so it is drawn over the
//   popup's battle_end_bg: bg_victory / bg_defeat / bg_draw by the round result (0x9bcc2c), stopped on label "start"
//   (frame 0) by gotoAndStop (0x641580); its children keep their own clocks. The screen exports are only ranked_rounds_screen_center / _hud_top / _hud_bottom
//   (MovieClipHelper 0xe59e50: center at the screen centre, hud_top at top centre, hud_bottom at bottom centre).
// - center: label ranked / ranked_bo5 / ranked_bo7 by best-of 3/5/7.
// - 0x9d637c: token i of a team (1..wins needed) stays on frame 0 while the team has fewer than i wins and on its
//   last frame otherwise; the token of the round just won (result victory: blue, defeat: red) plays from frame 0.
// - hud_bottom: TID_RANKED2_ROUNDS_INFO (<NUM> = wins needed), TID_RANKED2_ROUNDS_NEXT_TIMER (<NUM> = next round),
//   TID_RANKED2_ROUNDS_NEXT_TIMER_TIME (<SECONDS> = (int) remaining) and round_timer_progress_bar
//   (frame = (1 - remaining / total) * last) are shown only while a next round is coming (0x9d624c, 0x9d67ec).
// The screen is only created after a round ends: nothing is shown before the first round.
// - battle_end_bg does not play to "team" here: in the user's screenshot (2026-12-03, round lost) bg_defeat stays on
//   frame 0, where the seam clip sits 50 units right of the bg_draw one (the team result moves on to "team" later).
// - Final round: 0.1 s after the token action the three screen parts fade out linearly in 0.5 s (0xe46800 / 0xe46874);
//   approximation: the token action is taken to end with the token clip's last frame.
// - Sounds (0x9d637c, played by live-page.mjs through BattleLiveAudio.playRoundsScreen): ui_battle_end_victory /
//   _defeat / _draw by the round result while a next round is coming, and Brawl_Badgeflyhit_Result with the token
//   of the round just won.
// - hide({fadeSeconds}): the screen fades out over the battle when the next round starts (deploy 141). Not from libg:
//   the game's switch to the next battle was not traced; the intro camera starts under the fade.
import * as THREE from '/assets/vendor/three/build/three.module.js';
import {collect} from '/assets/native-sc-graph.mjs';
import {BattleScSprites} from './battle-sc-sprites.mjs';
import {ScDrawBatcher} from './battle-sc-batch.mjs';
import {nativeStageViewport} from './battle-native-stage.mjs';
import {NativeHudText} from './battle-native-text.mjs';
import {nativeTextRasterScale} from './battle-native-text-raster.mjs';
import {sharedBytes, sharedJson} from './battle-shared-bytes.mjs';
import {sha256Hex} from './battle-digest.mjs';

const BASE = new URL('./replay-hud/rounds/', import.meta.url);
const KEY = name => 'sc/ui.sc#' + name;
const PARTS = [
  ['battle_end_bg', 'centre'],
  ['ranked_rounds_screen_center', 'centre'],
  ['ranked_rounds_screen_hud_top', 'top-centre'],
  ['ranked_rounds_screen_hud_bottom', 'bottom-centre'],
];
const ANCHORS = {
  centre: (width, height) => [width / 2, height / 2],
  'top-centre': width => [width / 2, 0],
  'bottom-centre': (width, height) => [width / 2, height],
};
const LABELS = {3: 'ranked', 5: 'ranked_bo5', 7: 'ranked_bo7'};
const TOKEN = /^(?:bo5_|bo7_|club_league_)?(blue|red)_team_token_(\d+)$/;
// 0x9b877c: gotoAndStop("start") on the chosen battle_end_bg child (0x641580 is MovieClip::gotoAndStop by label).
const BG_LABEL = 'start';
// 0x9d637c, final round only (no next round): after the token action, a 0.1 s wait (0x3dcccccd) and then every
// part runs action 0xe46800 with 0.5 s: alpha = 1 - elapsed / 0.5 each tick (0xe46874, vfunc +0x58), hidden below 0.
const FINAL_WAIT = 0.1;
const FINAL_FADE = 0.5;
const BOTTOM_TEXTS = ['TID_RANKED2_ROUNDS_INFO', 'TID_RANKED2_ROUNDS_NEXT_TIMER', 'TID_RANKED2_ROUNDS_NEXT_TIMER_TIME'];

const argbChannels = value => {
  const color = Number(value) >>> 0;
  return {alpha: color >>> 24, red: color >>> 16 & 255, green: color >>> 8 & 255, blue: color & 255};
};
const hexByte = value => Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, '0');
const transformedHex = (channels, tint) => '#' +
  hexByte(channels.red * tint[0] + (tint[4] ?? 0) * 255) +
  hexByte(channels.green * tint[1] + (tint[5] ?? 0) * 255) +
  hexByte(channels.blue * tint[2] + (tint[6] ?? 0) * 255);

function rootOf(graph, name) {
  return graph.nodes[graph.exports[name]];
}

function childrenAt(node, frame) {
  return (node?.frames?.[frame] ?? []).map(([index]) => ({index, id: node.children[index][0], name: node.children[index][1]}));
}

export class RoundsScreen {
  constructor(surface, {lang = 'jp'} = {}) {
    this.surface = surface;
    this.lang = lang === 'en' ? 'en' : 'jp';
    this.root = null;
    this.state = null;
    this.raf = 0;
    this.ready = null;
    this.diagnostics = {status: 'idle'};
  }

  async load() {
    const manifest = await sharedJson(new URL('effects/sprite-manifest.json', BASE), 'Rounds screen bank');
    this.texts = (await sharedJson(new URL('texts.json', BASE), 'Rounds screen texts')).texts;
    this.bank = new BattleScSprites(manifest, {assetBase: new URL('effects/', BASE).href,
      allowEmptyText: true, stencilMasks: true, mandatoryHiddenPathsByKey: {}});
    this.graphs = {};
    for (const [name] of PARTS) this.graphs[name] = await this.bank.prepare(KEY(name));
    this.instances = new Map(PARTS.map(([name]) => [name, this.bank.createPrepared(KEY(name))]));
    await this.loadFonts().catch(error => { this.diagnostics.fontError = error.message; });

    const wrap = document.createElement('div');
    wrap.className = 'rounds-screen';
    wrap.setAttribute('aria-hidden', 'true');
    Object.assign(wrap.style, {position: 'absolute', inset: '0', zIndex: '41', pointerEvents: 'none', display: 'none'});
    this.canvas = document.createElement('canvas');
    this.textCanvas = document.createElement('canvas');
    for (const canvas of [this.canvas, this.textCanvas]) {
      Object.assign(canvas.style, {position: 'absolute', inset: '0', width: '100%', height: '100%'});
      wrap.append(canvas);
    }
    this.surface.append(wrap);
    this.root = wrap;
    this.context = this.textCanvas.getContext('2d');
    this.renderer = new THREE.WebGLRenderer({canvas: this.canvas, alpha: true, antialias: true, stencil: true});
    this.renderer.setClearColor(0, 0);
    this.scene = new THREE.Scene();
    ScDrawBatcher.install(this.renderer, this.scene);
    this.camera = new THREE.OrthographicCamera(0, 1, 0, 1, -100, 100);
    this.camera.position.z = 10;
    for (const instance of this.instances.values()) this.scene.add(instance.root);
    this.text = new NativeHudText({fontFamily: 'BSInfoRoundsLilita, BSInfoRoundsFallback, sans-serif', maxEntries: 64});
    this.diagnostics.status = 'ready';
  }

  async loadFonts() {
    const lilita = new FontFace('BSInfoRoundsLilita', await sharedBytes(new URL('../../health-ui/LilitaOne-Regular.ttf', BASE), 'Rounds Lilita font'));
    const fallbackManifest = await sharedJson(new URL('../../goal-ui/fallback-font.json', BASE), 'Rounds fallback font manifest');
    const fallbackBytes = await sharedBytes(new URL('../../goal-ui/' + fallbackManifest.file, BASE), 'Rounds fallback font');
    if (fallbackBytes.byteLength !== fallbackManifest.bytes || await sha256Hex(fallbackBytes) !== fallbackManifest.sha256) {
      throw Error('Rounds fallback font hash differs');
    }
    const fallback = new FontFace('BSInfoRoundsFallback', fallbackBytes);
    await Promise.all([lilita.load(), fallback.load()]);
    document.fonts.add(lilita);
    document.fonts.add(fallback);
  }

  tid(name) {
    return this.texts?.[this.lang]?.[name] ?? this.texts?.en?.[name] ?? '';
  }

  // Loads the bank, fonts and renderer once (false when they failed).
  preload() {
    this.ready ??= this.load().catch(error => {
      this.diagnostics = {status: 'error', error: error.message};
      return false;
    });
    return this.ready;
  }

  // state: {bestOf, blueWins, redWins, justWon: 'blue'|'red'|null, nextRound, seconds}
  async show(state) {
    if ((await this.preload()) === false) return;
    const bestOf = [3, 5, 7].includes(state.bestOf) ? state.bestOf : 3;
    const outcome = state.justWon === 'blue' ? 'victory' : state.justWon === 'red' ? 'defeat' : 'draw';
    const total = Math.max(0.001, Number(state.seconds) || 0);
    this.state = {...state, bestOf, needed: (bestOf + 1) / 2, outcome, total, next: Boolean(state.nextRound) && total > 0.001,
      started: performance.now()};
    clearTimeout(this.fadeTimer);
    this.root.style.transition = '';
    this.root.style.opacity = '';
    this.root.style.display = '';
    this.root.classList.add('visible');
    cancelAnimationFrame(this.raf);
    const tick = () => {
      if (!this.state) return;
      try {
        this.render((performance.now() - this.state.started) / 1000);
      } catch (error) {
        this.diagnostics.renderError = error.message;
      }
      this.raf = requestAnimationFrame(tick);
    };
    tick();
  }

  partOptions(name, time) {
    const {bestOf, needed, outcome, blueWins, redWins, justWon, next, total, nextRound} = this.state;
    const graph = this.graphs[name].graph, root = rootOf(graph, name);
    const options = {childTiming: 'independent', playOnce: true, frames: {}, ages: {}, hide: [], text: {}};
    if (name === 'battle_end_bg') {
      for (const child of childrenAt(root, 0)) if (child.name && child.name !== 'bg_' + outcome) options.hide.push(child.name);
      // The popup stops the clip on "start" (0x9b877c -> 0x641580 gotoAndStop), so the clip itself never moves on;
      // its children (the seam's scrolling spikes) keep their own clocks from the moment the screen appears.
      const path = 'bg_' + outcome, held = graph.nodes[childrenAt(root, 0).find(child => child.name === path)?.id];
      if (held) {
        const frame = Number(Object.entries(held.labels ?? {}).find(([, label]) => label === BG_LABEL)?.[0] ?? 0);
        options.frames[path] = frame;
        for (const child of childrenAt(held, frame)) options.ages[path + '/' + (child.name || '#' + child.index)] = time;
      }
    } else if (name === 'ranked_rounds_screen_center') {
      const frame = Number(Object.entries(root.labels ?? {}).find(([, label]) => label === LABELS[bestOf])?.[0] ?? 0);
      options.frames[''] = frame;
      options.text.TID_OWN_TEAM = this.tid('TID_OWN_TEAM');
      options.text.TID_ENEMY_TEAM = this.tid('TID_ENEMY_TEAM');
      for (const child of childrenAt(root, frame)) {
        const match = TOKEN.exec(child.name ?? '');
        if (!match) continue;
        const token = graph.nodes[child.id], last = token.frames.length - 1, number = Number(match[2]);
        const wins = match[1] === 'blue' ? blueWins : redWins;
        if (number > needed || wins < number) {
          options.frames[child.name] = 0;
          options.ages[child.name] = 0;
        } else if (justWon === match[1] && number === wins) {
          options.ages[child.name] = time;
          this.state.tokenEnd = last / token.fps;
        } else {
          options.frames[child.name] = last;
          options.ages[child.name] = last / token.fps;
        }
      }
    } else if (name === 'ranked_rounds_screen_hud_top') {
      options.text.TID_RANKED2_ROUNDS_HEADER = this.tid('TID_RANKED2_ROUNDS_HEADER');
    } else if (!next) {
      options.hide.push(...BOTTOM_TEXTS, 'round_timer_progress_bar');
    } else {
      const remaining = Math.max(0, total - time);
      options.text.TID_RANKED2_ROUNDS_INFO = this.tid('TID_RANKED2_ROUNDS_INFO').replace('<NUM>', String(needed));
      options.text.TID_RANKED2_ROUNDS_NEXT_TIMER = this.tid('TID_RANKED2_ROUNDS_NEXT_TIMER').replace('<NUM>', String(nextRound));
      options.text.TID_RANKED2_ROUNDS_NEXT_TIMER_TIME = this.tid('TID_RANKED2_ROUNDS_NEXT_TIMER_TIME').replace('<SECONDS>', String(Math.trunc(remaining)));
      const bar = graph.nodes[childrenAt(root, 0).find(child => child.name === 'round_timer_progress_bar')?.id];
      if (bar) {
        const last = bar.frames.length - 1;
        options.frames.round_timer_progress_bar = Math.max(0, Math.min(last, Math.trunc((1 - Math.min(1, remaining / total)) * last)));
      }
    }
    return options;
  }

  render(time) {
    const width = this.surface.clientWidth, height = this.surface.clientHeight;
    if (!(width > 0 && height > 0)) return;
    const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
    if (width !== this.width || height !== this.height || ratio !== this.ratio) {
      this.width = width;
      this.height = height;
      this.ratio = ratio;
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(width, height, false);
      this.camera.right = width;
      this.camera.bottom = height;
      this.camera.updateProjectionMatrix();
      this.textCanvas.width = Math.round(width * ratio);
      this.textCanvas.height = Math.round(height * ratio);
    }
    const stage = nativeStageViewport({width, height, pixelRatio: ratio});
    const scale = stage.cssScale, rasterScale = nativeTextRasterScale(stage.pointSize);
    this.context.setTransform(1, 0, 0, 1, 0, 0);
    this.context.clearRect(0, 0, this.textCanvas.width, this.textCanvas.height);
    let partIndex = 0;
    for (const [name, anchor] of PARTS) {
      const instance = this.instances.get(name), options = this.partOptions(name, time);
      // The final fade belongs to the screen's own parts; battle_end_bg is the popup's and stays.
      const alpha = name === 'battle_end_bg' ? 1 : this.partAlpha(time);
      instance.root.visible = alpha > 0;
      if (alpha <= 0) continue;
      const [originX, originY] = ANCHORS[anchor](width, height);
      instance.root.position.set(originX, originY, 0);
      instance.root.scale.set(scale, scale, 1);
      instance.root.updateMatrixWorld(true);
      // Texts go to the 2D canvas only; the SC sprite pass draws shapes.
      const {text: _text, ...shapes} = options;
      instance.sampleReference(time, shapes);
      const offset = partIndex++ * 100000;
      instance.root.traverse(node => {
        if (!node.isMesh) return;
        node.renderOrder += offset;
        const uniforms = node.material?.uniforms;
        if (alpha < 1 && uniforms?.colorMul && !uniforms.isMask?.value) uniforms.colorMul.value.w *= alpha;
      });
      this.drawTexts(name, time, options, {ratio, scale, originX, originY, rasterScale, alpha});
    }
    this.renderer.render(this.scene, this.camera);
  }

  // Seconds from show() until the final fade starts (null while a next round is coming).
  get fadeStart() {
    if (!this.state || this.state.next) return null;
    return (this.state.tokenEnd ?? 0) + FINAL_WAIT;
  }

  // Seconds from show() until the screen's parts are gone (only battle_end_bg remains).
  get fadeEnd() {
    const start = this.fadeStart;
    return start == null ? null : start + FINAL_FADE;
  }

  get elapsed() {
    return this.state ? (performance.now() - this.state.started) / 1000 : 0;
  }

  // Seconds left on the next-round countdown (0 when no next round is coming or the screen is hidden).
  get remaining() {
    return this.state?.next ? Math.max(0, this.state.total - this.elapsed) : 0;
  }

  partAlpha(time) {
    const start = this.fadeStart;
    if (start == null || time < start) return 1;
    return Math.max(0, 1 - (time - start) / FINAL_FADE);
  }

  drawTexts(name, time, options, {ratio, scale, originX, originY, rasterScale, alpha = 1}) {
    if (!Object.keys(options.text).length) return;
    const source = this.graphs[name];
    const commands = collect(source.graph, source.spec.export, time, {...options, hide: [...source.mandatoryHidden, ...options.hide]});
    for (const {node, m, color, text} of commands) {
      if (node.kind !== 'text' || !text) continue;
      const fill = argbChannels(node.color), edge = argbChannels(node.outlineColor ?? 0);
      const style = {rasterScale, color: transformedHex(fill, color), outlineColor: transformedHex(edge, color), outline: Boolean(node.outline),
        fillAlpha: Math.min(1, Math.max(0, ((fill.alpha || 255) / 255) * color[3] * alpha)),
        outlineAlpha: Math.min(1, Math.max(0, ((edge.alpha || 255) / 255) * color[3] * alpha))};
      if (style.fillAlpha <= 0 && style.outlineAlpha <= 0) continue;
      const [left, top, right, bottom] = node.bounds;
      let fontSize = node.size, measured = this.text.raster(text, {...style, fontSize}), textWidth = measured.textWidth / rasterScale;
      if (textWidth > right - left && right > left) {
        fontSize *= (right - left) / textWidth;
        measured = this.text.raster(text, {...style, fontSize});
        textWidth = measured.textWidth / rasterScale;
      }
      const centreX = node.align === 2 ? (left + right) / 2 : node.align === 1 ? right - textWidth / 2 : left + textWidth / 2;
      this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
      this.context.transform(scale * m[0], scale * m[1], scale * m[2], scale * m[3], originX + scale * m[4], originY + scale * m[5]);
      // Vertical alignment from the field (0x10 centred, 0x20 bottom), as native-sc-text.mjs; all three
      // bottom fields are centred; drawn from the box top the timer digit sat too high (user video 12/03).
      const vertical = (node.verticalAlign ?? 0) & 0xf0;
      const textTop = vertical === 0x10 ? top + (bottom - top - fontSize) / 2 : vertical === 0x20 ? bottom - fontSize : top;
      this.text.draw(this.context, text, centreX, textTop, {...style, fontSize});
    }
  }

  // fadeSeconds > 0: the last drawn picture fades out (CSS opacity) instead of disappearing at once.
  hide({fadeSeconds = 0} = {}) {
    this.state = null;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.fadeTimer);
    if (!this.root) return;
    const shown = this.root.classList.contains('visible');
    this.root.classList.remove('visible');
    if (!(fadeSeconds > 0) || !shown) {
      this.root.style.display = 'none';
      return;
    }
    this.root.style.transition = `opacity ${fadeSeconds}s linear`;
    this.root.style.opacity = '0';
    this.fadeTimer = setTimeout(() => {
      this.root.style.display = 'none';
      this.root.style.transition = '';
      this.root.style.opacity = '';
    }, fadeSeconds * 1000);
  }

  get visible() {
    return Boolean(this.root?.classList.contains('visible'));
  }
}
