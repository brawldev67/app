import {extractNativeDamageEvents} from './battle-native-damage.mjs';
import {NativeHudText} from './battle-native-text.mjs';
import {nativeStageViewport} from './battle-native-stage.mjs';
import {nativeUpwardDamagePhase} from './battle-native-damage-phase.mjs';
import {buildDamagePresentationPlan,DamagePresentationAccumulator,damageDisplayColor,damageGlyphBounds,DAMAGE_SOURCE_JA} from './battle-damage-presentation.mjs';
import {sha256Hex} from './battle-digest.mjs';
import {SafeDamageAccumulator,buildSafeDamagePlan,safeDamageContextKnown,safeDamageIdentity,activeSafeDamageCues,safeDamagePhase,safeDamageText} from './battle-safe-damage.mjs';

const hpOf = object => object.health ?? object.hp;
const maximumOf = object => object.maxHealth ?? object.maxHp;
const partial = object => object?.partial === true || object?.complete === false || object?.decodeComplete === false;
const respawning = object => object?.respawning === true || object?.isRespawning === true;

function identity(object, roster) {
  if (!Number.isSafeInteger(object?.objectId) || !Number.isSafeInteger(object?.resourceId)) return null;
  const owner = roster.get(object.playerIndex);
  const skin = object.skinOverride?.id ?? object.skinId ?? (owner?.brawlerId === object.resourceId ? owner.skinId : null);
  if (!Number.isSafeInteger(skin)) return null;
  return `${object.objectId}:${object.resourceId}:${skin}`;
}

/** Only the prior accepted snapshot is retained. Gaps establish a new baseline;
 * stale/duplicate generations cannot alter the current match's baseline. */
export class HealthChangeAccumulator {
  constructor({roster=[],generation=null}={}) {
    this.roster=new Map(roster.map(row=>[row.playerIndex,row]));this.generation=generation;this.segmentSerial=0;
    this.previous=new Map();this.previousTick=null;this.previousTime=null;this.lastTick=null;this.lastTime=null;
    this.diagnostics={observedEvents:0,nativeEvents:0,nativePrioritySuppressions:0,invalidNativeFrames:0};
    this.live={receivedFrames:0,acceptedFrames:0,droppedFrames:0,generationDrops:0,staleTickDrops:0,invalidFrames:0};
  }
  breakContinuity(){this.previous.clear();this.previousTick=null;this.previousTime=null;}
  append(frame) {
    const events=[],{roster,diagnostics}=this;this.live.receivedFrames++;
    if(this.generation!==null&&frame?.generation!==this.generation){this.live.droppedFrames++;this.live.generationDrops++;return events;}
    if (!Number.isInteger(frame.tick) || !Number.isFinite(frame.timeMs) || !Array.isArray(frame.objects)) {
      this.breakContinuity();this.live.droppedFrames++;this.live.invalidFrames++;return events;
    }
    if(this.generation!==null&&this.lastTick!==null&&frame.tick<=this.lastTick){this.live.droppedFrames++;this.live.staleTickDrops++;return events;}
    if(this.generation!==null&&this.lastTime!==null&&frame.timeMs<this.lastTime){
      this.breakContinuity();this.live.droppedFrames++;this.live.invalidFrames++;this.lastTick=frame.tick;return events;}
    this.lastTick=frame.tick;this.lastTime=frame.timeMs;this.live.acceptedFrames++;
    let native;
    try {native = extractNativeDamageEvents(frame).events;}
    catch {diagnostics.invalidNativeFrames++;this.breakContinuity();return events;}
    const nativeActors = new Set(native.map(event => event.actorId)), current = new Map();
    const continuous = frame.complete === true && !partial(frame) && frame.checksumMatched !== false
      && frame.tick === this.previousTick + 1 && this.previousTime !== null && frame.timeMs > this.previousTime;
    if (frame.complete === true && !partial(frame) && frame.checksumMatched !== false) {
      for (const object of frame.objects) {
        const key = identity(object, roster), hp = hpOf(object), maximum = maximumOf(object);
        if (object.kind !== 'character' || !key || partial(object) || respawning(object)
            || !Number.isSafeInteger(hp) || hp < 0 || !Number.isSafeInteger(maximum) || maximum <= 0
            || hp > 0 && (object.dead === true || object.alive === false)) continue;
        const old = this.previous.get(object.objectId);
        const linked = continuous && old?.identity === key && old.hp > 0;
        const segment = linked ? old.segment : {id: ++this.segmentSerial, startTick: frame.tick, endTick: frame.tick};
        segment.endTick = frame.tick;
        current.set(object.objectId, {identity: key, hp, maximum, segment});
        if (!linked || hp === old.hp) continue;
        if (nativeActors.has(object.objectId)) {diagnostics.nativePrioritySuppressions++; continue;}
        events.push({id: `hp:${frame.tick}:${object.objectId}`, kind: 'observed-hp-change', tick: frame.tick,
          timeMs: frame.timeMs, actorId: object.objectId, resourceId: object.resourceId, identity: key, segment,
          amount: hp - old.hp, previousHP: old.hp, currentHP: hp,teamIndex:object.teamIndex,
          previousMaximumHP:old.maximum,currentMaximumHP:maximum});
        diagnostics.observedEvents++;
      }
    }
    for (const event of native) {
      const object = frame.objects.find(row => row.objectId === event.actorId);
      events.push({...event, id: `native:${event.id}`, kind: 'native-damage-event', timeMs: frame.timeMs,
        resourceId: object?.resourceId, identity: identity(object, roster), segment: current.get(event.actorId)?.segment ?? null});
      diagnostics.nativeEvents++;
    }
    this.previous = current; this.previousTick = frame.tick; this.previousTime = frame.timeMs;
    if(this.generation!==null)for(const event of events)event.generation=this.generation;
    events.sort((a,b)=>String(a.id).localeCompare(String(b.id)));
    return events;
  }
}

/** Offline uses the same transition state as live; no inferred hit metadata. */
export function buildHealthChangePlan(timeline) {
  const state=new HealthChangeAccumulator({roster:timeline?.roster??[]}),events=[];
  for(const frame of timeline?.frames??[])events.push(...state.append(frame));
  events.sort((a, b) => a.timeMs - b.timeMs || a.tick - b.tick || String(a.id).localeCompare(String(b.id)));
  return {events,roster:state.roster,diagnostics:state.diagnostics};
}

const explanation = '±付きは連続した観測のHP差です。1発ごとのダメージ・攻撃者・クリティカル・回復行動を表しません。実ダメージイベントがある箇所は元の数字/TID表記を優先します。';

/** Reference floating labels attached to current visible health labels.
 * Fixed viewer rise/fade replaces neither original RNG nor render cadence. */
export class BattleDamageUI {
  constructor(parent, {redraw = () => {},maxLiveEvents=24000} = {}) {
    // General spectator floating numbers remain disabled. Heist safes have a
    // separate received-event path; the shared healing event stream is retained.
    this.numbersEnabled = false;
    this.safeNumbersEnabled = true;this.safeCues=[];this.safeScene=null;this.safeState=null;
    this.observedEnabled = false; this.events = []; this.cues=[];this.roster = new Map(); this.redraw = redraw;this.inkBounds=new WeakMap();
    this.maxLiveEvents=maxLiveEvents;this.liveGeneration=null;this.prepareEpoch=0;
    this.text = new NativeHudText({fontFamily: 'BSInfoHealthLilita, BSInfoHealthFallback, sans-serif', maxEntries: 128});
    this.diagnostics = {status: 'unbound', visible: 0, active: [], observedEnabled: false, numbersEnabled: false,
      interpretation: 'observed net HP change; not per-hit damage or an inferred attacker/critical',
      nativeEventPriority: true, nativeAnimationParity: false,
      placement: 'current visible health-label top reference; original damage owner projection is not supplied',
      originalRandomSeedRecovered: false, originalRenderCadenceRecovered: false};
    this.control = document.createElement('label'); this.control.className = 'battle-hp-change-control';
    this.control.title = explanation; this.control.hidden = true;
    Object.assign(this.control.style, {position: 'absolute', right: '12px', top: '54px', zIndex: '7',
      flexDirection: 'row', whiteSpace: 'nowrap', alignItems: 'center', gap: '4px', padding: '4px 6px', borderRadius: '4px',
      background: 'rgba(8,25,29,.76)', color: '#effff6', font: '11px system-ui, sans-serif', cursor: 'pointer'});
    this.checkbox = document.createElement('input'); this.checkbox.type = 'checkbox'; this.checkbox.checked = true;
    this.checkbox.setAttribute('aria-label', '観測HP増減の表示'); this.checkbox.style.margin = '0';
    const title = document.createElement('span'); title.textContent = 'HP増減';
    const minus = document.createElement('span'); minus.textContent = '−'; minus.style.color = '#eeeeee';
    const plus = document.createElement('span'); plus.textContent = '+'; plus.style.color = '#22cc22';
    this.control.append(this.checkbox, title, minus, plus);
    for (const type of ['pointerdown', 'click', 'dblclick', 'keydown']) this.control.addEventListener(type, event => event.stopPropagation());
    this.checkbox.addEventListener('change', () => {
      this.observedEnabled = this.checkbox.checked; this.diagnostics.observedEnabled = this.observedEnabled; this.redraw();
    });
    this.ready=this.loadSource().catch(error=>{this.diagnostics.sourceStatus='unavailable';this.diagnostics.sourceError=error.message;return false;});
  }

  async loadSource(){
    const response=await fetch('/damage-ui/source.json');if(!response.ok)throw Error('Damage source HTTP '+response.status);
    const bytes=await response.arrayBuffer();
    if(await sha256Hex(bytes)!=='b22114907879fed9822e4f9c25729bc7f71d0ec0bab75c6664017865313a0523')throw Error('Damage source SHA differs');
    const source=JSON.parse(new TextDecoder().decode(bytes));
    if(source.format!=='bsinfo-native-damage-ui-source'||source.textField.size!==24||source.textField.align!==2)throw Error('Damage source field contract differs');
    if(this.disposed)return false;this.source=source;
    Object.assign(this.diagnostics,{sourceStatus:'ready',sourceTextField:source.textField.id,sourceFontSize:source.textField.size,
      sourceChildMatrix:source.childMatrix,configurationSource:source.configurationSource,localizationSource:DAMAGE_SOURCE_JA.sourceSha256});
    return true;
  }

  async prepareTimeline(timeline) {
    const epoch=++this.prepareEpoch;
    await this.ready;
    if(this.disposed||epoch!==this.prepareEpoch)return this.diagnostics;
    if (timeline === this.timeline) return this.diagnostics;
    this.timeline = timeline;this.liveGeneration=null;this.liveState=null;this.livePresentation=null;this.liveSceneKey=null;
    const plan = buildHealthChangePlan(timeline); this.events = plan.events; this.roster = plan.roster;
    this.cues=buildDamagePresentationPlan(this.events);
    this.safeScene=timeline;this.safeState=null;const safePlan=buildSafeDamagePlan(timeline);this.safeCues=safePlan.cues;
    this.diagnostics.safeDamage={...safePlan.diagnostics,contextKnown:safeDamageContextKnown(timeline)};
    this.control.hidden = true;
    this.control.style.display = this.control.hidden ? 'none' : 'flex';
    Object.assign(this.diagnostics, {status: !timeline?.frames?.length ? 'unbound' : this.source?'ready':'source-unavailable', ...plan.diagnostics,
      visible: 0, active: [], generation: 'one pass over source timeline; seek does not create events'});
    return this.diagnostics;
  }

  async prepareLive(scene) {
    if(scene?.format!=='bsinfo-live-scene'||scene.version!==1||!Number.isInteger(scene.generation)||!Array.isArray(scene.roster))
      throw Error('Live health requires bsinfo-live-scene version1');
    const key=JSON.stringify([scene.generation,scene.mapId,scene.roster.map(row=>[row.playerIndex,row.brawlerId,row.skinId])]);
    if(this.liveSceneKey===key)return this.livePrepareTask??this.diagnostics;
    const epoch=++this.prepareEpoch;this.liveSceneKey=key;this.liveGeneration=scene.generation;this.timeline=null;
    this.events=[];this.cues=[];this.diagnostics.active=[];this.diagnostics.visible=0;
    this.liveState=new HealthChangeAccumulator({roster:scene.roster,generation:scene.generation});this.roster=this.liveState.roster;
    this.livePresentation=new DamagePresentationAccumulator();this.diagnostics.status='preparing-live';
    this.safeScene=scene;this.safeState=new SafeDamageAccumulator(scene);this.safeCues=[];
    this.diagnostics.safeDamage=this.safeState.diagnostics;
    this.livePrepareTask=this.ready.then(()=>{
      if(this.disposed||epoch!==this.prepareEpoch)return this.diagnostics;
      this.control.hidden=true;this.control.style.display='none';
      Object.assign(this.diagnostics,{status:this.source?'ready':'source-unavailable',generation:scene.generation,
        planMode:'live-incremental',...this.liveState.diagnostics,live:this.liveState.live,retainedEvents:0,prunedEvents:0,
        eventHistoryCapacity:this.maxLiveEvents,planPolicy:'only appended frames; no recording timeline reconstruction'});
      return this.diagnostics;
    });
    return this.livePrepareTask;
  }

  appendLiveFrames(frames,{minimumTick,minimumTimeMs}={}) {
    if(!Array.isArray(frames))throw Error('Live health frame batch must be an array');
    if(this.disposed||!this.liveState||this.diagnostics.status==='preparing-live')
      return {events:[],cues:[],acceptedFrames:0,droppedFrames:frames.length,reason:'live-not-ready'};
    const state=this.liveState,accepted=state.live.acceptedFrames,dropped=state.live.droppedFrames,events=[];
    for(const frame of frames)events.push(...state.append(frame));
    const cues=this.livePresentation.append(events);this.events.push(...events);this.cues.push(...cues);
    for(const frame of frames)this.safeCues.push(...this.safeState.append(frame));
    let safeRemove=0;
    while(safeRemove<this.safeCues.length){const cue=this.safeCues[safeRemove];
      const expired=Number.isFinite(minimumTimeMs)?(cue.endTimeMs??cue.event.timeMs+cue.lifetimeSeconds*1000)<minimumTimeMs:
        Number.isInteger(minimumTick)?cue.event.tick<minimumTick-32:false;
      if(!expired)break;safeRemove++;}
    safeRemove=Math.max(safeRemove,this.safeCues.length-this.maxLiveEvents);
    if(safeRemove>0)this.safeCues.splice(0,safeRemove);
    // Match the caller's retained playback window, including cues still alive
    // at its first frame. Tick-only callers retain an additional32-tick pad.
    let remove=0;
    while(remove<this.cues.length){const cue=this.cues[remove];
      const expired=Number.isFinite(minimumTimeMs)?cue.event.timeMs+cue.lifetimeSeconds*1000<minimumTimeMs:
        Number.isInteger(minimumTick)?cue.event.tick<minimumTick-32:false;
      if(!expired)break;remove++;}
    remove=Math.max(remove,this.cues.length-this.maxLiveEvents);
    if(remove>0){this.events.splice(0,remove);this.cues.splice(0,remove);this.diagnostics.prunedEvents+=remove;}
    this.livePresentation.prune(state.lastTime);
    Object.assign(this.diagnostics,{...state.diagnostics,retainedEvents:this.events.length,lastTick:state.lastTick,lastTimeMs:state.lastTime});
    return {events,cues,acceptedFrames:state.live.acceptedFrames-accepted,droppedFrames:state.live.droppedFrames-dropped};
  }

  renderSafeNumbers(context,{frame,health,viewport,pixelRatio,viewTeamIndex,camera,mapYDirection}){
    if(!this.safeNumbersEnabled||!safeDamageContextKnown(this.safeScene))return;
    const rows=activeSafeDamageCues(this.safeCues,frame,this.safeScene);
    const stage=nativeStageViewport({width:viewport[0],height:viewport[1],pixelRatio}),field=this.source.textField;
    this.diagnostics.safeNumberPolicy='Heist safe received damage only; no observed HP delta, healing or camera-team fallback';
    this.diagnostics.safePhasePolicy='source owner/directional placement and native grouping; reference packet clock and per-popup seeded RNG';
    this.diagnostics.safeRetainedCues=this.safeCues.length;
    const time=frame.presentationTimeMs??frame.timeMs;
    for(const {cue,object,ageMs}of rows){
      const event=cue.event,color=damageDisplayColor({...event,critical:cue.updates?.at(-1)?.critical??event.critical},viewTeamIndex);
      const text=safeDamageText(cue,time);
      const options={fontSize:field.size,rasterScale:stage.pointSize,color,outlineColor:'#000000',outline:field.outline};
      const glyph=this.text.raster(text,options);
      let ink=this.inkBounds.get(glyph);
      if(!ink){
        const w=glyph.canvas.width,h=glyph.canvas.height,pixels=glyph.canvas.getContext('2d').getImageData(0,0,w,h).data;
        ink=[w,h,0,0];
        for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]){
          ink[0]=Math.min(ink[0],x);ink[1]=Math.min(ink[1],y);ink[2]=Math.max(ink[2],x+1);ink[3]=Math.max(ink[3],y+1);
        }
        this.inkBounds.set(glyph,ink);
      }
      const textBounds=damageGlyphBounds(this.source,glyph,ink);
      const phase=safeDamagePhase({cue,object,scene:this.safeScene,mapYDirection,stage,textBounds,ageMs,viewTeamIndex,source:this.source,
        viewMatrix:camera?.matrixWorldInverse?.elements,projectionMatrix:camera?.projectionMatrix?.elements,
        healthRootY:health?.objects?.[event.actorId]?.sourceHealthBarOffsetY});
      if(!phase||phase.finished||phase.alphaByte<=0)continue;
      context.save();context.globalAlpha=phase.alphaByte/255;context.transform(...stage.cssMatrix);
      context.transform(...phase.matrix);context.transform(...this.source.childMatrix);
      this.text.draw(context,text,(field.bounds[0]+field.bounds[2])/2,field.bounds[1],options);context.restore();
      this.diagnostics.active.push({id:event.id,kind:event.kind,tick:event.tick,actorId:event.actorId,text,
        safeOnly:true,ageMs,x:phase.matrix[4]*stage.cssScale,y:phase.matrix[5]*stage.cssScale,
        color:phase.color,alphaByte:phase.alphaByte,anchor:phase.anchor,direction:phase.direction,
        startOffset:phase.startOffset,endOffset:phase.endOffset,textBounds,baseScale:cue.baseScale,
        popupScale:phase.matrix[0],lifetimeSeconds:cue.lifetimeSeconds,spacingIndex:cue.spacingIndex,
        anchorBasis:phase.geometryBasis,sourceFontSize:field.size,sourceChildMatrix:this.source.childMatrix,
        receivedAmount:event.amount,receivedAngle:event.angle,receivedGroup:event.group,
        immune:event.immune,critical:event.critical,healthDifferenceFallback:false,
        originalRandomFactorRecovered:false,referenceRandomFactor:1,originalRenderCadenceRecovered:false,
        nativePopupMergeHistoryRecovered:false,nativeCriticalPopShakeRecovered:false});
    }
    this.diagnostics.visible=this.diagnostics.active.length;
    this.diagnostics.safeVisible=this.diagnostics.visible;
  }


  render(context, {frame, health, viewport, pixelRatio = 1, viewTeamIndex = null, camera, mapYDirection} = {}) {
    this.diagnostics.active = []; this.diagnostics.visible = 0;this.diagnostics.safeVisible=0;
    if (this.disposed || !frame || this.diagnostics.status !== 'ready') return;
    if(this.liveGeneration!==null&&frame.generation!==this.liveGeneration)return;
    this.renderSafeNumbers(context,{frame,health,viewport,pixelRatio,viewTeamIndex,camera,mapYDirection});
    if(!this.numbersEnabled)return;
    const time = frame.presentationTimeMs ?? frame.timeMs,maximumLife=1080;
    if (!Number.isFinite(time) || !Number.isInteger(frame.tick)) return;
    let low = 0, high = this.cues.length;
    while (low < high) {const mid = (low + high) >>> 1; if (this.cues[mid].event.timeMs <= time) low = mid + 1; else high = mid;}
    const actors = new Map((frame.objects ?? []).map(object => [object.objectId, object]));
    const active = new Map();
    for (let i = low - 1; i >= 0 && time - this.cues[i].event.timeMs <= maximumLife; i--) {
      const cue=this.cues[i],event=cue.event,label = health?.objects?.[event.actorId], object = actors.get(event.actorId);
      if(time-event.timeMs>=cue.lifetimeSeconds*1000)continue;
      if(this.safeNumbersEnabled&&safeDamageContextKnown(this.safeScene)&&safeDamageIdentity(object))continue;
      if (event.kind === 'observed-hp-change' && !this.observedEnabled || !label?.visible || !label.barBounds || !object) continue;
      if (frame.tick < event.tick || respawning(object) || event.resourceId !== object.resourceId) continue;
      if (event.identity && event.identity !== identity(object, this.roster)) continue;
      if (event.segment && frame.tick > event.segment.endTick) continue;
      const rows = active.get(event.actorId) ?? [];
      if (rows.length < 3) {rows.push(cue); active.set(event.actorId, rows);}
    }
    const stage=nativeStageViewport({width:viewport[0],height:viewport[1],pixelRatio}),field=this.source.textField;
    this.diagnostics.stage={pointSize:stage.pointSize,cssScale:stage.cssScale,basis:stage.viewportMapping};
    this.diagnostics.phasePolicy='ordinary native upward math; reference label anchor, onset, spacing clock and distance factor1';
    for (const [actorId, rows] of active) {
      const label = health.objects[actorId], bar = label.barBounds;
      for (let index = rows.length - 1; index >= 0; index--) {
        const cue=rows[index],event=cue.event,age=Math.max(0,time-event.timeMs),text=cue.text,color=damageDisplayColor(event,viewTeamIndex);
        const options={fontSize:field.size,rasterScale:stage.pointSize,color,outlineColor:'#000000',outline:field.outline};
        const glyph=this.text.raster(text,options);
        let ink=this.inkBounds.get(glyph);
        if(!ink){
          const w=glyph.canvas.width,h=glyph.canvas.height,pixels=glyph.canvas.getContext('2d').getImageData(0,0,w,h).data;
          ink=[w,h,0,0];
          for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]){ink[0]=Math.min(ink[0],x);ink[1]=Math.min(ink[1],y);ink[2]=Math.max(ink[2],x+1);ink[3]=Math.max(ink[3],y+1);}
          this.inkBounds.set(glyph,ink);
        }
        const textBounds=damageGlyphBounds(this.source,glyph,ink),top=Math.min(bar.y,label.bounds?.y??bar.y);
        const anchor=[(bar.x+bar.width/2)/stage.cssScale,top/stage.cssScale];
        const phase=nativeUpwardDamagePhase({ageSeconds:age/1000,deltaSeconds:0,lifetimeSeconds:cue.lifetimeSeconds,baseScale:cue.baseScale,
          gravityDrop:cue.gravityDrop,anchor,startOffset:cue.startOffset,endOffset:cue.endOffset,
          viewport:[0,0,stage.logicalWidth,stage.logicalHeight],textBounds,amount:cue.magnitude},this.source.phaseDefaults);
        if(phase.finished||phase.alphaByte<=0)continue;
        context.save();context.globalAlpha=phase.alphaByte/255;
        context.transform(...stage.cssMatrix);context.transform(...phase.matrix);context.transform(...this.source.childMatrix);
        this.text.draw(context,text,(field.bounds[0]+field.bounds[2])/2,field.bounds[1],options);
        context.restore();
        this.diagnostics.active.push({id: event.id, kind: event.kind, tick: event.tick, actorId, text,
          ageMs:age,x:phase.matrix[4]*stage.cssScale,y:phase.matrix[5]*stage.cssScale,color,alphaByte:phase.alphaByte,
          sourceFontSize:field.size,rasterStagePointSize:stage.pointSize,cssFontSize:field.size*phase.matrix[0]*stage.cssScale,
          baseScale:cue.baseScale,popupScale:phase.matrix[0],lifetimeSeconds:cue.lifetimeSeconds,spacingIndex:cue.spacingIndex,
          phaseScope:cue.phaseScope,textBounds,anchorBasis:'current visible label top reference',originalRandomFactorRecovered:false,
          previousHP:event.previousHP,currentHP:event.currentHP,previousMaximumHP:event.previousMaximumHP,currentMaximumHP:event.currentMaximumHP,
          critical: event.kind === 'native-damage-event' ? event.critical : undefined});
      }
    }
    this.diagnostics.visible = this.diagnostics.active.length;
  }

  dispose() {this.disposed = true;this.prepareEpoch++;this.liveState=null;this.livePresentation=null;
    this.safeState=null;this.safeScene=null;this.safeCues=[];
    this.control.remove(); this.text.dispose(); this.events = [];this.cues=[];this.roster.clear(); this.diagnostics.status = 'disposed';}
}
