// Arena mode, GameObjectManager+64/+68. The two connector flags start on
// and each clears once per round. Keeping the first observed zero makes
// display time, camera changes and backward seeks independent of ingestion order.
export class ArenaConnectorHistory {
  constructor() {this.generations=new Map();}
  observe(frame) {
    const values=frame?.hudState?.mode?.field_180;
    if (frame?.complete===false || !Number.isInteger(frame?.tick) || !Array.isArray(values) || values.length!==2
      || !values.every(value=>Number.isInteger(value)&&value>=0&&value<=31)) return;
    if (values[0]!==0 && values[1]!==0) return;
    const generation=frame.generation??0, prior=this.generations.get(generation)??[Infinity,Infinity];
    for (let team=0;team<2;team++) if(values[team]===0)prior[team]=Math.min(prior[team],frame.tick);
    this.generations.set(generation,prior);
  }
  isActive(frame,team) {
    const off=this.generations.get(frame?.generation??0)?.[team]??Infinity;
    return !Number.isInteger(frame?.tick) || frame.tick<off;
  }
}

const refs=[
  ['moba_connector_pulse_red',64,64],['moba_connector_pulse_blue',64,64],
  ['moba_connector_glow_red',1,32],['moba_connector_glow_blue',1,32],
];
async function loadAtlas(name,width,height,textures) {
  const atlas=new Image();atlas.src=new URL('./fx-library/70.820.1/terrain-textures/'+name+'.png',import.meta.url).href;
  await atlas.decode();
  if (atlas.naturalWidth!==width*6 || atlas.naturalHeight!==height*5) throw Error('Invalid ArenaConnector texture '+name);
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('ArenaConnector texture canvas unavailable');
  ctx.globalCompositeOperation='copy';
  let previous=-1;
  return timeMs=>{
    const n=Math.floor(Math.max(0,timeMs)*15/1000)%30;if(n===previous)return;
    ctx.drawImage(atlas,n%6*width,Math.floor(n/6)*height,width,height,0,0,width,height);
    for(const tex of textures){tex.image=canvas;tex.needsUpdate=true;}previous=n;
  };
}

export class ArenaConnectorModels {
  constructor() {this.cells=[];this.atlases=[];this.diagnostics={cells:0,textureAtlases:0,textureError:null};}
  async prepare(resource) {
    const bindings=new Map(refs.map(([name,w,h])=>['sc/effects.sc#'+w+','+h+','+name,new Set()]));
    for(const mesh of resource.meshes)for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
      const ref=mat.userData.gameVariables?.textures?.diffuseTex, texture=mat.uniforms?.diffuseTex?.value;
      if(texture?.isTexture)bindings.get(ref)?.add(texture);
    }
    try{
      this.atlases=await Promise.all(refs.map(([name,w,h])=>loadAtlas(name,w,h,bindings.get('sc/effects.sc#'+w+','+h+','+name))));
      this.diagnostics.textureAtlases=this.atlases.length;
    }catch(error){this.diagnostics.textureError=error.message;}
  }
  add(spec,model) {
    const {shape,team}=spec.arenaConnector;
    if (!['straight','corner'].includes(shape) || ![0,1].includes(team)) throw Error('Invalid ArenaConnector placement');
    const prefix='connector_'+shape+'_',states=new Map();
    for(const node of model.children){
      const name=node.userData.sourceNodeName;
      if(!name?.startsWith('connector_'))continue;
      node.visible=false;
      if(name.startsWith(prefix))states.set(name.slice(prefix.length),node);
    }
    if(!['blue','red','blue_inactive','red_inactive'].every(key=>states.has(key)))throw Error('Incomplete source ArenaConnector variants');
    this.cells.push({team,states,shown:null});this.diagnostics.cells++;
  }
  setFrame(frame,viewTeam,history) {
    if (!frame) viewTeam=0; // The map-only native path does not have a game context.
    const observer=Number.isInteger(viewTeam)?viewTeam:frame?.projectileContext?.viewTeam??frame?.projectileOwnerContext?.viewTeam;
    for(const cell of this.cells){
      const key=Number.isInteger(observer)?(cell.team===observer?'blue':'red')+(history.isActive(frame,cell.team)?'':'_inactive'):null;
      if(key===cell.shown)continue;
      if(cell.shown!==null)cell.states.get(cell.shown).visible=false;
      if(key!==null)cell.states.get(key).visible=true;
      cell.shown=key;
    }
    const time=frame?.presentationTimeMs??frame?.timeMs??0;
    for(const update of this.atlases)update(time);
    this.diagnostics.viewTeam=Number.isInteger(observer)?observer:null;
    this.diagnostics.active=[history.isActive(frame,0),history.isActive(frame,1)];
  }
}
