import {observedHyperchargeStyle} from './battle-hypercharge-state.mjs';
// Observed active intervals only. No readiness, damage or HP increase is used
// as a substitute for the transmitted overcharge-active flag346.
export function buildObservedHyperchargeEvents(timeline,manifest,{viewTeamIndex,modelManifest,styleSidecar}={}){
  const frames=timeline?.frames;
  if(manifest.assetVersion!=='70.820.1'||manifest.nativeVersion!=='70.757'||modelManifest?.assetVersion!==manifest.assetVersion||
      timeline?.nativeVersion!==undefined&&timeline.nativeVersion!==manifest.nativeVersion||!Array.isArray(frames)||!Array.isArray(timeline.roster)||!frames.length)
    return {status:'source-contract-unavailable',events:[],observations:0};
  const observerTeam=timeline.observerContext?.loadingOwnPlayerTeam;
  const team=Number.isInteger(viewTeamIndex)&&viewTeamIndex>=0?viewTeamIndex:Number.isInteger(observerTeam)&&observerTeam>=0?observerTeam:null;
  const teamSource=Number.isInteger(viewTeamIndex)&&viewTeamIndex>=0?'renderer-view-team':team!==null?'timeline-observer-team':'default-source-color-reference';
  const roster=new Map(timeline.roster.map(row=>[row.playerIndex,row])),active=new Map(),previous=new Map(),events=[];let observations=0,unknownStyleObservations=0;
  const close=(event,frame,reason)=>{event.stopEmittingTimeMs=frame.timeMs;event.stopTick=frame.tick;event.stopReason=reason;
    if(reason!=='flag-cleared'){event.removalTimeMs=frame.timeMs;event.parentRelease={visibleAfterRelease:false};}};
  for(const frame of frames){
    if(frame.complete===false)continue;const present=new Set();
    for(const object of frame.objects??[]){
      const player=roster.get(object.playerIndex),skinId=object.skinOverride?.id??player?.skinId,model=modelManifest.models?.[skinId];
      if(object.kind!=='character'||object.renderState?.characterType!==0||!player||!model||!Number.isSafeInteger(object.objectId)||
          !Number.isSafeInteger(object.resourceId)||!Number.isSafeInteger(skinId)||player.brawlerId!==object.resourceId||player.skinId!==skinId||model.brawlerId!==object.resourceId||model.skinId!==skinId)continue;
      present.add(object.objectId);const identity=`${object.resourceId}:${skinId}`,old=previous.get(object.objectId),flag=object.renderState.flag_346;
      let event=active.get(object.objectId);
      if(event&&event.identity!==identity){close(event,frame,'identity-changed');active.delete(object.objectId);event=null;}
      const style=observedHyperchargeStyle(object,frame.tick,styleSidecar);
      const activeInput=flag===true&&object.health>0&&['x','y','z'].every(key=>Number.isInteger(object.position?.[key]));
      if(activeInput&&!event&&!style.known)unknownStyleObservations++;
      const eligible=activeInput&&(Boolean(event)||style.known);
      if(eligible){
        observations++;
        if(!event){const knownTeam=team!==null&&Number.isInteger(object.teamIndex)&&object.teamIndex>=0,blue=knownTeam?object.teamIndex===team:true;
          const sourceEffect=style.buffy?'overchargebuddyactive':'overchargeactive';event={eventId:`overcharge-active:${object.objectId}:${frame.tick}`,eventKind:'character-status-active',
          referenceStateField:'flag_346',objectId:object.objectId,resourceId:object.resourceId,identity,sourceRole:'observed-overcharge-active',
          effectName:sourceEffect+(blue?'':'_red'),blue,buffy:style.buffy,styleSource:style.source,nativeStyleField:'flag_468',
          teamColorSource:knownTeam?teamSource:'default-source-color-reference',firstTick:frame.tick,startTimeMs:frame.timeMs,
          initialUpdateChunksMs:[],initialCatchupMs:0,nativeInitialAngleDegrees:0,initialParentScale:1,initialParentAlpha:1,defaultExtraScale:1,bonusScale:1,
          forceFollowParent:false,effectiveLoop:true,sourceSkinScaleApplied:false,observations:[],removalTimeMs:null,stopEmittingTimeMs:null,
          recordingEndTimeMs:frames.at(-1).timeMs,observedActivationEdge:old?.identity===identity&&old.flag===false&&old.tick===frame.tick-1,
          provenance:{activeState:'transmitted flag346=true with observed alive Hero',clock:'first observed active-state reference',originalActivationClockRecovered:false,
            originalRandomSeedRecovered:false,parentScale:'explicit existing1 reference',stop:'stop future emission on flag clear; source particles drain',
            style:'8772a0 -> f40318: transmitted flag468 selects normal/Buffy; no equipment inference',
            loop:'851354 -> virtual48(true): native active-effect loop override, including authored Buffy Loop=false',
            palette:'source Enemy Version via native851354; authored Buffy red is purple/pink, not ordinary orange HC'}};
          active.set(object.objectId,event);events.push(event);}
        event.observations.push({tick:frame.tick,timeMs:frame.timeMs,position:{...object.position}});
      }else if(event){close(event,frame,flag===false&&object.health>0?'flag-cleared':object.health<=0?'owner-dead':'state-unavailable');active.delete(object.objectId);}
      previous.set(object.objectId,{identity,flag,tick:frame.tick});
    }
    for(const [id,event]of active)if(!present.has(id)){close(event,frame,'owner-removed');active.delete(id);}
  }
  return {status:'observed-overcharge-active-intervals',events,observations,unknownStyleObservations,viewTeamIndex:team,teamSource};
}
