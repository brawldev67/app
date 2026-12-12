import {sampleLeaperAnimationClock} from './scene-leaper-animation.mjs';
import {sampleSpecialPrimaryClock} from './scene-special-primary-animation.mjs';
import {sampleCommonSuperClock} from './scene-common-super-animation.mjs';
export function animationSample(spec, elapsedSeconds) {
  if (!spec || !Number.isFinite(elapsedSeconds)) return null;
  const meta = spec.animation;
  if (meta?.staticPose) return {frame: 0, seconds: 0, looped: false};
  const first = meta?.firstFrame ?? 0, last = meta?.lastFrame;
  const fps = meta?.frameRate, speed = spec.speed ?? 1;
  if (![first, last, fps, speed].every(Number.isFinite) || fps <= 0 || speed <= 0) throw Error('Invalid source animation timing');
  const start = Math.max(first, spec.startFrame ?? first);
  const end = spec.endFrame == null || spec.endFrame < 0 ? last : Math.min(last, spec.endFrame);
  if (end < start) throw Error('Animation range outside source clip');
  const age = Math.max(0, elapsedSeconds) * fps * speed;
  const offset = spec.looping ? age % (end - start + 1) : Math.min(age, end - start);
  const frame = Math.min(end, start + offset);
  return {frame, seconds: (frame - first) / fps, looped: Boolean(spec.looping)};
}

export function mapPosition(object, map, direction) {
  const position = object?.position ?? object;
  if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) return null;
  if (!['row-down', 'row-up'].includes(direction)) throw Error('Explicit map row orientation required');
  if (!Number.isFinite(map?.unitsPerTile) || map.unitsPerTile <= 0) throw Error('Map coordinate scale required');
  const x = position.x / map.unitsPerTile, nativeY = position.y / map.unitsPerTile;
  return {x, y: direction === 'row-down' ? nativeY : map.height - nativeY};
}

export function modelYawFromLogicRadians(heading, direction) {
  if (!['row-down', 'row-up'].includes(direction)) throw Error('Explicit map row orientation required');
  return Number.isFinite(heading) ? Math.PI / 2 - heading * (direction === 'row-down' ? 1 : -1) : 0;
}

export function loadTimeline(value) {
  if (value?.format !== 'bsinfo-normalized-battle' || value.version !== 1 || !Array.isArray(value.frames)
      || !Array.isArray(value.roster) || value.frames.length > 200000 || value.roster.length > 100) throw Error('Expected bsinfo-normalized-battle version1');
  if (value.map && (!Number.isInteger(value.map.width) || !Number.isInteger(value.map.height) || value.map.width < 1 || value.map.height < 1
      || value.map.width > 256 || value.map.height > 256 || value.map.id !== value.mapId || !Array.isArray(value.map.rows)
      || value.map.rows.length !== value.map.height || !value.map.rows.every(row => typeof row === 'string' && row.length === value.map.width)
      || !Number.isFinite(value.map.unitsPerTile) || value.map.unitsPerTile <= 0)) throw Error('Invalid recorded map');
  let previous = -1;
  for (const frame of value.frames) {
    if (!Number.isFinite(frame.timeMs) || frame.timeMs < 0 || frame.timeMs < previous
        || frame.objects !== undefined && (!Array.isArray(frame.objects) || frame.objects.length > 512)) throw Error('Invalid frame time or object list');
    previous = frame.timeMs;
  }
  return value;
}

export function frameAt(frames, timeMs) {
  let low = 0, high = frames.length - 1, found = -1;
  while (low <= high) {
    const middle = (low + high) >>> 1;
    if (frames[middle].timeMs <= timeMs) {found = middle; low = middle + 1;} else high = middle - 1;
  }
  return found < 0 ? null : frames[found];
}

// The recorded positions stay stepwise. Only an explicitly observed animation
// receives a deterministic presentation phase; it is not a recovered native phase.
export function presentationFrame(frame, timeMs) {
  if (!frame) return null;
  return {...frame, presentationTimeMs: timeMs, objects: frame.objects?.map(object =>
    object.animationEvidence?.phase === 'presentation-clock-not-recovered'
      ? {...object, animationElapsedSeconds: Math.max(0, timeMs) / 1000}
      : object.animationEvidence?.phase === 'observed-transition-not-original-phase' && object.animationRole
        ? {...object, animationElapsedSeconds: sampleCommonSuperClock(object.commonSuperSourceClock,object.animationClockFrozen ? 0 : Math.max(0,timeMs-frame.timeMs)/1000)?.elapsedSeconds ??
            sampleSpecialPrimaryClock(object.specialPrimarySourceClock,object.animationClockFrozen ? 0 : Math.max(0,timeMs-frame.timeMs)/1000)?.elapsedSeconds ??
            sampleLeaperAnimationClock(object.leaperMainClock,object.animationClockFrozen ? 0 : Math.max(0,timeMs-frame.timeMs)/1000)?.elapsedSeconds ??
            object.animationElapsedSeconds + (object.animationClockFrozen ? 0 : Math.max(0, timeMs - frame.timeMs) / 1000),
          locomotionElapsedSeconds: (object.locomotionElapsedSeconds ?? 0) + (object.animationClockFrozen ? 0 : Math.max(0, timeMs - frame.timeMs) / 1000),
          idleElapsedSeconds: (object.idleElapsedSeconds ?? 0) + (object.animationClockFrozen ? 0 : Math.max(0, timeMs - frame.timeMs) / 1000)} : object)};
}

export class PlaybackClock {
  constructor() {this.timeMs = 0; this.durationMs = 0; this.speed = 1; this.playing = false; this.last = null;}
  setDuration(durationMs) {if (!Number.isFinite(durationMs) || durationMs < 0) throw Error('Invalid duration'); this.durationMs = durationMs; this.seek(this.timeMs);}
  seek(timeMs) {if (!Number.isFinite(timeMs)) throw Error('Invalid seek'); this.timeMs = Math.max(0, Math.min(this.durationMs, timeMs)); this.last = null;}
  setSpeed(speed) {if (!Number.isFinite(speed) || speed <= 0 || speed > 16) throw Error('Invalid playback speed'); this.speed = speed; this.last = null;}
  play() {this.playing = true; this.last = null;}
  pause() {this.playing = false; this.last = null;}
  advance(nowMs) {
    if (!Number.isFinite(nowMs)) throw Error('Invalid clock');
    if (this.playing && this.last !== null) this.timeMs = Math.min(this.durationMs, this.timeMs + Math.max(0, nowMs - this.last) * this.speed);
    this.last = nowMs;
    if (this.timeMs >= this.durationMs) this.pause();
    return this.timeMs;
  }
}
