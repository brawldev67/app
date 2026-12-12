// Native 70.757 f79fcc -> 87fb08, assets 70.820.1.
// Both Morningstar weapon candidates share this primary FX. This resolves the
// display source only; it does not replace the decoder's unknown current skill.
const OWNER=Object.freeze({brawlerId:16000091,skinId:29001094,attackStartEffectOffset:35,confName:'MorningstarDefault'});
const SKILLS=Object.freeze({
  20000299:{skin:'MorningstarWeaponDefault',equip:1,behavior:0,name:'buzzlight_def_atk_muzzle'},
  20000300:{skin:'MorningstarWeaponRecallDefault',equip:1,behavior:13,name:'buzzlight_def_atk_muzzle'},
  20000301:{skin:'MorningstarUltiDefault',equip:2,behavior:0,name:'lumi_def_ulti'},
});

export function lumiAttackOwner(object,sources){
  return sources?.assetVersion==='70.820.1'&&sources.nativeVersion==='70.757'&&
    object?.kind==='character'&&object.resourceId===OWNER.brawlerId&&
    object.skinOverride?.id===OWNER.skinId&&object.renderState?.characterType===0&&
    !object.heroForm&&!object.shadowClone?OWNER:null;
}

export function lumiPrimarySource(skillId,sources){
  if(skillId===null)return '';
  const expected=SKILLS[skillId],source=sources?.skillDataById?.[skillId];
  if(!expected||!source||source.defaultSkin!==expected.skin||source.equipType!==expected.equip||
      source.behaviorType!==expected.behavior||source.castingTime!==0||
      source.attackAnimationSpeed!==100||source.overchargedVersionId!==null)
    throw Error('lumi-skill-default-skin-unverified');
  return expected.name;
}

