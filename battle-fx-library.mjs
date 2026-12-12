import {sha256Hex} from './battle-digest.mjs';
import {cloneAssetVersion,cloneProjectileSkills} from './battle-shadow-clone-sources.mjs';

const HASH=/^[0-9a-f]{64}$/;
const EXTRA_INDEX={nativeResources:'native-resources-index.json',deathSources:'death-sources-index.json'};
const versions=new Map();
// Emitters referenced by effects but absent from csv_client/particle_emitters.json.flex
// (missing-index.json reason emitter-source-missing). Lou's Overcharged buddy shot uses them.
const SOURCE_ABSENT_EMITTERS={'70.820.1':new Set(['gale_def_buddy_oc_atkend_snow','gale_def_buddy_oc_atkend_snow_red'])};
const issue=(code,status='pending')=>Object.assign(Error(code),{code,status});
const validPath=file=>typeof file==='string'&&/^[a-zA-Z0-9_./-]+$/.test(file)&&!file.startsWith('/')&&!file.split('/').includes('..');
const identity=entry=>entry&&validPath(entry.file)&&HASH.test(entry.sha256)&&Number.isSafeInteger(entry.bytes)&&entry.bytes>=0;
const effectName=value=>typeof value==='string'&&value.length>0&&value.length<256&&!/^(?:true|false)$/i.test(value)&&!/^[-+]?\d+(?:\.\d+)?$/.test(value);
export const sourceEffectNames=resource=>[...new Set([
  resource?.sourceEffect,resource?.loopingEffect,resource?.removeEffect,
  ...Object.entries(resource?.effects??{}).filter(([field])=>field!=='ScaleLoopingEffect').map(([,name])=>name),
].filter(effectName))];

// The one resource of this kind whose skin row is the logic's own row, or null.
const logicDefaultRows=new WeakMap();
function logicDefaultRow(metadata,source){
  let rows=logicDefaultRows.get(metadata);
  if(!rows){
    rows=new Map();
    for(const [id,row]of Object.entries(metadata.resources??{})){
      if(row.sourceName!==row.logic)continue;
      const key=row.kind+':'+row.logic;
      rows.set(key,rows.has(key)?null:Number(id));
    }
    logicDefaultRows.set(metadata,rows);
  }
  return rows.get(source.kind+':'+source.logic)??null;
}

export function defaultVisualResource(metadata,id,brawlerIds=[]){
  const source=metadata.resources?.[id];if(!source)throw issue('default_visual_source_unavailable');
  // A player can own a resource it has no row for: Sirius's shadow copies fire their own brawler's
  // shots and areas from Sirius's player slot. Barley's bottle area (owners Barley + Sirius) was then
  // ambiguous and every later Barley area vanished (user 11/29). Owners with their own row decide.
  const ownRow=brawlerId=>{const owner=metadata.owners?.[brawlerId];
    return Boolean(owner?.overrides?.[source.kind]?.[source.logic]?.length||owner?.candidates?.[source.kind]?.[source.logic]?.length);};
  const unique=[...new Set(brawlerIds)],withRows=unique.filter(ownRow);
  const owners=withRows.length?withRows:unique.length?unique:[null],resolved=[];
  for(const brawlerId of owners){
    const owner=metadata.owners?.[brawlerId],overrides=owner?.overrides?.[source.kind]?.[source.logic];
    const choices=overrides?.length?overrides:owner?.candidates?.[source.kind]?.[source.logic]
      ??metadata.globalCandidates?.[source.kind]?.[source.logic]??[];
    const candidates=[...new Set(choices)].filter(candidate=>metadata.resources?.[candidate]?.kind===source.kind
      &&metadata.resources[candidate].logic===source.logic);
    if(candidates.includes(Number(id)))resolved.push(Number(id));
    else if(candidates.length===1)resolved.push(candidates[0]);
    // An NPC skin may override an automatic shot whose logic is shared by
    // multiple summons. Its own default character/skin identifies the right one.
    else if(!overrides?.length && candidates.includes(source.npcAttackDefault))resolved.push(source.npcAttackDefault);
    // An owner whose default skin has no row for this logic gets the logic's own row (Name == Logic):
    // shared areas such as LostAmmoEffect have no owner at all, and a skin variant such as
    // ColtRankedSpawn falls back to HeroSpawn. The global list also holds other owners' skin rows.
    else if(!owner?.overrides?.[source.kind]?.[source.logic]?.length&&!owner?.candidates?.[source.kind]?.[source.logic]?.length
      &&logicDefaultRow(metadata,source)!==null)resolved.push(logicDefaultRow(metadata,source));
    else throw issue(candidates.length?'default_visual_ambiguous':'default_visual_unavailable',candidates.length?'unsupported':'pending');
  }
  if(new Set(resolved).size!==1)throw issue('default_visual_owner_conflict','unsupported');
  return resolved[0];
}

const projectileAppearanceKey=(wireId,visualId)=>`${wireId}:${visualId}`;

export function liveProjectileResource(manifest,frame,object){
  if(!frame.projectileAppearance)return manifest.resources[object.resourceId];
  const visualId=frame.projectileAppearance.get(object.objectId);
  return manifest.projectileAppearances?.[projectileAppearanceKey(object.resourceId,visualId)];
}

function projectileOwnerAppearance(metadata,object,roster,clones){
  const logic=metadata.resources[object.resourceId]?.logic;
  if(!logic)return undefined;
  const owner=roster.get(object.playerIndex),base=metadata.owners[owner?.brawlerId];
  const owners=new Set();
  if(base?.overrides?.projectile?.[logic]?.length||base?.candidates?.projectile?.[logic]?.length)owners.add(owner.brawlerId);
  if(owner?.brawlerId===16000102&&Number.isInteger(object.teamIndex))for(const clone of clones){
    if(clone.playerIndex!==object.playerIndex||clone.teamIndex!==object.teamIndex)continue;
    const proof=cloneProjectileSkills[clone.resourceId];
    // A skin lookup alone does not prove that a copy emits this projectile.
    if(clone.renderState.skills?.some(skill=>{
      const ids=skill?.skillDataCandidates??[skill?.skillDataId];
      return ids.length>0&&ids.every(id=>proof?.[id]?.includes(logic));
    }))owners.add(clone.resourceId);
  }
  if(!owners.size&&Number.isInteger(owner?.brawlerId))owners.add(owner.brawlerId);
  try{return defaultVisualResource(metadata,object.resourceId,[...owners]);}catch{return undefined;}
}

/** Immutable source records are shared by asset version. Mutable namespace
 * indexes are refreshed only on demand, never from a render/setFrame call. */
export class VersionFxLibrary {
  // Wrapped: window.fetch called as this.fetchImpl() throws "Illegal invocation" in browsers.
  constructor(assetVersion,{fetchImpl=(...args)=>globalThis.fetch(...args),now=Date.now,retryMs=5000,concurrency=4,
    baseURL=`/fx-library/${assetVersion}/`,maxCachedBytes=64*1024*1024}={}){
    if(!/^\d+\.\d+\.\d+$/.test(assetVersion)||baseURL!==`/fx-library/${assetVersion}/`)throw Error('Invalid version FX library path');
    Object.assign(this,{assetVersion,fetchImpl,now,retryMs,baseURL,maxCachedBytes});
    this.limit=concurrency;this.active=0;this.waiters=[];this.indexes=new Map();this.records=new Map();this.cachedBytes=0;
    this.diagnostics={status:'unrequested',requests:0,indexRefreshes:0,hashRaces:0,records:0,pending:0};
  }
  async _slot(action){
    if(this.active>=this.limit)await new Promise(resolve=>this.waiters.push(resolve));this.active++;
    try{return await action();}finally{this.active--;this.waiters.shift()?.();}
  }
  async _bytes(file,{cache='force-cache',maximum=64*1024*1024}={}){
    if(!validPath(file))throw issue('invalid_library_path','unsupported');
    return this._slot(async()=>{
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);timer.unref?.();
      try{
        this.diagnostics.requests++;const response=await this.fetchImpl(this.baseURL+file,{cache,signal:controller.signal});
        if(!response.ok)throw issue(response.status===404?'library_not_ready':'library_http_'+response.status);
        const bytes=await response.arrayBuffer();if(bytes.byteLength>maximum)throw issue('library_file_too_large','unsupported');return bytes;
      }catch(error){throw error.code?error:issue('library_request_failed');}finally{clearTimeout(timer);}
    });
  }
  async root(force=false){
    if(this.rootTask)return this.rootTask;
    if(!force&&this.rootAt!==undefined&&this.now()-this.rootAt<this.retryMs){if(this.rootValue)return this.rootValue;throw this.rootError;}
    this.rootAt=this.now();this.rootTask=(async()=>{
      const value=JSON.parse(new TextDecoder().decode(await this._bytes('index.json',{cache:'no-store',maximum:1024*1024})));
      if(value.format!=='bsinfo-version-fx-library'||value.assetVersion!==this.assetVersion||!HASH.test(value.sourceSignature)
        ||value.baseURL!==this.baseURL)throw issue('library_identity_mismatch','unsupported');
      this.rootValue=value;this.rootError=null;this.diagnostics.status=value.status;this.diagnostics.indexRefreshes++;return value;
    })().catch(error=>{this.rootError=error;throw error;}).finally(()=>{this.rootTask=null;});return this.rootTask;
  }
  async _json(entry,{cache='force-cache'}={}){
    if(!identity(entry))throw issue('invalid_library_descriptor','unsupported');
    const key=entry.file+'#'+entry.sha256;let record=this.records.get(key);
    if(record){this.records.delete(key);this.records.set(key,record);return record.task;}
    record={bytes:entry.bytes,complete:false};
    record.task=(async()=>{
      const bytes=await this._bytes(entry.file,{cache});
      if(bytes.byteLength!==entry.bytes||await sha256Hex(bytes)!==entry.sha256)throw issue('library_hash_changed');
      const value=JSON.parse(new TextDecoder().decode(bytes));record.complete=true;this.cachedBytes+=entry.bytes;this.diagnostics.records++;
      for(const [oldKey,old]of this.records){if(this.cachedBytes<=this.maxCachedBytes)break;
        if(old.complete&&oldKey!==key){this.records.delete(oldKey);this.cachedBytes-=old.bytes;}}
      return value;
    })().catch(error=>{this.records.delete(key);throw error;});this.records.set(key,record);return record.task;
  }
  async index(name){
    if(!['resources','effects','emitters','exports','scSources',...Object.keys(EXTRA_INDEX)].includes(name))throw issue('unknown_library_index','unsupported');
    const root=await this.root();let descriptor=root.indexes?.[name];
    const existing=this.indexes.get(name);
    if(!descriptor&&EXTRA_INDEX[name]){
      if(existing&&this.now()-existing.at<this.retryMs)return existing.task;
      const state={at:this.now()};state.task=(async()=>{
        const bytes=await this._bytes(EXTRA_INDEX[name],{cache:'no-store',maximum:16*1024*1024});
        const value=JSON.parse(new TextDecoder().decode(bytes));if(!value||Array.isArray(value)||typeof value!=='object')throw issue('invalid_library_index','unsupported');return value;
      })();this.indexes.set(name,state);return state.task;
    }
    if(!identity(descriptor))throw issue('library_index_pending');
    if(existing?.hash===descriptor.sha256&&(existing.failedAt===undefined||this.now()-existing.failedAt<this.retryMs))return existing.task;
    const state={at:this.now(),hash:descriptor.sha256};
    state.task=(async()=>{
      // Namespace files are replaced before top index.json. One bounded retry
      // obtains a new top descriptor; a continuing race remains explicit pending.
      for(let attempt=0;attempt<2;attempt++){
        try{return await this._json(descriptor,{cache:'no-store'});}
        catch(error){if(error.code!=='library_hash_changed'||attempt===1)throw error;
          this.diagnostics.hashRaces++;descriptor=(await this.root(true)).indexes?.[name];if(!identity(descriptor))throw issue('library_index_pending');state.hash=descriptor.sha256;}
      }
    })().catch(error=>{state.failedAt=this.now();throw error;});this.indexes.set(name,state);return state.task;
  }
  async entry(namespace,key){
    const index=await this.index(namespace),entry=index[String(key)];
    if(!entry)throw issue('library_'+namespace+'_pending',this.rootValue?.status?.startsWith('complete')?'missing':'pending');return entry;
  }
  async record(namespace,key){
    const descriptor=await this.entry(namespace,key);if(descriptor.status==='pending')throw issue('library_record_pending');
    const value=await this._json(descriptor);
    if(value.assetVersion!==undefined&&value.assetVersion!==this.assetVersion)throw issue('library_record_version_mismatch','unsupported');
    return {descriptor,value};
  }
  async defaultAppearance(){
    if(this.appearance&&this.now()-this.appearanceAt<this.retryMs)return this.appearance;
    if(!this.appearanceTask)this.appearanceTask=(async()=>{
      const value=JSON.parse(new TextDecoder().decode(await this._bytes('default-appearance.json',{cache:'no-store',maximum:8*1024*1024})));
      if(value.format!=='bsinfo-default-hero-appearance'||value.assetVersion!==this.assetVersion||!value.owners||!value.resources)
        throw issue('default_appearance_identity_mismatch','unsupported');
      this.appearance=value;this.appearanceAt=this.now();return value;
    })().finally(()=>{this.appearanceTask=null;});
    return this.appearanceTask;
  }
  async resource(id,{defaultAppearance=false,brawlerIds=[]}={}){
    const visualId=defaultAppearance?defaultVisualResource(await this.defaultAppearance(),id,brawlerIds):Number(id);
    const {value,descriptor}=await this.record('nativeResources',visualId);
    if(value.resourceId!==visualId||!['projectile','areaEffect'].includes(value.kind)||!value.nativeMetadata)
      throw issue('library_native_resource_unverified','unsupported');
    return {value:defaultAppearance?{...value,resourceId:Number(id),visualResourceId:visualId,
      appearanceBinding:{policy:'default-skin',wireResourceId:Number(id),visualResourceId:visualId}}:value,descriptor};
  }
  async export(key){
    const spec=await this.entry('exports',key);
    if(spec.status!=='ready')throw issue('library_export_pending',spec.status==='missing'?'missing':'pending');
    if(!identity(spec)||spec.graphFile!==spec.file||`${spec.source}#${spec.exportName}`!==key
      ||spec.sourceGeometryAndTimelineVerified!==true||!Number.isInteger(spec.frames)||spec.frames<1||!Number.isFinite(spec.fps)||spec.fps<=0
      ||!/^faces\/[0-9a-f]{64}\.json$/.test(spec.file)||!Array.isArray(spec.textureFiles))throw issue('invalid_library_export','unsupported');
    const files={[spec.file]:{file:spec.file,sha256:spec.sha256,bytes:spec.bytes}};
    for(const file of spec.textureFiles){if(!/^faces\/[0-9a-f]{64}\.png$/.test(file))throw issue('invalid_library_texture','unsupported');
      files[file]={sha256:file.slice(6,-4)};}
    return {spec,files};
  }
  async graph(spec){
    const graph=await this._json(spec);
    if(!graph.nodes||graph.exports?.[spec.exportName]===undefined)throw issue('library_export_root_mismatch','unsupported');return graph;
  }
  async texture(file){
    if(!/^faces\/[0-9a-f]{64}\.png$/.test(file))throw issue('invalid_library_texture','unsupported');
    const bytes=await this._bytes(file);
    if(await sha256Hex(bytes)!==file.slice(6,-4))throw issue('library_texture_hash_changed');return bytes;
  }
  async effectClosure(names,absentEmitterClips){
    const effects={},emitters={},exports={},files={},visited=new Set();let count=0;
    const exportKey=async key=>{if(exports[key])return;const item=await this.export(key);exports[key]=item.spec;Object.assign(files,item.files);};
    const emitter=async name=>{
      if(emitters[name])return;if(++count>256)throw issue('library_closure_limit','unsupported');
      const {value}=await this.record('emitters',name),absent=absentEmitterClips?.[name];
      const clips=absent?value.movieclip.filter(clip=>!absent.includes(`${clip.swf}#${clip.name}`)):value.movieclip;
      emitters[name]=absent?{...value,movieclip:clips}:value;
      for(const clip of clips??[])await exportKey(`${clip.swf}#${clip.name}`);
      if(effectName(value.enemyVersion))await emitter(value.enemyVersion);
    };
    const effect=async name=>{
      if(visited.has(name))return;visited.add(name);if(++count>256)throw issue('library_closure_limit','unsupported');
      let {value}=await this.record('effects',name);
      // An emitter the game data does not have: 84f1e4 logs "Emitter not found" and creates no leaf,
      // which a component without an emitter also does (Emitter null).
      const absent=SOURCE_ABSENT_EMITTERS[this.assetVersion];
      if(absent&&Array.isArray(value.components)&&value.components.some(c=>c.__class==='Emitter'&&absent.has(c.Emitter?.name)))
        value={...value,components:value.components.map(c=>c.__class==='Emitter'&&absent.has(c.Emitter?.name)?{...c,Emitter:null}:c)};
      effects[name]=value;
      if(!Array.isArray(value.components))throw issue('invalid_library_effect','unsupported');
      if(effectName(value['Enemy Version']?.name))await effect(value['Enemy Version'].name);
      for(const component of value.components){
        if(component.__class==='Effect'&&effectName(component.Effect?.name))await effect(component.Effect.name);
        else if(component.__class==='Emitter'&&effectName(component.Emitter?.name))await emitter(component.Emitter.name);
        else if(component.__class==='MovieClip'&&component.SC?.name&&component.MovieClip?.name)await exportKey(`${component.SC.name}#${component.MovieClip.name}`);
      }
    };
    for(const name of [...new Set(names.filter(effectName))])await effect(name);
    const effectNameVariants=Object.fromEntries(Object.entries(effects).map(([name,value])=>[name,{blue:name,red:value['Enemy Version']?.name||name}]));
    return {effects,emitters,exports,files,effectNameVariants};
  }
}
export function versionFxLibrary(assetVersion,options){
  if(options)return new VersionFxLibrary(assetVersion,options);
  if(!versions.has(assetVersion))versions.set(assetVersion,new VersionFxLibrary(assetVersion));return versions.get(assetVersion);
}

/** Adds only source records needed by an appended batch. A pending closure is
 * committed atomically after all of its exports are ready, so an incomplete
 * global build cannot replace an already working small bank. */
export class LiveFxLibraryBinding {
  constructor(library,manifest,{profile=null,sources=null,scene=null}={}){
    Object.assign(this,{library,manifest,profile,sources,scene});this.attempts=new Map();this.resourceOwners=new Map();
    this.defaultAppearance=scene?.defaultAppearance===true;
    this.roster=new Map((scene?.roster??[]).map(row=>[row.playerIndex,row]));
    this.projectileLives=new Map();
    if(this.defaultAppearance){this.manifest.resources={};if(this.sources)this.sources.profiles={};}
    this.diagnostics={resources:0,skins:0,pending:{},library:library.diagnostics};
  }
  async once(key,action){
    const existing=this.attempts.get(key),now=this.library.now();
    if(existing?.ready)return existing.value;
    if(existing?.task)return existing.task;
    if(existing&&now<existing.retryAt)return null;
    const state={retryAt:now+this.library.retryMs};this.attempts.set(key,state);
    state.task=(async()=>{try{
      const value=await action();state.ready=true;state.value=value;delete this.diagnostics.pending[key];return value;
    }catch(error){if(error.status==='unsupported'||error.status==='missing')state.retryAt=Infinity;
      this.diagnostics.pending[key]=error.code??error.message;return null;
    }finally{state.task=null;}})();return state.task;
  }
  commit(closure){
    for(const [field,value]of Object.entries({exports:closure.exports,files:closure.files,effectNameVariants:closure.effectNameVariants}))
      Object.assign(this.manifest[field]??={},value??{});
    if(this.profile){Object.assign(this.profile.effects??={},closure.effects??{});Object.assign(this.profile.emitters??={},closure.emitters??{});}
  }
  async bindProjectileAppearances(frames){
    if(!this.defaultAppearance)return;
    let metadata;
    if(frames.some(frame=>frame.objects?.some(object=>object.kind==='projectile')))
      try{metadata=await this.library.defaultAppearance();}catch{/* Existing lifetimes retain their proven appearance. */}
    for(const frame of frames){
      const appearance=new Map(),lives=new Map();
      frame.projectileAppearance=appearance;
      const continuous=frame.generation===this.projectileGeneration&&frame.tick===this.projectileTick+1;
      this.projectileGeneration=frame.generation;this.projectileTick=frame.tick;
      const clones=this.scene?.assetVersion===cloneAssetVersion?frame.objects?.filter(actor=>actor.kind==='character'
        &&actor.renderState?.characterType===31&&actor.shadowClone?.owner===16000102)??[]:[];
      if(frame.complete!==false)for(const object of frame.objects??[]){
        if(object.kind!=='projectile')continue;
        const identity=`${object.resourceId}:${object.playerIndex}:${object.teamIndex}`;
        const previous=continuous?this.projectileLives.get(object.objectId):null;
        const visualId=previous?.identity===identity?previous.visualId:metadata&&projectileOwnerAppearance(metadata,object,this.roster,clones);
        if(Number.isInteger(visualId)){appearance.set(object.objectId,visualId);lives.set(object.objectId,{identity,visualId});}
      }
      this.projectileLives=lives;
    }
  }
  async resources(frames,kind,{direct=false,compiled=false}={}){
    const projectileAppearance=kind==='projectile'&&this.defaultAppearance&&frames.every(frame=>frame.projectileAppearance);
    const requests=new Map();
    for(const frame of frames)for(const object of frame.objects??[]){
      if(object.kind!==kind)continue;
      if(projectileAppearance){
        const visualId=frame.projectileAppearance.get(object.objectId);
        if(Number.isInteger(visualId))requests.set(projectileAppearanceKey(object.resourceId,visualId),[object.resourceId,visualId]);
        continue;
      }
      requests.set(String(object.resourceId),[object.resourceId]);
      const owner=this.roster.get(object.playerIndex)?.brawlerId;
      if(!Number.isInteger(owner))continue;
      if(!this.resourceOwners.has(object.resourceId))this.resourceOwners.set(object.resourceId,new Set());
      this.resourceOwners.get(object.resourceId).add(owner);
    }
    const rows=await Promise.all([...requests].map(([key,[id,visualId]])=>{
      const brawlerIds=[...(this.resourceOwners.get(id)??[])].sort((a,b)=>a-b);
      return this.once(`resource:${key}:${direct}:${compiled}:${this.defaultAppearance?brawlerIds.join(','):''}`,async()=>{
      let value;
      if(projectileAppearance){
        ({value}=await this.library.resource(visualId));
        value={...value,resourceId:id,visualResourceId:visualId,
          appearanceBinding:{policy:'default-skin',wireResourceId:id,visualResourceId:visualId}};
      }else{
        try{({value}=await this.library.resource(id,{defaultAppearance:this.defaultAppearance,brawlerIds}));}
        catch(error){if(this.defaultAppearance)delete this.manifest.resources[id];throw error;}
      }
      const branches=value.nativeMetadata.branches;
      const supportedRequest=kind==='projectile'&&(direct||compiled)
        &&(!direct||branches?.directProjectileClip===true)&&(!compiled||branches?.compiledProjectileEvents===true);
      if(value.kind!==kind||value.nativeMetadata.status!=='ready'&&!supportedRequest)throw issue('library_native_branch_unsupported','unsupported');
      const absent=compiled&&branches?.absentEmitterClips;
      const partialTrail=compiled&&!absent&&branches?.partialTrailVariants;
      let names=compiled?sourceEffectNames(value):[];
      if(partialTrail)names=[...names.filter(name=>name!==value.skinSourceFields.TrailEffect),...Object.values(partialTrail).filter(effectName)];
      const closure=compiled?await this.library.effectClosure(names,absent):{exports:{},files:{}};
      if(partialTrail)closure.effectNameVariants[value.skinSourceFields.TrailEffect]=partialTrail;
      if(direct)for(const [field,key]of Object.entries(value.directExports??{})){
        // The current direct kernels select these team variants. Shadows and
        // pre-explosion clips retain their separate native rendering gates.
        if(!['OwnExportName','BlueExportName','RedExportName','NeutralExportName'].includes(field))continue;
        const item=await this.library.export(key);closure.exports[key]=item.spec;Object.assign(closure.files,item.files);
      }
      this.commit(closure);
      if(projectileAppearance)(this.manifest.projectileAppearances??={})[key]=value;
      else (this.manifest.resources??={})[id]=value;
      this.diagnostics.resources++;return value;
    });}));
    return projectileAppearance?[]:rows.filter(Boolean);
  }
  async skin(skinId,brawlerId){
    return this.once(`skin:${skinId}:${brawlerId??'killer'}`,async()=>{
      let visualSkinId=skinId;
      if(this.defaultAppearance){const metadata=await this.library.defaultAppearance();
        visualSkinId=Number.isInteger(brawlerId)?metadata.owners?.[brawlerId]?.skinId:metadata.skinAliases?.[skinId];
        if(!Number.isInteger(visualSkinId))throw issue('default_death_skin_unavailable','unsupported');}
      const {value}=await this.library.record('deathSources',visualSkinId);
      if(value.skinId!==visualSkinId||!value.skinConfSource)throw issue('library_death_source_mismatch','unsupported');
      let source={skinId:visualSkinId,skinConfName:value.skinConfName,skinConfSource:value.skinConfSource,
        ...(this.defaultAppearance?{appearanceBinding:{wireSkinId:skinId,visualSkinId}}:{})};
      const names=[value.skinConfSource.DeathEffect,value.skinConfSource.KillEffect];
      if(Number.isInteger(brawlerId)){
        const binding=value.bindings?.find(row=>row.brawlerId===brawlerId&&row.type==='Hero');
        if(!binding||binding.uniquePropertyKnown!==true||!Number.isInteger(binding.uniqueProperty))throw issue('library_death_binding_unsupported','unsupported');
        source={...source,...binding};names.push(binding.characterSource.DeathEffect);
        if(this.sources.profiles[skinId]?.brawlerId!==undefined&&this.sources.profiles[skinId].brawlerId!==brawlerId)
          throw issue('library_death_binding_conflict','unsupported');
      }
      this.commit(await this.library.effectClosure(names));
      // A killer-only lookup must not remove a roster's exact Hero binding.
      this.sources.profiles[skinId]={...source,...(!Number.isInteger(brawlerId)?this.sources.profiles[skinId]:{})};
      this.diagnostics.skins++;return source;
    });
  }
  async death(scene,frames=[]){
    const requests=new Map((scene.roster??[]).map(row=>[row.skinId,row.brawlerId]));
    if(this.defaultAppearance)for(const row of scene.roster??[])if(Number.isInteger(row.sourceSkinId))requests.set(row.sourceSkinId,row.brawlerId);
    for(const frame of frames)for(const object of frame.objects??[]){const id=object.deathState?.reference_3c8?.id;
      if(Number.isInteger(id)&&!requests.has(id))requests.set(id,null);
      // Sirius's shadows die with the copied hero's death source (battle-live-death-plans.mjs).
      const clone=object.shadowClone?object.skinOverride?.id:null;
      if(Number.isInteger(clone)&&Number.isInteger(object.resourceId)&&requests.get(clone)==null)requests.set(clone,object.resourceId);}
    await Promise.all([...requests].map(([id,brawlerId])=>this.skin(id,brawlerId)));
  }
}
