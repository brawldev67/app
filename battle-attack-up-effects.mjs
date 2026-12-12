import {BattleCompiledEffects} from './battle-compiled-effects.mjs';
import {SharedAtlasSprites,followDisplayedOwners} from './battle-hypercharge-effects.mjs';
import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';
import {observedCompiledObservation} from './battle-compiled-timeline.mjs';
import {buildObservedAttackUpEvents} from './battle-attack-up-events.mjs';
import {sha256Hex} from './battle-digest.mjs';

export class BattleAttackUpEffects extends BattleCompiledEffects{
  constructor(scene,manifest,{enabled=true,sharedBank,modelManifest}={}){
    super(scene,manifest,{enabled,modelManifest});this.mainBank=sharedBank;
    Object.assign(this.diagnostics,{scope:'actual Bolt status426/RockWeaponDamageBoost source FX',abilityActivationInferred:false,
      stateGate:'statusEffectIndex426 with flag_10=true; one start per field_00 instance',sourceEffect:'bolt_def_atk',removePolicy:'source remove, not drain',
      effectLoopFromSource:false,originalEntryFxClockRecovered:false,newAtlasImages:0,sharedSourceExports:8,newSourceGraphExports:1,soundPlayback:false});
  }
  async sources({includeSidecar=true}={}){
    if(!this.sourceTask)this.sourceTask=(async()=>{
      const response=await fetch('/attack-up-fx-ui/manifest.json');if(!response.ok)throw Error('Attack-up source HTTP '+response.status);
      const bytes=await response.arrayBuffer();if(await sha256Hex(bytes)!=='fc01813e897c791b6323104f45be9d8947edbe7d01805d006be7512091c2dd75')throw Error('Attack-up source manifest differs');
      const manifest=JSON.parse(new TextDecoder().decode(bytes)),read=async file=>{const r=await fetch('/attack-up-fx-ui/'+file);if(!r.ok)throw Error('Attack-up data HTTP '+r.status);
        const b=await r.arrayBuffer();if(await sha256Hex(b)!==manifest.files[file].sha256)throw Error('Attack-up source data differs');return JSON.parse(new TextDecoder().decode(b));};
      const [profile,sidecar]=await Promise.all([read(manifest.profileFile),includeSidecar?read(manifest.sidecarFile):null]);
      this.bank.dispose();this.bank=new SharedAtlasSprites(manifest,this.mainBank,'/attack-up-fx-ui/');this.manifest=manifest;return {manifest,profile,sidecar};
    })();return this.sourceTask;
  }
  async prepareTimeline(timeline,{viewTeamIndex}={}){
    this.releaseExcept(new Set());this.ready=false;this.instances=[];this.sourceEvents=[];this.frameTimes.clear();if(!this.enabled)return;
    const {manifest,profile,sidecar}=await this.sources(),plan=buildObservedAttackUpEvents(timeline,manifest,profile,{modelManifest:this.modelManifest,viewTeamIndex,sidecar});
    if(plan.status!=='observed-status426-intervals'){this.diagnostics.status=plan.status;return;}
    this.sourceEvents=plan.events;const keys=new Set();
    for(const event of plan.events){
      const instance=buildCompiledAreaReference(event,profile,manifest,{environmentFlip:false});
      Object.assign(instance.provenance,{nativeAreaStartAndCatchup:false,activationBinding:'observed active status426 instance; original entry FX clock not recovered'});
      for(const sample of instance.samples){const owner=observedCompiledObservation(event,event.startTimeMs+sample.timeMs)?.position;
        sample.bindReferenceOwner(owner);}
      this.instances.push(instance);instance.spriteKeys.forEach(key=>keys.add(key));
    }
    await Promise.all([...keys].map(key=>this.bank.prepare(key)));this.frameTimes=new Map(timeline.frames.map(frame=>[frame.tick,frame.timeMs]));this.ready=true;
    Object.assign(this.diagnostics,{status:'ready',intervals:plan.events.length,...plan.counts,viewTeamIndex:plan.viewTeamIndex,
      fallbackSidecarBound:plan.fallbackSidecarBound,directInputsRecordingGate:false,sourceSpriteKeys:[...keys],
      sourceManifestSha256:'fc01813e897c791b6323104f45be9d8947edbe7d01805d006be7512091c2dd75'});
  }
  setFrame(frame,context){super.setFrame(frame,context);followDisplayedOwners(this,frame,context);}
}
