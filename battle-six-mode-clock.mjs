import {nativeActiveClockTarget, nativeTopClockText} from './battle-native-clock.mjs';

import {hasTwoBaseHealthHUD,hasTwoTeamGemHUD} from './battle-six-mode-hud-state.mjs';

export function hasStandardHudClock(gameMode) {
  return hasTwoBaseHealthHUD(gameMode) || hasTwoTeamGemHUD(gameMode) || [3,16,17,22,23,32,45,49,51,52,53,57,76,79].includes(gameMode);
}

// Active GemGrab/structure HP/Bounty/HotZone top clocks. 1108414 selects the
// duration; 8f6a6c..8f6d54 supplies the target/elapsed; 8fca3c formats it.
// The existing Ball source contributes only compiled globals (10be464/524).
export function nativeSixModeSnapshotClock(source,scene,frame){
  const tick=frame?.tick,unknown=reason=>({known:false,tick:tick??null,text:null,reason});
  if(!hasStandardHudClock(scene?.gameMode))return unknown('mode has no supported standard top clock');
  if(source?.format!=='bsinfo-native-ball-clock-source'||source.nativeVersion!=='70.757'
    ||source.nativeVersion!==scene.nativeVersion||source.assetVersion!==scene.assetVersion)
    return unknown('native clock source version missing or different');
  const mode=scene.modeData;
  if(typeof mode?.field_30c!=='boolean')return unknown('HasDownwardsTickingClock source missing');
  if(!mode.field_30c)return {known:true,tick,hasTimer:false,text:null,clockBasis:'source-frame-tick'};
  if(mode.field_31c!==true||mode.field_3a0!==1||typeof mode.field_32c!=='boolean')
    return unknown('standard single-round active clock predicates missing or different');
  if(frame.hudState?.prelude?.field_136!==-1)
    return unknown('active game-over source missing or post-game freeze not supplied');
  const introTicks=source.clock?.introTicks,regulationTicks=source.clock?.regulationTicks;
  if(![introTicks,regulationTicks,mode.field_328,tick].every(value=>Number.isSafeInteger(value)&&value>=0)
    ||tick*50>0x7fffffff)return unknown('native clock numeric source missing');
  // BattleTicks is the CSV column name; +328 stores seconds. A stored zero
  // invokes native's (10be524(mode)-10be464(mode))/20 compiled fallback.
  const battleSeconds=mode.field_328||Math.trunc(regulationTicks/20);
  if(introTicks+battleSeconds*20>0x7fffffff)return unknown('native clock integer range exceeded');
  const elapsedSeconds=Math.trunc(tick*50/1000);
  const {selectedTarget:targetSeconds,regulationEndSeconds}=nativeActiveClockTarget(
    elapsedSeconds,introTicks,regulationTicks,battleSeconds,mode.field_32c);
  const overtime=mode.field_32c && elapsedSeconds>regulationEndSeconds;
  const text=nativeTopClockText({targetSeconds,elapsedSeconds,battleSeconds,introTicks,hasTimer:true});
  return {known:true,tick,...text,elapsedSeconds,targetSeconds,battleSeconds,
    phase:tick<introTicks?'intro':overtime?'overtime':'regulation',freezeApplied:false,clockBasis:'source-frame-tick',
    originalRenderCadenceRecovered:false,originalRuntimeOverridesRecovered:false};
}
