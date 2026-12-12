import {sha256Hex} from './battle-digest.mjs';
import {characterFxRenderState} from './battle-character-fx-state.mjs';
import {nativeCharacterImmediateEffectGate} from './scene-battle-character-effects.mjs';
import {nativeCharacterAnimationFade,nativeCharacterRecoilClockStep,nativeCharacterRecoilEdge,
  nativeCharacterPrimaryRecoilStart} from './scene-character-animation.mjs';
import {nativeSuperRecoilStart} from './scene-hero-super-animation.mjs';

const VERSION='70.820.1', HERO=16000040, SKIN=29000207;
const DATA_SHA='41871e7f400609b3152bc2408bb6ccf1423a3b8314c3ff2e930f89a73b3980b0';
let sourceTask;

export const isDefaultAmber=object=>object.resourceId===HERO && object.skinOverride?.id===SKIN;

/** Enrich only a generation containing the actual default skin. The existing live layer/pose samplers consume these data. */
export async function prepareLiveAmberAnimation(animation,scene,manifest){
  if(!animation.enabled||!animation.profile||animation.profile.liveAmber||scene.assetVersion!==VERSION||!scene.roster.some(r=>r.brawlerId===HERO&&r.skinId===SKIN))return;
  try{
    if(!sourceTask)sourceTask=(async()=>{
      const response=await fetch('/fx-library/'+VERSION+'/character-animations/'+DATA_SHA+'.json',{cache:'force-cache',signal:AbortSignal.timeout(8000)});
      if(!response.ok)throw Error('Amber animation HTTP '+response.status);
      const bytes=await response.arrayBuffer();
      if(await sha256Hex(bytes)!==DATA_SHA)throw Error('Amber animation source checksum differs');
      return JSON.parse(new TextDecoder().decode(bytes));
    })().catch(error=>{sourceTask=null;throw error;});
    const source=await sourceTask,model=manifest.models?.[SKIN];
    if(source.assetVersion!==VERSION||source.fingerprintSha256!==manifest.fingerprint?.fileSha256||
       source.librarySha256!==animation.profile.librarySha256||model?.brawlerId!==HERO||model.confName!=='FireDudeDefault'||
       source.clips.some(c=>model.clips[c.role]?.sourceSha256!==c.sourceSha256||model.clips[c.role]?.sha256!==c.preparedSha256))
      throw Error('Amber default skin/source clip binding differs');
    const p=animation.profile;
    animation.profile={...p,liveAmber:true,clips:[...p.clips,...source.clips],sources:{...p.sources,...source.sources},
      walkSources:{...p.walkSources,[SKIN]:source.walk}};
    animation.diagnostics.amberSource={status:'ready',skinId:SKIN,roles:source.clips.map(c=>c.role)};
  }catch(error){animation.diagnostics.amberSource={status:'unavailable',reason:error.message};}
}

export function amberMainInputs(object,id){
  const raw=object.renderState,ultimate=raw.hasFlags_240===false?false:raw.flag_2de;
  const copied=raw.characterType===31&&object.shadowClone?.owner===16000102;
  if(!Number.isInteger(object.health)||object.health<=0||!Array.isArray(raw.skills)||raw.flag_240!==false||raw.flag_241!==false||
     raw.flag_2df===true||(!copied&&raw.hasField_424!==false)||raw.field_394>0)return {supported:false,reason:'Amber-special-state'};
  const active=(raw.field_a8&~1)===2;
  if(!(id===1&&!active&&[0,1].includes(raw.field_a8)||
       active&&(id===8&&ultimate===false||[25,26].includes(id)&&ultimate===true)))
    return {supported:false,reason:'Amber-main-state-unavailable'};
  return {supported:true,nativeMainId:id,renderAttackFlag:active,elapsedMs:0,durationMs:0,speedOverride:0,nextWalkModel1e1:true};
}

// c0be24 on Amber's authored 8/25/26 slots. All three have zero start-time overrides.
export function amberMainTransition(layers,{oldId,newId}){
  const next={...layers};
  if(oldId!==1)next[oldId]=nativeCharacterAnimationFade(next[oldId],'out',-1);
  if(newId!==1)next[newId]=nativeCharacterAnimationFade({...next[newId],frame:next[newId].startFrame},'in',-1);
  return next;
}

export function newAmberRecoil(){return {tick:null,latch:undefined,viewMs:-1,modelMs:1000000,layer:null};}

/** 882d74 -> 87f4c4 resets the view timer once per immediate shot. c08a3c consumes its falling edge. */
export function advanceAmberRecoil(life,observation,deltaSeconds){
  const state=life.amberRecoil,{object,selection,tick}=observation,status=object.statusEffectState;
  const raw=characterFxRenderState(object)??(object.shadowClone?.owner===16000102?object.renderState:null);
  let fired=false;
  if(state.tick!==tick){
    state.tick=tick;
    if(raw&&[raw.field_d0,raw.field_a8,object.health].every(Number.isInteger)&&
       [status?.stasis,status?.stasisUpdateAnimation].every(v=>typeof v==='boolean')){
      if(state.latch===undefined&&raw.field_d0>=1&&!(status.stasis&&!status.stasisUpdateAnimation))state.latch=false;
      if(state.latch!==undefined){
        const gate=nativeCharacterImmediateEffectGate({visualReady:true,health:object.health,actorState:raw.field_a8,
          rawFieldD0:raw.field_d0,alreadyTriggered:state.latch,scheduledEffectMode:false,stasis:status.stasis,stasisUpdateAnimation:status.stasisUpdateAnimation});
        state.latch=gate.triggeredAfter;
        fired=gate.immediateEffectRequested&&selection.supported;
        if(fired)state.layer=selection.nativeMainId===8?16:[25,26].includes(selection.nativeMainId)?27:null;
        fired=fired&&state.layer!==null;
      }
    }else state.latch=undefined;
  }
  state.viewMs=nativeCharacterRecoilClockStep({previousElapsedMs:state.viewMs,immediateFire:fired,deltaSeconds}).elapsedMs;
  const edge=nativeCharacterRecoilEdge({viewElapsedMs:state.viewMs,previousModelElapsedMs:state.modelMs,controllerAvailable:true});
  state.modelMs=edge.modelElapsedAfter;
  if(!edge.recoilDue||state.layer===null)return null;
  const id=state.layer;
  const result=id===16?nativeCharacterPrimaryRecoilStart(life.layers[id],{attackLocksAttackAngle:false,previousAimReference:[0,0]})
    :nativeSuperRecoilStart(life.layers[id],{ultiLocksAttackAngle:false,previousAimReference:[0,0]});
  life.layers[id]=result.state;life.model23c=result.modelRecoilHold23c;
  return id;
}
