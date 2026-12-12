import {BattleIntroUI} from './battle-intro-ui.mjs';
import {BattleEndUI, endScreenModel} from './battle-end-ui.mjs';

// Pre-match intro (battle cards + BRAWL) and the match-end screen, as one overlay
// that the replay viewer or the live page can drive.
//   const show = new BattleMatchPresentation(surface, {heroModels});
//   await show.playIntro(scene, {startSeconds}); // live scene v1, on its own clock
//   show.syncIntro(scene, tick / 20);      // replay: drawn at the match clock (null hides)
//   show.showEnd(result, scene.roster);    // publicBattleResult, when one exists
// Create the intro on first use and reuse its assets for seeks in the same scene.

const SOLO_LAYOUTS = {1: 'showdown', 2: 'duo_showdown', 3: 'trio_showdown'};

/** Intro layout and players from a live scene (roster teamIndex, observerContext). */
export function introConfigFromScene(scene) {
  const roster = Array.isArray(scene?.roster) ? scene.roster : [];
  const context = scene?.observerContext ?? {};
  const teams = new Map();
  for (const row of roster) {
    const team = Number.isInteger(row.teamIndex) ? row.teamIndex : row.playerIndex;
    if (!teams.has(team)) teams.set(team, []);
    teams.get(team).push(row);
  }
  const ownTeam = Number.isInteger(context.loadingOwnPlayerTeam) && teams.has(context.loadingOwnPlayerTeam)
    ? context.loadingOwnPlayerTeam
    : [...teams.keys()][0];
  const ownIndex = Number.isInteger(context.loadingOwnPlayerIndex) ? context.loadingOwnPlayerIndex : -1;
  const teamSizes = [...teams.values()].map(rows => rows.length);
  const largest = Math.max(0, ...teamSizes);

  let layout, teamSize;
  if (teams.size === 2) {
    layout = largest === 1 ? 'duels' : 'team_versus_team';
    teamSize = largest;
  } else if (largest <= 1 && roster.length > 10) {
    layout = 'showdown_mega_long';
    teamSize = 1;
  } else {
    layout = SOLO_LAYOUTS[largest] ?? 'showdown';
    teamSize = largest;
  }

  const card = row => ({
    name: String(row.name ?? ''),
    skinId: row.skinId ?? null,
    brawlerId: row.brawlerId ?? null,
    battleCard: row.battleCard ?? null,
    famePoints: row.famePoints ?? null,
    playerIndex: row.playerIndex,
  });
  // Own team first ("you" leads it), then the others in roster order.
  const ordered = [...teams.entries()].sort(([a], [b]) => (a === ownTeam ? -1 : 0) - (b === ownTeam ? -1 : 0));
  const players = [];
  for (const [team, rows] of ordered) {
    const own = team === ownTeam;
    const sorted = [...rows].sort((a, b) => (b.playerIndex === ownIndex) - (a.playerIndex === ownIndex) || a.playerIndex - b.playerIndex);
    for (const row of sorted) {
      players.push({
        ...card(row),
        team: teams.size === 2 ? (own ? 'blue' : 'red') : undefined,
        side: row.playerIndex === ownIndex ? 'you' : own ? 'teammate' : 'enemy',
      });
    }
  }
  // mapId, viewTeam and eventModifiers pick the mode name and rule line (battle-intro-mode-text.mjs).
  return {layout, teamSize, players, gameMode:scene?.gameMode, introRoundNumber:scene?.introRoundNumber,
    mapId: scene?.mapId ?? null, viewTeam: ownTeam ?? null, eventModifiers: scene?.eventModifiers ?? null,
    basis: {ownTeam, ownIndex, teams: teams.size, largest}};
}

export class BattleMatchPresentation {
  constructor(surface, {heroModels = null, cardImageBase, lang = 'jp', zIndex = 40} = {}) {
    this.surface = surface;
    this.options = {heroModels, cardImageBase, lang};
    this.layer = document.createElement('div');
    this.layer.className = 'battle-match-presentation';
    // Transparent: the intro is drawn over the battle scene, as in game.
    // No tap-to-skip (user request): pointer input passes through to the battle surface.
    Object.assign(this.layer.style, {
      position: 'absolute', inset: '0', zIndex: String(zIndex), display: 'none', pointerEvents: 'none',
    });
    surface.append(this.layer);
    this.intro = null;
    this.end = null;
    this.frame = 0;
    this.diagnostics = {state: 'idle'};
  }

  createIntro(config) {
    const options = {cardImageBase: this.options.cardImageBase};
    if (this.options.heroModels) options.heroModels = this.options.heroModels;
    const intro = new BattleIntroUI(this.layer, Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined)));
    intro.configure(config);
    return intro;
  }

  /**
   * Starts loading the clock-driven intro of a scene while it stays hidden, so the
   * cards are ready when the first intro tick is drawn. Resolves with intro.ready
   * (false when there is nothing to load, or an end screen is still open).
   */
  prepareIntro(scene) {
    if (this.end || !scene) return Promise.resolve(false);
    if (this.intro && this.introScene === scene) return this.intro.ready;
    return this.loadIntro(scene)?.ready ?? Promise.resolve(false);
  }

  loadIntro(scene) {
    this.stop();
    const config = introConfigFromScene(scene);
    if (!config.players.length) return null;
    this.introScene = scene;
    const intro = this.intro = this.createIntro(config);
    this.diagnostics = {state: 'intro-loading', mode: 'clock', config: config.basis, layout: config.layout};
    intro.ready.then(ok => {
      if (this.intro !== intro) return;
      if (!ok) this.diagnostics.error = intro.diagnostics.error;
      this.onIntroReady?.();
    });
    return intro;
  }

  /**
   * Intro drawn at a match-clock position (the replay viewer). The native intro
   * (battle_intro, 553 frames at 60 fps = 9.2 s: Brawl_intro 0, Brawler_intro 159,
   * brawl_sound 487) runs while the battle is in its intro ticks, so
   * introSeconds = tick / 20 while tick < introTicks. null hides the intro.
   * The layer stays hidden until the bank and the card contents are loaded.
   */
  syncIntro(scene, introSeconds) {
    if (this.end) return false;
    if (!Number.isFinite(introSeconds) || introSeconds < 0 || !scene) {
      this.layer.style.display = 'none';
      if (this.diagnostics.state === 'intro') this.diagnostics.state = 'intro-hidden';
      return false;
    }
    if ((!this.intro || this.introScene !== scene) && !this.loadIntro(scene)) return false;
    if (this.intro.diagnostics.status !== 'ready') return false;
    if (introSeconds >= this.intro.duration) {
      this.layer.style.display = 'none';
      this.diagnostics.state = 'intro-hidden';
      return false;
    }
    if (this.intro.canvas.style.visibility === 'hidden') {
      this.intro.canvas.style.visibility = '';
      this.intro.textCanvas.style.visibility = '';
    }
    // A seek may re-enter a hidden intro. Restore layout before measuring the canvas.
    this.layer.style.display = '';
    this.intro.render(introSeconds);
    this.diagnostics.state = 'intro';
    this.diagnostics.introSeconds = introSeconds;
    // Hero portraits finish loading after the bank; while the replay is paused nothing
    // else redraws, so keep drawing this position until every slot is ready or failed.
    cancelAnimationFrame(this.pendingFrame);
    const heroes = this.intro.diagnostics.heroes;
    if (heroes && heroes.ready + Object.keys(heroes.errors ?? {}).length < heroes.slots) {
      this.pendingFrame = requestAnimationFrame(() => {
        if (this.intro && this.diagnostics.introSeconds === introSeconds && this.layer.style.display !== 'none') this.syncIntro(scene, introSeconds);
      });
    }
    return true;
  }

  /**
   * Plays the intro on its own clock. startSeconds starts mid-way (a live stream
   * joined during the intro ticks). Resolves when it ends or is skipped.
   */
  async playIntro(scene, {rate = 1, startSeconds = 0} = {}) {
    this.stop();
    const config = introConfigFromScene(scene);
    if (!config.players.length) return false;
    this.intro = this.createIntro(config);
    this.diagnostics = {state: 'intro-loading', mode: 'own-clock', config: config.basis, layout: config.layout};
    if (!await this.intro.ready || !this.intro) {
      this.diagnostics.error = this.intro?.diagnostics.error ?? 'stopped';
      this.stop();
      return false;
    }
    this.layer.style.display = '';
    this.diagnostics.state = 'intro';
    return new Promise(resolve => {
      this.finish = resolve;
      const started = performance.now();
      const tick = now => {
        if (!this.intro) return;
        const seconds = Math.max(0, startSeconds) + (now - started) / 1000 * rate;
        this.intro.render(Math.min(seconds, this.intro.duration));
        if (seconds >= this.intro.duration) {
          this.stop();
          return;
        }
        this.frame = requestAnimationFrame(tick);
      };
      this.frame = requestAnimationFrame(tick);
    });
  }

  /**
   * Loads the end screen (SC assets, fonts, hero models) hidden while the round-end banner shows, so
   * showEnd() can draw it at once. It took 2.5-3 s after the banner before (user 11/29 "too slow").
   */
  prepareEnd(result, roster, options = {}) {
    if (this.end || !result) return;
    const key = JSON.stringify(options);
    if (this.preparedEnd?.result === result && this.preparedEnd.key === key) return;
    this.discardPreparedEnd();
    const built = this.createEnd(result, roster, options, true);
    this.preparedEnd = {result, key, ...built};
  }

  discardPreparedEnd() {
    this.preparedEnd?.end.dispose();
    this.preparedEnd = null;
  }

  createEnd(result, roster, {outcome = null, matchType = null, ranked = null, mapId = null, brawlTv = false} = {}, hidden = false) {
    const defaultSkins = this.options.heroModels?.modelManifest?.defaultSkins;
    const model = endScreenModel(result, roster, {mapId, defaultSkins});
    const end = new BattleEndUI(this.layer, {lang: this.options.lang, heroModels: this.options.heroModels, brawlTv,
      onClose: () => { this.stop({keepSceneIntro:true}); this.onEndClose?.(); }});
    end.show(model, {outcome, matchType, ranked, lang: this.options.lang, hidden});
    return {end, model};
  }

  /** Match-end screen from a publicBattleResult (and the scene roster for names). */
  showEnd(result, roster, options = {}) {
    const prepared = this.preparedEnd;
    this.preparedEnd = null;
    if (prepared && (prepared.result !== result || prepared.key !== JSON.stringify(options))) prepared.end.dispose();
    const reuse = prepared && prepared.result === result && prepared.key === JSON.stringify(options) ? prepared : null;
    this.stop({keepSceneIntro: true});
    const {end, model} = reuse ?? this.createEnd(result, roster, options);
    this.end = end;
    if (reuse) end.reveal();
    this.layer.style.display = '';
    this.diagnostics = {state: 'end', view: null};
    const started = performance.now();
    // One cue per opening of the stats screen (it can open again from the team result).
    let playedCue = null;
    // The screen first draws once its assets and hero models are ready (up to 5 s later). Until then the
    // battle stays visible and keeps animating, and the result cheer waits for this moment (onEndShown).
    this.endDrawn = false;
    const tick = now => {
      if (!this.end) return;
      const seconds = (now - started) / 1000;
      const rendered = this.end.render(seconds), cue = this.end.selection?.entrySound;
      if (rendered && !this.endDrawn) { this.endDrawn = true; this.onEndShown?.(); }
      if (rendered && cue && cue !== playedCue && seconds >= cue.seconds) {
        playedCue = cue;
        this.onResultSound?.(cue);
      }
      this.diagnostics.view = this.end.diagnostics.view ?? null;
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
    return model;
  }

  skip() {
    this.stop();
  }

  get active() {
    return Boolean(this.intro || this.end);
  }

  stop({keepSceneIntro = false} = {}) {
    cancelAnimationFrame(this.frame);
    cancelAnimationFrame(this.pendingFrame);
    // A clock-driven intro samples its cards and portraits at the requested
    // time. Keep its prepared assets for seeks within the same battle.
    if (keepSceneIntro && this.introScene && this.intro && this.intro.diagnostics.status !== 'error') {
      this.intro.canvas.style.visibility = 'hidden';
      this.intro.textCanvas.style.visibility = 'hidden';
    } else {
      this.intro?.dispose();
      this.intro = null;
      this.introScene = null;
    }
    this.end?.dispose();
    this.end = null;
    this.endDrawn = false;
    this.layer.style.display = 'none';
    if (this.diagnostics.state !== 'idle') this.diagnostics.state = 'idle';
    const finish = this.finish;
    this.finish = null;
    finish?.(true);
  }

  dispose() {
    this.discardPreparedEnd();
    this.stop();
    this.layer.remove();
  }
}
