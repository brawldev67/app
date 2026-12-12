import {BattlePinsUI} from './battle-pins.mjs';
import {BattleScSprites} from './battle-sc-sprites.mjs';
import {nativePinWireState,nativePinBubbleStep} from './pins/runtime/scene-battle-pins.mjs';
import {selectCameraHero} from './battle-camera.mjs';
const initial=()=>({requestTick:-1,slot:-1,anchorTick:-1,anchorValid:false,bubbleVisible:false,scaleProgress:0,anchorPositionLogic:[0,0,0],anchorOffset:[0,0]});

// Reuse the original bubble artwork, native lifecycle, and Claude's badge-based
// placement/rendering. The recorded cue-plan binding is never repurposed.
export class BattleLivePins extends BattlePinsUI {
  async load() {
    this.base='/live-pins/';
    const [bankResponse,contractResponse]=await Promise.all([fetch(this.base+'manifest.json'),fetch('/pins/contract.json')]);
    if(!bankResponse.ok||!contractResponse.ok)throw Error('Live pin source is unavailable');
    this.manifest=await bankResponse.json();this.contract=await contractResponse.json();
    if(this.manifest.format!=='bsinfo-live-pins')throw Error('Unknown live pin manifest');
    this.bank=new BattleScSprites(this.manifest,{assetBase:this.base,mandatoryHiddenPathsByKey:{[this.manifest.bubbleSpriteKey]:['emote_ph']},allowEmptyText:true,stencilMasks:true});
    // The bank holds every pin (emotes.csv); only the bubble is needed up front.
    await this.bank.prepare(this.manifest.bubbleSpriteKey);
    this.preparedPins=new Set();this.diagnostics.status='ready';return true;
  }
  // Load the pins the loading message equips, without holding up the scene.
  // A pin whose artwork is still loading when it is used starts once it is ready.
  preparePin(id) {
    const pin=this.manifest.pins[id];if(!pin)return null;
    if(!this.pinTasks.has(id))this.pinTasks.set(id,this.bank.prepare(pin.spriteKey).then(()=>{this.preparedPins.add(id);},error=>{
      if(!this.diagnostics.failedIds.includes(id))this.diagnostics.failedIds.push(id);this.diagnostics.failedError=error.message;}));
    return pin;
  }
  // preloadEquipped=false (saved playback): every frame arrives before it is played, so append() loads only the pins
  // the players actually use instead of every equipped pin (several MB of emoji atlases per match).
  async prepareLive(scene,{capacity=24000,preloadEquipped=true}={}) {
    await this.ready;this.capacity=capacity;this.timeline={...scene,frames:[]};this.snapshots=new Map();
    this.states=new Map();this.wire=new Map();this.starts=new Map();this.cues=new Map();this.soundEvents=[];this.previousTime=null;
    this.slots=new Map((scene.pinSlots??[]).map(row=>[row.playerIndex,row.characters]));
    this.diagnostics.binding='current scene slots and current packet commands';this.diagnostics.commands=0;this.diagnostics.missingIds=[];
    this.pinTasks??=new Map();this.diagnostics.failedIds??=[];
    if(preloadEquipped&&this.diagnostics.status==='ready')for(const row of scene.pinSlots??[])for(const character of row.characters??[])for(const slot of character.pins??[])if(slot.id)this.preparePin(String(slot.id));
  }
  append(frames) {
    if(this.diagnostics.status!=='ready')return;
    for(const frame of frames) {
      const output=[],delta=this.previousTime===null?0:Math.max(0,frame.timeMs-this.previousTime)/1000;
      if(frame.complete===false||!Array.isArray(frame.pinState)) {
        this.snapshots.set(frame.tick,this.lastOutput??[]);this.timeline.frames.push(frame);continue;
      }
      for(const player of frame.pinState) {
        const id=player.playerIndex,characters=this.slots.get(id),config=characters?.find(row=>row.characterIndex===player.characterIndex);
        const clips=Array(10).fill(null);
        for(const slot of config?.pins??[]) {const pin=this.manifest.pins[slot.id];if(pin)clips[slot.slot-1]={frameCount:pin.frameCount,framePeriod:1/pin.fps};}
        const priorWire=this.wire.get(id)??{slot:-1,eventTick:-1,flag280:false,flag224:false,flag22c:false,flag100:false};
        const wire=nativePinWireState(priorWire,player);this.wire.set(id,wire);
        if(wire.eventTick>=0&&(wire.eventTick!==priorWire.eventTick||wire.slot!==priorWire.slot)) {
          const ref=config?.pins.find(row=>row.slot===wire.slot),pin=ref&&this.preparePin(String(ref.id));
          if(pin) {this.cues.set(id,{...pin,id:`pin:${wire.eventTick}:${id}`,slot:wire.slot,eventTick:wire.eventTick,
            timeMs:frame.timeMs,sourceElapsedMs:frame.source?.elapsedMs,durationTicks:Math.max(80,Math.trunc(20*pin.frameCount/pin.fps))});this.diagnostics.commands++;
            // The pin's emotes.csv SoundEffect is played by BattleLiveAudio (addPinCues), which consumes this list.
            this.soundEvents.push({id:`pin:${wire.eventTick}:${id}`,timeMs:frame.timeMs,emoteId:String(ref.id)});
            if(this.soundEvents.length>200)this.soundEvents.splice(0,this.soundEvents.length-200);}
          else {this.cues.delete(id);if(ref&&!this.diagnostics.missingIds.includes(ref.id))this.diagnostics.missingIds.push(ref.id);}
        }
        const hero=selectCameraHero(frame.objects??[],id,{roster:this.timeline.roster}).object,p=hero?.position;
        const result=nativePinBubbleStep({previous:this.states.get(id)??initial(),player:{slot:wire.slot,eventTick:wire.eventTick,fieldA8:player.fieldA8},
          anchor:p?{valid:true,positionLogic:[p.x,p.y,p.z??0],offset:[0,0]}:null,currentTick:frame.tick,deltaSeconds:delta,
          visibleSeconds:4,layoutMode:0,suppressed:false,projectedAnchor:[0,0],clips});
        if(result.actions.some(action=>action.call==='0xcc149c'))this.starts.set(id,frame.timeMs);
        this.states.set(id,result.state);const cue=this.cues.get(id);
        // Whether the pin artwork has loaded is checked when drawing (BattlePinsUI.render), not here: the frames of a
        // saved round are all appended long before they are played, while the artwork is still loading.
        if(result.state.bubbleVisible&&cue)output.push({playerIndex:id,cue,objectId:hero?.objectId,state:result.state,scale:result.scale,startTimeMs:this.starts.get(id)??frame.timeMs});
      }
      this.snapshots.set(frame.tick,output);this.lastOutput=output;this.previousTime=frame.timeMs;this.timeline.frames.push(frame);
    }
    if(this.timeline.frames.length>this.capacity)for(const removed of this.timeline.frames.splice(0,this.timeline.frames.length-this.capacity))this.snapshots.delete(removed.tick);
    this.diagnostics.frameStates=this.snapshots.size;
  }
}
