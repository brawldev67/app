import {NativeEffectComponentClock} from './scene-battle-area-effects.mjs';

// Every nested Effect counts its own Delay from its parent's start. Each level
// sees the whole update that started it, just like any other native component.
export function resultComponentGate(delays) {
  if (!delays?.length) return null;
  let started = false;
  const terminal = {advance() { started = true; }};
  const clock = delays.reduceRight((child, delay) => new NativeEffectComponentClock({components:[{Delay:delay}]}, {
    onCreate:() => child,
    onUpdate(entry, ms) { entry.leaf.advance(ms); return started; },
  }), terminal);
  return ms => {
    if (!started) clock.advance(ms);
    return started;
  };
}

export function scheduleResultClip(clip, delays) {
  const gate = resultComponentGate(delays);
  if (!gate) return clip;
  let started = false;
  return {
    update(ms) { if ((started = gate(ms))) clip.update(ms); },
    get started() { return started; },
    get finished() { return clip.finished; },
    get frame() { return clip.frame; },
    get alpha() { return clip.alpha; },
    get elapsedMilliseconds() { return clip.elapsedMilliseconds; },
  };
}
