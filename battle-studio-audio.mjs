// Initial 8-Bit source instruments from the pinned Studio bank. This is an
// instrument reference mix, not recovered event/bus state or the game's RNG.
// Native: MODB 0x4ca60 -> aggregate 0x4e74c/0x4e87c -> MAP 0xe7b98.
// Pitch's mode-0 range is percent of the MAP input span; [-1,1] maps to
// [-24,24] semitones. Its final half-width is range * .24, not range / 4.
// Volume's mode-1 negative range stays in the identity segment of its MAP.
const bank='fmodstudio/mobile/brawler_8bit.bank';
const bankSha256='a2e3588672116e89b1da8a27e3386940e91a435ac4d3df11c75cfc3b2f3acc38';
const sources={
  Studio_8bit_atk:{event:'e9292b5c-aae8-49f6-8ec5-d624d28efa5d',sampleIndex:30,sampleName:'8bit_atk_02',channels:1,samples:32868,
    volumeDb:-10.458000183105469,pitchSemitones:-0.02199999988079071,volumeRangeDb:3.5220000743865967,pitchRangePercent:3.4649999141693115,
    // 8-Bit skin effects whose Sound component names the same event (component 1, Delay 0).
    effects:['arcade_def_atk','arcade_def_atk_red','arcade_002_atk','arcade_002_atk_red','arcade_003_atk','arcade_003_atk_red','arcade_004_atk','arcade_004_atk_red','arcade_005_atk','arcade_005_atk_red','arcade_006_atk','arcade_006_atk_red','arcade_007_atk','arcade_007_atk_red','arcade_006_ulti_atk','arcade_006_ulti_atk_red','arcade_007_ulti_atk','arcade_007_ulti_atk_red']},
  Studio_8bit_oc_atk:{event:'7016823e-cfd9-462a-b977-4fde6615586b',sampleIndex:22,sampleName:'8bit_oc_atk_01',channels:2,samples:73062,
    volumeDb:-4.436999797821045,pitchSemitones:-0.08699999749660492,volumeRangeDb:6.020999908447266,pitchRangePercent:6.947999954223633,
    effects:['arcade_def_oc_atk','arcade_def_oc_atk_red']}
};
// Additional initial-skin components. Explicit PROP absence is represented by null;
// missing profile metadata is never treated as fixed source modulation.
const additionalSources={
  // FX Loop keeps the item effect alive; this exact Studio event is one-shot.
  // Sound.started permits one cue per component; no audio loop or effect-removal stop.
  Studio_8bit_buddy_sp_land:{"event":"88df3d7a-7da7-491b-ba73-f9b7d1fd10af","bank":"fmodstudio/mobile/brawler_8bit.bank","bankSha256":"a2e3588672116e89b1da8a27e3386940e91a435ac4d3df11c75cfc3b2f3acc38","sampleIndex":13,"sampleName":"8bit_ammo_land_01","channels":2,"samples":32670,"volumeDb":-4.436999797821045,"pitchSemitones":0,"volumeRangeDb":1.5839999914169312,"pitchRangePercent":null,"bindings":{"arcade_def_buddy_sp_loop_red":1,"arcade_def_buddy_sp_loop":1}},
  Studio_8bit_ulti_spawn:{"event":"98b3ecec-3b9e-4a52-b81d-24ea66b8616c","bank":"fmodstudio/mobile/brawler_8bit.bank","bankSha256":"a2e3588672116e89b1da8a27e3386940e91a435ac4d3df11c75cfc3b2f3acc38","sampleIndex":1,"sampleName":"8bit_ulti_02","channels":1,"samples":311856,"volumeDb":-1.937999963760376,"pitchSemitones":0.0,"volumeRangeDb":null,"pitchRangePercent":null,"bindings":{"8bit_def_ulti_spawn_red":1,"8bit_def_ulti_spawn":1}},
  Studio_8bit_dryfire:{"event":"1e2f7a79-0588-4dd6-af6a-ba4e78a13f20","bank":"fmodstudio/mobile/brawler_8bit.bank","bankSha256":"a2e3588672116e89b1da8a27e3386940e91a435ac4d3df11c75cfc3b2f3acc38","sampleIndex":31,"sampleName":"8bit_noammo_01","channels":1,"samples":11350,"volumeDb":-10.458000183105469,"pitchSemitones":0.0,"volumeRangeDb":null,"pitchRangePercent":null,"bindings":{"arcade_dryfire":0}},
  Studio_8bit_ulti_throw:{"event":"54220d49-5a0a-4906-9684-fabcd9a0a191","bank":"fmodstudio/mobile/brawler_8bit.bank","bankSha256":"a2e3588672116e89b1da8a27e3386940e91a435ac4d3df11c75cfc3b2f3acc38","sampleIndex":10,"sampleName":"8bitthrow_casette_01","channels":2,"samples":90984,"volumeDb":-6.020999908447266,"pitchSemitones":-0.02199999988079071,"volumeRangeDb":1.937999963760376,"pitchRangePercent":3.4649999141693115,"bindings":{"arcade_def_ulti_atk_red":2,"arcade_def_ulti_atk":2}},
  Studio_8bit_oc_ulti_trail:{"event":"14cd1fd7-bcff-440c-b2c1-67357c7ba369","bank":"fmodstudio/mobile/brawler_8bit.bank","bankSha256":"a2e3588672116e89b1da8a27e3386940e91a435ac4d3df11c75cfc3b2f3acc38","sampleIndex":8,"sampleName":"8bitthrow_oc_casette_01","channels":2,"samples":122849,"volumeDb":-6.020999908447266,"pitchSemitones":-0.02199999988079071,"volumeRangeDb":1.937999963760376,"pitchRangePercent":3.4649999141693115,"bindings":{"arcade_def_oc_ulti_trail_red":3,"arcade_def_oc_ulti_trail":3}},
  Studio_8bit_gadget2_fire:{"event":"29d2fa8d-b230-4ff3-b26b-de1635919ee1","bank":"fmodstudio/mobile/brawler_8bit.bank","bankSha256":"a2e3588672116e89b1da8a27e3386940e91a435ac4d3df11c75cfc3b2f3acc38","sampleIndex":3,"sampleName":"8bit_gadget_2_fire_02","channels":2,"samples":85097,"volumeDb":-7.959000110626221,"pitchSemitones":-0.08699999749660492,"volumeRangeDb":2.499000072479248,"pitchRangePercent":6.947999954223633,"bindings":{"arcade_def_gadget2_trail_red":1,"arcade_def_gadget2_trail":1,"arcade_def_gadget2_drone_red":0,"arcade_def_gadget2_drone":0,"arcade_def_buddy_gadget2_trail":1}},
  Studio_8bit_hit:{"event":"3eafbb5d-1005-4595-a6b7-94fc56b21bda","bank":"fmodstudio/mobile/gameplay_common.bank","bankSha256":"89237d605f41f94e3b92227b0dd0b4501cb6b4792f81ed1466d8261de49866e6","sampleIndex":117,"sampleName":"brawler_hit_01","channels":1,"samples":10969,"volumeDb":-20.0,"pitchSemitones":-0.3529999852180481,"volumeRangeDb":6.020999908447266,"pitchRangePercent":14.038999557495117,"bindings":{"arcade_def_atk_hit_red":2,"arcade_def_oc_atk_hit_red":3,"arcade_def_oc_atk_hit":3,"arcade_def_gadget2_hit_red":2,"arcade_def_gadget2_hit":2,"arcade_def_atk_hit":2}},
  Studio_8bit_buddy_sp_reached:{"event":"5d2045ef-f13b-44e1-8e60-6b98b54e7ddb","bank":"fmodstudio/mobile/gameplay_common.bank","bankSha256":"89237d605f41f94e3b92227b0dd0b4501cb6b4792f81ed1466d8261de49866e6","sampleIndex":59,"sampleName":"brawl_item_appear_misc_01","channels":1,"samples":21733,"volumeDb":-3.0980000495910645,"pitchSemitones":0.0,"volumeRangeDb":null,"pitchRangePercent":null,"bindings":{"arcade_def_buddy_sp_reached_red":1,"arcade_def_buddy_sp_reached":1}},
};
const unit=value=>Number.isFinite(value)&&value>=0&&value<=1;
// The existing producer records these four source floats rounded to 4 places.
const sourceFloat=(value,expected)=>Number.isFinite(value)&&Math.abs(value-expected)<=0.000051;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

/** undefined: legacy sound; null: unresolved Studio; object: known source mix.
 * Explicit draws are for source controls. Playback uses the default reference
 * .5 and never labels it as the received/native random value.
 */
export function studioInstrumentMix(soundName,spec,{volumeDraw=.5,pitchDraw=.5}={}){
  const expected=sources[soundName]??additionalSources[soundName],source=spec?.studio;
  if(!expected&&!source)return undefined;
  if(!expected||!source||!unit(volumeDraw)||!unit(pitchDraw))return null;
  const expectedBank=expected.bank??bank,expectedBankSha256=expected.bankSha256??bankSha256;
  const extended=Object.hasOwn(additionalSources,soundName),presence=source.modulationPresence;
  // New sources must distinguish known absent PROP from missing evidence.
  // Old profiles remain valid; a supplied presence record must still agree.
  if((extended||presence!==undefined)&&
    (presence?.volume!==(expected.volumeRangeDb!==null)||presence?.pitch!==(expected.pitchRangePercent!==null)))return null;
  if(source.bank!==expectedBank||source.bankSha256!==expectedBankSha256||source.event!==expected.event||
    source.sampleIndex!==expected.sampleIndex||source.sampleName!==expected.sampleName||
    source.sampleRate!==48000||source.channels!==expected.channels||source.samples!==expected.samples||
    spec.files?.[0]?.sourceMember!==`${expectedBank}#fsb5:${expected.sampleIndex}`||
    !sourceFloat(source.instrumentVolumeDb,expected.volumeDb)||!sourceFloat(source.instrumentPitchSemitones,expected.pitchSemitones)||
    (expected.volumeRangeDb===null?source.volumeModulatorDb!==null:!sourceFloat(source.volumeModulatorDb,expected.volumeRangeDb))||
    (expected.pitchRangePercent===null?source.pitchModulator!==null:!sourceFloat(source.pitchModulator,expected.pitchRangePercent)))return null;
  const volumeDb=clamp(expected.volumeRangeDb===null?expected.volumeDb:expected.volumeDb+(volumeDraw-1)*expected.volumeRangeDb,-80,10);
  const pitchSemitones=clamp(expected.pitchRangePercent===null?expected.pitchSemitones:expected.pitchSemitones+(pitchDraw-.5)*expected.pitchRangePercent*.48,-48,48);
  return {soundName,event:expected.event,sampleIndex:expected.sampleIndex,volumeDb,pitchSemitones,
    gain:volumeDb<=-80?0:10**(volumeDb*.05),playbackRate:2**(pitchSemitones/12),
    volumeDraw:expected.volumeRangeDb===null?null:volumeDraw,pitchDraw:expected.pitchRangePercent===null?null:pitchDraw,
    ...(extended?{modulationPresence:{volume:presence.volume,pitch:presence.pitch}}:{}),
    nativeRngStateRecovered:false,eventMixRecovered:false};
}

export function studioCueMatchesSource(cue,mix){
  const expected=sources[mix?.soundName]??additionalSources[mix?.soundName];
  const effect=cue.effectName??cue.event?.sourceEffectName??cue.event?.effectName;
  if(expected?.bindings)return Object.hasOwn(expected.bindings,effect)&&cue.componentIndex===expected.bindings[effect];
  return !!expected&&cue.componentIndex===1&&expected.effects.includes(effect);
}
