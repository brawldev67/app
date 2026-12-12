import {BattleCompiledEffects} from './battle-compiled-effects.mjs';
import {BattleScSprites} from './battle-sc-sprites.mjs';
import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';
import {observedCompiledObservation} from './battle-compiled-timeline.mjs';
import {buildObservedHyperchargeEvents} from './battle-hypercharge-events.mjs';
import {loadHyperchargeStyleSidecar} from './battle-hypercharge-state.mjs';
import {mapPosition} from './battle-timeline.mjs';
import {sha256Hex} from './battle-digest.mjs';
import {PARTICLE_PACKET_POSITION_SCALE} from './battle-particle-placement.mjs';

export class SharedAtlasSprites extends BattleScSprites{
  constructor(manifest,sharedBank,assetBase='/hyper-fx-ui/'){super(manifest,{assetBase});this.sharedBank=sharedBank;}
  async prepare(key){
    const binding=this.manifest.sharedExports?.[key];if(!binding)return super.prepare(key);
    const source=this.sharedBank.exports[key];
    if(source?.graph!==binding.graphFile||source.sourceSha256!==binding.sourceSha256||this.sharedBank.manifest.files[source.graph]?.sha256!==binding.graphSha256)
      throw Error('Shared status sprite source differs');
    return this.sharedBank.prepare(key);
  }
  createPrepared(key){return this.manifest.sharedExports?.[key]?this.sharedBank.createPrepared(key):super.createPrepared(key);}
  async texture(file,draw){
    const alias=this.manifest.sharedAtlases[file],actual=alias&&this.sharedBank.manifest.files[alias.sourceFile];
    if(!alias||actual?.sha256!==alias.sha256||actual.bytes!==alias.bytes)throw Error('Hypercharge shared atlas binding differs');
    // The existing bank owns this texture; this bank allocates no PNG texture.
    return this.sharedBank.texture(alias.sourceFile,draw);
  }
}

export function followDisplayedOwners(engine,frame,context){
  const objects=new Map((frame?.objects??[]).map(object=>[object.objectId,object]));
  for(const entity of engine.entities.values()){
    const reference=entity.plan.referenceOwnerPosition;if(!reference)continue;
    const object=objects.get(entity.plan.objectId);if(!object||object.health<=0){entity.anchor.visible=false;continue;}
    const current=mapPosition(object,context.map,context.direction),before=mapPosition(reference,context.map,context.direction);if(!current||!before)continue;
    const elements=entity.anchor.matrix.elements;elements[12]+=current.x-before.x;elements[14]+=current.y-before.y;
    elements[13]+=((object.position.z??0)-(reference.z??0))*PARTICLE_PACKET_POSITION_SCALE[2]/(300*context.map.unitsPerTile);
    entity.anchor.matrixWorldNeedsUpdate=true;
  }
}

export class BattleHyperchargeEffects extends BattleCompiledEffects{
  constructor(scene,manifest,{enabled=true,sharedBank,modelManifest}={}){
    super(scene,manifest,{enabled,modelManifest});this.mainBank=sharedBank;
    Object.assign(this.diagnostics,{scope:'source normal/Buffy active particles during observed alive flag346 intervals, selected by actual flag468',
      activeStateSource:'transmitted Character.flag_346',styleStateSource:'transmitted Character.flag_468',sourceAtlasPixelsReextracted:false,newAtlasFiles:0,newSourceGraphExports:4,soundPlayback:false,
      originalActivationClockRecovered:false,ownerPlacement:'follow current displayed Hero plus native .01-tile follow bias; particle phase/seed remain reference',nativeLogicFollowYOffsetTiles:.01});
  }
  async sources(){
    if(!this.sourceTask)this.sourceTask=(async()=>{
      const response=await fetch('/hyper-buffy-fx-ui/manifest.json');if(!response.ok)throw Error('Hypercharge source HTTP '+response.status);
      const bytes=await response.arrayBuffer();if(await sha256Hex(bytes)!=='d3489ed82566c95ec4a928a8923c016c002ea708d989b37ecd6521f384ba4f9e')throw Error('Hypercharge manifest hash differs');
      const manifest=JSON.parse(new TextDecoder().decode(bytes)),profileResponse=await fetch('/hyper-buffy-fx-ui/'+manifest.profileFile);
      if(!profileResponse.ok)throw Error('Hypercharge profile HTTP '+profileResponse.status);const profileBytes=await profileResponse.arrayBuffer();
      if(await sha256Hex(profileBytes)!==manifest.files[manifest.profileFile].sha256)throw Error('Hypercharge profile hash differs');
      this.bank.dispose();this.bank=new SharedAtlasSprites(manifest,this.mainBank,'/hyper-buffy-fx-ui/');this.manifest=manifest;
      return {manifest,profile:JSON.parse(new TextDecoder().decode(profileBytes))};
    })();return this.sourceTask;
  }
  async prepareTimeline(timeline,{viewTeamIndex}={}){
    this.releaseExcept(new Set());this.ready=false;this.instances=[];this.sourceEvents=[];this.frameTimes.clear();if(!this.enabled)return;
    const [{manifest,profile},styleSidecar]=await Promise.all([this.sources(),loadHyperchargeStyleSidecar(timeline)]);
    const plan=buildObservedHyperchargeEvents(timeline,manifest,{viewTeamIndex,modelManifest:this.modelManifest,styleSidecar});
    if(plan.status!=='observed-overcharge-active-intervals'){this.diagnostics.status=plan.status;return;}
    const keys=new Set();this.sourceEvents=plan.events;
    for(const event of plan.events){
      const instance=buildCompiledAreaReference(event,profile,manifest,{environmentFlip:false});
      Object.assign(instance.provenance,{nativeAreaStartAndCatchup:false,activationBinding:'observed flag346; native activation clock not recovered'});
      // All four authored HC emitters follow their parent. Keep the reference
      // origin with each cached visual so draw-time interpolation stays attached.
      for(const sample of instance.samples){const owner=observedCompiledObservation(event,event.startTimeMs+sample.timeMs)?.position;
        sample.bindReferenceOwner(owner,true);}
      this.instances.push(instance);instance.spriteKeys.forEach(key=>keys.add(key));
    }
    await Promise.all([...keys].map(key=>this.bank.prepare(key)));this.frameTimes=new Map(timeline.frames.map(frame=>[frame.tick,frame.timeMs]));this.ready=true;
    Object.assign(this.diagnostics,{status:'ready',activeIntervals:plan.events.length,activeSourceObservations:plan.observations,sourceSpriteKeys:[...keys],
      viewTeamIndex:plan.viewTeamIndex,teamSource:plan.teamSource,recordingSpecificGate:false,unknownStyleObservations:plan.unknownStyleObservations,
      intervals:plan.events.map(event=>({objectId:event.objectId,firstTick:event.firstTick,stopTick:event.stopTick,stopReason:event.stopReason,effectName:event.effectName,buffy:event.buffy,styleSource:event.styleSource,observedActivationEdge:event.observedActivationEdge,teamColorSource:event.teamColorSource})),
      stopPolicy:'source stopEmitting on observed flag clear; source particle lifetime drains before disposal',sharedAtlasCount:Object.keys(manifest.sharedAtlases).length,
      sourceManifestSha256:'d3489ed82566c95ec4a928a8923c016c002ea708d989b37ecd6521f384ba4f9e'});
  }
  setFrame(frame,context){
    super.setFrame(frame,context);followDisplayedOwners(this,frame,context);
  }
}
