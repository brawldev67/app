import {initViewerEnhancements} from './viewer-ui-enhancements.mjs';
import {BattleLiveSource,liveTileStateAvailable} from './battle-live-source.mjs';
import {presentationFrame} from './battle-timeline.mjs';
import {smoothPresentationFrame,extrapolateProjectilesAfterEnd} from './battle-presentation.mjs';
import {endPoseAnimations} from './battle-end-poses.mjs';
import {receivedBattleResult} from './battle-live-match-state.mjs';
import {hasTimedRoundEnd} from './battle-round-end-clock.mjs';
import {LiveIntroAudio} from './battle-live-intro-audio.mjs';
import {LiveBattleMusic} from './battle-live-music.mjs';
import {RESULT_CHEERS,RESULT_LOOPS,battleResultCode} from './battle-result-audio.mjs';
import {savedMatchPicker} from './saved-match-picker.mjs';
import {archivedBookmark} from './saved-session-bookmarks.mjs';
import {FramePacer,viewerQuality} from './battle-quality.mjs';
import {TickRetimer, LiveJitterBuffer} from './live-clock.mjs';
// Animation-frame draws go through the pacer (even 30 fps / lower resolution on slow phones).
let framePacer = null, liveIntroShowing = false;
// Fetch the whole viewer module graph at once (tools/build-live-module-list.mjs) instead of one
// import level per round trip once a match arrives.
// Started after the startup config request so it does not delay that critical request.
const preloadViewerModules = () => import('./live-modules.mjs').then(module => module.default).then(list => {
  if (list?.format !== 'bsinfo-live-module-list' || !Array.isArray(list.modules)) return;
  for (const module of list.modules) {
    if (!/^[\w./-]+\.m?js$/.test(module) || module.includes('..')) continue;
    const link = document.createElement('link'); link.rel = 'modulepreload'; link.href = new URL('./' + module, import.meta.url).href;
    document.head.append(link);
  }
}).catch(() => {});
// Draws when the pacer allows it; the pacer times the draw itself (battle-quality.mjs).
const pacedDraw = now => {
  framePacer ??= new FramePacer({adaptive: renderer?.quality?.adaptive === true, targetFPS: renderer?.quality?.targetFPS ?? null, measure: () => !liveIntroShowing});
  return framePacer.run(now, draw);
};

const $ = id => document.getElementById(id);
const apiPath=path=>location.pathname.startsWith('/data/live_match/')?'/data/live_match'+path:path;
let CAPACITY = viewerQuality().lightweight ? 2400 : 24000;
let brawlTVActive=false,tvCanControl=false,tvPoll=null,tvEpoch=0,viewerConfig;
const terminalStates = new Set(['completed', 'stopped', 'failed', 'timed_out', 'interrupted']);
let source, session, renderer, controls, pinsUI, topHUD, replayHUD, audio, scene, frames = [], currentFrame = null, displayFrame = null;
let audioWanted=true,audioEnabling=null,reloadUI=null;
let matchPresentation=null,matchModule=null,introAudio=null,battleMusic=null;
// The session the renderer and HUDs were created for (kept for its other rounds, see useSession).
let viewSession=null;
const classicSaved = document.documentElement.classList.contains('classic-saved');
// live.html?embed=1 (tournament page): only the 3D view; the saved-match picker is hidden.
const embedded = document.documentElement.classList.contains('embed');
const savedPicker = savedMatchPicker({
  match: $('saved-match'), round: $('saved-round'), roundLabel: $('saved-round-label'),
  refreshButton: $('refresh-saved'), onChange: updateButtons, catalogURL:apiPath('/data/saved-matches'),
});
let requestedRound=null;
let frameIndices = new WeakMap();
let queue = Promise.resolve(), run = 0, creating = false, followLive = true, generation = null;
let receiveQueue=null;
let retainedObjects = new Map(), retainedOpenTiles, lastDecodeStatus, lastEnding, lastResult;
const resultsByGeneration=new Map();
let dismissedResultScene=null;
// Tournament playlist: while more rounds follow, the round end leads to the ranked rounds screen, not the stats screen.
let playlistHoldsResult=false;
let sessionKind = 'spectate', sessionOwned = false, savedPlayback = false;
let playbackPlaying = false, playbackTimeMs = null, playbackLastNow = null, playbackRAF = 0, streamDrained = false;
// Playlist: a round loading under the between-rounds screen waits on its first frame (no intro, camera or sound)
// until the screen leaves (deploy 141, user 12/03).
let holdSavedStart = false;
let liveRAF=0,liveDrawnTime=null,liveStarved=false,introTask=null;
// Live frames are shown several seconds behind receipt; the stats wait until the delayed playback reaches the last frame.
let resultAfterPlayback=false;
// Frames are presented on the game-tick clock behind a jitter buffer (live-clock.mjs).
const retimer=new TickRetimer(),liveBuffer=new LiveJitterBuffer();
let diagnosticsAt=0;
const sessionPath = (id, kind = sessionKind) => `/data/${kind}/sessions/${encodeURIComponent(id)}`;

function updateSoundButton(){
  const active=audioWanted&&audio?.context?.state==='running';
  const label=active?'音声 ON':audioWanted?'音声を有効にする':'音声 OFF';
  if($('sound').textContent!==label)$('sound').textContent=label;
  $('sound').setAttribute('aria-pressed',String(active));
}
function enableSound(){
  if(!audio||audio.diagnostics.status!=='ready'||!audioWanted)return Promise.resolve(false);
  if(!audioEnabling)audioEnabling=(async()=>{
    audio.setEnabled(true);const enabled=await audio.enable();if(enabled)await Promise.all([introAudio?.enable(),battleMusic?.enable()]);
    audio.reset(savedPlayback?playbackTimeMs??0:currentFrame?.timeMs??0);return enabled;
  })().catch(error=>{audio.diagnostics.errors.push({message:error.message});return false;})
    .finally(()=>{audioEnabling=null;updateSoundButton();});
  return audioEnabling;
}

function presentationKind(value = {}) {
  savedPlayback = !brawlTVActive&&($('source-kind').value === 'saved' || sessionKind === 'replay' || value.source?.liveGame === false
    || value.kind === 'saved-packet-demo' || value.source?.kind === 'saved-packet-demo'
    || session?.kind === 'saved-packet-demo'||Boolean(session?.terminal&&session.frameCount>0));
  $('page-title').textContent = savedPlayback ? '保存した実試合データの再生' : 'ライブ観戦';
  $('page-description').textContent = savedPlayback ? '保存した試合とラウンドを選んで、3Dで再生します。'
    : 'プレイヤータグを入力して、進行中の試合を3Dで観戦します。';
  $('source-badge').textContent = savedPlayback ? 'SAVED · 3D' : 'LIVE · 3D';
  $('live-edge').textContent = savedPlayback ? '先頭から再生' : 'ライブに追従';
  // Live is watched as it happens: no pause, seek or "follow live" (the match is saved for replay).
  document.documentElement.classList.toggle('live-only', !savedPlayback);
  $('models').setAttribute('aria-label', savedPlayback ? '保存した実試合の3D映像' : 'ライブ3D映像');
  document.title = savedPlayback ? 'BrawlDev | 保存した実試合データの再生' : 'BrawlDev | ライブ観戦';
  const tvView = brawlTVActive || !session && !creating && $('source-kind').value === 'tv';
  if(tvView){$('page-title').textContent='BrawlTV';$('page-description').textContent='進行中の試合を初期スキンでリアルタイム表示します。';document.title='BrawlDev | BrawlTV';}
  if(classicSaved){$('page-title').textContent='Battle Viewer';document.title='BrawlDev | Battle Viewer';}
}

function status(message, kind = '') {
  if($('status').textContent===message&&$('status').className===kind)return;
  $('status').textContent = message;
  $('status').className = kind;
}
function heistPresentationLimit(last){
  const end=topHUD?.roundEnd;
  return end&&end.scene===scene?end.limit(last):last;
}
function bindInGameEnding(value){
  const end=topHUD?.roundEnd;
  if(!scene||scene.generation!==generation||end?.scene!==scene)return false;
  const body=[value,value?.data,value?.result,value?.data?.result].find(row=>row?.messageId===23456);
  if(!body)return false;
  const received=end.receive(frames,{...body,generation:value?.generation??body.generation,roundNumber:value?.roundNumber??body.roundNumber});
  if(received&&end.cue)audio?.setMatchEnd?.(end.cue,battleResultCode(value));
  return received;
}
function savedPlaybackStatus(){
  if(!savedPlayback||!currentFrame||!frames.length)return;
  if(streamDrained&&!playbackPlaying&&playbackTimeMs>=heistPresentationLimit(frames.at(-1).timeMs)){
    const ranked=lastResult?.ranked;
    if (ranked?.status==='next-round' && lastResult.generation===scene?.generation && session?.playableRounds?.length) {
      const next=ranked.nextRound;
      const available=session.playableRounds.some(round=>round.generation>scene.generation && round.roundNumber===next);
      const message=available ? `ラウンド${next}を選んで再生できます。` : `ラウンド${next}の映像はこの録画にありません。`;
      status(`ラウンド${scene.roundNumber}の再生が終了しました。${message}`);return;
    }
    if (lastEnding?.failure?.code==='stream_ended' && !receivedBattleResult(lastResult)) {
      status('最後に受信したフレームまで再生しました。このラウンドの結果は未受信です。');return;
    }
    status('再生が終了しました。「先頭から再生」で見直せます。');return;
  }
  status(playbackPlaying?'保存した試合を再生中です。':'一時停止中です。');
}

function updateButtons() {
  const active = brawlTVActive || creating || Boolean(session && !session.terminal && !session.detached);
  $('start').disabled = active;
  $('tag').disabled = active;
  $('source-kind').disabled=active;$('replay-id').disabled=active;
  $('saved-match').disabled=active;
  if($('source-kind').value==='saved'){
    const selected=savedPicker.selected();
    const sameMatch=selected && session?.id===selected.id && !session.detached;
    const same=sameMatch && (requestedRound??0)===(Number($('saved-round').value)||0);
    $('start').disabled=active||!selected||Boolean(same&&!currentFrame&&!streamDrained);
    $('start').textContent=same&&!currentFrame&&!streamDrained?'準備中…':same&&currentFrame?'先頭から再生':
      sameMatch?'選んだラウンドを再生':'選んだマッチを再生';
  }
  else $('saved-round-label').hidden=true;
  $('stop').disabled = !brawlTVActive && !creating && (!session || session.terminal || session.detached);
  $('camera').disabled = !renderer || !scene;
  $('view-side').disabled = !renderer || !scene;
  $('live-edge').disabled = !frames.length;
  if (savedPlayback) $('live-edge').removeAttribute('aria-pressed');
  else $('live-edge').setAttribute('aria-pressed', String(followLive));
  $('show-result').hidden=!receivedBattleResult(lastResult);
  $('show-result').disabled=!scene||lastResult?.generation!==scene.generation;
}
function acceptResult(value){
  if(!Number.isSafeInteger(value?.generation)||value.generation<1)return;
  const previous=resultsByGeneration.get(value.generation);
  if(receivedBattleResult(previous)&&!receivedBattleResult(value))return;
  resultsByGeneration.set(value.generation,value);
  if(value.generation!==generation)return;
  lastResult=value;$('result').hidden=!receivedBattleResult(value);
  $('result').textContent=value.ranked?.status==='next-round'?'ラウンド結果を受信しました。':'試合結果を受信しました。';updateButtons();
}

async function getMatchPresentation(forScene=scene){
  const token=run;
  matchModule??=import('./battle-match-presentation.mjs');
  const {BattleMatchPresentation}=await matchModule;
  if(token!==run||!forScene||!renderer)return null;
  // Read when an intro or end screen is created: the renderer's manifest is replaced per scene.
  const models=renderer;
  matchPresentation??=new BattleMatchPresentation($('surface'),{
    heroModels:{get modelManifest(){return models.manifest;},get modelBaseURL(){return models.assetBase;},portraitBaseURL:'/hero-portrait-ui/'},lang:'jp'});
  matchPresentation.onIntroReady=()=>{if(token===run)draw();};
  matchPresentation.onResultSound=cue=>{if(token===run)audio?.playResultSound(cue);};
  matchPresentation.onEndClose=()=>{
    battleMusic?.stopResultLoop();
    if(token!==run||!scene)return;
    dismissedResultScene=scene;
    if(currentFrame&&displayFrame)syncLiveIntro(currentFrame,displayFrame.presentationTimeMs??currentFrame.timeMs);
    if(currentFrame&&currentFrame===frames.at(-1))startAfterEnd();
    savedPlaybackStatus();updateButtons();diagnostics(true);
    const button=$('show-result');
    if(!button.hidden&&!button.disabled)button.focus({preventScroll:true});
  };
  return matchPresentation;
}
function introClockSeconds(frame,timeMs){
  return Number.isFinite(frame?.tick)?Math.max(0,(frame.tick*50-55+Math.max(0,timeMs-frame.timeMs))/1000):null;
}
function syncLiveIntro(frame,timeMs){
  const elapsed=introClockSeconds(frame,timeMs);
  const seconds=scene?.introBypass!==true&&elapsed!==null&&elapsed<(matchPresentation?.intro?.duration??553/60)?elapsed:null;
  introAudio?.update({scene,frame,introSeconds:seconds,playing:savedPlayback?playbackPlaying:followLive});
  battleMusic?.update({scene,frame,introSeconds:seconds,playing:savedPlayback?playbackPlaying:followLive,
    ended:streamDrained&&session?.terminal&&timeMs>=(frames.at(-1)?.timeMs??Infinity),
    overtime:topHUD?.liveState?.scene===scene&&topHUD.liveState.overtimeAt(frame?.tick)});
  liveIntroShowing=seconds!==null;
  if(seconds===null){matchPresentation?.syncIntro(scene,null);return;}
  if(matchPresentation){
    const shown=matchPresentation.syncIntro(scene,seconds);
    introAudio?.updateCards(shown?matchPresentation.intro?.cardAudioFrame:null);
    return;
  }
  if(!introTask){const token=run;introTask=getMatchPresentation().then(display=>{if(display&&token===run)draw();})
    .catch(error=>status(`開始演出を準備できませんでした：${error.message}`,'warn')).finally(()=>{introTask=null;});}
}
function livePresentationTime(now=performance.now()){
  const first=frames[0]?.timeMs,last=frames.at(-1)?.timeMs;
  if(!Number.isFinite(last))return last;
  const time=liveBuffer.time(now);
  if(time===null)return last;
  // Never rewind: motion and audio cues already shown stay shown.
  const shown=Math.max(first,liveDrawnTime??first,time);
  const limit=heistPresentationLimit(last),starved=shown>limit&&!session?.terminal&&!topHUD?.roundEnd?.cue;
  if(starved&&!liveStarved)liveBuffer.underrun();
  liveStarved=starved;
  return Math.min(limit,shown);
}
function scheduleLivePresentation(){
  if(liveRAF||savedPlayback||!followLive||!frames.length)return;
  liveRAF=requestAnimationFrame(now=>{
    liveRAF=0;if(savedPlayback||!followLive||!frames.length)return;
    const time=livePresentationTime();if(time!==liveDrawnTime)pacedDraw(now);
    if(!session?.terminal||time<heistPresentationLimit(frames.at(-1).timeMs))scheduleLivePresentation();
    else if(startAfterEnd(),topHUD?.roundEnd?.awaitingLivePopup||resultAfterPlayback){
      if(topHUD?.roundEnd)topHUD.roundEnd.awaitingLivePopup=false;
      resultAfterPlayback=false;
      if(receivedBattleResult(lastResult)&&!matchPresentation?.end)void showReceivedResult();
    }
  });
}
function pauseLivePresentation(){if(liveRAF)cancelAnimationFrame(liveRAF);liveRAF=0;liveDrawnTime=null;stopAfterEnd();}
// After the last frame the battle stays on screen (user request): positions and the ball hold at the
// last frame while character animations and effects keep their own presentation clock. The native
// end-to-result transition is not traced; this only stops freezing the picture.
let afterEnd=null;
function startAfterEnd(){
  if(afterEnd||!frames.length)return;
  // Continue from the saved tail already shown past the last frame (no jump back).
  const shownTailMs=savedPlayback&&Number.isFinite(playbackTimeMs)?Math.max(0,playbackTimeMs-frames.at(-1).timeMs):0;
  afterEnd={elapsedMs:shownTailMs,last:null,raf:0,
    roundEndEffectsStartMs:(renderer?.roundEndEffectsTimeMs??frames.at(-1).timeMs+shownTailMs)-shownTailMs};
  const step=now=>{
    if(!afterEnd)return;
    afterEnd.raf=0;
    // Covered only once the stats screen has drawn; while it is still loading the battle keeps moving.
    const covered=Boolean(matchPresentation?.end&&matchPresentation.endDrawn!==false);
    if(afterEnd.last!==null&&!covered)afterEnd.elapsedMs+=Math.min(250,Math.max(0,now-afterEnd.last));
    afterEnd.last=now;
    if(!covered)pacedDraw(now);
    afterEnd.raf=requestAnimationFrame(step);
  };
  afterEnd.raf=requestAnimationFrame(step);
}
// Replay skip / follow buttons: the game's button click (ButtonClick2, provisional per button).
function playButtonTap(){audio?.playUiSound?.('ButtonClick2');}
function stopAfterEnd(){if(afterEnd?.raf)cancelAnimationFrame(afterEnd.raf);afterEnd=null;}
function resultScreenOptions(){
  return {outcome:null,matchType:lastResult?.ranked?.isRanked?'ranked':null,ranked:lastResult?.ranked??null,mapId:scene.mapId,brawlTv:brawlTVActive};
}
// The stats screen loads hidden from 3 s before the round-end banner (its assets and hero models took
// 2.5-3 s after the banner; user 11/29 "スタッツ画面が出るのが遅すぎる"), so it draws as the banner ends.
let resultPrepareTask=null;
// Win/lose animations for the heroes once the round result is known (battle-end-poses.mjs).
let endPoseScene=null,endPoseAnimations_=null;
function prepareEndPoses(result){
  if(!result||!scene||endPoseScene===scene||!renderer?.prepareEndPoses)return;
  endPoseScene=scene;endPoseAnimations_=endPoseAnimations(result,scene.roster);
  void renderer.prepareEndPoses(endPoseAnimations_).catch(()=>{});
}
function prepareResultScreen(){
  const result=receivedBattleResult(lastResult);
  if(result&&scene&&lastResult?.generation===scene.generation)prepareEndPoses(result);
  if(!result||!scene||lastResult?.generation!==scene.generation||resultPrepareTask||matchPresentation?.end||playlistHoldsResult)return;
  if(matchPresentation?.preparedEnd?.result===result)return;
  const token=run,forScene=scene;
  resultPrepareTask=getMatchPresentation().then(display=>{
    if(display&&token===run&&scene===forScene&&!display.end)display.prepareEnd(result,scene.roster,resultScreenOptions());
  }).catch(()=>{}).finally(()=>{resultPrepareTask=null;});
}
async function showReceivedResult({manual=false}={}){
  const token=run,result=receivedBattleResult(lastResult),resultGeneration=lastResult?.generation;
  if(matchPresentation?.end||(!manual&&(dismissedResultScene===scene||playlistHoldsResult)))return;
  if(!result||!scene||resultGeneration!==scene.generation||resultGeneration!==generation)return;
  prepareEndPoses(result);
  const display=await getMatchPresentation();if(!display||token!==run||scene?.generation!==resultGeneration||generation!==resultGeneration)return;
  if(display.end||(!manual&&dismissedResultScene===scene))return;
  pausePlayback();followLive=false;audio?.stopVoices({result:true});introAudio?.reset();battleMusic?.stop('result');
  const model=display.showEnd(result,scene.roster,resultScreenOptions());
  // Stats screen cheer and result loop (battle-result-audio.mjs).
  // They start when the screen first draws: its hero models can take seconds to load, and the cheer
  // used to play long before the screen appeared (user report 2026-11-28).
  const outcome=model?.outcome?.value;
  const cheer=()=>{if(token===run&&RESULT_CHEERS[outcome]){audio?.playResultSound({sound:RESULT_CHEERS[outcome]});void battleMusic?.playResultLoop(RESULT_LOOPS[outcome]);}};
  if(display.endDrawn)cheer();else display.onEndShown=()=>{display.onEndShown=null;cheer();};
  // Waits (without drawing) under the result screen and continues once it closes.
  if(currentFrame&&currentFrame===frames.at(-1))startAfterEnd();
  updateButtons();diagnostics();
}

function diagnostics(force) {
  if (!$('diagnostic-details').open) return;
  // Serializing every subsystem is expensive; refresh the open panel twice a second, not every frame.
  const now = performance.now();
  if (!force && now - diagnosticsAt < 500) return;
  diagnosticsAt = now;
  $('diagnostics').textContent = JSON.stringify({
    liveClock: savedPlayback ? undefined : liveBuffer.diagnostics,
    session: session ? {id: session.id, kind: sessionKind, owned: sessionOwned,
      state: session.state, terminal: session.terminal, detached: session.detached} : null,
    generation, retainedFrames: frames.length, tick: currentFrame?.tick,
    pendingFrames:receiveQueue?.frames.length??0,skippedBacklogFrames:receiveQueue?.dropped??0,
    complete: currentFrame?.complete, followingLatest: followLive, savedPlayback, source: source?.diagnostics,
    playback: savedPlayback ? {playing: playbackPlaying, timeMs: playbackTimeMs, receivedAll: streamDrained} : undefined,
    decode: lastDecodeStatus, end: lastEnding, rendering: renderer?.diagnostics.live,pins:pinsUI?.diagnostics, hud:topHUD?.diagnostics,audio:audio?.diagnostics,
    presentation:matchPresentation?.diagnostics,introAudio:introAudio?.diagnostics,music:battleMusic?.diagnostics,
  }, null, 2);
}

function showSpectatorWaiting() {
  let message = '試合の開始を待っています。';
  if (sessionKind==='spectate' && !brawlTVActive && !savedPlayback && !currentFrame && !scene && session?.target?.tag) {
    const start = Date.parse(session.createdAt), end = Date.parse(session.expiresAt);
    if (end > start && end - start <= 120000) {
      const time = new Date(end).toLocaleTimeString('ja-JP', {hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
      message = `このプレイヤーの試合を探しています。${time}までに試合データが届かなければ待機を終了します。`;
    }
    $('empty').textContent=message;
    $('empty').hidden=false;
  }
  status(message);
}

function failureText(data = {}) {
  const failure = data.failure ?? data.error ?? data;
  const reasonCode = failure.reasonCode;
  const code = failure.reason ?? failure.code ?? (typeof failure === 'string' ? failure : undefined);
  if (code === 'spectate_not_possible' || reasonCode === 0) {
    return 'spectate_not_possible：現在このプレイヤーを観戦できません。試合中か、観戦できる状態かを確認してください。';
  }
  if (code === 'spectate_disabled' || reasonCode === 1) return 'spectate_disabled：このプレイヤーの観戦は無効になっています。';
  if (code === 'spectate_unavailable') return 'このプレイヤーの観戦を開始できませんでした。時間をおいて「観戦を開始」から再試行できます。';
  if (code === 'spectate_no_playback') return '待機時間内に試合の映像が届きませんでした。「観戦を開始」から再試行できます。';
  if (code === 'ranked_match_incomplete') return '保存されたラウンドを再生できます。後続ラウンドはこの録画に含まれていません。';
  return [code, reasonCode == null ? '' : `reasonCode=${reasonCode}`, failure.message].filter(Boolean).join(' · ') || '観戦を開始できませんでした。';
}

function showEnding(data) {
  if(savedPlayback){
    if(currentFrame){savedPlaybackStatus();return;}
    if(!streamDrained)return;
    const message=data.failure?failureText(data):'このラウンドの映像を受信できませんでした。試合またはラウンドを選び直してください。';
    status(message,'error');$('empty').textContent=message;
    return;
  }
  if (data.decode?.error || lastDecodeStatus?.status === 'raw-capture-continues' || lastDecodeStatus?.state === 'raw-capture-continues') {
    status(data.recording?.captureComplete
      ? '試合データの保存は完了しました。映像の解析が停止したため、保存済みデータから再解析が必要です。'
      : '映像の解析が停止した状態で観戦が終了しました。', 'warn');
    return;
  }
  const emptyTagFailure = data.state==='failed' && sessionKind==='spectate' && !brawlTVActive && session?.target?.tag &&
    (data.packetCount ?? session.packetCount)===0 && (data.frameCount ?? session.frameCount)===0;
  const message = data.failure ? failureText(data) : emptyTagFailure
    ? `${session.target.tag} の試合映像を受信できませんでした。「観戦を開始」で同じタグを再試行できます。`
    : data.state === 'completed' ? '試合が終了しました。' : `観戦が終了しました（${data.state ?? 'ended'}）。`;
  status(message, data.failure?.code==='ranked_match_incomplete'?'warn':data.failure||emptyTagFailure?'error':'');
  if (!frames.length && !scene) $('empty').textContent=message;
}

async function readResponse(response) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(`${failureText(body)} (HTTP ${response.status})`);
  return body.data ?? body;
}
async function request(path, options) {
  return readResponse(await fetch(apiPath(path), options));
}

async function deleteSession(id, kind = sessionKind, keepalive = false) {
  return request(sessionPath(id, kind), {method: 'DELETE', keepalive});
}

function displaySnapshot(frame) {
  // Retain presentation state only. The incoming/decorated frame is never rewritten.
  // A partial snapshot cannot prove that an absent actor disappeared.
  const objects = frame.complete === false ? new Map(retainedObjects) : new Map();
  for (const object of frame.objects) objects.set(object.objectId, object);
  const held = frame.complete === false ? Math.max(0, objects.size - frame.objects.length) : 0;
  retainedObjects = objects;
  if (liveTileStateAvailable(frame) && Array.isArray(frame.openTiles)) retainedOpenTiles = frame.openTiles;
  return {...frame, objects: [...objects.values()],
    ...(retainedOpenTiles ? {openTiles: retainedOpenTiles} : {}), liveHeldObjects: held};
}

function draw() {
  if (!renderer || !currentFrame) {diagnostics(); return;}
  const camera = $('camera').value;
  renderer.focusPlayerIndex = /^\d+$/.test(camera) ? Number(camera) : null;
  renderer.focusBall = camera === 'ball';
  const cursorMs = savedPlayback ? playbackTimeMs ?? currentFrame.timeMs : followLive?livePresentationTime():currentFrame.timeMs;
  // A received round end may follow the last Vision packet. Only its in-game HUD advances in the tail.
  const timeMs=Math.min(cursorMs,frames.at(-1)?.timeMs??cursorMs);
  if(!savedPlayback&&followLive){currentFrame=frameAt(timeMs);liveDrawnTime=cursorMs;}
  displayFrame = presentationFrame(currentFrame,timeMs);
  displayFrame = smoothPresentationFrame(displayFrame,frames[(frameIndices.get(currentFrame)??-2)+1],timeMs);
  // The saved cursor runs on past the last frame while the "試合終了" banner shows (the received round
  // end follows the last Vision packet); the battle keeps moving from that moment (user 11/29).
  const tailMs=savedPlayback&&currentFrame===frames.at(-1)?Math.max(0,cursorMs-currentFrame.timeMs):0;
  if((afterEnd||tailMs>0)&&currentFrame===frames.at(-1)){
    const elapsedMs=afterEnd?afterEnd.elapsedMs:tailMs;
    displayFrame={...extrapolateProjectilesAfterEnd(displayFrame,frames.at(-2),frames.at(-3),elapsedMs),
      presentationTimeMs:currentFrame.timeMs+elapsedMs};
    // Gadget/super areas, item loops and other running effects keep playing after the last frame
    // (Gray's portals etc.; user report 2026-11-28); nothing new is received, so no damage or state changes.
    renderer.observeAfterEndLandings?.(frames.at(-1),frames.at(-2),frames.at(-3));
    renderer.advanceEffectsAfterEnd?.(displayFrame.presentationTimeMs);
  }
  const introTime=introClockSeconds(currentFrame,timeMs);
  renderer.introCamera=scene?.introBypass!==true&&introTime!==null&&introTime<6?{recorded:true,seconds:introTime}:null;
  // Received round result: the native follow camera drops its zoom target by 0.1 (mailbox 0465).
  const endCue=topHUD?.roundEnd?.scene===scene?topHUD.roundEnd.cue:null;
  // The arena tail already has a display clock. Carry the FX cursor forward
  // from the announcement when the result screen is dismissed.
  const effectsTimeMs=afterEnd&&currentFrame===frames.at(-1)
    ?Math.max(cursorMs,afterEnd.roundEndEffectsStartMs+afterEnd.elapsedMs):cursorMs;
  renderer.roundEndEffectsTimeMs=endCue&&displayFrame.generation===endCue.generation&&effectsTimeMs>timeMs
    ?effectsTimeMs:undefined;
  renderer.roundResultReceived=Boolean(endCue&&displayFrame.generation===endCue.generation
    &&Math.max(cursorMs,displayFrame.presentationTimeMs??cursorMs)>=endCue.onsetMs);
  if(endCue&&displayFrame.generation===endCue.generation?cursorMs>=endCue.onsetMs-3000
    :savedPlayback&&streamDrained&&cursorMs>=(frames.at(-1)?.timeMs??Infinity)-3000)prepareResultScreen();
  // After the last battle frame the heroes play their win/lose animation (battle-end-poses.mjs).
  const endPoses=endPoseScene===scene&&lastResult?.generation===scene?.generation?endPoseAnimations_:null;
  renderer.setEndPose?.(endPoses&&currentFrame===frames.at(-1)&&(afterEnd||tailMs>0)
    ?{byPlayer:endPoses,elapsedSeconds:(afterEnd?afterEnd.elapsedMs:tailMs)/1000}:null);
  renderer.setFrame(displayFrame);
  // Everyone's ammo bar is drawn under the badges; Vince's moth counter moves below it.
  if(renderer.healthUI)renderer.healthUI.ammoBarsUnderBadges=Boolean(reloadUI);
  renderer.render();
  reloadUI?.renderAll({frame:displayFrame,healthDiagnostics:renderer.healthUI?.diagnostics});
  pinsUI?.render(timeMs);
  const first = frames[0]?.timeMs ?? 0, last = frames.at(-1)?.timeMs ?? first;
  controls?.update({playing: savedPlayback ? playbackPlaying : followLive, timeMs:cursorMs, durationMs:heistPresentationLimit(last), ready: frames.length > 0});
  const target=scene?.roster.find(row=>String(row.playerIndex)===$('camera').value);
  if(target)$('spectating-name').dataset.playerLabel=target.name??target.playerName??'';
  topHUD?.renderLive(displayFrame,timeMs,cursorMs);
  syncLiveIntro(currentFrame,timeMs);
  replayHUD?.update({timeMs:cursorMs-first,durationMs:heistPresentationLimit(last)-first,visible:savedPlayback&&!brawlTVActive&&frames.length>1,
    knobLabel:topHUD?.clock?.diagnostics.visible?topHUD.clock.diagnostics.text:null});
  // The match-end jingle sits on the round-end onset, which can follow the last Vision frame
  // (67732574 round 3: onset 14 ms after it) where the playback clock stops. At the end of the
  // stream the audio clock steps to that onset so the jingle still starts.
  const endOnset=endCue&&displayFrame.generation===endCue.generation&&Number.isFinite(endCue.onsetMs)?endCue.onsetMs:null;
  const atEnd=(savedPlayback?streamDrained:session?.terminal)&&timeMs>=last;
  const audioTimeMs=atEnd&&endOnset!==null&&endOnset>timeMs&&endOnset-last<=1000?endOnset:timeMs;
  audio?.update(audioTimeMs,{playing:savedPlayback?playbackPlaying:followLive,
    ended:savedPlayback&&streamDrained&&timeMs>=last,renderer});
  updateSoundButton();
  $('surface-seek').min = String(first);
  $('frame-time').textContent = `${(cursorMs / 1000).toFixed(1)} 秒`;
  $('partial').textContent = currentFrame.complete === false
    ? `一部のデータを待っています${currentFrame.liveHeldObjects ? `（${currentFrame.liveHeldObjects}体は直前の状態を表示）` : ''}。`
    : '';
  updateButtons();
  diagnostics();
}

function frameAt(timeMs) {
  let low = 0, high = frames.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (frames[middle].timeMs <= timeMs) low = middle; else high = middle - 1;
  }
  return frames[low];
}

function pausePlayback() {
  stopAfterEnd();
  playbackPlaying = false;
  playbackLastNow = null;
  if (playbackRAF) cancelAnimationFrame(playbackRAF);
  playbackRAF = 0;
}

function schedulePlayback() {
  if (!savedPlayback || !playbackPlaying || !frames.length || playbackRAF) return;
  playbackLastNow ??= performance.now();
  playbackRAF = requestAnimationFrame(now => {
    playbackRAF = 0;
    if (!savedPlayback || !playbackPlaying || !frames.length) return;
    const elapsed = playbackLastNow == null ? 0 : Math.min(250, Math.max(0, now - playbackLastNow));
    playbackLastNow = now;
    const first = frames[0].timeMs, last = heistPresentationLimit(frames.at(-1).timeMs);
    playbackTimeMs = Math.min(last, Math.max(first, (playbackTimeMs ?? first) + elapsed));
    const next = frameAt(playbackTimeMs), changed = next !== currentFrame;
    currentFrame = next;
    const finished = streamDrained && playbackTimeMs >= last;
    if (finished) pausePlayback();
    if (finished) savedPlaybackStatus();
    if (finished) draw(); else pacedDraw(now);
    if (finished) startAfterEnd();
    if(finished&&receivedBattleResult(lastResult)&&!matchPresentation?.end)void showReceivedResult();
    schedulePlayback();
  });
}

function seek(timeMs) {
  if (!frames.length || !savedPlayback) return;
  if(timeMs<heistPresentationLimit(frames.at(-1).timeMs))dismissedResultScene=null;
  pauseLivePresentation();
  matchPresentation?.stop({keepSceneIntro: true});
  introAudio?.reset();
  if (savedPlayback) {
    playbackTimeMs = Math.max(frames[0].timeMs, Math.min(heistPresentationLimit(frames.at(-1).timeMs), timeMs));
    playbackLastNow = null;
    currentFrame = frameAt(playbackTimeMs);
    schedulePlayback();
  } else {
    followLive = false;
    currentFrame = frameAt(timeMs);
  }
  audio?.reset(savedPlayback?Math.min(playbackTimeMs,frames.at(-1).timeMs):currentFrame.timeMs);
  draw();
}

function liveEdge() {
  matchPresentation?.stop({keepSceneIntro: true});
  if (savedPlayback) {
    if (!frames.length) return;
    dismissedResultScene=null;
    if(scene&&battleMusic&&!battleMusic.active)void battleMusic.prepare(scene);
    playbackTimeMs = frames[0].timeMs;
    currentFrame = frames[0];
    audio?.reset(playbackTimeMs);
    playbackPlaying = true;playbackLastNow = null;
    savedPlaybackStatus();
    schedulePlayback();draw();return;
  }
  followLive = true;
  liveDrawnTime = null;
  currentFrame = frames.length ? frameAt(livePresentationTime()) : null;
  if(currentFrame)scheduleLivePresentation();
  if(currentFrame)audio?.reset(currentFrame.timeMs);
  draw();
}

function togglePlayback() {
  if (savedPlayback) {
    if (!frames.length) return;
    if (playbackPlaying) pausePlayback();
    else {
      dismissedResultScene=null;
      matchPresentation?.stop({keepSceneIntro: true});
      if (playbackTimeMs == null || playbackTimeMs >= heistPresentationLimit(frames.at(-1).timeMs)) {
        playbackTimeMs = frames[0].timeMs;currentFrame = frames[0];
      }
      playbackPlaying = true;playbackLastNow = null;
      if(scene&&battleMusic&&!battleMusic.active)void battleMusic.prepare(scene);
      schedulePlayback();
    }
    savedPlaybackStatus();draw();return;
  }
}

function populateRoster(nextScene) {
  const selected = $('camera').value;
  $('camera').replaceChildren(new Option('マップ全体', 'overview'));
  for (const row of nextScene.roster) {
    $('camera').append(new Option(row.name ?? row.tag ?? `プレイヤー ${row.playerIndex + 1}`, String(row.playerIndex)));
  }
  if ([...$('camera').options].some(option => option.value === selected)) $('camera').value = selected;
  else $('camera').value = 'overview';
  const target = nextScene.roster.find(row => String(row.tag ?? '').replace(/^#/, '') === $('tag').value.replace(/^#/, ''));
  if (selected === 'overview' && target) $('camera').value = String(target.playerIndex);
  $('scene-title').textContent = nextScene.map?.name ?? `マップ ${nextScene.mapId ?? ''}`;
}

function enqueue(token, operation) {
  queue = queue.then(async () => {
    if (token !== run) return;
    await operation();
  }).catch(error => {
    if (token !== run) return;
    status(`映像の準備に失敗しました：${error.message}`, 'error');
    $('empty').textContent = '映像の準備に失敗しました。上の接続状況を確認してください。';
    void stop({preserveStatus: true});
  });
}

async function prepareScene(nextScene, token) {
  matchPresentation?.dispose();matchPresentation=null;
  pausePlayback();pauseLivePresentation();currentFrame = null;playbackTimeMs = null;
  presentationKind(nextScene);
  // Live has no seeking, so only the jitter buffer's worth of frames is kept (BrawlTV keeps 240).
  if(!savedPlayback)CAPACITY=Math.min(CAPACITY,600);
  status('試合を受信しました。3Dアセットを読み込んでいます…');
  $('empty').textContent = '3Dアセットを準備しています…';
  $('empty').hidden = false;
  const [{ModelBattleRenderer}, {BattleViewControls}, {BattleLivePins}, {BattleLiveHUD}, {BattleReplayHUD}, {BattleLiveAudio}, {BattleReloadUI}] = await Promise.all([
    import('./battle-renderer.mjs'), import('./battle-controls.mjs'), import('./battle-live-pins.mjs'),
    import('./battle-live-hud.mjs'), import('./battle-replay-hud.mjs'),
    import('./battle-live-audio.mjs'), import('./battle-reload-ui.mjs'),
  ]);
  if (token !== run) return;
  if (!renderer) {
    viewSession = session?.id ?? null;
    renderer = new ModelBattleRenderer($('models'), {
      map: nextScene.map, manifest: {models: {}}, nativeSpraysEnabled: false,npcModelsEnabled:true,
    });
    controls = new BattleViewControls({surface: $('surface'), renderer, cameraSelect: $('camera'), draw,
      onPlay: togglePlayback, onSeek: seek, onError: message => status(message, 'error'), onTap: playButtonTap,
      onStep: direction => {
        const index = frames.indexOf(currentFrame);
        const next = frames[Math.max(0, Math.min(frames.length - 1, index + direction))];
        if (next) seek(next.timeMs);
      },
    });
  }
  // The battle cards load while the characters do (the first actor means this scene's model
  // manifest is in place), instead of after the first intro tick has already been drawn.
  let introPreload=null;
  const preloadIntro=()=>introPreload??=getMatchPresentation(nextScene)
    .then(display=>display&&token===run?display.prepareIntro(nextScene):false).catch(()=>false);
  renderer.onLiveActorReady=(count,total)=>{
    if(token!==run)return;
    if(!currentFrame)$('empty').textContent=`キャラクターを読み込んでいます… ${count}/${total}`;
    if(nextScene.introBypass!==true)void preloadIntro();
  };
  pinsUI ??= new BattleLivePins($('surface'),renderer);
  // Everyone's ammo bar under the health badges (from the wire ammo of each hero).
  reloadUI ??= new BattleReloadUI($('models'),{liveOnly:true});
  topHUD ??= new BattleLiveHUD($('surface'),{spectatingButton:$('spectating-name'),modelRenderer:renderer,onMinimapChange:draw});
  if(!brawlTVActive)replayHUD ??= new BattleReplayHUD($('surface'),{onSeek:time=>seek((frames[0]?.timeMs??0)+time),onTap:playButtonTap});
  // Audio banks load alongside the 3D scene instead of after it.
  audio ??= new BattleLiveAudio();
  const audioReady=(async()=>{
    try{await audio.prepareLive(nextScene);$('sound').disabled=false;}
    catch(error){audio.diagnostics.status='error';audio.diagnostics.errors.push({message:error.message});$('sound').disabled=true;}
    introAudio??=new LiveIntroAudio({getAudio:()=>audio});await introAudio.prepare(nextScene);
    battleMusic??=new LiveBattleMusic({getAudio:()=>audio});await battleMusic.prepare(nextScene);
    // Sound is on from the start. A browser may hold it until the viewer's first interaction (see below).
    void enableSound();
  })();
  await Promise.all([renderer.prepareLiveScene(nextScene),pinsUI.prepareLive(nextScene,{capacity:CAPACITY,preloadEquipped:!savedPlayback}),
    topHUD.prepareLive(nextScene,{capacity:CAPACITY}),replayHUD?.ready,audioReady]);
  // Let the cards finish so the first intro tick is drawn with them (at most 2.5 s more).
  if(introPreload)await Promise.race([introPreload,new Promise(resolve=>setTimeout(resolve,2500))]);
  if (token !== run) return;
  scene = nextScene;
  frames = [];
  frameIndices = new WeakMap();
  currentFrame = null;
  liveBuffer.reset();liveDrawnTime=null;liveStarved=false;
  retainedObjects.clear();
  retainedOpenTiles = undefined;
  followLive = true;
  playbackPlaying = savedPlayback && !holdSavedStart;
  populateRoster(scene);
  renderer.setViewSide('own');
  renderer.resize($('surface').clientWidth, $('surface').clientHeight);
  $('models').hidden = false;
  $('camera-tools').hidden = false;
  if (!savedPlayback && session?.terminal && lastEnding) showEnding(lastEnding);
  else status(savedPlayback ? '3Dの準備ができました。保存した実試合データを読み込んでいます…' : '3Dの準備ができました。ライブ映像を待っています…');
  updateButtons();
}

function connect(id, token) {
  const consume=async batch=>{
    if (!renderer || !scene) return;
    const decorated = await renderer.appendLiveFrames(retimer.apply(batch, scene));
    if (token !== run) return;
    pinsUI?.append(decorated);
    topHUD?.appendLiveFrames(decorated);
    audio?.appendLiveFrames(decorated,renderer,topHUD,{minimumTimeMs:frames[0]?.timeMs,pins:pinsUI});
    for (const frame of decorated) {
      const snapshot=displaySnapshot(frame);
      renderer.terrain?.bushFade?.record(snapshot,CAPACITY);
      frameIndices.set(snapshot,frames.length);frames.push(snapshot);
    }
    if (frames.length > CAPACITY) {frames.splice(0, frames.length - CAPACITY);frameIndices=new WeakMap(frames.map((frame,index)=>[frame,index]));}
    if (!frames.length) return;
    if (savedPlayback) {
      if (!currentFrame || currentFrame.timeMs < frames[0].timeMs) {
        currentFrame = frames[0];playbackTimeMs = currentFrame.timeMs;
      }
      schedulePlayback();
    } else if (followLive || !currentFrame || currentFrame.timeMs < frames[0].timeMs) currentFrame = frames.at(-1);
    if(!savedPlayback){stopAfterEnd();liveBuffer.observe(decorated,performance.now());scheduleLivePresentation();}
    $('empty').hidden = true;
    $('surface').classList.remove('session-loading');
    if(savedPlayback)savedPlaybackStatus();
    else if(!session?.terminal)status('ライブ観戦中');
    // The animation-frame loop draws while playing; drawing per received batch as well
    // doubled the render work (and bypassed the frame pacer).
    if(savedPlayback?!playbackRAF:!liveRAF)draw();
  };
  const live = new BattleLiveSource({url: apiPath(`${sessionPath(id)}/events?view=frames${requestedRound?`&round=${requestedRound}`:''}`), capacity: CAPACITY,
    onScene(nextScene, {newGeneration}) {
      if (token !== run || !newGeneration) return;
      generation = nextScene.generation;
      lastResult=resultsByGeneration.get(generation);$('result').hidden=!receivedBattleResult(lastResult);
      receiveQueue={generation,frames:[],scheduled:false,dropped:0,
        realtime:brawlTVActive||(sessionKind!=='replay'&&nextScene.source?.liveGame!==false&&!session?.terminal)};
      enqueue(token, () => prepareScene(nextScene, token));
    },
    onFrames(batch) {
      const pending=receiveQueue;
      if(!pending?.realtime){
        enqueue(token,async()=>{
          // An archive may arrive in one network burst. Render the first pose
          // immediately, then prepare small batches without blocking playback.
          // While a round plays, at most one small batch runs per display frame, right after it is drawn:
          // several batches inside one frame showed as hitches each time more frames arrived (user 12/03).
          // When playback is close to the end of what has arrived, batches run back to back again.
          for(let at=0;at<batch.length&&token===run;){
            const count=frames.length?(playbackPlaying?12:24):1;
            await consume(batch.slice(at,at+count));at+=count;
            if(at>=batch.length)break;
            // 15 s or more ahead: the rest is taken in slowly, so the drawing keeps the CPU.
            const ahead=frames.length&&playbackTimeMs!=null?frames.at(-1).timeMs-playbackTimeMs:0;
            if(playbackPlaying&&ahead>15000)await new Promise(resolve=>setTimeout(resolve,150));
            else if(playbackPlaying&&ahead>4000)await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
            else await new Promise(resolve=>setTimeout(resolve,0));
          }
        });return;
      }
      // Bound the aggregate waiting behind asset/FX I/O, not each tiny SSE
      // callback separately. Keep one drain per generation so old callbacks
      // cannot consume a new round before its scene has been prepared.
      pending.frames.push(...batch);
      const limit=followLive?Math.min(CAPACITY,240):CAPACITY;
      if(pending.frames.length>limit){const count=pending.frames.length-limit;pending.frames.splice(0,count);pending.dropped+=count;}
      if(pending.scheduled)return;
      pending.scheduled=true;
      enqueue(token,async()=>{
        try{
          while(token===run&&receiveQueue===pending&&pending.frames.length)
            await consume(pending.frames.splice(0));
        }finally{pending.scheduled=false;}
      });
    },
    onStatus(value) {
      if (token !== run) return;
      if (!savedPlayback&&session?.terminal&&lastEnding) {showEnding(lastEnding); diagnostics(); return;}
      if (value === 'connecting') status(savedPlayback ? '保存した実試合データの配信へ接続しています…' : '観戦の配信に接続しています…');
      if (value === 'waiting-scene') {
        if (!savedPlayback && !frames.length && !scene && !session?.terminal &&
            (lastDecodeStatus?.state==='waiting' || ['requested','waiting'].includes(session?.state))) showSpectatorWaiting();
        else status(savedPlayback?'保存した実試合データを読み込んでいます…':'プレイヤーの試合データを待っています…');
      }
      if (value === 'reconnecting') status('配信へ再接続しています。直前の映像を保持しています。', 'warn');
      if (value === 'resetting') status('配信の最新状態を受信しています…');
      diagnostics();
    },
  });
  source = live;
  live.start();
  const listen = (type, handler) => live.source.addEventListener(type, event => {
    if (token !== run) return;
    try {const envelope = JSON.parse(event.data); handler(envelope.data ?? envelope);} catch (error) {status(error.message, 'error');}
  });
  listen('reset',data=>{if(data.reason==='session_restarted')void attachSession(id,sessionKind,requestedRound);});
  listen('decode-status', data => {
    lastDecodeStatus = data;
    if (session && data.state) session.state = data.state;
    if(!session?.terminal&&data.state==='waiting'&&!frames.length) showSpectatorWaiting();
    if(!session?.terminal&&(data.status==='raw-capture-continues'||data.state==='raw-capture-continues'))
      status('映像の解析は停止していますが、試合データの保存は続けています。','warn');
    if (!session?.terminal && !frames.length && data.state === 'loading') {
      const message='試合を読み込んでいます…';
      if (!scene) $('empty').textContent=message;
      status(message);
    }
    if(!frames.length&&['profile_preparing','live_profile_stage_preparing'].includes(data.code))
      status('試合データを受信しました。キャラクター情報を解析しています…');
    if(!frames.length&&data.code==='live_assets_preparing')
      status('試合データを受信しました。変換済みの3D素材を準備しています…');
    diagnostics();
  });
  const orderedResult=value=>{
    acceptResult(value);
    if(![value,value?.data,value?.result,value?.data?.result].some(row=>row?.messageId===23456&&hasTimedRoundEnd(row.gameModeVariation)))return;
    // Frame events precede the result on this stream. Drain them before choosing its transport-to-tick anchor.
    live.flush();
    enqueue(token,async()=>{
      if(bindInGameEnding(value)){
        if(savedPlayback){schedulePlayback();if(currentFrame)draw();}
        else if(followLive)scheduleLivePresentation();
      }
    });
  };
  listen('result',orderedResult);
  listen('round-result',orderedResult);
  listen('end', data => {
    lastEnding = data;
    live.flush();
    live.close();
    // All earlier frame batches must be appended before the playback clock can
    // regard its buffered end as the final frame of this recording.
    enqueue(token, async () => {
      bindInGameEnding(lastResult);
      streamDrained = true;schedulePlayback();
      if(savedPlayback){showEnding(data);updateButtons();return;}
      if(!savedPlayback&&receivedBattleResult(lastResult)){
        if(followLive&&frames.length&&livePresentationTime()<heistPresentationLimit(frames.at(-1)?.timeMs)){
          if(topHUD?.roundEnd?.cue)topHUD.roundEnd.awaitingLivePopup=true;else resultAfterPlayback=true;
          scheduleLivePresentation();
        }else await showReceivedResult();
      }
    });
    if (session) Object.assign(session, {terminal: true, state: data.state});
    if(!savedPlayback){
      showEnding(data);
    }
    updateButtons();
    diagnostics();
  });
}

async function stop({preserveStatus = false, explicit = false} = {}) {
  ++run;
  receiveQueue=null;
  pauseLivePresentation();
  introAudio?.reset();
  battleMusic?.reset();
  pausePlayback();
  matchPresentation?.stop();
  creating = false;
  source?.close();
  const stopping = session, shouldDelete = sessionOwned || explicit, kind = sessionKind;
  if (stopping) stopping.detached = true;
  updateButtons();
  if (!preserveStatus) status('観戦を停止しています…');
  try {
    if (stopping?.id && shouldDelete) {
      await deleteSession(stopping.id, kind);
      if (session === stopping) {stopping.state = 'stopped'; stopping.terminal = true;}
    }
    if (!preserveStatus) {
      const message='観戦を停止しました。';
      if (!frames.length && !scene) $('empty').textContent=message;
      status(message);
    }
  } catch (error) {
    if (session === stopping && stopping) stopping.terminal = false;
    status(`停止要求を完了できませんでした：${error.message}`, 'error');
  }
  updateButtons();
  diagnostics();
}

async function useSession(snapshot, token, {kind = 'spectate', owned = false} = {}) {
  pausePlayback();playbackTimeMs = null;streamDrained = false;resultAfterPlayback = false;
  sessionKind = kind;
  sessionOwned = owned;
  session = {...snapshot, terminal: snapshot.terminal === true || terminalStates.has(snapshot.state)};
  let missingRound=false;
  // The hidden picker's catalog (/data/saved-matches) is only needed when the session does not list its rounds.
  const pickerless=embedded&&Boolean(snapshot.playableRounds?.length);
  if(snapshot.scene?.source?.liveGame===false || $('source-kind').value==='saved'){
    if(!pickerless&&savedPicker.selected()?.id!==snapshot.id)await savedPicker.refresh(snapshot.id,String(requestedRound??''));
    if(token!==run)return;
    const match=pickerless?null:savedPicker.selected();
    const available=snapshot.playableRounds ?? (match?.id===snapshot.id ? match.rounds : undefined);
    if (available?.length) {
      session.playableRounds=available;
      if (requestedRound===null) requestedRound=available[0].generation;
      else missingRound=!available.some(round=>round.generation===requestedRound);
    } else if (requestedRound===null) requestedRound=snapshot.scene?.generation??null;
  }
  if(!pickerless&&!missingRound&&$('source-kind').value==='saved'&&(savedPicker.selected()?.id!==snapshot.id
      ||(requestedRound!==null&&$('saved-round').value!==String(requestedRound)))){
    void savedPicker.refresh(snapshot.id,String(requestedRound??''));
  }
  const sessionURL=new URL(location.href);
  if(viewerConfig?.viewerAccess)sessionURL.searchParams.set('source',$('source-kind').value);
  sessionURL.searchParams.set('session',snapshot.id);sessionURL.searchParams.set('kind',kind);
  if(requestedRound)sessionURL.searchParams.set('round',String(requestedRound));else sessionURL.searchParams.delete('round');
  history.replaceState(null,'',sessionURL);
  creating = false;
  presentationKind(snapshot.scene ?? snapshot);
  if (snapshot.target?.tag) $('tag').value = String(snapshot.target.tag).replace(/^#/, '');
  lastDecodeStatus = snapshot.decodeStatus;
  lastResult=undefined;
  if (Array.isArray(snapshot.rounds)) for (const result of snapshot.rounds) acceptResult(result);
  acceptResult(snapshot.roundResult);acceptResult(snapshot.result);
  lastEnding = snapshot.end ?? ((session.terminal || snapshot.failure) ? {state: snapshot.state, failure: snapshot.failure} : undefined);
  // Generation numbers are session-local. Release any previous renderer first.
  await queue;
  if (token !== run) return;
  // Another round of the same recording keeps the renderer and HUDs: its scene is prepared on them like a live
  // session's next round (generations are unique within one session).
  const keepView=Boolean(renderer)&&savedPlayback&&!brawlTVActive&&viewSession===snapshot.id;
  matchPresentation?.dispose();matchPresentation = null;
  if (!keepView) {
    controls?.dispose();controls = null;
    pinsUI?.dispose();pinsUI = null;
    reloadUI?.dispose();reloadUI = null;
    topHUD?.dispose();topHUD = null;
    replayHUD?.dispose();replayHUD = null;
    viewSession = null;
  }
  if (renderer&&!keepView) {
    renderer.dispose();renderer = null;
    const oldCanvas = $('models');
    oldCanvas.replaceWith(oldCanvas.cloneNode(false));
  }
  frames = [];currentFrame = null;scene = null;retainedObjects.clear();retainedOpenTiles = undefined;
  $('camera-tools').hidden = true;
  $('models').hidden = true;
  $('partial').textContent = '';
  if (missingRound) {
    const message='指定されたラウンドの映像は保存されていません。保存済みのラウンドを選んで再生できます。';
    $('empty').hidden=false;$('empty').textContent=message;
    $('saved-round-label').hidden=false;
    status(message,'warn');
  } else {
    connect(snapshot.id, token);
    if (!savedPlayback&&lastEnding) showEnding(lastEnding);
  }
  updateButtons();
  diagnostics();
  return !missingRound;
}

function beginSessionView() {
  dismissedResultScene=null;
  topHUD?.releaseMinimap();
  pausePlayback();playbackTimeMs=null;streamDrained=false;
  source?.close();source=null;
  matchPresentation?.stop();
  audio?.stopVoices();
  if(audio){audio.plan=null;audio.cues=[];audio.generation=null;audio.reset(0);}
  frames=[];currentFrame=null;displayFrame=null;scene=null;
  frameIndices=new WeakMap();retainedObjects.clear();retainedOpenTiles=undefined;
  generation=null;lastDecodeStatus=lastEnding=lastResult=undefined;
  resultsByGeneration.clear();introAudio?.reset();battleMusic?.reset();pauseLivePresentation();
  $('surface').classList.add('session-loading');
  $('models').hidden=true;$('camera-tools').hidden=true;
  $('empty').hidden=false;$('result').hidden=true;
  $('partial').textContent='';$('scene-title').textContent='';
  $('camera').replaceChildren(new Option('マップ全体','overview'));
  $('view-side').value='own';
}

// prefetched: the session snapshot the tournament playlist already fetched for this set (same id).
async function attachSession(id, kind = 'spectate', round = null, inferSource = false, prefetched = null) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
      || !['spectate', 'replay'].includes(kind)) {
    status('session または kind のURL指定が正しくありません。', 'error');
    return false;
  }
  if (round!==null && !/^[1-9]\d{0,3}$/.test(String(round))) {
    const message='ラウンドの指定が正しくありません。保存したラウンドを選んで再生できます。';
    status(message,'error');
    if (!currentFrame) $('empty').textContent=message;
    return false;
  }
  const token = ++run;
  requestedRound=round===null?null:Number(round);
  creating = true;sessionOwned = false;sessionKind = kind;
  beginSessionView();session = null;
  presentationKind();
  $('empty').textContent=savedPlayback?'保存した試合の映像を読み込んでいます…':'既存のセッションへ接続しています…';
  status($('empty').textContent);
  updateButtons();
  try {
    const response=prefetched?null:await fetch(apiPath(sessionPath(id, kind)));
    const snapshot=prefetched?structuredClone(prefetched):await readResponse(response);
    if (token !== run) return;
    if(response&&snapshot.id&&snapshot.id!==id){
      const canonical=new URL(apiPath(sessionPath(snapshot.id,kind)),location.origin);
      if(!response.redirected||response.url!==canonical.href)throw Error('返されたセッションIDが指定と異なります。');
    }
    // Older bookmarks were stamped "saved" for pending tag sessions and failed starts.
    const noRecording = snapshot.state==='failed' && snapshot.frameCount===0 &&
      (snapshot.end?.packetCount ?? snapshot.packetCount)===0 && !snapshot.scene;
    const liveTag = snapshot.readOnly===false && !snapshot.terminal && !terminalStates.has(snapshot.state);
    const legacyTag = !classicSaved && kind==='spectate' && snapshot.target?.tag &&
      $('source-kind').value==='saved' && $('source-kind').querySelector('option[value="spectate"]') && (liveTag || noRecording);
    if (inferSource || legacyTag) {
      const recorded = snapshot.scene?.source?.liveGame === false || snapshot.kind === 'saved-packet-demo' ||
        ((snapshot.terminal || terminalStates.has(snapshot.state)) && snapshot.frameCount > 0);
      const picker = $('source-kind');
      picker.value = recorded || !picker.querySelector(`option[value="${kind}"]`) ? 'saved' : kind;
      await updateSourceKind(snapshot.id??id, String(requestedRound??''));
      if (token !== run) return;
    }
    return await useSession({...snapshot, id:snapshot.id??id}, token, {kind, owned: false});
  } catch (error) {
    if (token !== run) return;
    creating = false;
    status(error.message, 'error');
    $('empty').textContent = error.message;
    updateButtons();
    return false;
  }
}

async function start() {
  if (creating || session && !session.terminal && !session.detached) return;
  CAPACITY=viewerQuality().lightweight ? 2400 : 24000;
  if($('source-kind').value==='tv'){await startBrawlTV();return;}
  if($('source-kind').value==='saved'){
    const selected=savedPicker.selected();
    const round=Number($('saved-round').value)||null;
    if(selected&&session?.id===selected.id&&round===requestedRound&&!session.detached&&currentFrame){liveEdge();return;}
    if(selected)await attachSession(selected.id,selected.kind,round);
    return;
  }
  const kind=$('source-kind').value==='replay'?'replay':'spectate',input=kind==='replay'?{lang:'jp',durationSeconds:600}:{lang:'jp'};
  if(kind==='spectate'){
    let tag;try{tag=decodeURIComponent($('tag').value.trim()).replace(/^#/,'').toUpperCase();}catch{status('正しいプレイヤータグを入力してください。','error');return;}
    if(!/^[0289PYLQGRJCUV]{3,16}$/.test(tag)&&!/^\d+-\d+$/.test(tag)){status('正しいプレイヤータグまたはhigh-low IDを入力してください。','error');return;}
    $('tag').value=tag;input.tag=tag;
  }else{
    const replayId=$('replay-id').value.trim();
    if(!replayId||/\s/.test(replayId)||new TextEncoder().encode(replayId).length>256){status('正しいリプレイIDを入力してください。','error');return;}
    input.replayId=replayId;
  }
  const token = ++run;
  requestedRound=null;
  creating = true;
  beginSessionView();
  session = null;
  sessionKind = kind;sessionOwned = false;presentationKind();
  generation = null;
  lastDecodeStatus = lastEnding = lastResult = undefined;
  $('result').hidden = true;
  $('empty').hidden = false;
  $('empty').textContent = kind==='replay'?'リプレイをリクエストしています…':'観戦をリクエストしています…';
  status($('empty').textContent);
  updateButtons();
  try {
    const created = await request(`/data/${kind}/sessions`, {method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(input)});
    if (!created.id || typeof created.id !== 'string') throw Error('観戦セッションIDが返されませんでした。');
    if (token !== run) {await deleteSession(created.id, kind); return;}
    await useSession(created, token, {kind, owned: true});
  } catch (error) {
    if (token !== run) return;
    creating = false;
    status(error.message, 'error');
    $('empty').textContent = error.message;
    updateButtons();
  }
}

$('spectate-form').addEventListener('submit', event => {event.preventDefault(); void start();});
function updateSourceKind(preferredId, preferredRound){
  const replay=$('source-kind').value==='replay',saved=$('source-kind').value==='saved',tv=$('source-kind').value==='tv';
  $('tag-label').hidden=replay||saved||tv;$('tag').required=!replay&&!saved&&!tv;
  $('replay-label').hidden=!replay;$('replay-id').required=replay;
  $('saved-label').hidden=!saved;$('refresh-saved').hidden=!saved;
  if(!saved)$('saved-round-label').hidden=true;
  $('start').textContent=tv?'BrawlTVを再生':saved?'選んだマッチを再生':replay?'リプレイを再生':'観戦を開始';
  const catalog = saved ? savedPicker.refresh(preferredId,preferredRound) : undefined;
  updateButtons();
  // Idle: title, badge and the live-only controls follow the chosen source.
  if(!session&&!creating&&!brawlTVActive)presentationKind();
  return catalog;
}
$('source-kind').addEventListener('change',()=>updateSourceKind());
async function startBrawlTV(){
  if(brawlTVActive)return;
  brawlTVActive=true;tvCanControl=false;CAPACITY=240;requestedRound=null;clearTimeout(tvPoll);const epoch=++tvEpoch;
  presentationKind();updateButtons();status('BrawlTVに接続しています…');
  let first;
  try{
    first=await request('/data/brawltv/status');
    if(epoch!==tvEpoch||!brawlTVActive)return;
    tvCanControl=first.readOnly!==true;
    if(tvCanControl&&!first.enabled)first=await request('/data/brawltv/start',{method:'POST'});
  }catch(error){
    if(epoch===tvEpoch){brawlTVActive=false;tvCanControl=false;updateButtons();status(error.message,'error');}
    return;
  }
  const poll=async(initial)=>{
    if(epoch!==tvEpoch||!brawlTVActive)return;
    try{const tv=initial??await request('/data/brawltv/status');
      if(epoch!==tvEpoch||!brawlTVActive)return;
      // A TV suggestion can expire before receiving its first frame. Keep the
      // current canvas and session until the next match has replayable data.
      const playable=tv.enabled&&tv.phase==='watching'&&tv.frameCount>0;
      if(playable&&tv.id&&(tv.id!==session?.id||session.detached))await attachSession(tv.id,tv.kind);
      let waiting;
      if(tv.readOnly&&!tv.enabled)waiting='BrawlTVの配信開始を待っています。';
      else if(tv.phase==='waiting-capacity')waiting='観戦枠に空きが出るのを待っています。';
      else if(['tuning','next-match','waiting-live'].includes(tv.phase)||tv.enabled&&tv.phase==='watching'&&!playable)
        waiting='BrawlTVの次の試合から映像が届くのを待っています…';
      if(waiting){
        status(waiting);
        if(!currentFrame&&!frames.length)$('empty').textContent=waiting;
      }
      if(tv.error)status(tv.error,'warn');
    }catch(error){status('BrawlTVへ再接続しています…','warn');}
    if(epoch===tvEpoch&&brawlTVActive)tvPoll=setTimeout(poll,1000);
  };
  await poll(first);
}
async function stopBrawlTV(){
  brawlTVActive=false;++tvEpoch;clearTimeout(tvPoll);
  if(tvCanControl)try{await request('/data/brawltv/stop',{method:'POST'});}
  catch(error){brawlTVActive=true;updateButtons();status(error.message,'error');return;}
  tvCanControl=false;await stop();
}
$('stop').addEventListener('click', () => void (brawlTVActive?stopBrawlTV():stop({explicit:!session?.readOnly})));
$('live-edge').addEventListener('click', liveEdge);
// Following a player returns to the native zoom (100%); the map overview keeps the user's zoom.
$('camera').addEventListener('change', () => {renderer?.resetCameraView({keepZoom: !/^\d+$/.test($('camera').value)}); draw();});
$('diagnostic-details').addEventListener('toggle', diagnostics);
$('sound').addEventListener('click',()=>{
  if(audio?.enabled&&audio.context?.state==='running'){audioWanted=false;audio.setEnabled(false);updateSoundButton();}
  else{audioWanted=true;void enableSound();}
});
$('show-result').addEventListener('click',()=>void showReceivedResult({manual:true}).catch(error=>status(`スタッツを表示できませんでした：${error.message}`,'error')));
// Browsers keep audio suspended until the first interaction with the page: any one starts it.
for(const type of ['pointerdown','keydown','touchend'])document.addEventListener(type,()=>{
  if(!audioWanted||audio?.context?.state==='running')return;
  void audio?.context?.resume();void enableSound();
},{capture:true,passive:true});
const resizeObserver = new ResizeObserver(() => {
  if (!renderer) return;
  renderer.resize($('surface').clientWidth, $('surface').clientHeight);
  draw();
});
resizeObserver.observe($('surface'));
// Phones: live.html sizes the 3D view from its top edge to the screen bottom. The top moves
// when the rows above it change size (source, saved controls, status text wrapping).
const surfaceTopObserver = new ResizeObserver(() => {
  const top = Math.round($('surface').getBoundingClientRect().top + window.scrollY);
  document.documentElement.style.setProperty('--surface-top', `${top}px`);
});
for (const element of [document.querySelector('header'), $('spectate-form'), $('status'), document.querySelector('.controls')])
  surfaceTopObserver.observe(element);
window.addEventListener('pagehide', () => {
  ++tvEpoch;clearTimeout(tvPoll);
  ++run;
  pausePlayback();
  pauseLivePresentation();
  source?.close();
  // Reloading the viewer must not end the server's capture. The URL reattaches
  // to the same bounded session; the Stop button still explicitly stops it.
  resizeObserver.disconnect();
  controls?.dispose();
  pinsUI?.dispose();
  topHUD?.dispose();replayHUD?.dispose();
  audio?.dispose();
  introAudio?.dispose();
  battleMusic?.dispose();
  matchPresentation?.dispose();
  void queue.finally(() => renderer?.dispose());
}, {once: true});

// A session URL only attaches with GET/SSE. New observation POSTs require the form.
window.liveBattleViewer = {get source() {return source;}, get session() {return session;},
  get scene() {return scene;}, get frame() {return currentFrame;}, get displayFrame() {return displayFrame;}, get frames() {return frames;},
  get modelRenderer() {return renderer;}, get topHUD(){return topHUD;}, get audio(){return audio;}, get result() {return lastResult;}, get loading() {return creating;},
  get framePacer() {return framePacer?.diagnostics ?? null;}, get quality() {return renderer?.quality ?? null;},
  get liveClock() {return savedPlayback ? null : liveBuffer.diagnostics;},
  get afterEnd() {return afterEnd ? {elapsedMs: afterEnd.elapsedMs} : null;},
  get matchPresentation() {return matchPresentation ?? null;},
  get reloadUI() {return reloadUI?.diagnostics ?? null;},
  get playback() {return {playing: playbackPlaying, timeMs: playbackTimeMs, drained: streamDrained};},
  get playerStatus() {
    const failure = lastEnding?.failure ?? session?.failure ?? null;
    const failureCode = failure?.code ?? failure?.reason;
    const frameCount = Math.max(frames.length, Number(session?.frameCount) || 0);
    return {
      targetTag: session?.target?.tag ?? (creating && $('source-kind').value === 'spectate' ? $('tag').value : null),
      rosterTags: (scene?.roster ?? []).map(row => row.tag ?? row.playerTag ?? '').filter(Boolean),
      sourceStatus: source?.status ?? 'idle', state: session?.state ?? (creating ? 'requested' : ''),
      active: Boolean(brawlTVActive || creating || session && !session.terminal && !session.detached),
      brawlTVActive, terminal: Boolean(session?.terminal), detached: Boolean(session?.detached),
      hasFrames: Boolean(currentFrame && !savedPlayback), frameCount, liveMode: !savedPlayback,
      unavailable: failureCode === 'spectate_not_possible' || failure?.reasonCode === 0 || (session?.state === 'failed' && frameCount === 0),
    };
  }};
initViewerEnhancements();
updateButtons();
const parameters = new URL(location.href).searchParams;
viewerConfig=await fetch('/viewer-config.json').then(response=>response.ok?response.json():null).catch(()=>null);
void preloadViewerModules();
if(viewerConfig?.viewerAccess){
  $('source-kind').querySelector('option[value="replay"]')?.remove();
  if(viewerConfig.viewerAccess==='read-only')$('source-kind').querySelector('option[value="spectate"]')?.remove();
  const requested=parameters.get('source');
  if(requested&&[...$('source-kind').options].some(option=>option.value===requested))$('source-kind').value=requested;
  if(requested!=='saved')updateSourceKind();
}
if(parameters.get('brawltv')==='1'){
  let startHere=true;
  try{const endpoint=await fetch('./brawltv-endpoint.json',{cache:'no-store'}).then(response=>response.ok?response.json():null);
    if(Number.isInteger(endpoint?.port)&&endpoint.port>=1024&&endpoint.port<=65535&&String(endpoint.port)!==location.port){
      const target=new URL(location.href);target.port=String(endpoint.port);location.replace(target.href);startHere=false;
    }
  }catch{}
  if(startHere){
    $('source-kind').value='tv';$('source-kind').dispatchEvent(new Event('change'));
    $('source-kind').closest('label').hidden=true;
    void startBrawlTV().catch(error=>status(error.message,'error'));
  }
}
if(parameters.get('source')==='saved'){
  $('source-kind').value='saved';
  updateSourceKind(parameters.get('session')??'',parameters.get('round')??'');
  if(!parameters.has('session')){
    $('page-title').textContent=classicSaved?'Battle Viewer':'保存したマッチ';$('page-description').textContent='保存した試合とラウンドを選んで、3Dで再生します。';
    $('source-badge').textContent='SAVED · 3D';$('empty').textContent='一覧からマッチを選んで「選んだマッチを再生」を押してください。';
    status('保存したマッチを選択してください。');
  }
}
// Embedded: the game's loading screen over the view while a session loads (viewer-loading.mjs).
if(parameters.get('embed')==='1')void import('./viewer-loading.mjs').then(({ViewerLoading})=>new ViewerLoading($('surface'),$('empty'))).catch(()=>{});
if(parameters.has('session')&&parameters.get('brawltv')!=='1'){
  const kind=parameters.get('kind')??'spectate',id=parameters.get('session');
  void attachSession(archivedBookmark(kind,id)??id,kind,parameters.get('round'),!parameters.has('source'));
}

// Embedded view (live.html?embed=1[&controls=0]): live.html shows only the 3D view (CSS in live.html) and the
// host page drives it with window.postMessage. Commands: {type:'bsinfo-viewer', command, ...}; the viewer answers
// with {type:'bsinfo-viewer:<event>', ...} to the host origin. See docs/LIVE_VIEWER_EMBED.md.
const EMBED_HOSTS=new Set(['https://bsinfox.com','https://www.bsinfox.com',location.origin]);
if(parameters.get('embed')==='1'&&window.parent!==window){
  let host=null;
  try{const referrer=new URL(document.referrer).origin;if(EMBED_HOSTS.has(referrer))host=referrer;}catch{}
  const post=(event,data={})=>{if(host)window.parent.postMessage({type:'bsinfo-viewer:'+event,...data},host);};
  const players=()=>(scene?.roster??[]).map(row=>({playerIndex:row.playerIndex,name:row.name??null,tag:row.tag??null,
    teamIndex:row.teamIndex??null,brawlerId:row.brawlerId??null}));
  const state=()=>{
    const first=frames[0]?.timeMs??null,time=savedPlayback?playbackTimeMs:currentFrame?.timeMs;
    return {source:brawlTVActive?'tv':savedPlayback?'saved':sessionKind,session:session?.id??null,round:requestedRound,
      loading:creating,playing:savedPlayback?playbackPlaying:Boolean(session&&!session.terminal),
      timeMs:first!=null&&time!=null?Math.round(time-first):null,durationMs:first!=null?Math.round(heistPresentationLimit(frames.at(-1).timeMs)-first):null,
      complete:savedPlayback?streamDrained:false,playlist:playlistState(),camera:$('camera').value,status:$('status').textContent,players:players(),
      zoom:zoomState()};
  };
  // Tournament playlist (2026-12-02): the host page passes the recorded sets of a match ({session, blueName?,
  // redName?, label?} each). Rounds play in order; after each round and while the next round loads, the game's
  // between-rounds screen (battle-rounds-screen.mjs) is shown with the wins from the recorded round results.
  let playlist=null,roundsScreen=null,playlistToken=0;
  const playlistState=()=>playlist?{index:playlist.index,roundIndex:playlist.roundIndex,count:playlist.items.length,phase:playlist.phase}:null;
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function playlistInfo(item){
    if(item.info)return item.info;
    const snapshot=await readResponse(await fetch(apiPath(sessionPath(item.session,'spectate'))));
    const rounds=(snapshot.playableRounds??[]).filter(round=>round.frames>0).sort((a,b)=>a.generation-b.generation);
    const results=new Map((snapshot.rounds??[]).filter(row=>Number.isSafeInteger(row?.generation)).map(row=>[row.generation,row.ranked??null]));
    if(snapshot.roundResult?.generation&&!results.has(snapshot.roundResult.generation))results.set(snapshot.roundResult.generation,snapshot.roundResult.ranked??null);
    const last=snapshot.ranked??snapshot.result?.ranked??null;
    item.info={rounds,results,bestOf:[3,5,7].includes(last?.maxRounds)?last.maxRounds:3};
    // Every round of the set attaches with this snapshot (the session status does not depend on the round).
    if(!snapshot.id||snapshot.id===item.session)item.snapshot=snapshot;
    return item.info;
  }
  function winsAfter(info,generation){
    const ranked=info.results.get(generation);
    return ranked&&Number.isInteger(ranked.ownTeamWins)?{blue:ranked.ownTeamWins,red:ranked.enemyTeamWins,code:ranked.roundResultCode}:null;
  }
  function winsBefore(info,index){
    for(let at=index-1;at>=0;at--){const after=winsAfter(info,info.rounds[at].generation);if(after)return after;}
    const first=winsAfter(info,info.rounds[index]?.generation);
    if(!first)return {blue:0,red:0};
    return {blue:Math.max(0,first.blue-(first.code===0?1:0)),red:Math.max(0,first.red-(first.code===1?1:0))};
  }
  async function screen(state){
    const shown=(await roundsScreenReady()).show(state);
    // 0x9d637c: with a next round the result cheer (ui_battle_end_*) plays first, then the won token's
    // Brawl_Badgeflyhit_Result with the token's own action; both start when the screen appears.
    const names=[];
    if(state.nextRound)names.push(state.justWon==='blue'?'ui_battle_end_victory':state.justWon==='red'?'ui_battle_end_defeat':'ui_battle_end_draw');
    if(state.justWon)names.push('Brawl_Badgeflyhit_Result');
    if(names.length)void audio?.playRoundsScreen(names).catch(()=>{});
    await shown;
  }
  // The screen's bank and fonts load while the round plays, so it can appear as soon as the round ends.
  async function roundsScreenReady(){
    roundsScreen??=new (await import('./battle-rounds-screen.mjs')).RoundsScreen($('surface'),{lang:'jp'});
    void audio?.prepareRoundsScreen().catch(()=>{});
    await roundsScreen.preload();
    return roundsScreen;
  }
  function roundFinished(){
    return savedPlayback&&streamDrained&&!playbackPlaying&&frames.length>0&&playbackTimeMs!=null&&playbackTimeMs>=heistPresentationLimit(frames.at(-1).timeMs);
  }
  // Waits until the stats screen has drawn (its models load for a few seconds), at most limitMs.
  async function statsDrawn(token,limitMs){
    const until=performance.now()+limitMs;
    while(token===playlistToken&&performance.now()<until&&!(matchPresentation?.end&&matchPresentation.endDrawn!==false))await pause(100);
  }
  async function playRound(token,item,info,index){
    const round=info.rounds[index];
    playlist.roundIndex=index;playlist.phase='loading';
    // One game (host tab ゲームN): its stats screen shows at the end as in a normal replay.
    playlistHoldsResult=!playlist.single;
    const before=winsBefore(info,index);
    const names={blueName:item.blueName,redName:item.redName};
    // The game creates this screen only after a round ends (BattleEndPopup 0x9b877c): nothing before the first round.
    // After a round, the screen shown at its end keeps counting down while the next round loads.
    const counting=Boolean(roundsScreen?.visible);
    if(!playlist.single)void roundsScreenReady().catch(()=>{});
    // Under the screen the round only loads; it starts (intro camera, sounds, music) when the screen leaves.
    holdSavedStart=counting;
    const loaded=await attachSession(item.session,'spectate',round.generation,false,item.snapshot??null);
    if(token!==playlistToken)return false;
    if(loaded===false){holdSavedStart=false;return true;}
    // Loaded = frames and either the whole round or 3 s of it (at most 10 s more; the screen stays up meanwhile).
    const loadedBy=performance.now()+10000;
    while(token===playlistToken&&!(frames.length&&savedPlayback&&(streamDrained||frames.at(-1).timeMs-frames[0].timeMs>=3000))
      &&!(frames.length&&performance.now()>loadedBy))await pause(150);
    // The next round starts when the screen's countdown (the server's secondsUntilNextRound) reaches 0, not before
    // (user 12/03: it used to leave after 3 s with the timer still running).
    while(counting&&token===playlistToken&&roundsScreen?.remaining>0)await pause(50);
    holdSavedStart=false;
    if(token!==playlistToken)return false;
    // The screen fades out over the first frame while the intro camera starts moving.
    roundsScreen?.hide({fadeSeconds:counting?.3:0});
    if(!playbackPlaying)liveEdge();
    playlist.phase='playing';
    while(token===playlistToken&&!roundFinished())await pause(250);
    if(token!==playlistToken)return false;
    if(playlist.single)return true;
    // The round ends after the round-end banner (heistPresentationLimit); the game opens BattleEndPopup then, so the
    // screen follows at once (user 12/03: an extra 2.5 s wait made it far too late).
    const after=winsAfter(info,round.generation)??before;
    const more=index+1<info.rounds.length;
    const lastOfAll=!more&&playlist.index+1>=playlist.items.length;
    playlist.phase='between';
    await screen({bestOf:info.bestOf,blueWins:after.blue,redWins:after.red,justWon:after.code===0?'blue':after.code===1?'red':null,
      nextRound:more?info.rounds[index+1].roundNumber:null,seconds:more?(info.results.get(round.generation)?.secondsUntilNextRound??3):null,...names});
    if(lastOfAll&&token===playlistToken){
      // End of everything: the final score; its parts fade out (native 0.1 s + 0.5 s) over the popup background,
      // then the stats screen of the last game replaces it.
      playlistHoldsResult=false;
      prepareResultScreen();
      await pause(Math.max(1500,((roundsScreen?.fadeEnd??3)-(roundsScreen?.elapsed??0))*1000));
      if(token!==playlistToken)return false;
      await showReceivedResult({manual:true}).catch(()=>{});
      await statsDrawn(token,6000);
      if(token===playlistToken)roundsScreen?.hide();
    }
    return true;
  }
  async function runPlaylist(token){
    while(token===playlistToken&&playlist.index<playlist.items.length){
      const item=playlist.items[playlist.index];
      let info=null;
      try{info=await playlistInfo(item);}catch{}
      if(token!==playlistToken)return;
      if(info?.rounds.length){
        const from=Math.min(playlist.roundIndex,info.rounds.length-1);
        const to=playlist.single?from+1:info.rounds.length;
        for(let index=from;index<to;index++){
          const ok=await playRound(token,item,info,index);
          if(!ok||token!==playlistToken)return;
        }
        if(playlist.single)break;
        if(playlist.index+1<playlist.items.length){
          await pause(3500);
          // The next set starts from its own first round, without this set's final screen.
          if(token===playlistToken)roundsScreen?.hide();
        }
      }
      if(token!==playlistToken)return;
      playlist.index++;playlist.roundIndex=0;
      post('playlist',{index:playlist.index,count:playlist.items.length});
    }
    if(token===playlistToken){
      playlist.phase='finished';playlistHoldsResult=false;
      if(!matchPresentation?.end)roundsScreen?.hide();
      post('playlist',{index:playlist.index,count:playlist.items.length,finished:true});
    }
  }
  // round: 0-based game within items[index]; single: play only that game and end on its stats screen.
  function startPlaylist(items,index=0,{round=0,single=false}={}){
    const clean=(Array.isArray(items)?items:[]).slice(0,64).filter(item=>/^[0-9a-f-]{36}$/i.test(String(item?.session??''))).map(item=>({session:String(item.session),
      blueName:typeof item.blueName==='string'?item.blueName.slice(0,40):'',redName:typeof item.redName==='string'?item.redName.slice(0,40):'',
      label:String(item.label??'').slice(0,40),info:item.info}));
    if(!clean.length)throw Error('再生できるリプレイがありません。');
    const token=++playlistToken;
    playlist={items:clean,index:Math.max(0,Math.min(clean.length-1,Number(index)||0)),roundIndex:Math.max(0,Math.min(15,Number(round)||0)),
      single:Boolean(single),phase:'loading'};
    playlistHoldsResult=!playlist.single;holdSavedStart=false;
    roundsScreen?.hide();
    void runPlaylist(token).catch(error=>{if(token===playlistToken){playlist.phase='error';post('error',{command:'playlist',id:null,message:String(error?.message??error)});}});
  }
  function stopPlaylist(){playlistToken++;playlist=null;playlistHoldsResult=false;holdSavedStart=false;roundsScreen?.hide();audio?.stopRoundsScreen?.();}
  // Host page buttons (controls=host): the hidden in-view zoom buttons do the work, so limits and redraws match.
  const viewButton=action=>document.querySelector(`.viewport-controls [data-action="${action}"]`);
  const zoomState=()=>{
    if(!renderer||$('camera-tools').hidden)return null;
    const view=renderer.getCameraView();
    return {percent:Math.round(view.zoom*100),canZoomIn:view.zoom<view.zoomMax-1e-5,canZoomOut:view.zoom>view.zoomMin+1e-5};
  };
  const commands={
    zoomIn:()=>viewButton('zoom-in')?.click(),
    zoomOut:()=>viewButton('zoom-out')?.click(),
    fit:()=>viewButton('reset')?.click(),
    load:async({source:kind='saved',session:id,round=null,sessionKind:recorded='spectate'})=>{
      stopPlaylist();
      if(kind==='tv'){if(!brawlTVActive)await startBrawlTV();return;}
      if(brawlTVActive)await stopBrawlTV();
      const kindOf=recorded==='replay'?'replay':'spectate';
      const loaded=await attachSession(archivedBookmark(kindOf,String(id??''))??String(id??''),kindOf,round,true);
      if (loaded===false) throw Error($('status').textContent);
    },
    play:()=>{if(savedPlayback&&!playbackPlaying)togglePlayback();},
    pause:()=>{if(savedPlayback&&playbackPlaying)togglePlayback();},
    restart:()=>liveEdge(),
    seek:({timeMs})=>{if(savedPlayback&&frames.length&&Number.isFinite(timeMs))seek(frames[0].timeMs+timeMs);},
    camera:({playerIndex})=>{
      const value=playerIndex==null||playerIndex==='overview'?'overview':String(playerIndex);
      if([...$('camera').options].some(option=>option.value===value)){$('camera').value=value;$('camera').dispatchEvent(new Event('change'));}
    },
    // Browsers start audio only after a user gesture in the frame (or allow="autoplay" from the host).
    sound:({enabled})=>{if(enabled){audioWanted=true;void enableSound();}else if(audio){audioWanted=false;audio.setEnabled(false);updateSoundButton();}},
    stop:()=>brawlTVActive?stopBrawlTV():stop({explicit:false}),
    state:()=>post('state',state()),
    playlist:({items,index,round,single})=>startPlaylist(items,index,{round,single}),
    playlistGo:({index,round,single})=>{if(playlist)startPlaylist(playlist.items,index,{round,single});},
    playlistStop:()=>stopPlaylist(),
  };
  window.addEventListener('message',event=>{
    const data=event.data;
    if(event.source!==window.parent||!EMBED_HOSTS.has(event.origin)||data?.type!=='bsinfo-viewer'||!Object.hasOwn(commands,data.command))return;
    host=event.origin;
    Promise.resolve().then(()=>commands[data.command](data)).then(()=>post('ack',{command:data.command,id:data.id??null}),
      error=>post('error',{command:data.command,id:data.id??null,message:String(error?.message??error)}));
  });
  let last='',lastResultSent=null;
  setInterval(()=>{
    const value=state(),text=JSON.stringify(value);
    if(text!==last){last=text;post('state',value);}
    if(lastResult&&lastResult!==lastResultSent&&receivedBattleResult(lastResult)){lastResultSent=lastResult;post('result',{result:lastResult});}
  },500);
  post('ready',{version:1,commands:Object.keys(commands)});
}
