// 70.820.1 GhostDefault SkinConf and the 70.757 primary selector at 87ffb0.
const owner=Object.freeze({brawlerId:16000086,skinId:29001023,uniqueProperty:33,confName:'GhostDefault',attackStartEffectOffset:50});
const weaponId=20000274,superId=20000275;

export function shadeAttackOwner(id,sources) {
  return id===owner.brawlerId && sources.assetVersion==='70.820.1' && sources.nativeVersion==='70.757' ? owner : null;
}

export function shadePrimarySource(skillId,skills,renderState,overcharged) {
  if (skillId===null) return overcharged?'shade_def_oc_atk':'shade_def_atk';
  if (skillId===superId) return '';
  if (skillId!==weaponId) throw Error('shade-primary-skill-unverified');
  // fa2cb4(actor, 0) returns the first skill with Attack behavior. The default
  // GhostWeapon is in slot zero and has no alternate SkillData when overcharged.
  const weapon=skills[0];
  const ids=weapon?.skillDataCandidates??[weapon?.skillDataId];
  if (!ids.length || !ids.every(id=>id===weaponId) || typeof weapon.flag_24!=='boolean')
    throw Error('shade-primary-weapon-state-unavailable');
  const traits=renderState.baseTraits;
  if (overcharged && !Array.isArray(traits?.indices)) throw Error('shade-overcharge-traits-unavailable');
  // Trait row 1270 is the sole MeleeDeadCenterBoostOvercharged (enum 401);
  // this row is not OverchargeActive-only, so both trait-list flag20 states match.
  if (overcharged && traits.indices.includes(1270)) return weapon.flag_24?'shade_def_oc_gadget1':'shade_def_oc_atk';
  return weapon.flag_24?'shade_def_gadget1':'shade_def_atk';
}
