import {megMechSource,megPilotFor} from './battle-meg-pilot.mjs';

// DiggerUlti summons the drill. MechaDude, CannonGirl and Geisha reference
// their alternate character through Characters.Pet. Each type-0 form is a separate actor.
const initialForms=new Map([
  [16000207,{owner:16000052,skin:29000361,name:'MechaDudeBigDefault'}],
  [16000219,{owner:16000058,skin:29000497,name:'CannonGirlSmallDefault'}],
  [16000248,{owner:16000084,skin:29000942,name:'DiggerDrillDefault'}],
  [16000275,{owner:16000094,skin:29001157,name:'GeishaTransformedDefault'}],
]);
const formOwners=new Set([...initialForms.values()].map(form=>form.owner));
/** The form characters this roster can turn into, as roster-like rows (brawlerId = the form's character). */
export const heroFormSources=roster=>[...initialForms].filter(([,form])=>roster.some(row=>row.brawlerId===form.owner))
  .map(([brawlerId,form])=>({brawlerId,skinId:form.skin}));

export function ownedInitialHeroForm(object, owner) {
  if (object?.kind !== 'character' || object.renderState?.characterType !== 0) return null;
  const form = initialForms.get(object.resourceId);
  if (!form || owner?.brawlerId !== form.owner) return null;
  if (Number.isInteger(object.teamIndex) && owner.teamIndex !== object.teamIndex) return null;
  return form;
}

export class LiveHeroForms{
  constructor(scene,manifest){
    this.enabled=scene.defaultAppearance===true&&scene.assetVersion==='70.820.1'&&scene.roster.some(row=>formOwners.has(row.brawlerId));
    this.megPilotAvailable=Boolean(megPilotFor(manifest?.models?.[megMechSource.skinId],manifest));
    this.manifest=manifest;this.players=new Map(scene.roster.map(row=>[row.playerIndex,row]));
    this.failures=new Map();this.diagnostics={loaded:[],errors:{}};
  }
  normalize(object){
    if(!this.enabled||!object)return object;
    const owner=this.players.get(object.playerIndex),form=ownedInitialHeroForm(object,owner);
    if(!form)return object;
    const model=this.manifest.models?.[form.skin];
    if(this.manifest.defaultSkins?.[object.resourceId]!==form.skin||model?.brawlerId!==object.resourceId||model.skinId!==form.skin
      ||model.sourceName!==form.name||model.animationContext?.characterType!==0)return object;
    const wire=object.sourceSkinOverride??object.skinOverride??null;
    return {...object,sourceSkinOverride:wire,skinOverride:{...object.skinOverride,id:form.skin,reference:[29,form.skin-29000000]},
      skinBinding:'explicit-source-default-hero-form-display-override',
      heroForm:{actorKey:'hero-form-'+owner.playerIndex+'-'+object.resourceId,ownerBrawlerId:form.owner,sourceSkinId:wire?.id??null}};
  }
  async prepare(frames,renderer,isCurrent){
    if(!this.enabled)return;
    const needed=new Map();
    for(const frame of frames)for(const object of frame.objects){
      const form=object.heroForm,key=form?.actorKey;
      const model=renderer.actors.get(key);
      if(!key||needed.has(key)||model&&(object.resourceId!==megMechSource.brawlerId||!this.megPilotAvailable||typeof renderer.prepareMegPilot!=='function'||model.megPilot)
        ||Date.now()-(this.failures.get(key)??-Infinity)<5000)continue;
      const owner=this.players.get(object.playerIndex),source=initialForms.get(object.resourceId);
      if(source&&owner?.brawlerId===source.owner&&object.skinOverride?.id===source.skin)
        needed.set(key,{...owner,brawlerId:object.resourceId,skinId:source.skin,sourceSkinId:form.sourceSkinId,heroFormActorKey:key});
    }
    for(const [key,row] of needed){
      try{
        if(!isCurrent())return;
        if(!renderer.actors.has(key))await renderer.prepareRoster([row],{deferObjects:true,additional:true,isCurrent});
        const actor=renderer.actors.get(key);
        // The form is a separate actor created after the orientation prepare; bind its bones now so the
        // native turn kernels drive it like a roster hero (Moe's drill used the plain move heading; user 2026-12-03).
        const orientation=renderer.live?.orientation;
        if(actor?.active&&isCurrent()&&orientation?.orientation?.enabled&&orientation.history===orientation.orientation.history
          &&orientation.sources?.has(`${row.brawlerId}:${row.skinId}`)&&!orientation.orientation.bindings.has(actor)){
          try{orientation.orientation.bindSourceGeometry(orientation.profile,new Map([[key,actor]]));}
          catch(error){this.diagnostics.errors[key+':orientation']=error.message;}
        }
        if(this.megPilotAvailable&&row.brawlerId===megMechSource.brawlerId&&typeof renderer.prepareMegPilot==='function'&&actor?.active&&isCurrent()){
          const live=renderer.live?.orientation;
          if(live?.orientation?.enabled&&live.history===live.orientation.history&&!live.orientation.bindings.has(actor)){
            live.orientation.bindSourceGeometry(live.profile,new Map([[key,actor]]));
          }
          await renderer.prepareMegPilot(actor,isCurrent);
        }
        if(renderer.disposed||!isCurrent())return;
        this.failures.delete(key);delete this.diagnostics.errors[key];
        if(!this.diagnostics.loaded.includes(key))this.diagnostics.loaded.push(key);
      }catch(error){
        if(!isCurrent())return;
        if(row.brawlerId!==megMechSource.brawlerId||!renderer.actors.get(key)?.active)renderer.releaseRosterActor(key);this.failures.set(key,Date.now());this.diagnostics.errors[key]=error.message;
      }
    }
  }
}
