import {cameraHeroProof} from './battle-camera.mjs';
import {nativeFloorWorldMatrix,nativeSpectatorFloorState} from './battle-native-hud-state.mjs';
import {nativeFullInvisible} from './battle-visibility.mjs';

/** Only an explicit recorded active flag enables the extra overcharge art.
 * Equipment ownership is not inferred from readiness, appearance or HP. */
export function observedOverchargeActivity(actor, tick) {
  let active = null, startTick = null;
  for (const state of actor?.changes ?? []) {
    if (state.tick > tick) break;
    const next = state.inputs?.overchargeActive;
    if (next === true && active !== true) startTick = state.tick;
    if (next !== true) startTick = null;
    active = typeof next === 'boolean' ? next : null;
  }
  return {known: active !== null, active: active === true, startTick,
    source: 'recorded Character overchargeActive/flag_346'};
}

/** Source frames with a declared viewer phase: intro then source child loops.
 * This does not pretend the original hidden-clip clocks were recorded. */
export function referenceFloorIndicatorFrames(manifest, variant, child, ageSeconds, {rootFrame} = {}) {
  const entry = manifest.variants[variant]?.children[child], frames = {};
  if (!entry) return frames;
  const visit = (id, path, root) => {
    const node = manifest.nodes[id]; if (!node || node.kind === 'shape') return;
    const steps = Math.max(0, Math.floor(ageSeconds * node.fps));
    const frame = node.frames.length === 1 ? 0 : root && Number.isInteger(rootFrame) ? Math.min(node.frames.length - 1, Math.max(0, rootFrame))
      : root ? Math.min(node.frames.length - 1, steps + 1) : steps % node.frames.length;
    frames[path] = frame;
    for (const [index] of node.frames[frame]) visit(node.children[index][0], path + '/' + index, false);
  };
  visit(entry.nodeId, child, true);
  return frames;
}

/** Recording-bound metadata, with explicit zero distinct from unavailable.
 * Matching the recorded loading and end references establishes equipped cards,
 * not a trigger, cooldown, or active effect. */
export function bindFloorBuffyEquipment(sidecar, timeline) {
  const source=sidecar?.source, names=timeline?.source?.playerNames;
  if(sidecar?.format!=='bsinfo-recorded-floor-equipment'||sidecar.version!==1||source?.loadingEndEquipmentEqual!==true
    ||source.mapId!==timeline?.mapId||source.decodedFramesSha256!==timeline?.source?.sourceFiles?.find(row=>row.role==='decoded')?.sha256
    ||!names?.payloadSha256||source.loading?.payloadSha256!==names.payloadSha256||source.loading?.sequence!==names.sequence
    ||source.recordingSha256!==names.recordingSha256)throw Error('Floor equipment recording binding differs');
  const players=new Map();
  for(const row of sidecar.players??[]){
    const roster=timeline.roster?.find(player=>player.playerIndex===row.playerIndex);
    if(!Number.isInteger(row.playerIndex)||players.has(row.playerIndex)||roster?.brawlerId!==row.resourceId||roster?.skinId!==row.skinId)
      throw Error('Floor equipment roster differs');
    for(const slot of ['gadget','starPower','hypercharge']){
      const id=row.equipment?.buffies?.[slot]?.id;
      if(id!==0&&!(Number.isInteger(id)&&Math.floor(id/1000000)===23))throw Error('Floor Buffy card reference missing or invalid');
    }
    players.set(row.playerIndex,row);
  }
  return players;
}

export function floorBuffyEquipmentForObject(players,object) {
  const row=players?.get(object.playerIndex);
  return row?.resourceId===object.resourceId&&row?.skinId===object.skinOverride?.id?row.equipment:null;
}

/** Replaces only an existing ready indicator, never creates an active state. */
export function selectBuffyFloorIndicators(children,equipment) {
  const card=equipment?.buffies?.hypercharge?.id,known=Number.isInteger(card),equipped=known&&card>0;
  const replacements=[],selected=children.map(name=>{
    const target=equipped?{oc_ready:'oc_buffed_ready',oc_ulti_ready:'oc_ulti_buffed_ready'}[name]:null;
    if(target)replacements.push({source:name,target});return target??name;
  });
  return {children:selected,replacements,known,equipped,card:known?card:null};
}

export function observedFloorIndicatorStart(actor,tick,name) {
  let visible=false,startTick=null;
  for(const state of actor?.changes??[]){
    if(state.tick>tick)break;
    const next=state.baseVisible===true&&state.indicators?.[name]===true;
    if(next&&!visible)startTick=state.tick;
    if(!next)startTick=null;
    visible=next;
  }
  return startTick;
}

const observedIdentity=object=>`${object.playerIndex}:${object.objectId}:${object.resourceId}:${object.skinOverride?.id??'unknown'}`;

/** A once-per-timeline index makes seeking independent of the viewing order.
 * Discontinuous, missing, dead or partial observations do not bridge an effect. */
export function buildObservedFloorActivity(timeline) {
  const intervals=new Map();let previous=new Map();
  for(const frame of timeline.frames??[]){
    const current=new Map();
    if(frame.complete!==false&&Number.isInteger(frame.tick)&&Number.isFinite(frame.timeMs)){
      for(const object of frame.objects??[]){
        if(object.kind!=='character'||!(object.health>0)||object.renderState?.flag_346!==true)continue;
        const key=observedIdentity(object),prior=previous.get(key);
        let interval=prior?.lastTick===frame.tick-1?prior:null;
        if(!interval){interval={startTick:frame.tick,lastTick:frame.tick,startTimeMs:frame.timeMs};
          const rows=intervals.get(key)??[];rows.push(interval);intervals.set(key,rows);}
        interval.lastTick=frame.tick;current.set(key,interval);
      }
    }
    previous=current;
  }
  return intervals;
}

// Non-Hero characters whose characters.csv HealthBar row is Medium (the only row; its bottom clips are
// teammate_info_badge_btm / enemy_info_badge_btm player_circle) and whose Type is a summon (Minion_*
// except Minion_LastStand, which has its own friendly clip, or ArenaMinion). Mailbox 0470,
// private/floor-npc-0461. The four ordinary Heist safes also use Medium; other boxes/bosses remain outside this binding.
// Node scale = max(1, CollisionRadius * 0.006) * (FloorIndicatorScale / 100 when positive); listed below when not 1.
const SUMMON_FLOOR_RANGES = [[117,122],[124,124],[126,127],[130,133],[136,145],[152,153],[156,163],[167,168],[170,170],[176,177],
  [179,179],[182,187],[191,193],[196,199],[203,204],[206,206],[208,208],[211,211],[213,216],[218,218],[220,223],[225,225],[228,228],
  [231,232],[234,237],[239,244],[251,255],[269,272],[274,274],[276,279],[283,284],[294,295],[297,297],[300,301],[310,310],[318,318],
  [330,333],[344,344],[346,347],[350,353],[361,361],[379,380],[382,382],[387,388],[395,395],[397,397],[412,415],[422,422],[429,430],
  [441,446],[454,454],[468,469],[476,476]];
const SUMMON_FLOOR_SCALES = new Map([...SUMMON_FLOOR_RANGES.flatMap(([a,b])=>Array.from({length:b-a+1},(_,i)=>[16000000+a+i,1])),
  ...Object.entries({134:1.02,135:1.17,150:1.32,154:1.02,155:1.17,169:1.32,224:1.32,229:1.32,230:1.32,264:.6,265:.6,296:1.2,303:1.2,
    304:1.2,311:1.104,354:1.2,373:1.2,374:1.05,386:1.2,410:.06,411:.06,447:1.2}).map(([id,scale])=>[16000000+Number(id),scale])]);
// Safe/SafeVoxel/SafeDeepsea/SafeKatanaKingdom: Pvp_Base, Medium, radius160, empty FloorIndicatorScale.
// 70.757 870d38/f0e73c and 87124c/873ecc select the same team bottom clip; 87cfe8..87d014 permits its floor.
const HEIST_SAFE_FLOOR_IDS = new Set([16000123,16000212,16000226,16000273]);
/** Non-Hero floor ring: alive, team relation known, not fully invisible; position is the drawn XY at height 0. */
export function observedSummonFloorState(object,viewTeamIndex) {
  const safe=HEIST_SAFE_FLOOR_IDS.has(object?.resourceId);
  const scale=object?.kind==='character'?(safe?1:SUMMON_FLOOR_SCALES.get(object.resourceId)):undefined;
  if(scale===undefined||object.renderState?.characterType===0)return null;
  if(!(Number.isFinite(object.health)&&object.health>0))return {visible:false,reason:'not-alive'};
  if(!Number.isInteger(object.teamIndex)||object.teamIndex<0||!Number.isInteger(viewTeamIndex)||viewTeamIndex<0)
    return {visible:false,reason:'team-relation-unavailable'};
  const status=object.statusEffectState,state=object.renderState??{};
  if(nativeFullInvisible({...status,flag240:state.flag_240,field250:state.field_250,field258:state.field_258})===true)
    return {visible:false,reason:'full-invisible'};
  if(!Number.isFinite(object.position?.x)||!Number.isFinite(object.position?.y))return {visible:false,reason:'position-unavailable'};
  return {visible:true,variant:object.teamIndex===viewTeamIndex?'ally':'enemy',scale,
    ...(safe?{source:'heist-safe-HealthBar-Medium'}:{})};
}
export function summonFloorWorldMatrix(object,scale,cameraFlip) {
  const matrix=nativeFloorWorldMatrix({tilePosition:[object.position.x/300,object.position.y/300,0],cameraFlip});
  matrix[0]*=scale;matrix[5]*=scale;return matrix;
}

/** Base art uses actual Hero/team/HP inputs. Missing ready flags do not become
 * false/true substitutes or activation inferred from the equipped cards. */
export function observedHeroFloorState(object,frame,roster,viewTeamIndex,activity) {
  const heroProof=cameraHeroProof(object,roster);
  if(!heroProof)return {visible:false,reason:'outside-observed-Hero'};
  if(!(Number.isFinite(object.health)&&object.health>0))return {visible:false,reason:'not-alive'};
  if(!Number.isInteger(object.teamIndex)||object.teamIndex<0||!Number.isInteger(viewTeamIndex)||viewTeamIndex<0)
    return {visible:false,reason:'team-relation-unavailable'};
  const active=object.renderState?.flag_346,rows=activity?.get(observedIdentity(object))??[];
  const interval=active===true?rows.find(row=>row.startTick<=frame.tick&&row.lastTick>=frame.tick):null;
  const ageSeconds=interval?Math.max(0,((frame.presentationTimeMs??frame.timeMs)-interval.startTimeMs)/1000):0;
  return {visible:true,variant:object.teamIndex===viewTeamIndex?'ally':'enemy',heroProof,
    overcharge:{known:typeof active==='boolean',active:active===true,startTick:interval?.startTick??null,ageSeconds},
    readiness:'not supplied by this reference path; no ready indicators selected'};
}

/** Adapt retained fields to the existing native controller contract. The
 * equipment's explicit zero may identify a character without overcharge;
 * ownership never substitutes for flag345/346 or the player's ready flag. */
export function retainedNativeFloorState(object,frame,roster,viewTeamIndex,ownPlayerIndex) {
  const row=frame.hudState?.playerState?.find(player=>player.playerIndex===object.playerIndex);
  const sameTeam=row&&(!Number.isInteger(row.teamIndex)||row.teamIndex===object.teamIndex);
  const player=sameTeam?{playerIndex:row.playerIndex,raw:{reads:typeof row.flag_151==='boolean'?[{tag:'0x151',value:row.flag_151}]:[]}}:undefined;
  const owner=roster.find(player=>player.playerIndex===object.playerIndex);
  const card=owner?.brawlerId===object.resourceId&&owner?.skinId===object.skinOverride?.id?owner.equipment?.hypercharge?.id:undefined;
  const hasOvercharge=card===0?false:Number.isInteger(card)&&Math.floor(card/1000000)===23?true:undefined;
  return nativeSpectatorFloorState({...object,raw:object.renderState??{}},player,{viewTeamIndex,
    ownPlayerIndex:Number.isInteger(ownPlayerIndex)?ownPlayerIndex:null,hasOvercharge,visible:frame.complete!==false});
}

/** Compact selected-clip intervals supply a declared reference phase. Their
 * gates come only from the existing native helper, not from the interval clock. */
export function buildRetainedFloorReadiness(timeline) {
  const intervals=new Map(),roster=timeline.roster??[],viewTeamIndex=timeline.observerContext?.loadingOwnPlayerTeam;
  const ownPlayerIndex=timeline.observerContext?.ownPlayerIndex;let previous=new Map();
  const counts={inputComplete:0,inputMissing:0,intervals:0};
  for(const frame of timeline.frames??[]){
    const current=new Map();
    if(frame.complete!==false&&Number.isInteger(frame.tick)&&Number.isFinite(frame.timeMs))for(const object of frame.objects??[]){
      if(object.kind!=='character'||object.renderState?.characterType!==0||!(object.health>0))continue;
      const state=retainedNativeFloorState(object,frame,roster,viewTeamIndex,ownPlayerIndex);
      if(!state.inputs){counts.inputMissing++;continue;}counts.inputComplete++;
      for(const [name,visible] of Object.entries(state.indicators)){
        if(!visible)continue;
        const key=observedIdentity(object)+':'+name,prior=previous.get(key);
        let interval=prior?.lastTick===frame.tick-1?prior:null;
        if(!interval){interval={objectId:object.objectId,playerIndex:object.playerIndex,child:name,startTick:frame.tick,lastTick:frame.tick,startTimeMs:frame.timeMs};
          const rows=intervals.get(key)??[];rows.push(interval);intervals.set(key,rows);counts.intervals++;}
        interval.lastTick=frame.tick;current.set(key,interval);
      }
    }
    previous=current;
  }
  return {intervals,ownPlayerIndex,viewTeamIndex,counts};
}

export function retainedFloorIndicatorAge(history,object,frame,child) {
  const interval=history?.intervals.get(observedIdentity(object)+':'+child)?.find(row=>row.startTick<=frame.tick&&row.lastTick>=frame.tick);
  return {startTick:interval?.startTick??null,ageSeconds:interval?Math.max(0,((frame.presentationTimeMs??frame.timeMs)-interval.startTimeMs)/1000):0};
}

/** Reuses the native shadow scale producer. Every 3D Character gets it: heroes, turrets, Mr. P's base and porters (Astra 0282).
 * The returned world matrix contains scale once; ground translation is intact. */
export function sourceHeroShadowState(metadata,object,cameraFlip=false) {
  const row=metadata?.characters?.[object.resourceId],radius=row?.collisionRadius;
  if(!Number.isInteger(radius)||radius<=0)
    return {available:false,reason:'source-collision-radius-unavailable',policy:'skip-unknown-radius'};
  if(![object.position?.x,object.position?.y].every(Number.isFinite))
    return {available:false,reason:'source-position-unavailable',policy:'skip-unknown-position'};
  const scale=Math.max(1,Math.fround(Math.fround(radius)*Math.fround(.006)));
  const nativeWorldMatrix=nativeFloorWorldMatrix({tilePosition:[object.position.x/300,object.position.y/300,0],cameraFlip});
  nativeWorldMatrix[0]=Math.fround(nativeWorldMatrix[0]*scale);nativeWorldMatrix[5]=Math.fround(nativeWorldMatrix[5]*scale);
  return {available:true,nativeWorldMatrix,stateEvidence:{source:'native ui.sc/player_shadow layer1 flag1',
    collisionRadius:radius,scale,scaleSource:'source characters.csv CollisionRadius; native871f24..871f64 max(1,radius*.006)',
    characterName:row.name,sourceCsvSha256:metadata.source.sha256,referenceScaleUsed:false,
    visibility:'alive source-rendered Hero reference; original hidden/alpha history not recovered'}};
}
