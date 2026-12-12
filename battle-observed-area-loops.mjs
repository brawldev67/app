import {scaledAreaLoopSource} from './battle-area-loop-source.mjs';

import {AREA_SIZE_TRAITS,knownAreaSizeTraits} from './battle-area-size-traits.mjs';
const bindings = new Map([
  [17001365,{name:'TrickshotDudeBulletBouncerAreaEffect',logic:'TrickshotDudeBulletBouncerAreaEffect',
    source:'rico_def_gadget1_spawn_loop',ownerId:16000004,skinId:29000009,scale:100,timeMs:600000,follow:true,z:0}],
  [17001380,{name:'TrickshotDudeBulletBouncerAreaEffectBuddy',logic:'TrickshotDudeBulletBouncerAreaEffect',
    source:'rico_def_buddy_gadget1_spawn_loop',ownerId:16000004,skinId:29000009,scale:100,timeMs:600000,follow:true,z:0}],
  [17001392,{name:'AttractorProjectileMagnetAreaStatuses',logic:'AttractorProjectileMagnetAreaStatuses',
    source:'cosmo_def_ulti_area',ownerId:16000109,skinId:29001756,scale:120,timeMs:6000,follow:false,z:15}],
  [17001394,{name:'AttractorProjectileMagnetAreaStatusesOvercharged',logic:'AttractorProjectileMagnetAreaStatusesOvercharged',
    source:'cosmo_def_oc_ulti_area',ownerId:16000109,skinId:29001756,scale:120,timeMs:6000,follow:false,z:15}],
]);

// These four authored loops use the existing 888edc -> 851354 factory.
// No source aliases, missing owner traits or wire scale values are inferred.
export function observedAreaLoopBinding(scene,resource) {
  const id=resource?.visualResourceId??resource?.resourceId,binding=bindings.get(id);
  const skin=resource?.skinSourceFields,logic=resource?.logicSourceFields;
  if(!binding||scene?.defaultAppearance!==true||scene.assetVersion!=='70.820.1'||
      scene.nativeVersion!=null&&scene.nativeVersion!=='70.757'||
      resource.kind!=='areaEffect'||resource.nativeMetadata?.nativeVersion!=='70.757'||
      resource.sourceName!==binding.name||skin?.Name!==binding.name||skin.Logic!==binding.logic||
      logic?.Name!==binding.logic||resource.timeMs!==binding.timeMs||
      resource.sourceEffect!==''||resource.loopingEffect!==binding.source||
      resource.loopingEffectScale!==binding.scale||skin.LoopingEffect!==binding.source||
      skin.ScaleLoopingEffect!==String(binding.scale)||skin.Layer!=='GroundHigh')return null;
  return {...binding,resourceId:id};
}

export function observedAreaLoopSource(scene,frame,object,resource,profile,current,context=frame.projectileContext) {
  const binding=observedAreaLoopBinding(scene,resource);
  const fail=reason=>{throw Error('observed-area-loop-'+reason);};
  if(!binding||frame?.complete!==true||frame.preview===true||frame.generation!==scene.generation||
      !Number.isInteger(frame.tick)||!Number.isFinite(frame.timeMs)||frame.timeMs<0||
      object?.kind!=='areaEffect'||object.bodyComplete===false||!Number.isInteger(object.objectId)||
      !Number.isInteger(object.playerIndex)||object.playerIndex<0||
      object.resourceId!==resource.resourceId||object.fxState?.wire?.field_bc!==0||
      object.fxState.wire.field_c0!==0)fail('input-unavailable');
  const owners=(scene.roster??[]).filter(row=>row.playerIndex===object.playerIndex);
  if(owners.length!==1||owners[0].brawlerId!==binding.ownerId||owners[0].skinId!==binding.skinId)
    fail('default-owner-unavailable');
  const actor=(frame.objects??[]).filter(row=>row.kind==='character'&&row.playerIndex===object.playerIndex&&
    row.renderState?.characterType===0);
  if(actor.length>1)fail('owner-traits-unavailable');
  if(actor.length){
    const traits=actor[0].renderState.baseTraits;
    if(actor[0].resourceId!==binding.ownerId||actor[0].bodyComplete===false||
        (Object.hasOwn(actor[0],'skinOverride')?actor[0].skinOverride?.id:actor[0].skinId)!==binding.skinId||
        actor[0].heroForm||actor[0].shadowClone||
        // 887bd4 reads the owner's traits through player+70 without checking its health (deploy 125).
        !Number.isInteger(actor[0].health)||
        !knownAreaSizeTraits(traits))
      fail('owner-traits-unavailable');
  }
  const override=context?.playerTeamOverrides?.[object.playerIndex];
  if(context?.teamPolicy!=='native-non-br'||!Number.isInteger(context.viewTeam)||
      !Number.isInteger(object.teamIndex)||!Number.isInteger(override))fail('team-unavailable');
  const blue=(override===-1?object.teamIndex:override)===context.viewTeam;
  if(current){
    const previous=current.observations?.at(-1),source=current.observedAreaLoopSource;
    if(!previous||frame.tick!==previous.tick+1||frame.timeMs<previous.timeMs||
        current.objectId!==object.objectId||current.resourceId!==object.resourceId||
        source?.resourceId!==binding.resourceId||source.ownerPlayerIndex!==object.playerIndex||
        current.blue!==blue)fail('continuity-unavailable');
  }
  const effectName=blue?binding.source:binding.source+'_red',definition=profile.effects[effectName];
  if(!definition||definition.Loop!==false||definition['Follow Parent']!==binding.follow||
      definition['Follow Parent Angle']!==false||definition['Angle To Spawn Offset']!==false||
      definition['Effect Space']!==0||definition['Effect Z']!==binding.z||definition['Use Forced Z']!==false)
    fail('definition-unavailable');
  const selected=scaledAreaLoopSource(scene,frame,object,resource,profile,current,binding.ownerId,
    {...AREA_SIZE_TRAITS,areaLogicName:binding.logic},'observed-area',context);
  if(selected.effectName!==effectName)fail('definition-unavailable');
  return {...selected,observedSource:{resourceId:binding.resourceId,ownerId:binding.ownerId,
    ownerSkinId:binding.skinId,ownerPlayerIndex:object.playerIndex,originalPhaseRecovered:false}};
}

