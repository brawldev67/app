// Pinned341f52 camera kernels, independently executed by the root agent.
// Reference pose only: packet recordings do not contain the original UI camera.
const f = Math.fround;
// Zooming out stops at 75% of the native camera (user request 2026-11-22); zooming in at 250% (was 400%, which
// filled the view with one character; owner asked for proper limits 12/03).
export const CAMERA_VIEW_ZOOM_LIMITS=Object.freeze([.75,2.5]);
// User camera navigation is a presentation offset after the recorded Hero/ball
// target selection. These values are never written back into recording data.
export function cameraViewState(current,patch={},map){
  const result={panX:current?.panX??0,panY:current?.panY??0,zoom:current?.zoom??1,mode:current?.mode??'follow'};
  if(patch.mode!==undefined){if(!['follow','free'].includes(patch.mode))throw Error('Explicit camera mode required');result.mode=patch.mode;}
  for(const key of ['panX','panY','zoom'])if(patch[key]!==undefined){if(!Number.isFinite(patch[key]))throw Error('Finite camera view value required: '+key);result[key]=patch[key];}
  result.zoom=Math.max(CAMERA_VIEW_ZOOM_LIMITS[0],Math.min(CAMERA_VIEW_ZOOM_LIMITS[1],result.zoom));
  if(map){if(!(map.width>0&&map.height>0))throw Error('Positive camera map dimensions required');
    result.panX=Math.max(-map.width,Math.min(map.width,result.panX));result.panY=Math.max(-map.height,Math.min(map.height,result.panY));}
  return result;
}
// A viewer follow target persists at its last recorded position when absent.
// Index the recording, not the user's seek order; no unseen motion is invented.
const positioned=object=>Number.isFinite(object?.position?.x)&&Number.isFinite(object?.position?.y);
const identity=object=>`${object?.playerIndex}:${object?.objectId}:${object?.resourceId}`;
export function cameraHeroProof(object,roster=[]){
  if(object?.kind!=='character'||!Number.isInteger(object.playerIndex)||object.playerIndex<0||!positioned(object))return null;
  const player=roster.find(row=>row.playerIndex===object.playerIndex);if(roster.length&&!player)return null;
  const type=object.renderState?.characterType??object.characterType??object.raw?.characterType;
  if(type!==undefined)return type===0?'native-Hero-type0':null;
  return player&&object.resourceId===player.brawlerId&&(object.skinOverride?.id==null||object.skinOverride.id===player.skinId)?'exact-roster-resource':null;
}
export function selectCameraHero(objects,playerIndex,{roster=[],previous=null,lifetimes}={}){
  const candidates=objects.filter(object=>object.playerIndex===playerIndex&&cameraHeroProof(object,roster));
  const alive=candidates.filter(object=>Number.isFinite(object.health)&&object.health>0);
  let chosen=null,reason;
  if(alive.length===1){chosen=alive[0];reason='single-live-Hero';}
  else if(alive.length>1){
    const newest=lifetimes?Math.max(...alive.map(object=>lifetimes.get(identity(object))?.firstIndex??-1)):-1;
    const latest=newest<0?alive:alive.filter(object=>lifetimes.get(identity(object))?.firstIndex===newest);
    if(latest.length===1){chosen=latest[0];reason='newest-observed-live-Hero';}
    else if(previous){chosen=latest.find(object=>identity(object)===identity(previous));if(chosen)reason='retain-known-live-Hero';}
  }else if(candidates.length===1&&(!previous||!Number.isFinite(candidates[0].health)&&identity(candidates[0])===identity(previous))){
    chosen=candidates[0];reason=Number.isFinite(chosen.health)?'initial-observed-dead-Hero':'confirmed-Hero-health-unknown';
  }
  return chosen?{object:chosen,reason,held:false}:{object:previous,reason:alive.length>1?'hold-ambiguous-Hero':'hold-last-confirmed-Hero',held:Boolean(previous)};
}
// area_effects_skin.csv rows whose Logic is HeroSpawn (AreaEffectData type 9): the default
// HeroSpawn and 17 skin spawn areas of asset 70.820.1.
export const HERO_SPAWN_AREA_IDS=Object.freeze({'70.820.1':Object.freeze([17000026,17000153,17000164,17000165,17000166,
  17000251,17000395,17000427,17000533,17000615,17000723,17000924,17001095,17001364,17001421,17001456,17001457,17001474])});
const FOLLOW_HOLD_TICKS=400;
/** Live follow target of one player. libg c35b44..c35b88: with no Hero of the followed player the
 * camera targets that player's HeroSpawn area (shown 2.1 s before the respawn). Before it appears,
 * the camera stays on the last target of the same generation (seeks drop the hold). */
export function followCameraTarget(objects,playerIndex,{roster=[],assetVersion,previous=null,tick,generation}={}){
  const hero=selectCameraHero(objects,playerIndex,{roster}).object;
  if(hero&&Number.isFinite(hero.health)&&hero.health>0)return {object:hero,reason:'live-Hero'};
  const ids=HERO_SPAWN_AREA_IDS[assetVersion];
  const spawn=ids&&objects.find(object=>object.kind==='areaEffect'&&object.playerIndex===playerIndex&&ids.includes(object.resourceId)&&positioned(object));
  if(spawn)return {object:{...spawn,cameraTargetKind:'hero-spawn'},reason:'own-HeroSpawn-area'};
  if(hero)return {object:hero,reason:'observed-dead-Hero'};
  const recent=previous?.playerIndex===playerIndex&&previous.generation===generation&&Number.isInteger(tick)
    &&tick>=previous.tick&&tick-previous.tick<=FOLLOW_HOLD_TICKS;
  return recent?{object:{...previous.object,held:true},reason:'hold-last-target'}:{object:null,reason:'no-target'};
}
export function referenceCameraFocusHistory(frames,roster=[]) {
  const history=new Map(),latest=new Map(),lifetimes=new Map();
  for(const [firstIndex,frame]of frames.entries()){
    const present=new Set(),players=new Set([...roster.map(row=>row.playerIndex),...[...latest.values()].filter(row=>row.cameraTargetKind==='hero').map(row=>row.playerIndex)]);
    for(const object of frame.objects??[])if(cameraHeroProof(object,roster)){
      const key=identity(object);present.add(key);players.add(object.playerIndex);
      if(!lifetimes.has(key))lifetimes.set(key,{firstIndex,firstTick:frame.tick});
    }
    for(const key of lifetimes.keys())if(!present.has(key))lifetimes.delete(key);
    for(const playerIndex of players){
      const key=String(playerIndex),selected=selectCameraHero(frame.objects??[],playerIndex,{roster,previous:latest.get(key),lifetimes});
      if(!selected.object)continue;
      if(selected.held)latest.set(key,{...selected.object,held:true,selectionReason:selected.reason});
      else{
        const o=selected.object;latest.set(key,{kind:'character',cameraTargetKind:'hero',playerIndex:o.playerIndex,objectId:o.objectId,resourceId:o.resourceId,
          teamIndex:o.teamIndex,health:o.health,skinOverride:o.skinOverride?{...o.skinOverride}:undefined,
          position:{...o.position},observedTick:frame.tick,firstObservedTick:lifetimes.get(identity(o))?.firstTick,
          heroProof:cameraHeroProof(o,roster),held:false,selectionReason:selected.reason});
      }
    }
    const ball=(frame.objects??[]).find(object=>object.kind==='ball'&&positioned(object));
    if(ball)latest.set('ball',{kind:'ball',cameraTargetKind:'ball',objectId:ball.objectId,resourceId:ball.resourceId,position:{...ball.position},observedTick:frame.tick});
    history.set(frame,new Map(latest));
  }
  return history;
}
export const NATIVE_SETUP_BASE_ZOOM = f(.88);
export function nativeCameraSetup(introOffset = 0) {
  if (!Number.isFinite(introOffset)) throw Error('Finite camera intro offset required');
  const zoom=f(NATIVE_SETUP_BASE_ZOOM-f(introOffset));
  return {baseZoomFieldA8c:NATIVE_SETUP_BASE_ZOOM,currentZoomField984:zoom,targetZoomField988:zoom,rootInitialScaleField8d0:1};
}
export function nativeVerticalFov(width, height) {
  if (!(width > 0 && height > 0)) throw Error('Positive viewport dimensions required');
  const ratio = f(f(height) / f(width));
  return f(ratio * f(1.7777778)) <= 1 ? 15 : f(f(Math.atan(f(ratio * f(.2340489)))) * f(114.59155));
}
export function nativePerspective(fov, aspect, near, far) {
  if (!(fov > 0 && fov < 180 && aspect > 0 && near > 0 && far > near)) throw Error('Invalid perspective input');
  const q = f(1 / f(Math.tan(f(f(fov) * f(Math.PI / 360))))), difference = f(f(near) - f(far));
  return [f(q / f(aspect)), 0, 0, 0, 0, q, 0, 0, 0, 0, f(f(f(far) + f(near)) / difference), -1,
    0, 0, f(f(f(2 * f(far)) * f(near)) / difference), 0];
}
export function nativeLookAtZup(eye, target, up = [0, 0, 1]) {
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const normalize = value => {const length = Math.sqrt(dot(value, value)); if (!(length > 0)) throw Error('Degenerate camera basis'); return value.map(component => component / length);};
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const forward = normalize(target.map((value, i) => value - eye[i])), side = normalize(cross(forward, up)), vertical = cross(side, forward);
  return [side[0], vertical[0], -forward[0], 0, side[1], vertical[1], -forward[1], 0,
    side[2], vertical[2], -forward[2], 0, -dot(side, eye), -dot(vertical, eye), dot(forward, eye), 1].map(f);
}
export function referenceCameraPose(target, {zoom = NATIVE_SETUP_BASE_ZOOM, distanceOffset = 0, flip = false} = {}) {
  const distance = f(f(f(1.496) + f(f(-.7) * f(zoom))) * f(f(18750) + f(distanceOffset)));
  return {target: target.map(f), eye: [f(target[0]), f(f(target[1]) + f(distance * f(.58778524)) * (flip ? 1 : -1)),
    f(f(target[2]) + f(distance * f(.809017)))], up: [0, 0, 1], distance};
}
export function normalCameraFromScroll(scroll, shake, options = {}) {
  const target = [f(f(f(shake[0]) - f(scroll[0])) * f(6.25)),
    f(f(f(f(scroll[1]) * f(8.333334)) + (options.flip ? -515 : -280)) + f(f(shake[1]) * f(6.25))), 0];
  return referenceCameraPose(target, options);
}

// Match-start camera during the intro ticks (mailbox 0212, libg 70.757):
// - camera intro time 3.0 s (BattleScreen+0x1068), R = 3.0 - elapsed;
// - zoom target = 0.88 - introOffset(0.2) while R > 0; once R * 1.8 < 1.5 it adds
//   0.18 - 0.216 * R, so the target reaches 0.86 at R = 0 and 0.88 after.
// The sweep start (fromY, fraction of half the map height, + = screen bottom) is still
// PROVISIONAL (from the 2026-11-17 recording); native pan (0xc3b668) not recovered.
// follow blends from the sweep start to the normal follow target over the 3 s.
export const INTRO_CAMERA = Object.freeze({duration: 3, fromY: -.55, introOffset: .2});
const smooth = t => {const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x);};
export function introCameraState(seconds, c = INTRO_CAMERA) {
  if (!Number.isFinite(seconds) || seconds >= c.duration) return null;
  const s = Math.max(0, seconds), left = c.duration - s;
  const zoomOffset = c.introOffset - (left * 1.8 < 1.5 ? .18 - .216 * left : 0);
  return {screenY: c.fromY, follow: smooth(s / c.duration), zoomOffset};
}

// c3b668 and c36094. SC ground coordinates use 48 horizontal and 36 vertical
// units per tile. Zoom is sampled at a repeatable 60 Hz presentation cadence.
const introPanModes = new Map([[0,200],[2,200],[3,200],[5,170],[17,200],[20,200],
  [28,200],[35,200],[49,170],[50,200],[51,200],[52,50]]);
const introZoomReference = (() => {
  const f=Math.fround, base=f(.88), start=f(base-f(.2)), samples=[start];
  const k=f(f(1/60)*f(719.9999389648438));
  for(let i=1;i<=360;i++){
    const remaining=f(3-i/60);
    let target=remaining>0?start:base;
    if(remaining>0&&f(remaining*f(1.8000000715))<1.5)target=f(start+f(f(.18)-f(.216)*remaining));
    const previous=samples[i-1];
    samples.push(Math.abs(previous-target)<=.0002?target:f(f(previous*f(k-1)+target)/k));
  }
  return samples;
})();

// Following a Hero at the native zoom (user request 2026-11-22, same rules as c3b668 above): on maps up
// to 21 tiles wide (except modes 11 and 48) the camera stays on the map's centre column and only moves
// up and down; the vertical target is clamped like c3bd98 (187.2 / 151.2 SC units, 36 per row).
// point and the result are map tiles as returned by mapPosition. Wider maps keep the Hero's column.
export function nativeFollowPoint(point, map, mode, stage, zoom = NATIVE_SETUP_BASE_ZOOM) {
  if (!point || !map || ![point.x, point.y].every(Number.isFinite)) return null;
  const centeredX = map.width <= 21 && mode !== 11 && mode !== 48;
  let y = point.y;
  if (stage?.logicalHeight > 0) {
    const halfY = stage.logicalHeight / (2 * zoom), height = map.height * 36;
    if (height - halfY + 151.2 >= halfY - 187.2) y = Math.min(height - halfY + 151.2, Math.max(halfY - 187.2, point.y * 36)) / 36;
    else y = map.height / 2;
  }
  return {x: centeredX ? map.width / 2 : point.x, y, centeredX};
}

export function spectatorIntroCamera(seconds, mode, map, point, stage) {
  const coefficient=introPanModes.get(mode);
  if(!Number.isFinite(seconds)||seconds<0||seconds>=6||coefficient===undefined)return null;
  const index=Math.floor(seconds*60),fraction=seconds*60-index;
  const zoom=introZoomReference[index]+(introZoomReference[index+1]-introZoomReference[index])*fraction;
  const remaining=Math.max(0,3-seconds);
  if(!remaining||!point||!(stage?.logicalWidth>0&&stage.logicalHeight>0))return {zoom,dx:0,dy:0};
  const width=map.width*48,height=map.height*36;
  const actorX=point.x/map.unitsPerTile*48,actorY=point.y/map.unitsPerTile*36;
  const halfY=stage.logicalHeight/(2*.88);
  // Browser stage has no overlaid native joystick margins. c3bd98 selects
  // 187.2 on the baseline display; device-specific UI margins are not recorded.
  const y=Math.min(height-halfY+151.2,Math.max(halfY-187.2,actorY));
  if(map.width>21&&mode!==11&&mode!==48){
    return {zoom,dx:.45*remaining*(width/2-actorX)/48,dy:.45*remaining*(height/2-actorY)/36};
  }
  // Use the viewer's ordinary follow point as the return endpoint, including on narrow browser viewports.
  return {zoom,dx:(width/2-actorX)*Math.min(remaining/1.5,1)/48,
    dy:1.8*coefficient*remaining*((y<halfY+187.2?1:0)-y/height)/36};
}


// 70.820.1 game_mode_variations.DisableMapMirroring. StartLoading+b8 supplies
// the viewing team at b9ece4; the normal 10b64f0 branch and special variation
// 83 converge at ba08bc. The match seed and hero positions are not inputs.
const fixedMapOrientation=new Set([6,9,14,15,28,34,38,39,42,44,59,64,65,66,67,72,75,78,82,85,86]);
export function nativeStartingCameraFlip(team,gameMode){
  if(!Number.isInteger(team)||!Number.isInteger(gameMode))return null;
  return team===1&&(gameMode===83||!fixedMapOrientation.has(gameMode));
}
