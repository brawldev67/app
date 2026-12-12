import {BattleCompiledEffects} from './battle-compiled-effects.mjs';
import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';
import {sha256Hex} from './battle-digest.mjs';

// A visual reference for observed net HP rises. This does not assert which
// ability, regeneration mechanism or original game event caused the change.
export class BattleHealingEffects extends BattleCompiledEffects{
  constructor(scene,manifest,{enabled=true,sharedBank=null}={}){
    super(scene,manifest,{enabled});this.borrowedBank=Boolean(sharedBank);
    if(sharedBank){this.bank.dispose();this.bank=sharedBank;}
    Object.assign(this.diagnostics,{scope:'observed positive HP changes; original heal_particle source component',
      triggerPolicy:'continuous alive Hero HP increase with unchanged identity/maxHP; not a recovered healing-action event',
      sourceEffect:'healing',sourceComponent:'heal_particle',omittedSourceComponent:'health_collect_emitter',assetsReextracted:false,
      originalHealingActionRecovered:false,displayedSourceComponentOnly:true});
  }
  async healingProfile(){
    if(!this.healingProfileTask)this.healingProfileTask=(async()=>{
      const response=await fetch('/health-fx-ui/profile.json');if(!response.ok)throw Error('Healing source HTTP '+response.status);
      const bytes=await response.arrayBuffer();if(await sha256Hex(bytes)!=='1a47328eb361b3abf56fe4bf21b805880e8402ebbcb0912b73aad93a1e08abdf')throw Error('Healing source hash differs');
      return JSON.parse(new TextDecoder().decode(bytes));
    })();return this.healingProfileTask;
  }
  async prepareTimeline(timeline,healthChanges,{viewTeamIndex}={}){
    this.releaseExcept(new Set());this.ready=false;this.instances=[];this.sourceEvents=[];this.frameTimes.clear();
    if(!this.enabled)return;
    if(!Array.isArray(healthChanges))throw Error('Existing observed HP-change plan required');
    const observerTeam=timeline.observerContext?.loadingOwnPlayerTeam,team=Number.isInteger(viewTeamIndex)&&viewTeamIndex>=0?viewTeamIndex:Number.isInteger(observerTeam)&&observerTeam>=0?observerTeam:null;
    const profile=await this.healingProfile(),frames=timeline.frames,indices=new Map(frames.map((frame,index)=>[frame.tick,index])),roster=new Map(timeline.roster.map(row=>[row.playerIndex,row]));
    let skipped=0;const keys=new Set();
    for(const change of healthChanges){
      if(change.kind!=='observed-hp-change'||!(change.amount>0))continue;
      const index=indices.get(change.tick),frame=frames[index],object=frame?.objects.find(row=>row.objectId===change.actorId),previous=frames[index-1]?.objects.find(row=>row.objectId===change.actorId);
      if(!object||!previous||object.renderState?.characterType!==0||roster.get(object.playerIndex)?.brawlerId!==object.resourceId||
          object.maxHealth!==previous.maxHealth||!(object.health>0)||!(previous.health>0)){skipped++;continue;}
      const observations=[];let removalTimeMs=null;
      for(let i=index;i<frames.length;i++){
        const f=frames[i],owner=f.objects.find(row=>row.objectId===object.objectId);
        if(!owner||owner.resourceId!==object.resourceId||owner.skinOverride?.id!==object.skinOverride?.id||owner.health<=0){removalTimeMs=f.timeMs;break;}
        observations.push({tick:f.tick,timeMs:f.timeMs,position:{...owner.position}});
        // This finite source emitter and its particles drain well inside this
        // window; no later source lifetime is scanned or extrapolated.
        if(f.timeMs-frame.timeMs>5000)break;
      }
      const event={eventId:'observed-healing:'+change.id,eventKind:'observed-hp-healing',objectId:object.objectId,resourceId:object.resourceId,
        sourceRole:'observed-positive-hp-change',effectName:'observed_hp_healing_particles',blue:team!==null?object.teamIndex===team:true,
        firstTick:frame.tick,startTimeMs:frame.timeMs,initialUpdateChunksMs:[],initialCatchupMs:0,nativeInitialAngleDegrees:0,
        initialParentScale:1,initialParentAlpha:1,defaultExtraScale:1,bonusScale:1,forceFollowParent:false,effectiveLoop:false,sourceSkinScaleApplied:false,
        observations,removalTimeMs,recordingEndTimeMs:frames.at(-1).timeMs,
        observedHPIncrease:change.amount,previousHP:change.previousHP,currentHP:change.currentHP,
        provenance:{trigger:'observed net HP rise; healing action not inferred',sourceDefinition:'healing._bin component heal_particle',parentScale:'existing explicit1 reference',originalSeedRecovered:false,originalRenderClockRecovered:false}};
      const instance=buildCompiledAreaReference(event,profile,this.manifest,{environmentFlip:false});this.instances.push(instance);this.sourceEvents.push(event);instance.spriteKeys.forEach(key=>keys.add(key));
    }
    await Promise.all([...keys].map(key=>this.bank.prepare(key)));this.frameTimes=new Map(frames.map(frame=>[frame.tick,frame.timeMs]));this.ready=true;
    Object.assign(this.diagnostics,{status:'ready',events:this.sourceEvents.length,skippedPositiveChanges:skipped,reusedSpriteKeys:[...keys],viewTeamIndex:team,recordingSpecificGate:false,
      sourceProfileSha256:'1a47328eb361b3abf56fe4bf21b805880e8402ebbcb0912b73aad93a1e08abdf',
      sourceEvents:this.sourceEvents.length,referenceParticleBirths:this.instances.reduce((sum,row)=>sum+row.births,0),
      phasePolicy:'existing particle kernels on deterministic60Hz reference; one event per existing HP-change id, seek does not create events'});
  }
  dispose(){
    if(!this.borrowedBank){super.dispose();return;}
    for(const entity of this.created){entity.anchor.removeFromParent();entity.sprite.dispose();}
    this.entities.clear();this.created.clear();this.free.clear();this.instances=[];this.sourceEvents=[];
  }
}
