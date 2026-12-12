// At the very end of a match the heroes play their result animation on the battlefield: the winners
// HappyAnim then HappyLoopAnim, the losers SadAnim then SadLoopAnim (SkinConf columns; result ids
// 38/39 and 40/41, the same rows the stats screen uses, hero-portrait-ui end-poses.json). User 12/01:
// "キャラは試合が終わった一番最後は、敗北モーションか勝利モーションです".
// Provisional: the native start instant is not traced; the pose starts when the battle frames end.
import {resultStartAnimation} from './battle-end-pose-clock.mjs';
import {endScreenModel} from './battle-end-ui-model.mjs';

const ROLE = {38: 'endWin', 39: 'endWinLoop', 40: 'endLose', 41: 'endLoseLoop'};

// Some SkinConf rows name a frame range that lies outside the exported clip (70.820: Darryl, Gray, Moe and a samurai
// skin's lose loop, a Bonnie skin's win loop; e.g. darryl_lose has frames 0..56 but the loop asks for 140..141).
// animationSample() throws for those, which stopped the playback loop 2 s after the last frame. Such a clip is not
// shown: the head clip holds its last frame instead (how the game plays these rows is unverified).
export function endPoseClipPlayable(spec) {
  const meta = spec?.animation;
  if (!meta) return false;
  if (meta.staticPose) return true;
  const start = Math.max(meta.firstFrame ?? 0, spec.startFrame ?? 0);
  const end = spec.endFrame == null || spec.endFrame < 0 ? meta.lastFrame : Math.min(meta.lastFrame, spec.endFrame);
  return Number.isFinite(start) && Number.isFinite(end) && end >= start;
}

/** playerIndex -> 38 (win) or 40 (lose) from the received result; draws and unknown players are left out. */
export function endPoseAnimations(result, roster) {
  const byPlayer = new Map();
  let model;
  try { model = endScreenModel(result, roster); } catch { return byPlayer; }
  const code = model?.meta?.resultCode?.value;
  for (const row of model?.rows ?? model?.players ?? []) {
    if (!Number.isInteger(row.playerIndex)) continue;
    const id = resultStartAnimation(code, row.isEnemy?.value);
    if (id === 38 || id === 40) byPlayer.set(row.playerIndex, id);
  }
  return byPlayer;
}

export class BattleEndPoses {
  constructor({portraitBaseURL = '/hero-portrait-ui/'} = {}) {
    this.base = portraitBaseURL; this.rows = null; this.task = null;
    this.diagnostics = {status: 'idle', loaded: {}, errors: {}};
  }
  load(assetVersion) {
    this.task ??= (async () => {
      const index = await fetch(this.base + 'index.json').then(r => r.ok ? r.json() : null, () => null);
      const folder = index?.format === 'bsinfo-battle-hero-portrait-index' ? index.versions?.[assetVersion] : null;
      if (typeof folder === 'string' && /^[\w.-]+\/?$/.test(folder)) this.base += folder.endsWith('/') ? folder : folder + '/';
      const response = await fetch(this.base + 'end-poses.json');
      if (!response.ok) throw Error('End pose manifest HTTP ' + response.status);
      const data = await response.json();
      if (data?.format !== 'bsinfo-end-hero-poses' || data.assetVersion !== assetVersion || !data.models) throw Error('End pose source version differs');
      this.rows = data.models; this.diagnostics.status = 'ready';
      return this.rows;
    })().catch(error => { this.diagnostics.status = 'error'; this.diagnostics.error = error.message; this.task = null; throw error; });
    return this.task;
  }
  /** Loads the four result clips of one actor into actor.clips (roles endWin, endWinLoop, endLose, endLoseLoop). */
  async prepareActor(actor, loadClip, defaultSkins) {
    if (actor.endPoseSpecs) return true;
    const rows = this.rows;
    const row = rows?.[actor.spec.skinId] ?? rows?.[defaultSkins?.[actor.spec.brawlerId]];
    if (!row) { this.diagnostics.errors[actor.spec.skinId] = 'no-end-pose-row'; return false; }
    const specs = {};
    for (const [id, role] of Object.entries(ROLE)) {
      const clip = row.animations?.[id]?.clip;
      if (clip?.file) specs[role] = clip;
    }
    await Promise.all(Object.entries(specs).map(([role, clip]) => loadClip(actor, [role, clip], this.base)));
    actor.endPoseSpecs = specs;
    this.diagnostics.loaded[actor.spec.skinId] = Object.keys(specs);
    return true;
  }
  /** The role and clip age to show for a hero, or null. */
  select(actor, animationId, elapsedSeconds) {
    const specs = actor?.endPoseSpecs;
    if (!specs || !(elapsedSeconds >= 0)) return null;
    const head = ROLE[animationId], loop = ROLE[animationId + 1];
    const spec = specs[head];
    if (!spec || !endPoseClipPlayable(spec)) return null;
    const meta = spec.animation, fps = meta?.frameRate, speed = spec.speed ?? 1;
    const start = Math.max(meta.firstFrame ?? 0, spec.startFrame ?? 0);
    const end = spec.endFrame == null || spec.endFrame < 0 ? meta.lastFrame : Math.min(meta.lastFrame, spec.endFrame);
    const headSeconds = (end - start) / (fps * speed);
    if (elapsedSeconds < headSeconds || !specs[loop] || !endPoseClipPlayable(specs[loop])) return {role: head, elapsedSeconds};
    return {role: loop, elapsedSeconds: elapsedSeconds - headSeconds};
  }
}
