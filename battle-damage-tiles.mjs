const fogTextures = ['tex_poison_fog','tex_poison_fog_2'];
const sourceFps = 30;

// 896a64 and 682cb0 sample an inclusive range, interpolating its final
// frame back to the current lower bound while the animation loops.
function sampleFrame(frame, lower, upper, loop) {
  if (!loop) frame = Math.min(frame,upper);
  if (loop && frame >= upper + 1) frame = lower + (frame - upper - 1) % (upper - lower + 1);
  const first = Math.floor(frame);
  return [first, first >= upper ? (loop ? lower : upper) : first+1, frame-first];
}

export function intervalDamageSample(config, tick, fractionMs = 0) {
  if (!Number.isInteger(tick)) return [12,12,0];
  const {onMs:on,offMs:off,warningMs,delayMs:delay}=config;
  const now=tick*50, warning=Math.min(warningMs,off), cycle=on+off;
  let start=0, lower=12, upper=20, loop=false;
  if (on>0 && now<delay) {
    if (warning>0 && now>=delay-warning) {start=Math.max(0,delay-warning);lower=0;upper=10;loop=true;}
  } else if (on>0) {
    const phase=(now-delay)%cycle, cycleStart=now-phase;
    if (phase<on) {start=off>0?cycleStart:delay;lower=10;upper=12;}
    else if (warning>0 && phase>=cycle-warning) {start=cycleStart+cycle-warning;lower=0;upper=10;loop=true;}
    else start=cycleStart+on;
  }
  // Tile states change only when the simulation receives an integral tick.
  const elapsed=Math.max(0,now-Math.ceil(start/50)*50+fractionMs);
  return sampleFrame(lower+elapsed*sourceFps/1000,lower,upper,loop);
}

export function poisonDamageSample(config, timeMs) {
  // The original selects a per-session random loop lower bound. The first
  // pass starts at zero; subsequent passes loop back to the stored bound.
  return sampleFrame(Math.max(0,timeMs)*sourceFps/1000,config.referenceLoopStart,100,true);
}

function decodeTracks(clip, count) {
  return clip.tracks.map(track=>{
    const split=track.name.lastIndexOf('.'), property=track.name.slice(split+1);
    if (!['position','quaternion','scale'].includes(property)) throw Error('Unexpected damage tile animation channel');
    const interpolant=track.createInterpolant(), size=track.getValueSize();
    const samples=new Float32Array(count*size);
    for (let i=0;i<count;i++) samples.set(interpolant.evaluate(Math.fround(i/sourceFps)),i*size);
    return {name:track.name.slice(0,split),property,size,samples};
  });
}

function applySample(bindings,[first,second,fraction]) {
  for (const {target,track} of bindings) {
    const {size,samples}=track, a=first*size, b=second*size;
    if (size===4) {
      const dot=samples[a]*samples[b]+samples[a+1]*samples[b+1]+samples[a+2]*samples[b+2]+samples[a+3]*samples[b+3];
      const wa=1-fraction, wb=dot<0?-fraction:fraction;
      target.set(samples[a]*wa+samples[b]*wb,samples[a+1]*wa+samples[b+1]*wb,
        samples[a+2]*wa+samples[b+2]*wb,samples[a+3]*wa+samples[b+3]*wb).normalize();
    } else {
      target.set(samples[a]+(samples[b]-samples[a])*fraction,samples[a+1]+(samples[b+1]-samples[a+1])*fraction,
        samples[a+2]+(samples[b+2]-samples[a+2])*fraction);
    }
  }
}

async function fogAtlas(name,textures) {
  const atlas=new Image();
  atlas.src=new URL('./fx-library/70.820.1/terrain-textures/'+name+'.png',import.meta.url).href;
  await atlas.decode();
  if (atlas.naturalWidth!==640 || atlas.naturalHeight!==320) throw Error('Invalid poison tile SC atlas');
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const context=canvas.getContext('2d');if (!context) throw Error('Poison tile SC canvas unavailable');
  context.globalCompositeOperation='copy';
  let previous=-1;
  return timeMs=>{
    const index=Math.floor(Math.max(0,timeMs)*15/1000)%50;
    if (previous===index) return;
    context.drawImage(atlas,index%10*64,Math.floor(index/10)*64,64,64,0,0,64,64);
    for (const texture of textures) {texture.image=canvas;texture.needsUpdate=true;}
    previous=index;
  };
}

const sceneryTracks = new WeakMap();

export function indestructibleDecorationPose(model,clip,animation) {
  if (!clip || animation?.frameRate !== sourceFps || !Number.isInteger(animation.keyframeCount) || animation.keyframeCount < 2) return null;
  const count=animation.keyframeCount;
  if (!sceneryTracks.has(clip)) sceneryTracks.set(clip,decodeTracks(clip,count));
  const bindings=sceneryTracks.get(clip).flatMap(track=>{
    const target=model.getObjectByName(track.name)?.[track.property];
    return target ? [{target,track}] : [];
  });
  if (!bindings.length) return null;
  // 896f18..896fb8 starts tracks over their full authored range with play and loop enabled.
  return timeMs=>applySample(bindings,sampleFrame(Math.max(0,timeMs)*sourceFps/1000,0,count-1,true));
}

export class BattleDamageTiles {
  constructor() {
    this.records=[];this.tracks=new Map();this.tintMaterials=new Map();this.updateFog=[];
    this.diagnostics={interval:0,poison:0,fogCanvases:0,textureError:null};
  }
  async prepareFog(resources) {
    const bindings=fogTextures.map(()=>new Set());
    for (const key of ['sc3d/poison_tile_geo.glb#all','sc3d/poison_tile_2_geo.glb#all']) {
      for (const mesh of resources.get(key)?.meshes??[]) {
        for (const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]) {
          const ref=material.userData.gameVariables?.textures?.diffuseTex, texture=material.uniforms?.diffuseTex?.value;
          const index=fogTextures.findIndex(name=>ref==='sc/effects.sc#64,64,'+name);
          if (texture?.isTexture && index>=0) bindings[index].add(texture);
        }
      }
    }
    try {
      this.updateFog=await Promise.all(fogTextures.flatMap((name,index)=>bindings[index].size?[fogAtlas(name,bindings[index])]:[]));
      this.diagnostics.fogCanvases=this.updateFog.length;
    } catch (error) {this.diagnostics.textureError=error.message;}
  }
  add(instance,model,clip) {
    const config=instance.damageTile, poison=instance.kind==='Damage', count=poison?101:21;
    if (!clip) throw Error('Missing source damage tile animation');
    if (!this.tracks.has(clip)) this.tracks.set(clip,decodeTracks(clip,count));
    const bindings=this.tracks.get(clip).map(track=>{
      const node=model.getObjectByName(track.name);
      if (!node) throw Error('Missing damage tile animation node '+track.name);
      return {target:node[track.property],track};
    });
    if (!poison) {
      model.traverse(node=>{
        const original=node.material;
        if (!node.isMesh || original?.name!=='ground_blend' || node.userData.terrainMeshNodeName!=='damage_tile_base') return;
        const rgb=config.groundDiffuse, key=original.uuid+'/'+rgb.join(',');
        if (!this.tintMaterials.has(key)) {
          const tinted=original.clone(), diffuse=original.uniforms.diffuse.value.clone();
          diffuse.set(rgb[0]/255,rgb[1]/255,rgb[2]/255,1);
          tinted.uniforms={...original.uniforms,diffuse:{value:diffuse}};this.tintMaterials.set(key,tinted);
        }
        node.material=this.tintMaterials.get(key);
      });
    }
    this.records.push({config,poison,bindings});
    this.diagnostics[poison?'poison':'interval']++;
    applySample(bindings,poison?[0,0,0]:[12,12,0]);
  }
  setFrame(frame) {
    const tick=frame?.tick;
    if (!Number.isInteger(tick)) return;
    const time=frame.presentationTimeMs??frame.timeMs, offset=Math.min(50,Math.max(0,(time??0)-(frame.timeMs??0)));
    const sourceTime=Math.max(0,tick*50+offset);
    for (const record of this.records) {
      const sample=record.poison?poisonDamageSample(record.config,sourceTime):intervalDamageSample(record.config,tick,offset);
      applySample(record.bindings,sample);
    }
    for (const update of this.updateFog) update(sourceTime);
  }
  dispose() {
    for (const material of this.tintMaterials.values()) material.dispose();
    this.tintMaterials.clear();this.tracks.clear();this.records.length=0;this.updateFog.length=0;
  }
}
