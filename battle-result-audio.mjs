// Match-end jingles, kill notice jingles, the shared death plop and the stats screen sounds.
//
// libg 70.757:
// - CombatHUD 0x8fbb60..0x8fc1a8 plays once (flag +0x481) when the game-over timer starts, next to
//   "バトル終了": result code 0 -> WinJingle (getter 0xf3d998), 2 -> DrawJingle (0xf3d9a4),
//   otherwise LoseJingle (0xf3d9b0). Modes whose player data +0x3bc > 2 (rank results) use
//   code 1 -> win instead; the viewer only schedules the team modes.
// - Kill notice 0x90c900..0x90c944 plays jingle 8 Good_kill or 9 Bad_kill (table 0x9126c4..0x9126f0)
//   when a notice is shown. User report: Good_kill when our team takes down an enemy, Bad_kill
//   when one of ours is taken down. The notice queue delay (0x90bd38..) is not reproduced: the
//   cue sits on the first observed positive-HP -> 0 packet (provisional).
// - Brawler_Death (sfx/death_plop_01.ogg) is the death plop shared by every hero; the death FX
//   (gen_brawler_death and the kill effects) carry it. The fallback here covers deaths whose
//   exact death FX source is unavailable.
// - Stats screen 0x9bb088..0x9bb0e8 starts Win_loop / Lose_loop / Draw_loop and
//   0x9bb450..0x9bb590 plays ui_battle_end_victory / _defeat / _draw.

export const MATCH_END_JINGLES = Object.freeze(['WinJingle', 'LoseJingle', 'DrawJingle']);
export const RESULT_CHEERS = Object.freeze({victory: 'ui_battle_end_victory', defeat: 'ui_battle_end_defeat', draw: 'ui_battle_end_draw'});
export const RESULT_LOOPS = Object.freeze({victory: 'Win_loop', defeat: 'Lose_loop', draw: 'Draw_loop'});
export const KILL_SOUNDS = Object.freeze({good: 'Good_kill', bad: 'Bad_kill', death: 'Brawler_Death'});

/** Team-mode result code (0 win, 1 loss, 2 draw) -> jingle name. */
export function matchEndJingle(resultCode) {
  if (resultCode === 0) return 'WinJingle';
  if (resultCode === 2) return 'DrawJingle';
  return Number.isSafeInteger(resultCode) && resultCode !== -1 ? 'LoseJingle' : null;
}

/** The battle's own result: a ranked round result when supplied, else the packet result code. */
export function battleResultCode(result) {
  const round = result?.ranked?.roundResultCode;
  if (Number.isSafeInteger(round) && round >= 0) return round;
  const body = [result, result?.data, result?.result, result?.data?.result].find(row => row?.messageId === 23456);
  return Number.isSafeInteger(body?.resultCode) ? body.resultCode : null;
}

function teamOf(object, frame) {
  const context = frame?.projectileOwnerContext ?? frame?.projectileContext;
  const override = context?.playerTeamOverrides?.[object.playerIndex];
  return Number.isInteger(override) && override !== -1 ? override : object.teamIndex;
}

/** Hero deaths of two-team scenes -> Good_kill / Bad_kill (global) and a fallback death plop. */
export class LiveKillAudio {
  constructor(scene) {
    this.generation = scene?.generation;
    const own = scene?.observerContext?.loadingOwnPlayerTeam;
    const teams = new Set((scene?.roster ?? []).map(row => row.teamIndex));
    this.roster = new Map((scene?.roster ?? []).map(row => [row.playerIndex, row]));
    // Showdown-style scenes have no "our team" notice; only two-team scenes are scheduled.
    this.ownTeam = Number.isInteger(own) && own >= 0 && teams.size === 2 && teams.has(own) ? own : null;
    this.previous = new Map();
    this.lastTick = null;
    this.cues = new Map();
    this.diagnostics = {good: 0, bad: 0, plops: 0, deaths: 0, ownTeam: this.ownTeam,
      timing: 'first observed positive HP -> 0 packet; native notice queue delay not reproduced'};
  }

  hero(object) {
    const row = this.roster.get(object.playerIndex);
    // Same identity as the death FX plans (battle-live-death-plans.mjs): the roster hero and skin, not summons.
    return object.kind === 'character' && row && object.resourceId === row.brawlerId &&
      (row.skinId == null || object.skinOverride?.id === row.skinId) &&
      Number.isInteger(object.objectId) && Number.isInteger(object.health);
  }

  append(frames, {deathEvents = [], minimumTimeMs = -Infinity, roundReset = null} = {}) {
    const withFx = new Set(deathEvents.filter(event => event?.eventKind === 'character-death')
      .map(event => `${event.objectId}:${event.firstTick}`));
    for (const frame of frames) {
      if (this.lastTick !== null && frame.tick <= this.lastTick) continue;
      if (frame.complete === false || (this.lastTick !== null && frame.tick !== this.lastTick + 1)) this.previous.clear();
      this.lastTick = frame.tick;
      if (frame.complete === false) continue;
      const current = new Map();
      for (const object of frame.objects ?? []) {
        if (!this.hero(object)) continue;
        const old = this.previous.get(object.objectId);
        current.set(object.objectId, object.health);
        if (!(old > 0) || object.health > 0) continue;
        const key = `${object.objectId}:${frame.tick}`;
        // deathState flag_380: the hero left by changing character (Bonnie's cannon <-> Bonnie, save e19e7843 r2),
        // not by dying. The native death routine is skipped then (scene-battle-death-fx.mjs: health<=0 && !flag380),
        // so there is no plop and no kill sound unless a death FX event exists for it.
        if (object.deathState?.flag_380 === true && !withFx.has(key)) {
          this.diagnostics.characterChanges = (this.diagnostics.characterChanges ?? 0) + 1;
          continue;
        }
        this.diagnostics.deaths++;
        // Ball round reset (battle-live-audio.mjs ballRoundReset): no kill notice, no plop.
        if (object.deathState?.reference_3c8 == null && roundReset?.(frame.tick, frame.timeMs)) {
          this.diagnostics.roundResets = (this.diagnostics.roundResets ?? 0) + 1;
          continue;
        }
        if (!withFx.has(key)) {
          this.cues.set(`kill-plop:${this.generation}:${key}`, {id: `kill-plop:${this.generation}:${key}`, timeMs: frame.timeMs,
            soundName: KILL_SOUNDS.death, position: {...object.position}, global: false});
          this.diagnostics.plops++;
        }
        if (this.ownTeam === null) continue;
        const team = teamOf(object, frame);
        if (!Number.isInteger(team)) continue;
        const kind = team === this.ownTeam ? 'bad' : 'good';
        this.cues.set(`kill:${this.generation}:${key}`, {id: `kill:${this.generation}:${key}`, timeMs: frame.timeMs,
          soundName: KILL_SOUNDS[kind], global: true});
        this.diagnostics[kind]++;
      }
      this.previous = current;
    }
    // A plop whose death FX event arrived in a later batch is dropped (the FX plays its own).
    for (const event of deathEvents) {
      if (event?.eventKind === 'character-death') this.cues.delete(`kill-plop:${this.generation}:${event.objectId}:${event.firstTick}`);
    }
    for (const [id, cue] of this.cues) if (cue.timeMs < minimumTimeMs - 300) this.cues.delete(id);
  }

  mergeInto(cues) {
    for (const [id, cue] of this.cues) cues.set(id, cue);
  }
}
