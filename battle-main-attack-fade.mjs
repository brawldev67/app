// Fade of the primary attack main layers (IDs 8..15) for the generic character path, libg 70.757.
//  - c02b08..c02b28: a layer fades in and out over AnimationData.FadingTimeMs*0.001 (both +0x20 and +0x24).
//  - c0be24: a changed main fades the old one out when it is in the 0x55600ff38 set (IDs 8..15 among them,
//    86f050 with -1) and starts the new one at its StartFrame with a fade in (c0c930..c0c944, 86f170 with -1).
//    The old layer keeps playing while it fades; non-looping clips hold their end frame and fade out (step).
// The received main selection supplies the IDs; this keeps the layers' clocks across observed ticks.
// Not reproduced (暫定): the duration/speed/elapsed start arguments of c0be24 (taken as 0 here).
import {ATTACK_FADE_TIMES_MS} from './battle-attack-fade-times.mjs';
import {nativeNewCharacterAnimationLayer,nativeCharacterAnimationFade,nativeCharacterAnimationStep} from './scene-character-animation.mjs';

// Weapon-variant mains (IDs 8/9/10 by SkillData, e.g. Mina's three hits) and the plain attack main 8
// (active or casting primary). c0be24 fades every main in the set the same way, so a plain attack keeps
// playing past the end of the attack state while it fades out (Shade: GhostAttack 3..32, 250 ms) instead of
// cutting to walk/idle. Per-shot recoil layers stay separate (not part of this fade).
const ORDINARY_REASONS=new Set(['native-active-weapon-variant','native-casting-weapon-variant','native-active-state','native-casting-skill']);

/** The attack role this selection requests as main 8..15, or null. */
export function attackMainRole(selection,role,model){
  const id=selection?.nativeMainId??selection?.nativeId;
  if(!role||!Number.isInteger(id)||id<8||id>15||selection.nativeChargeBranch||!ORDINARY_REASONS.has(selection.reason))return null;
  const clip=model?.clips?.[role];
  // A static pose (Darryl's DarrylPrimary: no keyframes, staticPose) has no clock to fade; it stays on the ordinary
  // path (as scene-hero-pushback-animation.mjs does). Building a layer from it threw and stopped the whole playback.
  const keyed=clip?.animation&&clip.animation.staticPose!==true&&Number.isInteger(clip.animation.keyframeCount)&&clip.animation.keyframeCount>0;
  return keyed&&clip.sourceColumn==='PrimarySkillAnim'&&Object.hasOwn(ATTACK_FADE_TIMES_MS,clip.csvName)?role:null;
}

function newLayer(clip){
  return nativeNewCharacterAnimationLayer({animation:clip.animation,csv:{StartFrame:clip.startFrame,EndFrame:clip.endFrame,
    Looping:clip.looping,Speed:Math.round(clip.speed*100),FadingTimeMs:ATTACK_FADE_TIMES_MS[clip.csvName]}});
}

export function advanceLayer(layer,seconds){
  if(!layer)return null;
  let next=layer,remaining=Math.min(2,Math.max(0,seconds));
  while(remaining>1e-12){const dt=Math.min(1/60,remaining);next=nativeCharacterAnimationStep(next,dt);remaining-=dt;}
  return next.fadeTo===0&&next.weight===0?null:next;
}

/**
 * One observed tick. previous must be the same character's state from the previous contiguous tick (or null).
 * Returns null when no attack layer is active or fading.
 */
export function advanceMainAttackFade({model,selection,role,frozen,previous,timeMs}){
  const current=attackMainRole(selection,role,model);
  const dt=previous&&!frozen?Math.max(0,(timeMs-previous.timeMs)/1000):0;
  const layers={};
  for(const [key,layer] of Object.entries(previous?.layers??{})){
    const next=advanceLayer(layer,dt);
    if(next)layers[key]=next;
  }
  const before=previous?.mainRole??null;
  if(!frozen&&current!==before){
    if(before&&layers[before])layers[before]=nativeCharacterAnimationFade(layers[before],'out',-1);
    if(current){
      const start=layers[current]??newLayer(model.clips[current]);
      layers[current]=nativeCharacterAnimationFade({...start,frame:start.startFrame},'in',-1);
    }
  }
  const mainRole=frozen?before:current;
  if(!mainRole&&!Object.keys(layers).length)return null;
  return {timeMs,mainRole,layers};
}

/** Layers advanced to the presentation time, weights above 0 only. */
export function sampleMainAttackFade(state,extraSeconds){
  if(!state)return [];
  return Object.entries(state.layers).map(([role,layer])=>[role,advanceLayer(layer,extraSeconds)])
    .filter(([,layer])=>layer&&layer.weight>0);
}
