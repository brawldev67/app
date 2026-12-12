import * as THREE from '/assets/vendor/three/build/three.module.js';
import {sha256Hex} from './battle-digest.mjs';

const BOLT=16000106,SKIN=29001620,TRAIL=17001325;
let manifestTask;
async function sourceManifest(){
  if(!manifestTask)manifestTask=(async()=>{
    const response=await fetch('/bolt-ui/manifest.json');if(!response.ok)throw Error('Bolt animation source HTTP '+response.status);
    const bytes=await response.arrayBuffer();if(await sha256Hex(bytes)!=='4b0f6d92db8f21d1beda1cb72905a9555a4bc10c02d517848df284b995923efb')throw Error('Bolt animation source hash differs');
    return JSON.parse(new TextDecoder().decode(bytes));
  })();return manifestTask;
}

export async function prepareBoltAnimation(renderer,timeline){
  const diagnostics={status:'not-present',sourceTransformField:'Character.field_39c',originalPhaseRecovered:false,
    sourceClips:'RockDefaultIdle_transform/RockDefaultWalk_transform',specialGadgetAnimation:'transform locomotion reference; special gadget clip not applied',compiledFallbackMarkersSuppressed:0};
  renderer.diagnostics.boltAnimation=diagnostics;renderer.boltAnimation={diagnostics,ready:false};
  if(!timeline.roster?.some(row=>row.brawlerId===BOLT&&row.skinId===SKIN))return;
  const manifest=await sourceManifest(),binding=manifest.recordingBinding;
  if(timeline.source?.recordingSha256!==binding.sourceSha256||timeline.mapId!==binding.mapId||timeline.gameMode!==binding.mode||
      timeline.frames[0]?.tick!==binding.firstTick||timeline.frames.at(-1)?.tick!==binding.lastTick){diagnostics.status='recording-not-bound';return;}
  for(const actor of renderer.actors.values()){
    if(actor.spec.brawlerId!==BOLT||actor.spec.skinId!==SKIN)continue;
    actor.spec={...actor.spec,clips:{...actor.spec.clips,...manifest.clips}};
    for(const [role,spec]of Object.entries(manifest.clips)){
      let task=renderer.resourceTasks.get(spec.file);
      if(!task){task=(async()=>{const response=await fetch('/bolt-ui/'+spec.file);if(!response.ok)throw Error('Bolt clip HTTP '+response.status);
        // HTTP transparently decodes the .glb.gz response.
        const bytes=await response.arrayBuffer();if(await sha256Hex(bytes)!==spec.decodedSha256)throw Error('Bolt prepared clip hash differs');
        return renderer.loader.parseAsync(bytes,'/bolt-ui/');})();renderer.resourceTasks.set(spec.file,task);}
      const gltf=await task;let resource=[...renderer.sources].find(source=>source.root===gltf.scene);
      if(!resource){const clip=gltf.animations[0],mixer=new THREE.AnimationMixer(gltf.scene),action=clip?mixer.clipAction(clip):null;
        if(action){action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play();}
        resource={root:gltf.scene,clip,mixer,action,associations:gltf.parser.associations};renderer.sources.add(resource);}
      actor.clips.set(role,resource);
    }
  }
  renderer.boltAnimation={ready:true,manifest,diagnostics};Object.assign(diagnostics,{status:'ready',transformedSourceObservations:manifest.transformedObservations,
    loadedRoles:Object.keys(manifest.clips),lastSelection:null,phasePolicy:'source transform/movement transition time; existing presentation sampler'});
}

// Projection for drawing only. Source recording objects and renderState remain
// untouched, including when an old normalized timeline omitted field39c.
export function boltPresentationObject(renderer,frame,object){
  const state=renderer.boltAnimation;if(!state?.ready||frame?.preview===true||object.kind!=='character'||object.resourceId!==BOLT||object.skinOverride?.id!==SKIN)return object;
  const life=state.manifest.lifetimes[object.objectId];if(!life||frame.tick<life.firstTick||frame.tick>life.lastTick)return object;
  let low=0,high=life.states.length-1,found=-1;
  while(low<=high){const middle=(low+high)>>>1;if(life.states[middle].tick<=frame.tick){found=middle;low=middle+1;}else high=middle-1;}
  const current=life.states[found];if(!current)return object;
  const transformIndex=object.renderState?.field_39c??current.transformIndex;
  state.diagnostics.lastSelection={tick:frame.tick,objectId:object.objectId,transformIndex,source:object.renderState?.field_39c===undefined?'original-decoded-overlay':'normalized-field39c'};
  if(transformIndex!==1||object.renderState?.flag_241===true)return object;
  const role=object.isMoving===true?'boltTransformWalk':'boltTransformIdle',elapsed=Math.max(0,(frame.presentationTimeMs??frame.timeMs)-current.timeMs)/1000;
  Object.assign(state.diagnostics.lastSelection,{role,elapsedSeconds:elapsed});
  return {...object,animationRole:role,animationElapsedSeconds:elapsed,locomotionRole:role,locomotionElapsedSeconds:elapsed,
    animationEvidence:{...object.animationEvidence,role,nativeMainId:1001,nativeId:role==='boltTransformWalk'?1002:1001,
      transformIndex:1,reason:'recorded-source-transform',phase:'source-transition-reference'}};
}

// A compiled-only source already owns this area. Drawing the generic area
// marker as well produced the small extra circle on Bolt's ultimate trail.
export function boltCompiledAreaOwned(renderer,object){
  const effects=renderer.compiledEffects,state=renderer.boltAnimation;
  if(!state?.ready||!effects?.ready||object.kind!=='areaEffect'||object.resourceId!==TRAIL)return false;
  if(state.compiledInstances!==effects.instances){
    state.compiledInstances=effects.instances;state.compiledAreaIds=new Set(effects.instances.filter(instance=>instance.event.resourceId===TRAIL&&
      ['bolt_def_ulti_trail','bolt_def_ulti_trail_red'].includes(instance.event.effectName)).map(instance=>instance.event.objectId));
  }
  const owned=state.compiledAreaIds.has(object.objectId);if(owned)state.diagnostics.compiledFallbackMarkersSuppressed++;
  return owned;
}
