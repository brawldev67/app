// Native v70.757 Type53: item+b4 changes restart the warning handle (86a0bc / 86b6e0).
// The SCW body and the native-own floor marker are separate consumers.
const ids=new Set([18000140,18000141,18000142,18000143]);
const warning='conductor_def_sign_warning';
const generationKnown=value=>Number.isSafeInteger(value)||typeof value==='string'&&value.length>0;
export function isConductorSignFx(scene,object,skin){
  return scene?.assetVersion==='70.820.1'&&object?.kind==='item'&&ids.has(object.resourceId)&&
    (object.resourceId===18000140||scene.defaultAppearance===true)&&
    skin?.name==='ConductorSign'&&skin.logic==='ConductorSign'&&
    skin.loopingEffect===warning&&skin.scw==='sc3d/item_chochosign_blue_geo.glb';
}
export function isConductorSignWarning(event){
  return event?.eventKind==='conductor-sign-warning'&&ids.has(event.resourceId)&&
    [warning,warning+'_red'].includes(event.effectName)&&event.effectiveLoop===true&&
    event.referenceStateField==='field_b4'&&event.liveLifecycle==='observed-conductor-sign-until-change';
}
function selection(scene,frame,object,skin){
  if(!isConductorSignFx(scene,object,skin))return null;
  const value=object.fxState?.wire?.field_b4,context=frame.projectileOwnerContext??frame.projectileContext;
  if(!Number.isInteger(value)||value<0||value>7)return {reason:'conductor-sign-state-unavailable'};
  if(!Number.isSafeInteger(object.objectId)||!Number.isInteger(object.playerIndex)||object.playerIndex<0||
      !Number.isInteger(object.teamIndex)||object.teamIndex<0||
      !['x','y','z'].every(k=>Number.isInteger(object.position?.[k])))return {reason:'conductor-sign-identity-or-position-unavailable'};
  if(context?.teamPolicy!=='native-non-br'||!Number.isInteger(context.viewTeam)||
      !Number.isInteger(context.playerTeamOverrides?.[object.playerIndex]))return {reason:'conductor-sign-team-context-unavailable'};
  const override=context.playerTeamOverrides[object.playerIndex],team=override!==-1?override:object.teamIndex;
  if(team<0)return {reason:'conductor-sign-team-context-unavailable'};
  return {skin,value,blue:team===context.viewTeam,team,identity:[object.objectId,object.resourceId,object.playerIndex,object.teamIndex].join(':')};
}
function release(plans,state,frame,advance=false){
  const entry=state?.cue?.activation;
  // 84ac5c removes the warning object from the manager and calls its deleting destructor.
  // It is not the floor marker's 84ae30 stop-with-tail operation.
  if(entry){
    const timeMs=Number.isFinite(frame.timeMs)&&frame.timeMs>=0?frame.timeMs:entry.event.observations.at(-1).timeMs;
    if(advance&&!entry.instance.finished&&timeMs>=entry.event.startTimeMs+entry.instance.liveReceivedThroughMs)entry.instance.advanceTo(timeMs);
    plans.removeLoop(entry,{...frame,timeMs},true);
  }
}
export function appendConductorSignFx(plans,frame){
  const store=plans.conductorSignFx??={states:new Map(),last:null};
  const generation=frame.generation??plans.scene?.generation;
  const valid=frame.complete===true&&frame.preview!==true&&Number.isSafeInteger(frame.tick)&&
    Number.isFinite(frame.timeMs)&&frame.timeMs>=0&&generationKnown(generation);
  const last=store.last,continuous=valid&&last&&last.generation===generation&&
    frame.tick===last.tick+1&&frame.timeMs>=last.timeMs&&frame.timeMs-last.timeMs<=1000;
  if(!continuous){
    for(const state of store.states.values())release(plans,state,frame);
    store.states.clear();
  }
  const repeated=valid&&last&&last.generation===generation&&frame.tick<=last.tick;
  store.last=valid?{generation,tick:frame.tick,timeMs:frame.timeMs}:null;
  if(!valid||repeated)return;
  const present=new Set();
  for(const object of frame.objects??[]){
    const skin=plans.skinRow(object.resourceId),picked=selection(plans.scene,frame,object,skin);
    if(!picked)continue;
    const id=object.objectId;present.add(id);
    let state=store.states.get(id);
    if(picked.reason){
      release(plans,state,frame);store.states.delete(id);plans.skip(picked.reason);continue;
    }
    if(state?.identity!==picked.identity){
      release(plans,state,frame);state={identity:picked.identity,value:null,cue:null};store.states.set(id,state);
    }
    if(state.value!==picked.value){
      release(plans,state,frame,Boolean(continuous));state.value=picked.value;
      state.cue=picked.value>0?{generation,tick:frame.tick,timeMs:frame.timeMs,position:{...object.position},selection:{skin:picked.skin,blue:picked.blue,team:picked.team},started:false}:null;
    }
    const cue=state.cue;
    if(cue&&!cue.started){
      plans.startEffect(object,cue.selection,cue,warning,'conductor-sign-warning');
      // Missing async closure/failed compilation must not consume the observed edge.
      cue.started=Boolean(cue.activation);
    }
    const entry=cue?.activation;
    if(entry&&!entry.instance.finished&&entry.event.observations.at(-1).tick!==frame.tick){
      entry.event.observations.push({tick:frame.tick,timeMs:frame.timeMs,position:{...object.position}});
      if(entry.event.observations.length>2)entry.event.observations.splice(0,entry.event.observations.length-2);
    }
  }
  for(const [id,state]of store.states)if(!present.has(id)){release(plans,state,frame,Boolean(continuous));store.states.delete(id);}
}
