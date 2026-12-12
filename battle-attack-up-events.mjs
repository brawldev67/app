const STATUS=426,RESOURCE=16000106;
function recordedEntries(sidecar,object,tick){
  const actor=sidecar?.actors?.[object.objectId];
  if(actor?.resourceId!==object.resourceId||actor.skinId!==object.skinOverride?.id||tick<actor.firstTick||tick>actor.lastTick)return null;
  let low=0,high=actor.changes.length-1,found=-1;
  while(low<=high){const mid=(low+high)>>>1;if(actor.changes[mid].tick<=tick){found=mid;low=mid+1;}else high=mid-1;}
  return found<0?null:actor.changes[found].entries;
}
export function buildObservedAttackUpEvents(timeline,manifest,profile,{modelManifest,viewTeamIndex,sidecar}={}){
  const frames=timeline?.frames,binding=profile.statusBinding;
  if(manifest.assetVersion!=='70.820.1'||manifest.nativeVersion!=='70.757'||modelManifest?.assetVersion!==manifest.assetVersion||
      timeline?.nativeVersion!==undefined&&timeline.nativeVersion!==manifest.nativeVersion||!Array.isArray(frames)||!Array.isArray(timeline.roster)||!frames.length||
      binding?.index!==STATUS||binding.resourceId!==RESOURCE||binding.sourceEffect!=='bolt_def_atk'||binding.removeType!=='remove')return {status:'source-contract-unavailable',events:[]};
  const decoded=timeline.source?.sourceFiles?.find(row=>row.role==='decoded')?.sha256;
  const fallbackBound=Boolean(sidecar&&decoded===sidecar.decodedSourceSha256&&timeline.source?.recordingSha256===sidecar.recordingBinding.sourceSha256);
  const observerTeam=timeline.observerContext?.loadingOwnPlayerTeam,team=Number.isInteger(viewTeamIndex)&&viewTeamIndex>=0?viewTeamIndex:Number.isInteger(observerTeam)&&observerTeam>=0?observerTeam:null;
  const roster=new Map(timeline.roster.map(row=>[row.playerIndex,row])),active=new Map(),previous=new Map(),events=[];
  const counts={activeObservations:0,directEntryObservations:0,sidecarObservations:0,unknownEntryObservations:0};
  const close=(event,frame,reason)=>{event.stopTick=frame.tick;event.stopEmittingTimeMs=frame.timeMs;event.removalTimeMs=frame.timeMs;event.parentRelease={visibleAfterRelease:false};event.stopReason=reason;};
  for(const frame of frames){
    if(frame.complete===false)continue;const seen=new Set(),knownOwners=new Set();
    for(const object of frame.objects??[]){
      if(object.kind!=='character'||object.resourceId!==RESOURCE||object.renderState?.characterType!==0)continue;
      const player=roster.get(object.playerIndex),skin=object.skinOverride?.id??player?.skinId,model=modelManifest.models?.[skin];
      if(!player||!model||player.brawlerId!==RESOURCE||player.skinId!==skin||model.brawlerId!==RESOURCE||model.skinId!==skin||!Number.isSafeInteger(object.objectId))continue;
      let entries,source;
      if(Array.isArray(object.statusEffectEntries)){entries=object.statusEffectEntries;source='normalized-statusEffectEntries';counts.directEntryObservations++;}
      else if(object.statusEffectEntries!==undefined){counts.unknownEntryObservations++;continue;}
      else if(Array.isArray(object.raw?.components)){entries=object.raw.components;source='raw-status-components';counts.directEntryObservations++;}
      else if(object.raw?.componentCount===0){entries=[];source='raw-known-empty-status';counts.directEntryObservations++;}
      else if(fallbackBound){entries=recordedEntries(sidecar,object,frame.tick);source='original-decoded-Ball-sidecar';if(entries)counts.sidecarObservations++;}
      if(!Array.isArray(entries)){counts.unknownEntryObservations++;continue;}
      knownOwners.add(object.objectId);const identity=`${object.resourceId}:${skin}`,old=previous.get(object.objectId),keys=new Set();
      if(object.health>0&&['x','y','z'].every(key=>Number.isInteger(object.position?.[key])))for(const entry of entries){
        if(entry.statusEffectIndex!==STATUS||entry.flag_10!==true||!Number.isSafeInteger(entry.field_00)||entry.field_00<0)continue;
        const key=`${object.objectId}:${entry.field_00}`;if(keys.has(key))continue;keys.add(key);seen.add(key);counts.activeObservations++;
        let event=active.get(key);
        if(event&&event.identity!==identity){close(event,frame,'identity-changed');active.delete(key);event=null;}
        if(!event){const knownTeam=team!==null&&Number.isInteger(object.teamIndex)&&object.teamIndex>=0,blue=knownTeam?object.teamIndex===team:true;
          event={eventId:`status426:${key}:${frame.tick}`,eventKind:'character-status-effect',objectId:object.objectId,resourceId:RESOURCE,identity,
            statusEffectIndex:STATUS,statusEntryId:entry.field_00,sourceRole:'observed-active-status426',effectName:blue?'bolt_def_atk':'bolt_def_atk_red',blue,
            firstTick:frame.tick,startTimeMs:frame.timeMs,initialUpdateChunksMs:[],initialCatchupMs:0,nativeInitialAngleDegrees:0,initialParentScale:1,initialParentAlpha:1,
            defaultExtraScale:1,bonusScale:1,forceFollowParent:false,effectiveLoop:false,sourceSkinScaleApplied:false,observations:[],removalTimeMs:null,stopEmittingTimeMs:null,
            recordingEndTimeMs:frames.at(-1).timeMs,observedActivationEdge:old?.identity===identity&&old.tick===frame.tick-1&&!old.keys.has(key),
            provenance:{activeState:'explicit statusEffectIndex426 and flag_10=true',inputSource:source,sourceName:'RockWeaponDamageBoost',sourceEffect:'bolt_def_atk',
              sourceRemoveType:'remove',effectLoopFromSource:false,teamColorSource:knownTeam?'observed-view-team':'default-source-color-reference',
              originalEntryFxClockRecovered:false,originalRandomSeedRecovered:false,initialAngleAndScale:'explicit existing0deg/scale1 reference'}};
          active.set(key,event);events.push(event);}
        event.observations.push({tick:frame.tick,timeMs:frame.timeMs,position:{...object.position}});
      }
      previous.set(object.objectId,{identity,tick:frame.tick,keys});
    }
    for(const [key,event]of active)if(!seen.has(key)){close(event,frame,knownOwners.has(event.objectId)?'entry-disabled-or-removed':'owner-or-state-unavailable');active.delete(key);}
  }
  return {status:'observed-status426-intervals',events,counts,viewTeamIndex:team,fallbackSidecarBound:fallbackBound,directInputsRecordingGate:false};
}
