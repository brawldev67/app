const areaId=17001269, heroId=16000105, skinId=29001599;
const source='stella_def_gadget1_loop', enemySource='stella_def_gadget1_loop_red';

export function isDefaultStellaArea(scene,resource){
  return scene.defaultAppearance===true&&scene.assetVersion==='70.820.1'&&
    (resource?.visualResourceId??resource?.resourceId)===areaId&&
    resource.sourceName==='MagicalGirlFlyArea'&&resource.loopingEffect===source;
}

// 888f3c queries the owner's Hero traits and the area's scale override.
// The default CSV has one ScaleLoopingEffect value; its two endpoints are 100.
export function stellaAreaLoopSource(scene,frame,object,resource,profile,current){
  const owner=scene.roster.find(row=>row.playerIndex===object.playerIndex);
  const heroes=frame.objects.filter(row=>row.kind==='character'&&row.resourceId===heroId&&
    row.playerIndex===object.playerIndex&&row.renderState?.characterType===0);
  const traits=heroes.length===1?heroes[0].renderState.baseTraits:null;
  const context=frame.projectileContext,override=context?.playerTeamOverrides?.[object.playerIndex];
  const state=object.fxState;
  if(owner?.brawlerId!==heroId||owner.skinId!==skinId||scene.observerContext?.ownPlayerIndex!==-1||
      (!current&&(context?.teamPolicy!=='native-non-br'||!Number.isInteger(context.viewTeam)||
        !Number.isInteger(object.teamIndex)||!Number.isInteger(override)))||
      ![object.position?.x,object.position?.y,object.position?.z].every(Number.isInteger)||
      resource.loopingEffectScale!==100||resource.skinSourceFields?.ScaleLoopingEffect!=='100'||
      state?.wire?.field_bc!==0||state.wire.field_c0!==0||
      traits?.present!==false||traits.flag_20!==false||!Array.isArray(traits.indices)||traits.indices.length!==0)
    throw Error('stella-area-loop-owner-team-or-scale-unavailable');
  const blue=current?current.blue:(override===-1?object.teamIndex:override)===context.viewTeam;
  const effectName=blue?source:profile.effects[source]?.['Enemy Version']?.name;
  const definition=profile.effects[effectName];
  if((!blue&&effectName!==enemySource)||definition?.['Follow Parent']!==false||definition.Loop!==false)
    throw Error('stella-area-loop-definition-unavailable');
  return {blue,effectName};
}

export function isStellaAreaLoopEvent(event){
  return event.eventKind==='area-loop'&&event.visualResourceId===areaId&&
    event.effectName===(event.blue?source:enemySource)&&event.effectiveLoop===true&&
    event.forceFollowParent===false&&event.bonusScale===1&&event.initialCatchupMs===0;
}
