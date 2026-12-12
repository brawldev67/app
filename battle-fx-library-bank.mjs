import {BattleScSprites,scAtlasTexture} from './battle-sc-sprites.mjs';

const sharedBanks=new WeakMap();
function acquireShared(library){
  let shared=sharedBanks.get(library);
  if(!shared){
    const manifest={assetVersion:library.assetVersion,exports:{},files:{}};
    const bank=new BattleScSprites(manifest,{assetBase:library.baseURL,compactBase:library.baseURL+'sc-compact/',
      graphLoader:async(file,spec)=>library.graph({...manifest.exports[spec.libraryKey],file,exportName:spec.export}),
      // Decoded off the main thread where supported (battle-sc-sprites.mjs scAtlasTexture).
      textureLoader:async(file,draw)=>scAtlasTexture(new Blob([await library.texture(file)],{type:'image/png'}),draw)});
    shared={bank,manifest,refs:0,timer:null};sharedBanks.set(library,shared);
  }
  clearTimeout(shared.timer);shared.timer=null;shared.refs++;return shared;
}
function releaseShared(library,shared){
  if(--shared.refs>0)return;
  const dispose=()=>{if(shared.refs)return;shared.bank.dispose();sharedBanks.delete(library);};
  // A short zero-owner interval between loading generations reuses atlases.
  // Larger completed generations are released immediately instead of retaining
  // every sprite ever encountered during a long viewer session.
  if(shared.bank.graphs.size>64||shared.bank.textures.size>32)dispose();
  else {shared.timer=setTimeout(dispose,30000);shared.timer.unref?.();}
}

/** Delegates prepared instances to one version-owned library bank. A facade
 * only releases its lease; another live adapter's GPU objects remain owned. */
export class LibraryFirstScBank {
  constructor(fallback,library){
    this.fallback=fallback;this.library=library;this.shared=acquireShared(library);this.selected=new Map();this.tasks=new Map();this.failures=new Map();this.closed=false;
    this.diagnostics={libraryExports:0,fallbackExports:0,pending:{}};
  }
  get base(){return this.fallback.base;}
  set base(value){this.fallback.base=value;}
  async prepare(key){
    if(this.closed)throw Error('SC library facade disposed');
    if(this.tasks.has(key))return this.tasks.get(key);
    const failure=this.failures.get(key);if(failure&&this.library.now()<failure.retryAt)throw failure.error;
    const task=(async()=>{
      try{
        const item=await this.library.export(key);if(this.closed)throw Error('SC library facade disposed');
        Object.assign(this.shared.manifest.files,item.files);this.shared.manifest.exports[key]=item.spec;
        this.shared.bank.exports[key]={...item.spec,graph:item.spec.graphFile,export:item.spec.exportName,libraryKey:key};
        const source=await this.shared.bank.prepare(key);this.selected.set(key,this.shared.bank);this.failures.delete(key);delete this.diagnostics.pending[key];this.diagnostics.libraryExports++;return source;
      }catch(error){
        this.diagnostics.pending[key]=error.code??error.message;
        if(this.closed||!this.fallback.exports?.[key])throw error;
        const source=await this.fallback.prepare(key);this.selected.set(key,this.fallback);this.diagnostics.fallbackExports++;return source;
      }
    })().catch(error=>{this.tasks.delete(key);this.failures.set(key,{error,retryAt:this.library.now()+this.library.retryMs});throw error;});this.tasks.set(key,task);return task;
  }
  createPrepared(key){const bank=this.selected.get(key);if(this.closed||!bank)throw Error('SC export must be prepared before drawing');return bank.createPrepared(key);}
  async create(key){await this.prepare(key);return this.createPrepared(key);}
  dispose(){if(this.closed)return;this.closed=true;this.fallback.dispose();this.selected.clear();this.tasks.clear();this.failures.clear();releaseShared(this.library,this.shared);}
}
export const withFxLibrary=(bank,library)=>new LibraryFirstScBank(bank,library);

// Real-time viewing waits only briefly for library I/O. Requests keep running;
// their results are used from the next received batch (callers already draw
// only prepared keys/resources). Saved playback (enabled=false) waits fully.
export const LIVE_IO_WAIT_MS=20;
export function liveWithin(task,enabled,ms=LIVE_IO_WAIT_MS){
  if(!enabled)return task;task.catch?.(()=>{});
  return Promise.race([task,new Promise(resolve=>setTimeout(resolve,ms))]);
}
export async function prepareLiveFxKeys(bank,keys,ready){
  await Promise.all([...keys].filter(key=>!ready.has(key)).map(async key=>{
    try{await bank.prepare(key);ready.add(key);}catch(error){bank.diagnostics.pending[key]=error.code??error.message;}
  }));
}
