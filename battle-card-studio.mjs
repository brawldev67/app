import {BattleIntroUI} from './battle-intro-ui.mjs';
import {LiveIntroAudio} from './battle-live-intro-audio.mjs';
import {INTRO_CARD_ASSET_VERSION} from './battle-intro-card-audio.mjs';
import {assetUrl} from './asset-runtime.mjs';

const STORAGE_KEY = 'bsinfo-battle-card-studio-v1';
const PLAYER_COUNT = 6;
const $ = id => document.getElementById(id);
const blankCard = (index) => ({
  name: `Player ${index + 1}`,
  brawlerId: '', skinId: '',
  profileIcons: ['', ''],
  pin: '', title: '', frame: '', frameLevel: 0, emblemNumber: 0, famePoints: 0,
});
const defaultState = () => ({players:Array.from({length:PLAYER_COUNT},(_,i)=>blankCard(i)), selected:0});

function readState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    if (!Array.isArray(parsed.players)) return base;
    base.players = base.players.map((fallback,index) => {
      const source = parsed.players[index] ?? {};
      return {...fallback,...source,profileIcons:Array.isArray(source.profileIcons)?[String(source.profileIcons[0]??''),String(source.profileIcons[1]??'')]:fallback.profileIcons};
    });
    base.selected = Math.max(0,Math.min(PLAYER_COUNT-1,Number(parsed.selected)||0));
    return base;
  } catch { return defaultState(); }
}

let state = readState();
let intro = null;
let currentTime = 0;
let isPlaying = false;
let lastFrameAt = 0;
let raf = 0;
let cardData = null;
let pendingEdit = 0;
let assetsReady = false;
let studioAudio = null;
let studioIntroAudio = null;
let studioAudioReady = false;
const studioAudioScene = {assetVersion:INTRO_CARD_ASSET_VERSION,generation:1,introBypass:false};
const studioAudioFrame = {generation:1,preview:false,complete:true};

const save = () => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch { $('editStatus').textContent = '自動保存できませんでした（ブラウザの保存容量を確認してください）。'; }
};
const teamName = index => index < 3 ? 'blue' : 'red';
const cardFor = index => state.players[index];
const idOrNull = value => /^\d+$/.test(String(value ?? '').trim()) ? Number(value) : null;

function buildPlayers() {
  const sourcePlayers = $('previewMode')?.value === 'single' ? [cardFor(state.selected)] : state.players;
  return sourcePlayers.map((card,index) => ({
    name: String(card.name || `Player ${index+1}`),
    team: teamName(index),
    side: index === 0 ? 'you' : index < 3 ? 'teammate' : 'enemy',
    famePoints: Number(card.famePoints) || 0,
    brawlerId: idOrNull(card.brawlerId), skinId: idOrNull(card.skinId),
    battleCard: {
      profileIcons: (card.profileIcons ?? []).map(idOrNull).filter(value => value !== null),
      pin: idOrNull(card.pin),
      title: idOrNull(card.title),
      frame: idOrNull(card.frame),
      frameLevel: Number.isFinite(Number(card.frameLevel)) ? Number(card.frameLevel) : null,
      emblemNumber: Number.isFinite(Number(card.emblemNumber)) ? Number(card.emblemNumber) : null,
    },
  }));
}

function buildConfig() {
  const single = $('previewMode')?.value === 'single';
  return {layout:single?'showdown_mega_long':'team_versus_team',teamSize:single?1:3,players:buildPlayers(),textLang:'jp',lang:'eng',cardSequenceStartSeconds:single?0:null,cardNoEntry:single};
}

function applyToIntro({restart=false}={}) {
  if (!intro || !assetsReady) return;
  intro.configure(buildConfig());
  if ($('previewMode')?.value === 'single') {
    // Single-card mode keeps the selected player's card but suppresses all match-level
    // overlays (BRAWL, countdown, mode title, VS text). The card is played on its own clock.
    const hidden = ['brawl','countdown','game_mode','vs_text','mode_text','description_text'];
    const soloHidden = [...new Set([...(intro.selection?.hide ?? []), ...hidden])];
    intro.selection.hide = soloHidden;
    intro.collectOptions.hide = soloHidden;
    if (intro.countdownHide) intro.countdownHide = {shown:soloHidden,hidden:[...soloHidden,intro.selection.countdown.path]};
  }
  intro.render(currentTime);
  if (restart) { currentTime = 0; intro.render(0); updateTimeline(); }
  renderRoster();
}

function renderRoster() {
  $('roster').innerHTML = '';
  state.players.forEach((card,index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = index === state.selected ? 'active' : '';
    const team = teamName(index);
    button.innerHTML = `<span class="team ${team}">${team === 'blue' ? 'BLUE' : 'RED'} ${index%3+1}</span><span class="name"></span>`;
    button.querySelector('.name').textContent = card.name || `Player ${index+1}`;
    button.addEventListener('click',() => selectPlayer(index));
    $('roster').append(button);
  });
}

function selectPlayer(index) {
  state.selected = index;
  const card = cardFor(index);
  $('playerName').value = card.name;
  $('brawlerId').value = card.brawlerId ?? '';
  $('skinId').value = card.skinId ?? '';
  $('icon1').value = card.profileIcons?.[0] ?? '';
  $('icon2').value = card.profileIcons?.[1] ?? '';
  $('pinId').value = card.pin ?? '';
  $('titleId').value = card.title ?? '';
  $('frameId').value = card.frame ?? '';
  $('frameLevel').value = card.frameLevel ?? 0;
  $('emblemNumber').value = card.emblemNumber ?? 0;
  $('famePoints').value = card.famePoints ?? 0;
  const team = teamName(index);
  $('teamBadge').textContent = team === 'blue' ? 'BLUE TEAM' : 'RED TEAM';
  $('teamBadge').classList.toggle('red',team === 'red');
  renderRoster();
  save();
}

function readEditor() {
  const card = cardFor(state.selected);
  card.name = $('playerName').value.trim() || `Player ${state.selected+1}`;
  card.brawlerId = $('brawlerId').value.trim();
  card.skinId = $('skinId').value.trim();
  card.profileIcons = [$('icon1').value.trim(),$('icon2').value.trim()];
  card.pin = $('pinId').value.trim();
  card.title = $('titleId').value.trim();
  card.frame = $('frameId').value.trim();
  card.frameLevel = Number($('frameLevel').value) || 0;
  card.emblemNumber = Number($('emblemNumber').value) || 0;
  card.famePoints = Number($('famePoints').value) || 0;
  save();
  $('editStatus').textContent = `Player ${state.selected+1} のカードを更新しました。自動保存済み。`;
  renderRoster();
  applyToIntro();
}

function updateTimeline() {
  const duration = intro?.duration || 9.2;
  $('timeline').max = String(duration);
  $('timeline').value = String(currentTime);
  $('time').textContent = `${currentTime.toFixed(2)} / ${duration.toFixed(2)}s`;
  $('play').textContent = isPlaying ? 'Ⅱ 一時停止' : '▶ 再生';
}

function stopAnimation() {
  isPlaying = false;
  cancelAnimationFrame(raf);
  raf = 0;
  updateTimeline();
}

function animate(now) {
  if (!isPlaying || !intro || !assetsReady) return;
  if (!lastFrameAt) lastFrameAt = now;
  const delta = Math.min(0.06,(now-lastFrameAt)/1000);
  lastFrameAt = now;
  const duration = intro.duration || 9.2;
  currentTime += delta * Number($('speed').value || 1);
  if (currentTime >= duration) {
    currentTime = duration;
    isPlaying = false;
    if ($('soundEnabled')?.checked) playStudioSound('finish');
  }
  intro.render(currentTime);
  updateStudioCardAudio(isPlaying);
  updateTimeline();
  if (isPlaying) raf = requestAnimationFrame(animate);
}

async function playOrPause() {
  if (!assetsReady) return;
  if (isPlaying) { stopAnimation(); updateStudioCardAudio(false); return; }
  if (currentTime >= (intro.duration || 9.2)) { currentTime = 0; intro.render(0); }
  if ($('soundEnabled').checked) await enableStudioCardAudio();
  isPlaying = true;
  lastFrameAt = 0;
  updateTimeline();
  raf = requestAnimationFrame(animate);
}

function populateDataLists(data) {
  if (!data) return;
  const titles = Object.entries(data.titles ?? {}).filter(([id,row]) => row && (row.jp || row.en));
  const titleOptions = $('titleOptions');
  titleOptions.replaceChildren();
  titles.sort((a,b) => String(a[1].jp || a[1].en).localeCompare(String(b[1].jp || b[1].en),'ja'));
  for (const [id,row] of titles) {
    const option = document.createElement('option');
    option.value = id;
    option.label = row.jp || row.en || id;
    titleOptions.append(option);
  }
  const frameOptions = $('frameOptions');
  frameOptions.replaceChildren();
  for (const [id,row] of Object.entries(data.frames ?? {})) {
    const option = document.createElement('option');
    option.value = id;
    option.label = `${row.type || 'Frame'} · ${id}`;
    frameOptions.append(option);
  }
  cardData = data;
}

function loadIntro() {
  try {
    intro = new BattleIntroUI($('stage'), {
      assetBase:assetUrl('/intro-ui/effects/'),
      manifestFile:'sprite-manifest.json',
      lang:'eng',
      textLang:'jp',
      cardImageBase:'https://cdn.bsinfox.com',
      maxPixelRatio:2,
    });
    intro.configure(buildConfig());
    $('assetState').textContent = 'ゲームアセットを読み込み中';
    intro.ready.then(ok => {
      if (!ok) throw new Error(intro?.diagnostics?.error || 'BattleIntroUI の初期化に失敗しました');
      assetsReady = true;
      $('loading').remove();
      $('assetState').textContent = 'ゲームアセット準備完了';
      $('assetState').classList.add('ready');
      const duration = intro.duration || 9.2;
      $('timeline').max = String(duration);
      currentTime = 0;
      intro.render(0);
      updateTimeline();
      populateDataLists(intro.cardData);
      $('editStatus').textContent = cardData ? '称号・フレーム候補を読み込みました。値を変えて再生できます。' : 'カードデータは未取得です。各IDを直接入力して使用できます。';
    }).catch(error => showAssetError(error));
  } catch (error) { showAssetError(error); }
}

function showAssetError(error) {
  console.error(error);
  assetsReady = false;
  $('assetState').textContent = 'アセットの読み込みに失敗';
  $('assetState').classList.add('error');
  const loading = $('loading') || document.createElement('div');
  loading.className = 'loading error';
  loading.innerHTML = '';
  const title = document.createElement('div');
  title.textContent = 'ゲームアセットを読み込めませんでした';
  const details = document.createElement('small');
  details.textContent = `${error?.message || error}。素材サーバーへの接続とCORS設定を確認してください。静的公開時は static-config.js の assetOrigin / assetPrefix、ローカル版では node server.mjs を確認してください。`;
  loading.append(title,details);
  if (!loading.parentNode) $('stage').append(loading);
}

function exportConfig() {
  const payload = {version:1,players:state.players,selected:state.selected};
  $('configText').textContent = JSON.stringify(payload,null,2);
  $('configDialog').showModal();
}

function importConfigFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const payload = JSON.parse(String(reader.result));
      if (!Array.isArray(payload.players)) throw new Error('players 配列がありません');
      const base = defaultState();
      base.players = base.players.map((fallback,index) => ({...fallback,...(payload.players[index] ?? {}),profileIcons:Array.isArray(payload.players[index]?.profileIcons)?payload.players[index].profileIcons:fallback.profileIcons}));
      base.selected = Math.max(0,Math.min(PLAYER_COUNT-1,Number(payload.selected)||0));
      state = base;
      save();
      selectPlayer(state.selected);
      applyToIntro({restart:true});
      $('editStatus').textContent = '設定を読み込みました。';
    } catch (error) { $('editStatus').textContent = `読み込み失敗: ${error.message}`; }
  };
  reader.readAsText(file);
}


async function enableStudioCardAudio() {
  if (!$('soundEnabled').checked) return false;
  try {
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC) throw new Error('このブラウザはWeb Audioに対応していません');
    if(!studioAudio){
      const context=new AC(), master=context.createGain();
      master.gain.value=1; master.connect(context.destination);
      studioAudio={context,master,enabled:true};
      const resumeTask=context.resume(); // Invoke during the user's click before any network wait.
      studioIntroAudio=new LiveIntroAudio({getAudio:()=>studioAudio,base:assetUrl('/live-intro-audio/')});
      await resumeTask;
      const prepared=await studioIntroAudio.prepare(studioAudioScene);
      if(!prepared) throw new Error('バトルカード音声アセットを準備できませんでした');
    }
    studioAudio.enabled=true;
    if(studioAudio.context.state==='suspended') await studioAudio.context.resume();
    studioAudioReady=await studioIntroAudio.enable();
    $('audioStatus').textContent=studioAudioReady?'カード効果音を読み込みました':'音声データを読み込めません。素材サーバー接続を確認してください';
    return studioAudioReady;
  }catch(error){
    studioAudioReady=false;
    $('audioStatus').textContent=`音声を準備できません: ${error.message}`;
    console.warn('Studio card audio unavailable',error);
    return false;
  }
}
function updateStudioCardAudio(playing) {
  if(!studioIntroAudio||!studioAudioReady||!$('soundEnabled').checked||!intro?.cardAudioFrame)return;
  const sample=intro.cardAudioFrame;
  studioIntroAudio.latest={scene:studioAudioScene,frame:studioAudioFrame,introSeconds:sample.seconds,playing};
  studioIntroAudio.updateCards(sample);
}
function composedFrame(background='transparent') {
  const w=1280,h=720,canvas=document.createElement('canvas'); canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  if(background!=='transparent'){ctx.fillStyle=background;ctx.fillRect(0,0,w,h);}
  const layers=[...$('stage').querySelectorAll('canvas')];
  for(const layer of layers) ctx.drawImage(layer,0,0,w,h);
  return canvas;
}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);}
async function collectFrames() {
  if(!assetsReady) throw new Error('ゲームアセットの読み込み完了後に実行してください');
  stopAnimation();
  const duration=intro.duration||9.2, fps=24, count=Math.max(2,Math.ceil(duration*fps)), frames=[];
  const bgChoice=$('exportBg').value, bg=bgChoice==='custom'?$('customBg').value:bgChoice;
  $('exportStatus').textContent=`フレームを生成中… 0 / ${count}`;
  for(let i=0;i<count;i++){
    const t=duration*i/(count-1); intro.render(t);
    const canvas=composedFrame(bg);
    frames.push(canvas.toDataURL('image/png'));
    if(i%12===0){$('exportStatus').textContent=`フレームを生成中… ${i+1} / ${count}`;await new Promise(r=>setTimeout(r,0));}
  }
  currentTime=0;intro.render(0);updateTimeline();
  return {frames,duration,fps,bg};
}
async function exportAnimation(){
  const button=$('exportAnimation');button.disabled=true;
  try{
    const format=$('exportFormat').value;
    if(format==='webm'&&$('soundEnabled').checked){
      const ready=await enableStudioCardAudio();
      if(!ready) throw new Error('カード音声を読み込めないため、音声付き動画を書き出せません。音声データへの接続を確認してください。');
    }
    const {frames,duration,fps,bg}=await collectFrames();
    if(format==='html'){
      const payload=JSON.stringify(frames);const html=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Battle Card Animation</title><style>html,body{margin:0;background:${bg==='transparent'?'transparent':bg};height:100%;display:grid;place-items:center}canvas{width:min(100vw,177.78vh);height:auto;aspect-ratio:16/9}</style><canvas id="c" width="1280" height="720"></canvas><script>const f=${payload},c=document.getElementById('c'),x=c.getContext('2d');let i=0;function step(){const im=new Image();im.onload=()=>{x.clearRect(0,0,c.width,c.height);x.drawImage(im,0,0);i=(i+1)%f.length;setTimeout(step,${1000/fps});};im.src=f[i];}step();</script>`;
      downloadBlob(new Blob([html],{type:'text/html'}),'battle-card-animation.html');
    }else if(format==='svg'){
      const images=frames.map((src,i)=>`<image href="${src}" x="0" y="0" width="1280" height="720" opacity="0"><animate attributeName="opacity" values="0;1;0" keyTimes="0;0.001;1" begin="${(i/fps).toFixed(4)}s" dur="${duration}s" repeatCount="indefinite"/></image>`).join('');
      const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1280" height="720" viewBox="0 0 1280 720">${bg==='transparent'?'':`<rect width="1280" height="720" fill="${bg}"/>`}${images}<animate id="loop" attributeName="opacity" values="1;1" dur="${duration}s" repeatCount="indefinite"/></svg>`;
      downloadBlob(new Blob([svg],{type:'image/svg+xml'}),'battle-card-animation.svg');
    }else{
      const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;const ctx=canvas.getContext('2d');
      const stream=canvas.captureStream(fps);const mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp9')?'video/webm;codecs=vp9':'video/webm';
      if($('soundEnabled').checked){
        if(!studioAudioReady) throw new Error('カード音声が準備できていません。');
        const destination=studioAudio.context.createMediaStreamDestination();studioAudio.master.connect(destination);for(const track of destination.stream.getAudioTracks())stream.addTrack(track);studioIntroAudio.cardCues.reset();
      }
      const recorder=new MediaRecorder(stream,{mimeType:mime}),chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      const done=new Promise((resolve,reject)=>{recorder.onstop=()=>resolve(new Blob(chunks,{type:'video/webm'}));recorder.onerror=reject;});recorder.start();
      for(let i=0;i<frames.length;i++){
        const t=duration*i/(frames.length-1);intro.render(t);
        const liveFrame=composedFrame(bg);ctx.clearRect(0,0,1280,720);ctx.drawImage(liveFrame,0,0);
        if($('soundEnabled').checked) updateStudioCardAudio(true);
        await new Promise(r=>setTimeout(r,1000/fps));
        $('exportStatus').textContent=`動画を録画中… ${i+1} / ${frames.length}`;
      }
      recorder.stop();downloadBlob(await done,'battle-card-animation.webm');stream.getTracks().forEach(t=>t.stop());
      if(studioIntroAudio)studioIntroAudio.stopCards();
    }
    $('exportStatus').textContent='書き出しが完了しました。';
  }catch(error){$('exportStatus').textContent=`書き出し失敗: ${error.message}`;}
  finally{button.disabled=false;}
}

function applyPreviewBackground(){
  const stage=$('stage');
  const selector=$('previewBg');
  if(!stage||!selector){
    console.warn('Preview background controls are not present; background setup was skipped.');
    return;
  }
  const custom=$('previewBgCustom')?.value || '#101a32';
  const choice=selector.value;
  const color=choice==='custom'?custom:choice;
  stage.style.backgroundColor=color==='transparent'?'transparent':color;
  stage.style.backgroundImage='none';
  const label=$('previewBgLabel');
  if(label) label.textContent=color==='transparent'?'透過':String(color).toUpperCase();
}

function bind() {
  $('backToViewer').addEventListener('click',() => location.href='./live.html');
  $('apply').addEventListener('click',readEditor);
  $('play').addEventListener('click',playOrPause);
  $('restart').addEventListener('click',() => { currentTime=0; intro?.render(0); updateTimeline(); if (!isPlaying) playOrPause(); });
  $('timeline').addEventListener('input',event => {
    currentTime = Number(event.target.value) || 0;
    if (intro && assetsReady) intro.render($('previewMode').value === 'single' ? (intro.duration || 9.2) : currentTime);
    updateTimeline();
  });
  $('speed').addEventListener('change',() => {});
  $('previewMode').addEventListener('change',() => { const single=$('previewMode').value==='single';stopAnimation();updateStudioCardAudio(false);currentTime=0;$('previewTitle').textContent=single?'SINGLE BATTLE CARD':'VS INTRO PREVIEW';$('play').disabled=false;$('restart').disabled=false;$('timeline').disabled=false;applyToIntro({restart:true});$('audioStatus').textContent=single?'単体カードのアニメーションを再生できます':'VSイントロの音声を再生できます'; });
  $('soundEnabled').addEventListener('change',()=>{ if(!$('soundEnabled').checked){studioAudio&&(studioAudio.enabled=false);studioIntroAudio?.stopCards();$('audioStatus').textContent='音声 OFF';}else $('audioStatus').textContent='再生ボタンを押すと音声を有効化します'; });
  $('previewBg').addEventListener('change',()=>applyPreviewBackground());
  $('previewBgCustom').addEventListener('input',()=>{if($('previewBg').value==='custom')applyPreviewBackground();});
  $('exportAnimation').addEventListener('click',exportAnimation);

  for (const id of ['playerName','brawlerId','skinId','icon1','icon2','pinId','titleId','frameId','frameLevel','emblemNumber','famePoints']) {
    $(id).addEventListener('input',() => {
      clearTimeout(pendingEdit);
      pendingEdit = setTimeout(readEditor, id === 'playerName' ? 80 : 180);
    });
  }
  $('resetCard').addEventListener('click',() => {
    state.players[state.selected] = blankCard(state.selected);
    selectPlayer(state.selected);
    readEditor();
    $('editStatus').textContent = '選択中のカードを初期化しました。';
  });
  $('exportConfig').addEventListener('click',exportConfig);
  $('importConfig').addEventListener('click',() => $('configFile').click());
  $('configFile').addEventListener('change',event => importConfigFile(event.target.files?.[0]));
  $('copyConfig').addEventListener('click',async () => {
    try { await navigator.clipboard.writeText($('configText').textContent); $('copyConfig').textContent='コピーしました'; }
    catch { $('copyConfig').textContent='コピーできません'; }
  });
  $('closeDialog').addEventListener('click',() => $('configDialog').close());
  window.addEventListener('beforeunload',() => { stopAnimation(); intro?.dispose(); });
  window.addEventListener('resize',() => { if (intro && assetsReady) intro.render(currentTime); });
}

bind();
applyPreviewBackground();
renderRoster();
selectPlayer(state.selected);
loadIntro();
