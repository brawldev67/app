// These initial projectile skins only place a separately received area effect.
// Resolve the skin after the owner's default appearance has been selected.
const areaOnlyProjectiles = new Map([
  [6000759, 'SpeedyRewindArea'],
  [6001693, 'MorningstarUltiArea1'],
  [6001694, 'MorningstarUltiArea2'],
  [6001695, 'MorningstarUltiArea3'],
  [6001696, 'MorningstarUltiArea1Overcharged'],
  [6001697, 'MorningstarUltiArea2Overcharged'],
  [6001698, 'MorningstarUltiArea3Overcharged'],
  [6001781, 'FuryWarning'],
]);
const projectileBodyFields = ['BlueExportName', 'RedExportName', 'OwnExportName', 'NeutralExportName',
  'BlueSCW', 'RedSCW', 'ShadowExportName', 'BlueGroundGlowExportName', 'RedGroundGlowExportName'];

const projectilesWithoutBody = new Map([
  [6001782, 'FuryProjectileCrit'], [6001822, 'BulletstormUltiProjectile'],
  [6001823, 'BulletstormUltiOverchargedProjectile'], [6001875, 'ShadowdemonUltiProjectile'],
  [6002141, 'AttractorCarrierProjectile']
]);

function hasEmptyProjectileArtwork(resource) {
  return Boolean(resource?.skinSourceFields) && !resource.nativeMetadata?.branches?.projectileGroundGlow &&
    !projectileBodyFields.some(field => resource.skinSourceFields[field]);
}

// 862e2c..8635f0 reaches cleanup on both teams without a body, shadow or glow.
// The carrier's three Cosmo orbiters are independent projectile resources.
export function hasSourceEmptyProjectileBody(resource) {
  const name = projectilesWithoutBody.get(resource?.visualResourceId ?? resource?.resourceId);
  return Boolean(name && resource.kind === 'projectile' && resource.assetVersion === '70.820.1' &&
    resource.sourceName === name && resource.logicSourceFields?.Name === name &&
    resource.skinSourceFields?.LogicProjectile === name && resource.nativeLocal?.isBeam === false &&
    hasEmptyProjectileArtwork(resource));
}

export function projectileSpawnAreaWithoutBody(resource) {
  const area = areaOnlyProjectiles.get(resource?.visualResourceId ?? resource?.resourceId);
  if (!area || resource.logicSourceFields?.SpawnAreaEffectObject !== area || !hasEmptyProjectileArtwork(resource)) return null;
  return area;
}

// Current 850c90/fdad60 team predicate and862e2c ProjectileData selection.
// Deliberately requires the caller to supply the audited spectator context.
export function selectNativeProjectileSprite(object, resources, context) {
  if (object?.kind !== 'projectile') return {supported:false,reason:'not-projectile'};
  if (context?.teamPolicy !== 'native-non-br' || !Number.isInteger(context.viewTeam)
      || !Number.isInteger(context.playerTeamOverride) || !Number.isInteger(object.teamIndex)) return {supported:false,reason:'native-team-context-unavailable'};
  const data=resources?.[object.resourceId];
  if (data?.id !== object.resourceId || data.classId !== 1 || data.sourceTable !== 'csv_logic/projectiles_skin.csv') return {supported:false,reason:'exact-projectile-resource-unavailable'};
  const effectiveTeam=context.playerTeamOverride!==-1?context.playerTeamOverride:object.teamIndex;
  const blue=effectiveTeam===context.viewTeam,prefix=blue?'Blue':'Red',scw=data.skin[`${prefix}SCW`];
  if(scw && data.modelOnly && !data.skin[`${prefix}ExportName`]) {
    return {supported:true,resourceId:object.resourceId,blue,effectiveTeam,scw,spriteKey:null,modelOnly:true};
  }
  if(scw&&data.directProjectileClip!==true)return {supported:false,reason:'scw-projectile-needs-model-binding',scw,blue,effectiveTeam};
  const file=data.skin.FileName,exportName=data.skin[`${prefix}ExportName`];
  if(!file||!exportName)return {supported:false,reason:'native-direct-sc-reference-empty',blue,effectiveTeam};
  return {supported:true,resourceId:object.resourceId,file,exportName,spriteKey:`${file}#${exportName}`,blue,effectiveTeam,
    ...(scw?{scw}:{}),nativePlacementVerified:false,originalPhaseRecovered:false};
}
