// SC shadows of projectiles and items, drawn on the ground under the object in layer 1 (GroundHigh).
// libg 70.757: projectile 0x862e78..0x862ef4 and 0x86440c..0x864488; item 0x865ac4..0x865b0c and 0x868788..0x8687c4.

const GROUND_HIGH = 1;
const IDENTITY = [1, 0, 0, 1, 0, 0];

/** 0x864444..0x864488: sqrt(height * 0.7) + 0.2, at most 1.5. Height is in tiles (logic z / 300). */
export function projectileShadowScale(z) {
  const scale = Math.sqrt(z / 300 * .7) + .2;
  return Number.isNaN(scale) ? 1.5 : Math.min(scale, 1.5);
}

// 86437c..8643a0 sets the glow wrapper's scale; 8643a4..864400
// copies the projectile's rotation and scale into the child SC.
export function projectileGroundGlowScale(z) {
  const f=Math.fround;
  return f(1+f(Math.sqrt(f(f(z/300)*f(.6)))));
}

export const shadowEntityId = plan => plan.shadowEntityId ?? plan.objectId;

/** A billboard plan for the shadow. It shares the visibility fields of its body when there is one. */
export function groundShadowPlan(objectId, resourceId, spriteKey, {body = null, ageSeconds = 0, heightScaled = false} = {}) {
  return {
    objectId, resourceId, spriteKey, shadowEntityId: `shadow:${objectId}`, groundShadow: true, heightScaled,
    localMatrix: IDENTITY, localScale: 1, nativeLayer: GROUND_HIGH,
    nativeLifeState: body?.nativeLifeState ?? 0, hideFaster: body?.hideFaster ?? false, hideTimeMs: body?.hideTimeMs ?? 0, isBeam: false,
    referenceAgeSeconds: body?.referenceAgeSeconds ?? ageSeconds, referenceDeathTimerSeconds: body?.referenceDeathTimerSeconds ?? 0,
  };
}

export function projectileGroundGlowPlan(body,spriteKey,nativeLayer) {
  return {...groundShadowPlan(body.objectId,body.resourceId,spriteKey,{body}),shadowEntityId:'glow:'+body.objectId,
    nativeLayer,groundGlow:true,blue:body.blue,localMatrix:body.localMatrix,localScale:body.localScale,
    rendering:body.rendering,normalViewAngle:body.normalViewAngle};
}
