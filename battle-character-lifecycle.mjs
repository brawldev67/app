import {nativeBallHeroDeathBody} from './scene-battle-death-fx.mjs';

function bound(timeline,plan){const b=plan?.recordingBinding;return Boolean(b&&b.sourceSha256===timeline.source?.recordingSha256&&b.decodedSha256===timeline.source?.sourceFiles?.find(row=>row.role==='decoded')?.sha256&&
  b.mapId===timeline.mapId&&b.gameMode===timeline.gameMode&&b.tickStart===timeline.frames[0]?.tick&&b.tickEnd===timeline.frames.at(-1)?.tick);}
const identityFields=['Loop','Follow Parent','Follow Parent Angle','Angle To Spawn Offset','Ignore Initial Angle','Effect Z','Use Forced Z','Forced Z','Follow Bone','Effect Space'];
function identityAlias(name,profile){
  const chain=[],seen=new Set();let current=name;
  while(true){if(seen.has(current))throw Error('Lifecycle effect alias cycle');seen.add(current);chain.push(current);
    const definition=profile.effects[current];if(!definition)throw Error('Lifecycle source effect missing');
    if(definition.components.length!==1||definition.components[0].__class!=='Effect')return {name:current,chain};
    const component=definition.components[0],child=profile.effects[component.Effect?.name];
    if(component.Delay!==0||!child||identityFields.some(field=>definition[field]!==child[field]))throw Error('Lifecycle effect wrapper is not an identity alias');
    current=component.Effect.name;
  }
}

export function nativePrimaryHeroBodyState(object,spec){
  if(object?.kind!=='character'||object.resourceId!==spec?.brawlerId||object.renderState?.characterType!==0||!Number.isInteger(object.health))
    return {supported:false,hidePrimaryBody:null};
  const body=nativeBallHeroDeathBody({brawlerId:object.resourceId,health:object.health});
  if(object.resourceId!==16000067)return body;
  // libg 70.757 0x876700..0x876774: Character+3ad makes the primary body alpha zero.
  // The upper/name/HP graph consumes separate s14 (0x8767d4..0x876814, 0x87a1b0..0x87a1cc).
  // This received flag is independent of display skin and of the animation stasis clock.
  const dive=typeof object.renderState.flag_3ad==='boolean'?object.renderState.flag_3ad:null;
  return {...body,hidePrimaryBody:body.hidePrimaryBody||dive===true,healthUiVisible:!body.hidePrimaryBody,willowDiveObserved:dive};
}

export function buildCharacterLifecycleEvents(timeline,profile,{deathPlan,mortisPlan}={}){
  const events=[],unsupported=[],counts={deaths:0,mortisCharges:0},indices=new Map(timeline.frames.map((frame,index)=>[frame.tick,index]));
  for(const [plan,kind]of [[deathPlan,'character-death'],[mortisPlan,'mortis-charge']]){
    if(!plan)continue;if(!bound(timeline,plan)){unsupported.push({kind,reason:'recording-not-bound'});continue;}
    for(const cue of plan.events){
      const index=indices.get(cue.tick),first=timeline.frames[index],object=first?.objects?.find(object=>object.objectId===cue.objectId);
      if(!object||object.kind!=='character'||!object.position)throw Error('Lifecycle cue actor missing from bound tick');
      if(kind==='character-death'&&(!nativeBallHeroDeathBody({brawlerId:object.resourceId,health:object.health}).hidePrimaryBody||
          object.resourceId!==cue.brawlerId||cue.rootFlag15!==false||cue.rootParentCheck17!==false))throw Error('Death cue body/parent independence differs');
      if(kind==='mortis-charge'&&(object.resourceId!==16000011||object.skinOverride?.id!==29000227||object.renderState.flag_240!==true))throw Error('Mortis use cue source differs');
      const alias=identityAlias(cue.effectName,profile),definition=profile.effects[alias.name],observations=[];let removalTimeMs=null;
      for(let at=index;at<timeline.frames.length;at++){
        const frame=timeline.frames[at],current=frame.objects?.find(row=>row.objectId===cue.objectId&&row.resourceId===object.resourceId&&row.skinOverride?.id===object.skinOverride?.id);
        if(!current){removalTimeMs=frame.timeMs;break;}
        observations.push({tick:frame.tick,timeMs:frame.timeMs,position:{...current.position},health:current.health});
      }
      const [x,y,z]=cue.logicPosition;
      if(object.position.x!==x||object.position.y!==y||object.position.z!==z)throw Error('Lifecycle origin no longer matches the original decoded endpoint');
      events.push({eventKind:kind,eventId:cue.id,objectId:cue.objectId,resourceId:object.resourceId,playerIndex:object.playerIndex,
        effectName:alias.name,selectedSourceEffectName:cue.effectName,sourceEffectName:cue.sourceEffectName??cue.effectName,identityAliasChain:alias.chain,
        startTimeMs:first.timeMs,firstTick:cue.tick,originalPlanTimeMs:cue.timeMs,observations,initialLogicPosition:{x,y,z},
        initialUpdateChunksMs:[],bonusScale:cue.initialParentScale??1,initialParentScale:cue.initialParentScale??1,initialParentAlpha:cue.initialParentAlpha??1,
        defaultExtraScale:cue.defaultExtraScale??1,effectiveLoop:false,forceFollowParent:cue.forceFollowParent,blue:!cue.enemy,
        nativeInitialAngleDegrees:cue.initialAngleDegrees,removalTimeMs,recordingEndTimeMs:timeline.frames.at(-1).timeMs,
        rootFlag15:cue.rootFlag15,rootParentCheck17:cue.rootParentCheck17,
        parentVisibilityPolicy:kind==='character-death'?'native root17=false, lifetime independent of dead/removed body':'existing observed-parent endpoint reference',
        effectiveFollowParent:definition['Follow Parent'],sourceProof:'current-native-source-bound-lifecycle-cue'});
      counts[kind==='character-death'?'deaths':'mortisCharges']++;
    }
  }
  return {status:events.length?'source-bound-lifecycle-events':'unavailable',events,unsupported,counts,decodedObjectsModified:false,
    referenceContext:'observed tick→viewer normalized timestamp; native gate/initial angle; reference particles and rendered-parent endpoints'};
}
