/* The 70.820.1 status-skin index is sent in tag 1fb. These are all rows with
 * a positive DamageReducePercent, excluding PartialStunBasedDamageReduce,
 * which accumulates at +dc rather than +d4. None has GradualWearOffAfter or
 * Stacking, so actor+148 is the largest active percentage. */
const reductions = new Map([[149, 15], [258, 15], [265, 35], [341, 20], [348, 15]]);

export function duplicateProximityScale(object, owner) {
  if (!owner) return 1;
  const xy = [object.position?.x, object.position?.y, owner.position?.x, owner.position?.y];
  if (!xy.every(Number.isInteger)) return null;
  const dx = xy[0] - xy[2], dy = xy[1] - xy[3];
  if (dx * dx + dy * dy > 900 * 900) return 1;
  const entries = object.statusEffectEntries;
  if (!Array.isArray(entries)) return null;
  for (const entry of entries) {
    if (typeof entry?.flag_10 !== 'boolean' || !Number.isInteger(entry.statusEffectIndex)) return null;
    const percent = reductions.get(entry.statusEffectIndex);
    if (!entry.flag_10 || !percent) continue;
    if (typeof entry.hasField_28 !== 'boolean') return null;
    const strength = entry.hasField_28 ? entry.field_28 : 100;
    if (!Number.isInteger(strength) || strength < 0 || strength > 2047) return null;
    if (Math.trunc(strength * percent / 100) > 0) return 0.75;
  }
  return 1;
}

// Outline colour bytes of the ghost / duplicate CharacterView (libg 0x870bc0..0x870c20, (0.7,1,1) and (0.9,0.1,0.9)
// truncated to bytes).
export const GHOST_OUTLINE_BYTES = [178, 255, 255, 255], DUPLICATE_OUTLINE_BYTES = [229, 25, 229, 255];

// The game uses the same duplicate geometry shader on both sides. In matches
// with modifier 4 the CharacterView body uses ghost from the same shader bank.
export function bindDuplicateBodyShader(materials, ghost) {
  const normal = 'lightUv=n.xy*vec2(.5,-.5)+vec2(.5);';
  const color = ' color.rgb+=characterStatusAdd*color.a;';
  const shader = ghost ? [
    ' float ghostAlpha=pow(1.0-max(0.0,normalize(duplicateViewNormal).z),1.5)+0.11;',
    ' gl_FragColor=vec4(vec3(0.7,1.0,1.0)*ghostAlpha,ghostAlpha);return;'
  ].join('\n') : [
    ' float duplicateZ=max(0.0,normalize(duplicateViewNormal).z);',
    ' color.rgb=mix(color.rgb,vec3(0.9,0.1,0.9),1.0-pow(duplicateZ,2.0)*0.6);'
  ].join('\n');
  for (const material of new Set(materials)) {
    if (!material.vertexShader?.includes(normal) || !material.fragmentShader?.includes(color))
      throw Error('Duplicate character material contract differs');
    material.vertexShader = 'varying mediump vec3 duplicateViewNormal;\n' +
      material.vertexShader.replace(normal, 'duplicateViewNormal=n;\n '+normal);
    material.fragmentShader = 'varying mediump vec3 duplicateViewNormal;\n' +
      material.fragmentShader.replace(color, shader+'\n'+color);
    material.userData.duplicateShader = ghost ? 'ghost' : 'duplicate';
    material.needsUpdate = true;
  }
}
