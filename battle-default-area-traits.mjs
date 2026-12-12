import {initialAreaOwnerBonus} from './battle-area-loop-source.mjs';
import {AREA_SIZE_TRAITS,knownAreaSizeTraits} from './battle-area-size-traits.mjs';

const bindings=new Map([
  [17000596,{name:'ChesterOverchargedUltiExplosion',logic:'ChesterOverchargedUltiExplosion',source:'chester_def_oc_ulti_explode',
    ownerId:16000063,skinId:29000595,timeMs:700}],
  [17000597,{name:'ChesterOverchargedUltiDamageArea',logic:'ChesterOverchargedUltiDamageArea',source:'chester_def_oc_ulti_damagearea',
    ownerId:16000063,skinId:29000595,timeMs:4000}],
  [17001280,{name:'AssaultShotgunGadgetBombExplosion',logic:'AssaultShotgunGadgetBombExplosion',source:'explosion_tnt_dude_ulti',
    ownerId:16000050,skinId:29000289,timeMs:700}],
]);

// Keep the original birth gate and the reconstructed player+70 writer.
// Trait lookup changes only the initial controller's scale; it selects no skill
// or native animation phase, and never invents a removed area object.
export function defaultInitialAreaOwnerBonus(scene,frame,object,resource,observation,{atBirth=false}={}) {
  const binding=bindings.get(resource?.visualResourceId??resource?.resourceId);
  if(!binding)return genericInitialAreaOwnerBonus(scene,frame,object,resource,observation,atBirth);
  if(!atBirth||scene?.defaultAppearance!==true||
      scene.assetVersion!==AREA_SIZE_TRAITS.assetVersion||scene.nativeVersion!==AREA_SIZE_TRAITS.nativeVersion||
      scene.observerContext?.ownPlayerIndex!==-1||frame?.complete!==true||frame.preview===true||
      frame.generation!==scene.generation||!Number.isInteger(frame.tick)||!Number.isFinite(frame.timeMs)||
      observation?.tick!==frame.tick||!Array.isArray(frame.objects)||typeof observation?.owners?.get!=='function'||
      resource.kind!=='areaEffect'||
      resource.nativeMetadata?.nativeVersion!==AREA_SIZE_TRAITS.nativeVersion||
      resource.sourceName!==binding.name||resource.skinSourceFields?.Name!==binding.name||
      resource.skinSourceFields.Logic!==binding.logic||resource.logicSourceFields?.Name!==binding.logic||
      resource.sourceEffect!==binding.source||resource.skinSourceFields.Effect!==binding.source||
      resource.timeMs!==binding.timeMs||resource.loopingEffect!==''||resource.allowEffectInterrupt!==false||
      object?.kind!=='areaEffect'||object.resourceId!==resource.resourceId||object.bodyComplete===false||
      !Number.isInteger(object.objectId)||!Number.isInteger(object.playerIndex)||object.playerIndex<0||
      object.fxState?.wire?.field_b0!==0)return;
  const category=object.fxState.wire.encodedField_cc;
  if(!Number.isInteger(category)||category<0||category>31)return;
  const owner=observation.owners.get(object.playerIndex);
  const players=(scene.roster??[]).filter(row=>row.playerIndex===object.playerIndex);
  if(players.length!==1||players[0].brawlerId!==binding.ownerId||players[0].skinId!==binding.skinId||
      !owner||!frame.objects.includes(owner)||owner.resourceId!==binding.ownerId||
      (Object.hasOwn(owner,'skinOverride')?owner.skinOverride?.id:owner.skinId)!==binding.skinId||
      owner.heroForm||owner.shadowClone||
      owner.renderState?.characterType!==0||owner.bodyComplete===false||
      !Number.isInteger(owner.health)||owner.health<=0||!Number.isInteger(object.teamIndex)||
      owner.teamIndex!==object.teamIndex||
      frame.objects.filter(row=>row.kind==='areaEffect'&&row.objectId===object.objectId).length!==1||
      !knownAreaSizeTraits(owner.renderState.baseTraits))return;
  return initialAreaOwnerBonus(scene,frame,object,{...AREA_SIZE_TRAITS,areaLogicName:binding.logic,ownerId:binding.ownerId,category});
}

// 887bd4/8889b4 do not filter by area: every player-owned area takes the bonus of
// the hero at player+70 once. The owner and skin come from the roster, and the
// kind-181 Logic filter uses the area's own Logic row (Mr.P's overcharged
// explosions; the bound rows above keep their stricter checks).
function genericInitialAreaOwnerBonus(scene,frame,object,resource,observation,atBirth) {
  const logic=resource?.logicSourceFields?.Name;
  if(!atBirth||scene?.defaultAppearance!==true||
      scene.assetVersion!==AREA_SIZE_TRAITS.assetVersion||scene.nativeVersion!==AREA_SIZE_TRAITS.nativeVersion||
      scene.observerContext?.ownPlayerIndex!==-1||frame?.complete!==true||frame.preview===true||
      frame.generation!==scene.generation||!Number.isInteger(frame.tick)||!Number.isFinite(frame.timeMs)||
      observation?.tick!==frame.tick||!Array.isArray(frame.objects)||typeof observation?.owners?.get!=='function'||
      resource.kind!=='areaEffect'||resource.nativeMetadata?.nativeVersion!==AREA_SIZE_TRAITS.nativeVersion||
      typeof logic!=='string'||!logic||resource.skinSourceFields?.Logic!==logic||
      object?.kind!=='areaEffect'||object.resourceId!==resource.resourceId||object.bodyComplete===false||
      !Number.isInteger(object.objectId)||!Number.isInteger(object.playerIndex)||object.playerIndex<0||
      object.fxState?.wire?.field_b0!==0)return;
  const category=object.fxState.wire.encodedField_cc;
  if(!Number.isInteger(category)||category<0||category>31)return;
  const owner=observation.owners.get(object.playerIndex);
  const players=(scene.roster??[]).filter(row=>row.playerIndex===object.playerIndex);
  if(players.length!==1||!Number.isInteger(players[0].brawlerId)||!Number.isInteger(players[0].skinId)||
      !owner||!frame.objects.includes(owner)||owner.resourceId!==players[0].brawlerId||
      (Object.hasOwn(owner,'skinOverride')?owner.skinOverride?.id:owner.skinId)!==players[0].skinId||
      owner.heroForm||owner.shadowClone||
      owner.renderState?.characterType!==0||owner.bodyComplete===false||
      !Number.isInteger(owner.health)||owner.health<=0||!Number.isInteger(object.teamIndex)||
      owner.teamIndex!==object.teamIndex||
      frame.objects.filter(row=>row.kind==='areaEffect'&&row.objectId===object.objectId).length!==1||
      !knownAreaSizeTraits(owner.renderState.baseTraits))return;
  return initialAreaOwnerBonus(scene,frame,object,{...AREA_SIZE_TRAITS,areaLogicName:logic,ownerId:players[0].brawlerId,category});
}
