import {inheritableHitChild} from './battle-character-hit-events.mjs';

// Gus starts a single ground movieclip at delay zero inside a stationary muzzle effect.
// The child receives the parent's stored position and angle. It has no independent
// offset, moving parent, random seed or repeat timer, so its own frame zero coincides
// with this component slot. Keep the other slots (including the balloon emitter) intact.
export function gusMuzzleProfile(profile, name) {
  if (name !== 'gus_def_atk' && name !== 'gus_def_atk_red') return profile;
  const root = profile.effects[name];
  const expected = name === 'gus_def_atk' ? 'gus_def_atk_swing' : 'gus_def_atk_swing_red';
  const nested = root.components.find(c => c.__class === 'Effect');
  const child = profile.effects[expected];
  if (root['Follow Parent'] || nested?.Effect?.name !== expected || nested.Delay !== 0 ||
      !inheritableHitChild(root,child) || child.components.length !== 1) return profile;
  const clip = child.components[0];
  if (clip.__class !== 'MovieClip' || clip.Delay !== 0 || clip['Targeted Animation'] ||
      clip['Target Offset Z'] !== 0 || clip['Fake Object 3D']) return profile;
  return {emitters:profile.emitters,effects:{[name]:{...root,components:root.components.map(c => c === nested ? clip : c)}}};
}
