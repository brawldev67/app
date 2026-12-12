import {nativeCountdownTextGeometry, nativeGoalBackOut} from './battle-native-goal.mjs';
import {nativeTextRasterScale} from './battle-native-text-raster.mjs';

const playerModes = new Set([6, 34, 67, 72, 75]);
const teamModes = new Set([9, 38, 44, 59, 78, 86]);
// 1107d54 also accepts 42; its Vision branch supplies no count to manager+74.
const finalTwoModes = new Set([6, 9, 38, 44, 67, 72, 75, 78, 86]);
const large = mode => mode === 75 || mode === 86;
const f = Math.fround;

export function showdownCounterBinding(mode) {
  const players = playerModes.has(mode);
  if (!players && !teamModes.has(mode)) return null;
  // IsBattleRoyale (+2fb), HasMinimap (+304), and the received manager+74 select the SC child.
  return {
    part: large(mode) ? 'showdown_mega' : 'survival',
    textField: large(mode) ? 'txt#23914' : 'points_container/points#23859',
    tid: players ? 'TID_PLAYERS_LEFT' : 'TID_TEAMS_LEFT',
    valueField: players ? ['hudState.modeDetails.remainingPlayers', 'hudState.mode.field_178']
                        : ['hudState.modeDetails.remainingTeams', 'hudState.mode.field_179'],
  };
}

export function createShowdownProgress(mode) {
  return finalTwoModes.has(mode) ? new ShowdownProgress(mode) : null;
}

// Each returned snapshot belongs to its own presented tick. Lookahead and seeking cannot
// reveal a future count, and the original milestone label stays fixed as the count falls.
class ShowdownProgress {
  constructor(mode) {
    this.mode = mode;
    this.players = playerModes.has(mode);
    this.threshold = mode === 75 ? 10 : mode === 86 ? 5 : 0;
    this.lastTick = null;
    this.lastMs = null;
    this.lastCount = null;
    this.lowest = null;
    this.milestone = null;
    this.syncUntil = -Infinity;
    this.twoMs = 0;
  }

  append(frame) {
    const tick = frame.tick, now = frame.timeMs;
    if (this.lastTick !== null && tick <= this.lastTick) return null;
    const hud = frame.hudState, count = this.players
      ? hud?.modeDetails?.remainingPlayers ?? hud?.mode?.field_178
      : hud?.modeDetails?.remainingTeams ?? hud?.mode?.field_179;
    const gap = this.lastTick === null ? 0 : tick - this.lastTick;
    // addVisionUpdate 10adbe0..10adcb0 resets the stream and sets +198 = .5s on a 20-tick jump.
    if (gap >= 20) this.syncUntil = now + 500;
    if (this.lastCount === 2 && this.lastMs !== null && gap < 20) {
      this.twoMs += Math.max(0, now - this.lastMs);
    }
    this.lastTick = tick;
    this.lastMs = now;
    this.lastCount = null;
    if (frame.complete === false || !Number.isInteger(count) || count < 0 ||
        (Number.isInteger(hud?.prelude?.field_136) && hud.prelude.field_136 !== -1)) {
      this.lowest = null;
      this.milestone = null;
      return null;
    }
    this.lastCount = count;
    if (this.threshold) {
      if (this.lowest === null || now < this.syncUntil) {
        this.lowest = count;
        this.milestone = null;
      } else {
        if (this.milestone && (count < 3 || now - this.milestone.startMs + 10 > 5000)) this.milestone = null;
        if (count < this.lowest) {
          if (this.lowest > this.threshold && count >= 3 && count <= this.threshold) {
            this.milestone = {kind: this.players ? 'players' : 'teams', count, startMs: now};
          }
          this.lowest = count;
        }
      }
    }
    if (this.milestone) return this.milestone;
    // 9098b4..909944 advances c34 only while the count is two, then c28 after 0.5s.
    if ((count === 2 || this.twoMs > 500) && this.twoMs <= 5500) {
      return {kind: 'showdown', twoMs: this.twoMs, timeMs: now, advancing: count === 2};
    }
    return null;
  }
}

const texts = {
  players: {tid: 'TID_LARGE_SHOWDOWN_PLAYERS_REMAINING', en: '<NUM> players remaining!', ja: '残り<NUM>名！'},
  teams: {tid: 'TID_LARGE_SHOWDOWN_TEAMS_REMAINING', en: '<NUM> teams remaining!', ja: '残り<NUM>チーム！'},
  showdown: {tid: 'TID_SHOWDOWN_END', en: 'SHOWDOWN!', ja: 'バトルロイヤル！'},
};

export function showdownNoticeAt(state, timeMs, language, baseline = 1) {
  if (!state || !Number.isFinite(timeMs) || timeMs < (state.timeMs ?? state.startMs)) return null;
  const since = state.kind === 'showdown'
    ? state.twoMs + (state.advancing ? Math.max(0, timeMs - state.timeMs) : 0) - 500
    : timeMs - state.startMs + 10;
  if (since <= 1 || since > 5000) return null;
  const age = f(since / 1000), fullScale = f(f(baseline) + f(.18));
  let factor = 1;
  if (age < f(.333)) factor = nativeGoalBackOut(f(age * 3));
  else if (age >= f(4.666)) factor = nativeGoalBackOut(f(15 - 3 * age));
  const text = texts[state.kind], template = language === 'ja' ? text.ja : text.en;
  return {tid: text.tid, text: template.replace('<NUM>', String(state.count)), count: state.count ?? 2,
    ageMs: since, scale: f(fullScale * factor)};
}

export function drawShowdownNotice(host, state, timeMs) {
  const source = host.goalSource, stage = host.diagnostics.stage;
  if (!state || !source || !stage) return null;
  const language = (document.documentElement.lang || navigator.language).toLowerCase().startsWith('ja') ? 'ja' : 'en';
  const notice = showdownNoticeAt(state, timeMs, language, source.timerBaselineScale6a0);
  if (!notice) return null;
  // 8fed44..70 and 8fee5c..68 use countdown_timer_container/timer_container/timer on root frame 109.
  const scale = stage.cssScale, geometry = nativeCountdownTextGeometry(source, notice.scale,
    [scale, 0, 0, scale, host.surface.clientWidth / 2, 0]);
  const ctx = host.ctx;
  ctx.save();
  ctx.transform(...geometry.matrix);
  host.text.draw(ctx, notice.text, geometry.textX, geometry.textY, {fontSize: geometry.fontSize,
    rasterScale: nativeTextRasterScale(stage.pointSize), color: geometry.color, fillAlpha: geometry.fillAlpha,
    outline: true, outlineColor: geometry.outlineColor, outlineAlpha: geometry.outlineAlpha});
  ctx.restore();
  return {...notice, field: geometry.sourceTextId, rootFrame: source.rootStopFrame};
}
