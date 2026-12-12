import {cloneAssetVersion,cloneCharacters,cloneSizeTraits,clonePrograms} from './battle-shadow-clone-sources.mjs';
import {LiveNpcReferenceHistory} from './battle-live-npc-history.mjs';
import {sampleNpcReferenceHistory} from './battle-npc-timeline.mjs';

const SHADOWDEMON=16000102;

export class LiveShadowClones{
  constructor(scene,manifest,profile,capacity){
    this.roster=new Map(scene.roster.map(row=>[row.playerIndex,row]));this.manifest=manifest;
    this.enabled=scene.defaultAppearance===true&&scene.assetVersion===cloneAssetVersion&&profile
      &&scene.roster.some(p=>p.brawlerId===SHADOWDEMON);
    this.active=new Map();this.bindings=new Map();this.failures=new Map();this.lastTick=null;
    this.diagnostics={loaded:[],errors:{},unsupported:{},wireType:31};
    if(this.enabled){
      const all=new Set([...profile.scaleNeutralTraitIndices,...Object.keys(profile.petScaleTraits??{}).map(Number)]);
      for(const key of Object.keys(cloneSizeTraits))all.delete(Number(key));
      this.clock=new LiveNpcReferenceHistory(this.bindings,{gameMode:scene.gameMode,capacity,
        scaleNeutralTraitIndices:[...all],petScaleTraits:cloneSizeTraits});
      this.diagnostics.scaleClock=this.clock.diagnostics;
    }
  }
  source(object,context){
    if(object.kind!=='character'||object.renderState?.characterType!==31||this.roster.get(object.playerIndex)?.brawlerId!==SHADOWDEMON)return null;
    const src=cloneCharacters[object.resourceId],model=src&&this.manifest.models?.[src.skin];
    let reason;
    if(!model||model.brawlerId!==object.resourceId||model.skinId!==src.skin||this.manifest.defaultSkins?.[object.resourceId]!==src.skin
      ||model.animationContext?.uniqueProperty!==(src.uniqueProperty??0))reason='initial-clone-model-unavailable';
    else if(context?.teamPolicy!=='native-non-br'||!Number.isInteger(context.viewTeam)||!Number.isInteger(object.teamIndex))reason='clone-team-unavailable';
    if(reason){this.diagnostics.unsupported[reason]=(this.diagnostics.unsupported[reason]??0)+1;return null;}
    const key=object.resourceId+':'+src.skin;
    if(!this.bindings.has(key))this.bindings.set(key,{resourceId:object.resourceId,skinId:src.skin,characterType:31,
      characterScalePercent:model.characterScalePercent,powerLevelsType:src.powerLevelsType,usesOwnerPetScale:true,
      motion:{speed:src.speed,clips:Object.keys(model.clips),weapon:src.weapon,ultimate:src.ultimate,heldWeaponAim:src.heldWeaponAim}});
    const override=context.playerTeamOverrides?.[object.playerIndex],team=Number.isInteger(override)&&override!==-1?override:object.teamIndex;
    return {src,family:object.playerIndex+'-'+object.resourceId,enemy:context.viewTeam!==team};
  }
  bind(frame){
    if(!this.enabled)return frame;
    const candidates=new Map(),occupied=new Map(),current=new Map();
    if(frame.complete!==false)for(const object of frame.objects){
      const binding=this.source(object,frame.projectileContext);if(!binding)continue;
      candidates.set(object.objectId,binding);
      if(!occupied.has(binding.family))occupied.set(binding.family,new Set());
      const prev=this.active.get(object.objectId);
      if(this.lastTick===frame.tick-1&&prev?.family===binding.family){
        current.set(object.objectId,prev);occupied.get(binding.family).add(prev.slot);
      }
    }
    const objects=candidates.size?frame.objects.map(object=>{
      const binding=candidates.get(object.objectId);if(!binding)return object;
      const {src,family,enemy}=binding;let instance=current.get(object.objectId);
      if(!instance){const used=occupied.get(family);let slot=0;while(used.has(slot))slot++;
        used.add(slot);instance={family,slot,actorKey:'shadow-clone-'+family+'-'+slot};current.set(object.objectId,instance);}
      const original=object.sourceSkinOverride??object.skinOverride??null;
      return {...object,sourceSkinOverride:original,skinOverride:{...object.skinOverride,id:src.skin,reference:[29,src.skin-29000000]},
        skinBinding:'explicit-source-default-shadow-clone',shadowClone:{actorKey:instance.actorKey,enemy,owner:SHADOWDEMON,
          uniqueProperty:src.uniqueProperty??0,sourceSkinId:original?.id??null}};
    }):frame.objects;
    this.active=current;this.lastTick=frame.tick;
    // fa2058 chooses the original type-0/26 owner. Other real heroes can share
    // the clone's resource and skin, so only the owner enters the clone clock.
    if(this.clock.lastTick!==null||current.size)this.clock.append({...frame,objects:objects.filter(o=>o.shadowClone
      ||o.resourceId===SHADOWDEMON&&[0,26].includes(o.renderState?.characterType))});
    return objects===frame.objects?frame:{...frame,objects};
  }
  sample(frame,object){return this.clock&&sampleNpcReferenceHistory(this.clock.history,frame,object.objectId);}
  async prepare(frames,renderer,isCurrent){
    if(!this.enabled)return;
    const needed=new Map();
    for(const frame of frames)for(const o of frame.objects){
      const c=o.shadowClone,key=c?.actorKey;if(!key||needed.has(key)||renderer.actors.has(key)||Date.now()-(this.failures.get(key)??-Infinity)<5000)continue;
      if(this.sample(frame,o))needed.set(key,{...this.roster.get(o.playerIndex),brawlerId:o.resourceId,skinId:o.skinOverride.id,
        sourceSkinId:c.sourceSkinId,shadowCloneActorKey:key});
    }
    for(const [key,row]of needed){
      try{
        if(!isCurrent())return;
        await renderer.nativeSurfaces.prepareShadowClones(clonePrograms);
        if(!isCurrent())return;
        await renderer.prepareRoster([row],{deferObjects:true,additional:true,isCurrent});
        if(!isCurrent())return;
        this.failures.delete(key);delete this.diagnostics.errors[key];
        if(!this.diagnostics.loaded.includes(key))this.diagnostics.loaded.push(key);
      }catch(error){if(!isCurrent())return;renderer.releaseRosterActor(key);this.failures.set(key,Date.now());this.diagnostics.errors[key]=error.message;}
    }
  }
  dispose(){this.clock?.dispose();this.active.clear();this.bindings.clear();this.failures.clear();}
}
