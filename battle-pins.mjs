import * as THREE from '/assets/vendor/three/build/three.module.js';
import {BattleScSprites} from './battle-sc-sprites.mjs';
import {nativePinBubbleStep} from './pins/runtime/scene-battle-pins.mjs';
import {selectCameraHero} from './battle-camera.mjs';
import {sha256Hex} from './battle-digest.mjs';
import {nativeStageViewport} from './battle-native-stage.mjs';

const initial=()=>({requestTick:-1,slot:-1,anchorTick:-1,anchorValid:false,bubbleVisible:false,scaleProgress:0,anchorPositionLogic:[0,0,0],anchorOffset:[0,0]});
const findFrame=(frames,time)=>{let lo=0,hi=frames.length-1;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(frames[mid].timeMs<=time)lo=mid;else hi=mid-1;}return frames[lo];};

/** Native source pin graphs/lifetime, with explicit screen-badge anchor inputs.
 * No new events are inferred from motion, HP, or invisible player state. */
export class BattlePinsUI {
  constructor(surface,modelRenderer){
    this.surface=surface;this.modelRenderer=modelRenderer;this.base='/pins/';this.instances=new Map();this.point=new THREE.Vector3();
    this.canvas=document.createElement('canvas');this.canvas.className='battle-pins-overlay';this.canvas.setAttribute('aria-hidden','true');surface.append(this.canvas);
    this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,alpha:true,antialias:true,stencil:true});this.renderer.setClearColor(0,0);this.renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));
    this.scene=new THREE.Scene();this.camera=new THREE.OrthographicCamera(0,1,0,1,-100,100);this.camera.position.z=10;
    this.diagnostics={status:'loading',visible:0,source:'original SC graph and atlas',originalClockRecovered:false,nativeScreenAnchorParity:false,
      anchorPolicy:'current rendered health badge bounds; explicit viewer reference',autofireOverrideRecovered:false};
    this.ready=this.load().catch(error=>{this.diagnostics.status='error';this.diagnostics.error=error.message;return false;});
  }
  async listedJson(file){
    const response=await fetch(this.base+file);if(!response.ok)throw Error('Pin source HTTP '+response.status);
    const bytes=await response.arrayBuffer(),spec=this.manifest.files[file];
    if(!spec||bytes.byteLength!==spec.bytes||await sha256Hex(bytes)!==spec.sha256)throw Error('Pin source hash differs');return JSON.parse(new TextDecoder().decode(bytes));
  }
  async load(){
    const r=await fetch(this.base+'manifest.json');if(!r.ok)throw Error('Pin manifest HTTP '+r.status);this.manifest=await r.json();
    if(this.manifest.format!=='bsinfo-native-recorded-pins')throw Error('Unknown pin bank');
    [this.plan,this.contract,this.spriteManifest]=await Promise.all([this.listedJson(this.manifest.cuePlanFile),this.listedJson(this.manifest.contractFile),this.listedJson(this.manifest.spriteManifestFile)]);
    this.bank=new BattleScSprites(this.spriteManifest,{assetBase:this.base+'effects/',mandatoryHiddenPathsByKey:{[this.contract.sourceComposition.bubbleSpriteKey]:['emote_ph']},allowEmptyText:true,stencilMasks:true});
    await Promise.all([...new Set([this.contract.sourceComposition.bubbleSpriteKey,...this.plan.commands.map(row=>row.spriteKey)])].map(key=>this.bank.prepare(key)));
    this.diagnostics.status='ready';return true;
  }
  async prepareTimeline(timeline){
    await this.ready;this.timeline=null;this.snapshots=new Map();if(this.diagnostics.status!=='ready')return;
    const bound=this.manifest.recordingBinding,decoded=timeline.source?.sourceFiles?.find(row=>row.role==='decoded');
    if(bound.mapId!==timeline.mapId||bound.decodedSha256!==decoded?.sha256){this.diagnostics.binding='unmatched-recording';return;}
    this.timeline=timeline;this.diagnostics.binding='source-bound';
    const timeByTick=new Map(timeline.frames.map(frame=>[frame.tick,frame.timeMs]));
    this.commands=this.plan.commands.map(row=>({...row,sourceElapsedMs:row.timeMs,timeMs:timeByTick.get(row.observedTick)}));
    if(this.commands.some(row=>!Number.isFinite(row.timeMs)))throw Error('Pin command tick is absent from source timeline');
    const states=new Map(),current=new Map(),a8=new Map(),starts=new Map(),clips=new Map();
    for(const row of timeline.roster){states.set(row.playerIndex,initial());clips.set(row.playerIndex,Array(12).fill(null));}
    for(const cue of this.commands)clips.get(cue.playerIndex)[cue.slot-1]={frameCount:cue.frameCount,framePeriod:1/cue.fps};
    let commandAt=0,flagAt=0,previousTime=timeline.frames[0]?.timeMs??0;
    for(const frame of timeline.frames){
      while(commandAt<this.commands.length&&this.commands[commandAt].observedTick<=frame.tick){const cue=this.commands[commandAt++];current.set(cue.playerIndex,cue);}
      while(flagAt<this.plan.playerFieldA8Transitions.length&&this.plan.playerFieldA8Transitions[flagAt].tick<=frame.tick){const row=this.plan.playerFieldA8Transitions[flagAt++];a8.set(row.playerIndex,row.fieldA8);}
      const output=[];
      for(const row of timeline.roster){
        const id=row.playerIndex,cue=current.get(id),previous=states.get(id);
        if(!a8.has(id))throw Error('Recorded playerA8 is missing');
        const hero=selectCameraHero(frame.objects??[],id,{roster:timeline.roster}).object;
        const p=hero?.position,anchor=p?{valid:true,positionLogic:[p.x,p.y,p.z??0],offset:[0,0]}:null;
        const onWire=cue&&frame.tick<cue.observedTick+20;
        const result=nativePinBubbleStep({previous,player:{slot:onWire?cue.slot:-1,eventTick:onWire?cue.eventTick:-1,fieldA8:a8.get(id)},anchor,
          currentTick:frame.tick,deltaSeconds:Math.max(0,frame.timeMs-previousTime)/1000,visibleSeconds:4,layoutMode:0,suppressed:false,projectedAnchor:[0,0],clips:clips.get(id)});
        if(result.actions.some(action=>action.call==='0xcc149c'))starts.set(id,frame.timeMs);
        states.set(id,result.state);
        if(result.state.bubbleVisible&&cue)output.push({playerIndex:id,cue,objectId:hero?.objectId,state:result.state,scale:result.scale,startTimeMs:starts.get(id)??frame.timeMs});
      }
      this.snapshots.set(frame.tick,output);previousTime=frame.timeMs;
    }
    this.diagnostics.commands=this.commands.length;this.diagnostics.frameStates=this.snapshots.size;
  }
  entity(playerIndex,key){
    let entity=this.instances.get(playerIndex);
    if(!entity){const group=new THREE.Group(),bubble=this.bank.createPrepared(this.contract.sourceComposition.bubbleSpriteKey);group.add(bubble.root);this.scene.add(group);entity={group,bubble,pins:new Map()};this.instances.set(playerIndex,entity);}
    if(!entity.pins.has(key)){const pin=this.bank.createPrepared(key);pin.root.position.set(24,-46,0);entity.group.add(pin.root);entity.pins.set(key,pin);}
    return entity;
  }
  render(timeMs,{preview=false}={}){
    const width=this.surface.clientWidth,height=this.surface.clientHeight;
    if(!(width>0&&height>0))return; // surface not laid out yet
    const stage=nativeStageViewport({width,height,pixelRatio:this.renderer.getPixelRatio()});this.diagnostics.stage=stage;
    if(width!==this.width||height!==this.height){this.width=width;this.height=height;this.renderer.setSize(width,height,false);this.camera.right=width;this.camera.bottom=height;this.camera.updateProjectionMatrix();}
    for(const entity of this.instances.values())entity.group.visible=false;this.diagnostics.visible=0;this.diagnostics.active=[];
    if(!preview&&this.timeline&&this.diagnostics.status==='ready'){
      const frame=findFrame(this.timeline.frames,timeMs),active=this.snapshots.get(frame.tick)??[],r=this.modelRenderer;
      for(const entry of active){
        if(!this.bank.readyGraphs.has(entry.cue.spriteKey))continue; // artwork still loading
        const entity=this.entity(entry.playerIndex,entry.cue.spriteKey),age=Math.max(0,timeMs-entry.startTimeMs)/1000;
        const badge=entry.objectId==null?null:r.healthUI.diagnostics.objects[entry.objectId];let x,y,uiScale=stage.cssScale,placement;
        if(badge?.anchor&&Number.isFinite(badge.sourceToCssScale)&&badge.sourceToCssScale>0){
          // Native (contract.placement): projected actor anchor + [.35*badgeWidth, badgeLocalY+8] in
          // world-UI source units, and the 0.85 bubble scale is also in those units. Use the same
          // source->CSS scale as the HP badge (not the HUD Stage scale, which was ~1.9x larger).
          uiScale=badge.sourceToCssScale;
          const spec=r.healthUI.manifest?.variants?.[badge.variant];
          const badgeWidth=spec?spec.bounds[2]-spec.bounds[0]:(badge.bounds?.width??84)/uiScale;
          x=badge.anchor.x+.35*badgeWidth*uiScale;
          y=badge.anchor.y+((badge.sourceHealthBarOffsetY??0)+8)*uiScale;
          placement='native-badge-offset-world-ui-scale';
        }else if(badge?.anchor){x=badge.anchor.x+.35*(badge.bounds?.width??84);y=(badge.bounds?.y??badge.anchor.y-45)+8;placement='badge-bounds-reference';}
        else{
          const p=entry.state.anchorPositionLogic;
          this.point.set(p[0]/300-r.map.width/2,p[2]/300+1.65,(r.mapYDirection==='row-up'?r.map.height-p[1]/300:p[1]/300)-r.map.height/2).project(r.camera);
          x=(this.point.x+1)*width/2+29.4;y=(1-this.point.y)*height/2-37;placement='retained-anchor-reference';
        }
        const remaining=entry.state.requestTick-frame.tick+entry.cue.durationTicks;
        const scale=remaining<2?Math.fround(Math.fround(entry.state.scaleProgress-(timeMs-frame.timeMs)/1000*7.692308)**2*.85):entry.scale;
        entity.group.position.set(x,y,0);entity.group.scale.setScalar(scale*uiScale);entity.group.visible=true;
        entity.bubble.sampleReference(0,{hide:['emote_ph'],playOnce:true});
        entity.bubble.root.traverse(node=>{if(node.isMesh)node.renderOrder+=entry.playerIndex*100000;});
        for(const[key,pin]of entity.pins){pin.root.visible=key===entry.cue.spriteKey;if(pin.root.visible){pin.sampleReference(age,{playOnce:true});pin.root.traverse(node=>{if(node.isMesh)node.renderOrder+=entry.playerIndex*100000+50000;});}}
        this.diagnostics.visible++;this.diagnostics.active.push({playerIndex:entry.playerIndex,id:entry.cue.id,slot:entry.cue.slot,spriteKey:entry.cue.spriteKey,ageSeconds:age,scale,uiScale,placement,anchor:[x,y],sourceElapsedMs:entry.cue.sourceElapsedMs,viewerTimeMs:entry.cue.timeMs});
      }
    }
    this.renderer.render(this.scene,this.camera);
  }
  dispose(){this.bank?.dispose();this.renderer.dispose();this.canvas.remove();this.instances.clear();}
}
