// Mode cues play globally over battle music.
// libg 70.757: start jingle 0x8f6e48..0x8f6eb0, per-second sounds 0x8fdbb0..0x8fdcd0.

const FIRST_COUNT_MS = 1100;
const LAST_COUNT_MS = 16099;

/** The sounds this countdown step starts. `played` says whether the start jingle has already run. */
export function gemCountdownSounds(current, previous, played) {
  if (!current?.active) return {sounds: [], played: false};
  const sounds = [];
  // A viewer who joins during a countdown did not witness its start.
  if (!played && previous) {
    const own = current.viewTeamIndex === 1 ? 1 : 0;
    sounds.push(current.leadingTeamIndex === own ? 'laser_panic_jingle' : 'laser_panic_bad_jingle');
  }
  if (previous?.active && current.seconds === previous.seconds - 1) {
    const ms = (current.endTick - current.tick) * 50;
    if (ms >= FIRST_COUNT_MS && ms <= LAST_COUNT_MS) {
      sounds.push(`Laser_Count_${Math.min(15, Math.trunc((ms - 100) / 1000))}`, 'Tick_tock');
    }
  }
  return {sounds, played: true};
}

/** 8fcc10..8fcc30 then 8fcf0c..8fcf88: when the top clock's remaining whole seconds N (max(target - elapsed, 0))
 * drops by exactly one to 1..15 while the battle is running, enum 15 (Laser_Count_N) and enum 2 (Tick_tock) play.
 * Clock states exist only before the game-over code is set (battle +0x11c == -1). */
export function topClockCountSounds(clock, previousRemaining) {
  const remaining = clock && Number.isInteger(clock.targetSeconds) && Number.isInteger(clock.elapsedSeconds)
    ? Math.max(clock.targetSeconds - clock.elapsedSeconds, 0) : null;
  const sounds = remaining !== null && previousRemaining === remaining + 1 && remaining >= 1 && remaining <= 15
    ? [`Laser_Count_${remaining}`, 'Tick_tock'] : [];
  return {remaining, sounds};
}

function roundAudioMode(scene, roundModes) {
  const rule = roundModes?.[scene?.gameMode];
  if (!rule) return null;
  const numberOfRounds = scene.modeData?.field_3a0 ?? rule.numberOfRounds;
  const maxScore = scene.modeData?.field_e0 ?? rule.maxScore;
  const team = scene.observerContext?.loadingOwnPlayerTeam;
  if (!Number.isInteger(numberOfRounds) || numberOfRounds < 2 || !Number.isInteger(maxScore) ||
      !Number.isInteger(team) || team < 0 || !rule.won || !rule.lost) return null;
  return {numberOfRounds, maxScore, team, won:rule.won, lost:rule.lost};
}

export class LiveModeAudio {
  constructor(generation, scene, roundModes, overtimeModes) {
    this.generation = generation;
    this.cues = new Map();
    this.previous = null;
    this.played = false;
    this.lastTick = null;
    this.diagnostics = {jingles: 0, counts: 0};
    this.previousClockRemaining = null;
    this.roundMode = roundAudioMode(scene, roundModes);
    this.previousRoundCount = -1;
    if (this.roundMode) this.diagnostics.rounds = 0;
    // GameModeVariation HasOvertime rows: jingle 3 'Overtime' and OvertimeVO.
    this.overtime = overtimeModes?.[String(scene?.gameMode)] ?? null;
    this.overtimeStartMs = null;
    if (this.overtime) this.diagnostics.overtime = 0;
  }

  append(frames, countdownAt, {minimumTimeMs = -Infinity, overtimeAt = null, clockAt = null} = {}) {
    for (const frame of frames) {
      if (this.lastTick !== null && frame.tick <= this.lastTick) continue;
      this.lastTick = frame.tick;
      const current = countdownAt(frame.tick);
      if (current) {
        const step = gemCountdownSounds(current, this.previous, this.played);
        this.previous = current;
        this.played = step.played;
        for (const soundName of step.sounds) this.add(frame, soundName);
      }
      if (clockAt) {
        const step = topClockCountSounds(clockAt(frame.tick), this.previousClockRemaining);
        this.previousClockRemaining = step.remaining;
        for (const soundName of step.sounds) this.add(frame, soundName, 'clockCounts', 'clock:');
      }
      if (this.overtime && overtimeAt) this.appendOvertime(frame, overtimeAt(frame.tick));
      if (this.roundMode) this.appendRound(frame);
    }
    for (const [id, cue] of this.cues) if (cue.timeMs < minimumTimeMs - 300) this.cues.delete(id);
  }

  appendRound(frame) {
    const rules = this.roundMode, hud = frame.hudState, mode = hud?.mode;
    const winners = mode?.entries_134;
    if (mode?.family !== 'rounds' || !Array.isArray(winners) || winners.length !== rules.numberOfRounds ||
        !Number.isInteger(hud.prelude?.field_136) || ![...winners].every(Number.isInteger)) return;
    let count = 0;
    while (count < winners.length && winners[count] >= 0) count++;
    const previous = this.previousRoundCount;
    this.previousRoundCount = count;
    // 0x90894c..0x908b70 compares the leading run of round results. The
    // first decoded state establishes history, including when joining mid-match.
    if (previous < 0 || count <= previous || count === rules.numberOfRounds || hud.prelude.field_136 !== -1) return;
    const winner = winners[count - 1];
    if (winner === 100 || rules.maxScore > 0 && winners.slice(0, count).filter(team => team === winner).length >= rules.maxScore) return;
    this.add(frame, winner === rules.team ? rules.won : rules.lost, 'rounds');
  }

  appendOvertime(frame, cue) {
    // 0x8fcf8c..0x8fd008 plays both at the observed tied 1 -> 0 second (ballOvertimeStep's
    // startMs). Joining during overtime never saw that second, so nothing plays then.
    if (!Number.isFinite(cue?.startMs) || cue.startMs !== frame.timeMs || cue.startMs === this.overtimeStartMs) return;
    this.overtimeStartMs = cue.startMs;
    for (const soundName of [this.overtime.jingle, this.overtime.voice]) if (soundName) this.add(frame, soundName, 'overtime');
  }

  add(frame, soundName, diagnostic = soundName.includes('jingle') ? 'jingles' : 'counts', source = '') {
    const id = `mode:${this.generation}:${frame.tick}:${source}${soundName}`;
    this.cues.set(id, {id, timeMs: frame.timeMs, soundName, global: true});
    this.diagnostics[diagnostic] = (this.diagnostics[diagnostic] ?? 0) + 1;
  }

  mergeInto(cues) {
    for (const [id, cue] of this.cues) cues.set(id, cue);
  }
}
