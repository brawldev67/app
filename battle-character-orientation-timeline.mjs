import {characterFxRenderState} from './battle-character-fx-state.mjs';
import {nativeNewCharacterOrientationState,nativeCharacterOrientationObservation,nativeCharacterViewAngleStep,
  nativeCharacterModelTargets,nativeCharacterModelAngleStep,nativeCharacterBoneRequests} from './scene-character-orientation.mjs';
import {nativeCharacterActiveSkill} from './scene-battle-character-effects.mjs';
import {sampleCharacterAnimationReference} from './battle-character-animation-timeline.mjs';
const f=Math.fround;
const identity=object=>`${object?.resourceId}:${object?.skinOverride?.id}`;

export function buildCharacterOrientationReference(timeline,profile,{animationHistory}={}){
  const b=profile.recordingBinding;
  if(timeline.source?.recordingSha256!==b.sourceSha256||timeline.source.sourceFiles?.find(row=>row.role==='decoded')?.sha256!==b.decodedSourceSha256||
      timeline.mapId!==b.mapId||timeline.gameMode!==b.mode||timeline.frames[0]?.tick!==b.firstTick||timeline.frames.at(-1)?.tick!==b.lastTick)
    return {status:'recording-not-bound',lifetimes:[],byTick:new Map(),frameTimes:new Map()};
  const scoped=new Set(profile.scope.map(row=>`${row.resourceId}:${row.skinId}`)),active=new Map(),lifetimes=[],byTick=new Map(),frameTimes=new Map();
  let observations=0,updates=0,superViewSnaps=0;
  for(const frame of timeline.frames){
    const present=new Set(),bound=new Map();frameTimes.set(frame.tick,frame.timeMs);
    for(const object of frame.objects??[]){
      const key=identity(object);if(object.kind!=='character'||!scoped.has(key))continue;
      if(!object.characterFx||object.statusEffectState?.stasis!==false)throw Error('Recorded Character orientation input is outside the prepared reference scope');
      const raw={...object.renderState,...characterFxRenderState(object)},input=nativeCharacterOrientationObservation({...object,raw},profile);
      if(input.unknownWireInputs.length)throw Error('Unknown Character orientation inputs: '+input.unknownWireInputs.join(','));
      present.add(object.objectId);let life=active.get(object.objectId);
      if(life&&life.key!==key){life.removalTimeMs=frame.timeMs;active.delete(object.objectId);life=null;}
      if(!life){life={key,objectId:object.objectId,startTimeMs:frame.timeMs,firstTick:frame.tick,removalTimeMs:null,source:input.source,observations:[],samples:[]};lifetimes.push(life);active.set(object.objectId,life);}
      life.observations.push({timeMs:frame.timeMs,tick:frame.tick,object,input});bound.set(object.objectId,life);observations++;
    }
    for(const [id,life]of active)if(!present.has(id)){life.removalTimeMs=frame.timeMs;active.delete(id);}
    byTick.set(frame.tick,bound);
  }
  for(const life of lifetimes){
    const initial=nativeNewCharacterOrientationState();let view=initial.view,model=initial.model,index=0,lastTime=0,lastSuperSnapSequence=0;
    const advance=(timeMs,deltaSeconds)=>{
      while(life.observations[index+1]?.timeMs<=life.startTimeMs+timeMs)index++;
      const observation=life.observations[index],object=observation.object,raw=characterFxRenderState(object),wire=observation.input.wire,source=life.source;
      const activeSkill=nativeCharacterActiveSkill({skills:object.characterFx.state?.skills,characterOvercharged:raw.flag_346},profile.skillDataById);
      const facing=activeSkill.skillDataId===null?null:profile.skillDataById[activeSkill.skillDataId]?.attackFacingSource;
      view=nativeCharacterViewAngleStep({characterType:source.characterType,speed:source.speed,deltaSeconds,charging:wire.charging,activeAttackFacing:facing,
        snapMove:view.snapMove,snapAttack:view.snapAttack,moveAngle:wire.moveAngle,attackAngle:wire.attackAngle,heldTarget:view.heldTarget,previous:view});
      const animation=animationHistory?sampleCharacterAnimationReference(animationHistory,{tick:observation.tick,timeMs:observation.timeMs,
        presentationTimeMs:life.startTimeMs+timeMs},object.objectId):null;
      const snap=animation?.sample.latestSuperViewSnap;let superViewSnapApplied=false;
      if(snap&&snap.sequence>lastSuperSnapSequence){
        if(!Number.isInteger(snap.sequence)||snap.sequence!==lastSuperSnapSequence+1||snap.snapAttack!==true||snap.deltaSeconds!==0
            ||!Number.isInteger(snap.attackAngleDegrees)||snap.heldTarget!==(snap.attackAngleDegrees+90)%360)
          throw Error('Native Super view-snap history differs');
        // 883130 requests the held target and immediate zero-delta view update
        // after the ordinary view step, before model-angle consumption.
        view=nativeCharacterViewAngleStep({characterType:source.characterType,speed:source.speed,deltaSeconds:0,
          charging:wire.charging,activeAttackFacing:facing,snapMove:view.snapMove,snapAttack:true,
          moveAngle:wire.moveAngle,attackAngle:wire.attackAngle,heldTarget:snap.heldTarget,previous:view});
        lastSuperSnapSequence=snap.sequence;superViewSnaps++;superViewSnapApplied=true;
      }
      const context={viewMove:view.move,viewAttack:view.attack,viewHeld:view.held,animationAimBlend:null};
      const targets=nativeCharacterModelTargets(context);
      const nativeAttackFlag=animation?.sample.renderAttackFlag;
      model=nativeCharacterModelAngleStep({...context,characterType:source.characterType,uniqueProperty:source.uniqueProperty,speed:source.speed,
        previous:model,charging:wire.charging,activeAttackFacing:facing,renderAttackFlag:typeof nativeAttackFlag==='boolean'?nativeAttackFlag:false,gamePresent:true,idleHeadTarget:targets.upperTarget});
      const requests=nativeCharacterBoneRequests({angles:model,shouldEncodePetStatus:source.shouldEncodePetStatus,disableHeadRotation:source.disableHeadRotation});
      life.samples.push({timeMs,view:{...view},model:[...model],requests,sourceTick:observation.tick,activeSkillDataId:activeSkill.skillDataId,
        ...(superViewSnapApplied?{superViewSnapApplied:true,superViewSnapSourceTick:snap.sourceTick}:{}),
        renderAttackFlag:typeof nativeAttackFlag==='boolean'?nativeAttackFlag:false,renderAttackFlagBasis:typeof nativeAttackFlag==='boolean'?'native-selector-with-reference-context':'declared-false-reference'});updates++;
    };
    advance(0,0);
    const limit=(life.removalTimeMs??timeline.frames.at(-1).timeMs)-life.startTimeMs;
    for(let step=1;Math.floor(step*1000/60)<=limit;step++){
      if(step>12000)throw Error('Character orientation exceeds the bounded reference window');
      const timeMs=Math.floor(step*1000/60);advance(timeMs,f(f(timeMs-lastTime)*f(.001)));lastTime=timeMs;
    }
  }
  return {status:'native-angle-kernels-with-reference-context',lifetimes,byTick,frameTimes,observations,updates,superViewSnaps,
    referenceContext:{...profile.referencePolicy,...(animationHistory?{renderAttackFlag:'scoped native selector output with declared animation context; false reference elsewhere'}:{})},
    originalRenderHistoryRecovered:false,decodedObjectsModified:false};
}

export function sampleCharacterOrientationReference(history,frame,objectId){
  if(history.frameTimes.get(frame?.tick)!==frame?.timeMs)return null;
  const life=history.byTick.get(frame.tick)?.get(objectId);if(!life)return null;
  const time=Math.max(0,(frame.presentationTimeMs??frame.timeMs)-life.startTimeMs);let low=0,high=life.samples.length-1,found=0;
  while(low<=high){const middle=(low+high)>>>1;if(life.samples[middle].timeMs<=time){found=middle;low=middle+1;}else high=middle-1;}
  return {life,sample:life.samples[found],referenceAgeMs:time};
}
