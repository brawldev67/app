import {nativeCharacterAnimationFade,nativeNewCharacterAnimationLayer} from './scene-character-animation.mjs';
import {primaryRecoilLayerAt} from './battle-katana-animation.mjs';

// c09384 compares the accessory activation tick with the model's remembered
// tick. The accessor's active flag is a separate main-pose condition.
export function advanceGadgetRecoil(object, model, gadget, previous, frame, frozen) {
  if (!gadget || model.animationContext?.hasSkillOverrides !== false ||
      object.renderState?.field_358>0 || typeof object.statusEffectState?.stasis !== 'boolean' ||
      object.statusEffectState.stasis && typeof object.statusEffectState.stasisUpdateAnimation !== 'boolean') return null;
  const {gadgetId,index,received}=gadget;
  const role=index===2?'gadgetRecoil2':'gadgetRecoil',nativeId=index===2?33:31;
  const clip=model.clips[role];
  if (clip?.nativeAnimationId!==nativeId || !Number.isInteger(clip.fadingTimeMs) ||
      !Number.isInteger(clip.autoFadeMs) || clip.looping!==false) return null;
  if (previous?.gadgetId!==gadgetId) previous=null;

  const dt=previous&&!previous.frozen&&!frozen?Math.max(0,(frame.timeMs-previous.timeMs)/1000):0;
  let layer=primaryRecoilLayerAt(previous?.layer,dt);
  let activationTick=previous?.activationTick??0, activationAngle=previous?.activationAngle, started=false;
  const currentTick=received.activationTick, currentAngle=received.activationAngle;
  if (received.active && Number.isInteger(currentTick) && currentTick>0 && currentTick<=32767 &&
      currentTick<=frame.tick && Number.isInteger(currentAngle) && currentAngle>=0 && currentAngle<360 &&
      currentTick>activationTick) {
    // Adjacent observations, or an exact current-tick event at first sight,
    // establish a start. A mid-effect join records the latch to avoid replay.
    if (!frozen && (currentTick===frame.tick || previous && currentTick>=frame.tick-1)) {
      const source=nativeNewCharacterAnimationLayer({animation:clip.animation,csv:{
        StartFrame:clip.startFrame,EndFrame:clip.endFrame,Looping:clip.looping,
        Speed:Math.round(100*clip.speed),FadingTimeMs:clip.fadingTimeMs}});
      // 86f0a8 resets the fade request, leaving the last effective weight.
      layer=nativeCharacterAnimationFade({...source,weight:layer?.weight??0},'in',-1);
      started=true;
    }
    activationTick=currentTick;
    activationAngle=currentAngle;
  }
  const aimReferenceId=index===2?32:30;
  const mainClip=model.clips[index===2?'gadgetActive2':'gadgetActive'];
  return {role,nativeId,gadgetId,activationTick,activationAngle,started,layer,frozen,timeMs:frame.timeMs,
    ...(model.gadgetAimLockIds?.includes(gadgetId) && mainClip?.nativeAnimationId===aimReferenceId &&
      mainClip.fadingTimeMs===0 ? {aimReferenceId} : {})};
}
