// Current three source skins with an explicitly empty DeployAnim field.
// A missing layer5 is not a request to fabricate a clip or restart Idle1.
const pairs=new Map([[29000848,16000019],[29000026,16000004],[29000227,16000011]]);
export function nativeRecordedEmptyDeployInputs(x,sourceBinding){
  const unsupported=reason=>({supported:false,reason});
  if(!pairs.has(x?.skinId)||pairs.get(x.skinId)!==x.resourceId)return unsupported('outside-empty-deploy-source');
  if(sourceBinding?.skinId!==x.skinId||sourceBinding.resourceId!==x.resourceId||sourceBinding.DeployAnim!==''||sourceBinding.sourceSkillsOverride!==''||
      sourceBinding.deployLayerAvailable!==false||sourceBinding.nativeDefaultId!==1||!Array.isArray(sourceBinding.skillSlots))return unsupported('empty-deploy-source-not-bound');
  if(x.actorState!==4||!Number.isInteger(x.health)||x.health<=0||x.flag240!==false||x.flag241!==false||x.flag2df!==false||x.characterOvercharged!==false||
      x.field394!==0||x.hasField424!==false||x.field424!==0||!Array.isArray(x.skills)||x.skills.length!==sourceBinding.skillSlots.length)
    return unsupported('outside-recorded-empty-deploy-state');
  for(const[index,skill]of x.skills.entries()){
    if(sourceBinding.skillSlots[index]===null){if(skill!==null)return unsupported('empty-deploy-skill-layout-differs');continue;}
    if(skill?.skillDataId!==sourceBinding.skillSlots[index]||skill.field_10!==0||skill.flag_21!==false||typeof skill.flag_22!=='boolean'||typeof skill.flag_26!=='boolean')
      return unsupported('active-or-unknown-empty-deploy-skill');
  }
  return {supported:true,nativeMainId:5,renderAttackFlag:false,elapsedMs:0,durationMs:0,speedOverride:0,nextWalkModel1e1:true,missingMainLayer:true};
}

export function nativeMissingDeployTransition(layers,{oldId,newId,elapsedMs,durationMs,speedOverride,deployLayerAvailable}){
  if(![[1,5],[5,1]].some(pair=>pair[0]===oldId&&pair[1]===newId)||elapsedMs!==0||durationMs!==0||speedOverride!==0||deployLayerAvailable!==false||layers?.[5]!==undefined||
      ![1,2,8,16].every(id=>layers?.[id]&&typeof layers[id]==='object'))throw Error('Only source-missing Deploy1<->5 transition is verified');
  return Object.fromEntries(Object.entries(layers).map(([id,state])=>[id,{...state}]));
}

// Current APK source rows and their already-pinned Idle bindings.
const emptyDeploySources={"29000848":{"resourceId":16000019,"skinId":29000848,"confName":"ArtilleryDudeSmuggler_orange","DeployAnim":"","IdleAnim":"ArtilleryDudeSmugglerIdle","nativeDefaultId":1,"defaultSource":"sc3d/penny_smuggler_idle.glb","defaultSourceSha256":"777b49403af3d900eae1a0d673c969215d3b77195875d5fee026e143a4fdf688","deployLayerAvailable":false,"sourceSkillsOverride":"","skillSlots":[20000047,20000048]},"29000026":{"resourceId":16000004,"skinId":29000026,"confName":"TrickshotGold","DeployAnim":"","IdleAnim":"RicoGoldIdle","nativeDefaultId":1,"defaultSource":"sc3d/rico_gold_idle.glb","defaultSourceSha256":"5eaa66ad83e8ffd24d1623193eb2e60765f9be11d3d03514a8bd005be01ff71e","deployLayerAvailable":false,"sourceSkillsOverride":"","skillSlots":[20000008,20000009,null,20000673]},"29000227":{"resourceId":16000011,"skinId":29000227,"confName":"UndertakerHatGold","DeployAnim":"","IdleAnim":"UndertakerIdle","nativeDefaultId":1,"defaultSource":"sc3d/mortis_idle.glb","defaultSourceSha256":"cffa8dbaf285c9b48d9eafdac3f073d23f35f37ed809cc7dc30bb17afbbd9bb4","deployLayerAvailable":false,"sourceSkillsOverride":"","skillSlots":[20000023,20000024,null,20000489]}};
for(const row of Object.values(emptyDeploySources)){Object.freeze(row.skillSlots);Object.freeze(row);}Object.freeze(emptyDeploySources);
export function recordedEmptyDeploySource(profile,skinId){
  const source=emptyDeploySources[skinId];
  if(!source||profile?.librarySha256!=="341f52e5b6b3ef7647a527477c56403e356469bbb167c9198355c92a740affaf"||profile.assetVersion!=="70.820.1"||!Array.isArray(profile.clips))return null;
  const idle=profile.clips.find(row=>row.skinId===skinId&&row.nativeId===1);
  if(!idle||idle.resourceId!==source.resourceId||idle.actualConfName!==source.confName||idle.source!==source.defaultSource||idle.sourceSha256!==source.defaultSourceSha256||profile.clips.some(row=>row.skinId===skinId&&row.nativeId===5))return null;
  return source;
}
