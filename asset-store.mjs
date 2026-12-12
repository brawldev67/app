import * as THREE from 'three';
import {lightweightModeEnabled} from './battle-quality.mjs';
import {assetUrl, localUrl, ASSET_IS_REMOTE} from './asset-runtime.mjs';
const {GLTFLoader} = await import(assetUrl('/assets/vendor/three/examples/jsm/loaders/GLTFLoader.js'));

const $ = id => document.getElementById(id);
const state = {
  tab: 'characters', catalog: null, sounds: null, selected: null,
  renderer: null, scene: null, camera: null, modelRoot: null,
  raf: 0, resizeObserver: null, dragging: false, pointer: null,
  lastFrame: 0, lightweight: lightweightModeEnabled(), selectionSerial: 0,
};
const categories = {
  characters: {label: 'キャラクター', key: 'characters'},
  npcs: {label: 'NPC', key: 'npcs'},
  objects: {label: 'オブジェクト', key: 'objects'},
  sounds: {label: 'サウンド', key: 'sounds'},
};
const formatBytes = value => value >= 1024 * 1024 ? `${(value / 1024 / 1024).toFixed(2)} MB`
  : value >= 1024 ? `${Math.round(value / 1024)} KB` : `${value || 0} B`;
const safeText = value => String(value ?? '');
const modelIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 2.8 8.2 4.6v9.2L12 21.2l-8.2-4.6V7.4L12 2.8Z"/><path d="m3.8 7.5 8.2 4.7 8.2-4.7M12 12.2v9"/></svg>`;

async function getJson(url) {
  const response = await fetch(url, {cache: 'force-cache'});
  if (!response.ok) throw new Error(`${url} (HTTP ${response.status})`);
  return response.json();
}

function currentItems() {
  if (state.tab === 'sounds') return state.sounds || [];
  return state.catalog?.[categories[state.tab].key] || [];
}

function setLibraryStatus(message, mode = '') {
  const status = $('library-status');
  status.textContent = message;
  status.dataset.mode = mode;
}

function renderList() {
  const query = $('asset-search').value.trim().toLocaleLowerCase('ja-JP');
  const list = currentItems().filter(item => {
    const text = [item.name, item.variant, item.sourceName, item.id, item.file, item.source, item.kind].join(' ').toLocaleLowerCase('ja-JP');
    return !query || text.includes(query);
  }).sort((a, b) => String(a.name).localeCompare(String(b.name), 'ja'));

  setLibraryStatus(`${list.length.toLocaleString('ja-JP')} 件`);
  $('visible-count').textContent = list.length.toLocaleString('ja-JP');
  const grid = $('asset-grid');
  if (!list.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = state.tab === 'sounds' && !state.sounds
      ? 'サウンドカタログを読み込んでいます。'
      : state.tab === 'sounds'
        ? 'サウンドデータが見つかりません。素材サーバーの公開設定を確認してください。'
        : '一致するアセットがありません。検索ワードを変えてください。';
    grid.replaceChildren(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const item of list) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'asset-card';
    card.setAttribute('aria-pressed', String(state.selected?.id === item.id && state.selected?.category === item.category));
    card.setAttribute('aria-label', `${item.name} をプレビュー`);

    const visual = document.createElement('span');
    visual.className = 'asset-card-visual';
    visual.innerHTML = item.category === 'sound'
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z"/><path d="M17 9a5 5 0 0 1 0 6M19.5 6.5a8.5 8.5 0 0 1 0 11"/></svg>'
      : modelIcon;
    const meta = document.createElement('span');
    meta.className = 'asset-card-meta';
    meta.textContent = item.category === 'sound' ? 'AUDIO' : String(item.category || 'MODEL').toUpperCase();
    const name = document.createElement('span');
    name.className = 'asset-name';
    name.textContent = item.name || item.id;
    const sub = document.createElement('span');
    sub.className = 'asset-sub';
    sub.textContent = item.category === 'sound'
      ? (item.files?.[0]?.file || '音声ファイル')
      : `${item.variant || item.sourceName || item.id} · ${formatBytes(item.bytes)}`;
    const foot = document.createElement('span');
    foot.className = 'asset-card-foot';
    foot.textContent = item.category === 'sound' ? `${item.files?.length || 0} FILES` : `ID ${item.id}`;
    card.append(visual, meta, name, sub, foot);
    card.addEventListener('click', () => selectAsset(item));
    fragment.append(card);
  }
  grid.replaceChildren(fragment);
}

function setPreviewInfo(title, description, kind = 'ASSET') {
  $('preview-kind').textContent = kind.toUpperCase();
  const titleNode = document.createElement('div');
  titleNode.className = 'preview-title';
  titleNode.textContent = title;
  const descriptionNode = document.createElement('div');
  descriptionNode.className = 'preview-description';
  descriptionNode.textContent = description;
  $('preview-info').replaceChildren(titleNode, descriptionNode);
  $('copy-asset-id').disabled = !state.selected?.id;
}

function disposeModel(root) {
  if (!root) return;
  root.traverse(node => {
    node.geometry?.dispose();
    const materials = Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
    for (const material of materials) {
      for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
      material.dispose();
    }
  });
}

function clearModel() {
  if (!state.modelRoot) return;
  state.scene?.remove(state.modelRoot);
  disposeModel(state.modelRoot);
  state.modelRoot = null;
  state.renderer?.clear();
}

function resetModelView() {
  if (state.modelRoot) state.modelRoot.rotation.set(0, 0, 0);
  if (state.camera) {
    state.camera.position.set(0, .55, 3.7);
    state.camera.lookAt(0, .1, 0);
  }
}

function initializePreview() {
  if (state.renderer) return true;
  try {
    const canvas = $('model-canvas');
    state.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !state.lightweight,
      alpha: true,
      powerPreference: state.lightweight ? 'low-power' : 'high-performance',
    });
    state.renderer.setPixelRatio(state.lightweight ? Math.max(.5, Math.min(.8, devicePixelRatio || 1)) : Math.min(1.5, devicePixelRatio || 1));
    state.renderer.outputColorSpace = THREE.SRGBColorSpace;
    state.scene = new THREE.Scene();
    state.camera = new THREE.PerspectiveCamera(34, 1, .01, 1000);
    state.camera.position.set(0, 1.2, 4.2);
    state.scene.add(new THREE.HemisphereLight(0xdceaff, 0x29334c, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(3, 5, 4);
    state.scene.add(key);
    const fill = new THREE.DirectionalLight(0x7abaff, .8);
    fill.position.set(-4, 1, -3);
    state.scene.add(fill);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.15, 64), new THREE.MeshStandardMaterial({color: 0x1c2a43, roughness: .95}));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.15;
    state.scene.add(floor);
    state.resizeObserver = new ResizeObserver(resizePreview);
    state.resizeObserver.observe($('preview-stage'));

    const canvasDown = event => {
      if (event.button !== 0) return;
      state.dragging = true;
      state.pointer = {x: event.clientX, y: event.clientY};
      canvas.setPointerCapture(event.pointerId);
    };
    const canvasMove = event => {
      if (!state.dragging || !state.pointer || !state.modelRoot) return;
      const dx = event.clientX - state.pointer.x;
      const dy = event.clientY - state.pointer.y;
      state.pointer = {x: event.clientX, y: event.clientY};
      state.modelRoot.rotation.y += dx * .009;
      state.modelRoot.rotation.x = Math.max(-.7, Math.min(.7, state.modelRoot.rotation.x + dy * .006));
    };
    const canvasUp = () => { state.dragging = false; state.pointer = null; };
    canvas.addEventListener('pointerdown', canvasDown);
    canvas.addEventListener('pointermove', canvasMove);
    canvas.addEventListener('pointerup', canvasUp);
    canvas.addEventListener('pointercancel', canvasUp);
    canvas.addEventListener('wheel', event => {
      event.preventDefault();
      state.camera.position.multiplyScalar(Math.exp(event.deltaY * .001));
      state.camera.position.clampLength(1.2, 30);
    }, {passive: false});
    resizePreview();
    animatePreview();
    return true;
  } catch (error) {
    $('preview-placeholder').hidden = false;
    $('preview-placeholder').textContent = `このブラウザでは3Dプレビューを開始できません。${error.message}`;
    return false;
  }
}

function resizePreview() {
  if (!state.renderer || !state.camera) return;
  const stage = $('preview-stage');
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  state.renderer.setSize(width, height, false);
  state.camera.aspect = width / height;
  state.camera.updateProjectionMatrix();
}

function animatePreview(now = 0) {
  state.raf = requestAnimationFrame(animatePreview);
  const frameInterval = state.lightweight ? 1000 / 30 : 1000 / 60;
  if (state.tab === 'sounds' || now - state.lastFrame < frameInterval || !state.renderer || !state.scene || !state.camera) return;
  state.lastFrame = now;
  if (state.modelRoot && !state.dragging) state.modelRoot.rotation.y += .003;
  state.renderer.render(state.scene, state.camera);
}

async function decodeGzipIfNeeded(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const isGzip = bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (!isGzip) return arrayBuffer;
  if (typeof DecompressionStream !== 'function') throw new Error('このブラウザはgzip展開に対応していません。最新版のChrome / Edge / Safariを使用してください。');
  return new Response(new Blob([arrayBuffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

async function loadModel(item, serial) {
  $('preview-placeholder').hidden = false;
  $('preview-placeholder').textContent = '3Dモデルを読み込んでいます…';
  $('preview-placeholder').classList.add('busy');
  setPreviewInfo(item.name, `${item.variant || item.sourceName} · ${formatBytes(item.bytes)} · ${item.nodes} nodes`, item.category);
  if (!initializePreview()) return;
  clearModel();
  const modelPath = item.file.split('/').map(encodeURIComponent).join('/');
  const response = await fetch(assetUrl(`/bank/${modelPath}`), {cache: 'force-cache'});
  if (!response.ok) throw new Error(`モデル取得に失敗しました (HTTP ${response.status})`);
  const bytes = await decodeGzipIfNeeded(await response.arrayBuffer());
  if (serial !== state.selectionSerial) return;
  const loader = new GLTFLoader();
  const gltf = await new Promise((resolve, reject) => loader.parse(bytes, assetUrl('/bank/'), resolve, reject));
  const root = gltf.scene;
  const box = new THREE.Box3().setFromObject(root);
  if (!Number.isFinite(box.min.x) || box.isEmpty()) throw new Error('モデルに表示可能なメッシュがありません。');
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, .1);
  const scale = 2.2 / maxDim;
  root.scale.setScalar(scale);
  root.position.set(-center.x * scale, -box.min.y * scale - .78, -center.z * scale);
  state.scene.add(root);
  state.modelRoot = root;
  resetModelView();
  $('preview-placeholder').hidden = true;
  $('preview-placeholder').classList.remove('busy');

  const meta = document.createElement('div');
  meta.className = 'meta-grid';
  const rows = [['ASSET ID', item.id], ['SIZE', formatBytes(item.bytes)], ['MESHES', item.meshes], ['NODES', item.nodes]];
  for (const [label, value] of rows) {
    const cell = document.createElement('div');
    cell.className = 'meta';
    const l = document.createElement('span');
    l.textContent = label;
    const v = document.createElement('strong');
    v.textContent = safeText(value);
    cell.append(l, v);
    meta.append(cell);
  }
  const info = $('preview-info');
  const title = document.createElement('div');
  title.className = 'preview-title';
  title.textContent = item.name;
  const desc = document.createElement('div');
  desc.className = 'preview-description';
  desc.textContent = `${item.variant || item.sourceName} · ${item.source || 'モデルデータ'}`;
  info.replaceChildren(title, desc, meta);
  if (item.animationRoles?.length) {
    const roles = document.createElement('div');
    roles.className = 'animation-list';
    for (const role of item.animationRoles) {
      const pill = document.createElement('span');
      pill.className = 'animation-pill';
      pill.textContent = role;
      roles.append(pill);
    }
    info.append(roles);
  }
}

function soundUrl(file) {
  if (typeof file !== 'string' || !/^[\w./-]+$/.test(file) || file.startsWith('/') || file.split('/').includes('..')) throw new Error('音声ファイルのパスが不正です。');
  return assetUrl(`/audio/${file.split('/').map(encodeURIComponent).join('/')}`);
}

function renderSoundPreview(item) {
  $('preview-placeholder').hidden = true;
  $('preview-placeholder').classList.remove('busy');
  const files = item.files || [];
  const info = $('preview-info');
  const title = document.createElement('div');
  title.className = 'preview-title';
  title.textContent = item.name;
  const desc = document.createElement('div');
  desc.className = 'preview-description';
  desc.textContent = item.rows?.[0]?.FileNames || `${files.length} ファイル`;
  const controls = document.createElement('div');
  controls.className = 'audio-preview';
  const audio = document.createElement('audio');
  audio.controls = true;
  audio.preload = 'none';
  audio.id = 'selected-audio';
  const choose = document.createElement('select');
  choose.className = 'audio-file-select';
  choose.setAttribute('aria-label', '音声ファイル');
  for (let index = 0; index < files.length; index++) {
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = files[index].file || `ファイル ${index + 1}`;
    choose.append(option);
  }
  const warning = document.createElement('div');
  warning.className = 'audio-warning';
  warning.textContent = '再生できない形式の場合は、ブラウザが対応する音声形式か確認してください。';
  const setSource = (index, autoplay = false) => {
    const spec = files[index];
    if (!spec?.file) return;
    audio.src = soundUrl(spec.file);
    audio.load();
    if (autoplay) audio.play().catch(() => { warning.textContent = 'ブラウザの自動再生制限です。再生ボタンを押してください。'; });
  };
  choose.addEventListener('change', () => setSource(Number(choose.value), false));
  if (files.length) setSource(0, false);
  else warning.textContent = 'このサウンドには再生可能なファイルが登録されていません。';
  controls.append(audio, choose, warning);
  info.replaceChildren(title, desc, controls);
}

async function selectAsset(item) {
  state.selected = item;
  const serial = ++state.selectionSerial;
  $('active-category').textContent = String(item.category || 'ASSET').toUpperCase();
  $('preview-kind').textContent = String(item.category || 'ASSET').toUpperCase();
  $('copy-asset-id').disabled = false;
  renderList();
  try {
    if (item.category === 'sound') {
      clearModel();
      renderSoundPreview(item);
      return;
    }
    await loadModel(item, serial);
  } catch (error) {
    if (serial !== state.selectionSerial) return;
    $('preview-placeholder').hidden = false;
    $('preview-placeholder').classList.remove('busy');
    $('preview-placeholder').textContent = error.message || 'プレビューに失敗しました。';
    setPreviewInfo(item.name, error.message || '読み込みエラー', 'ERROR');
  }
}

async function loadSounds() {
  if (state.sounds) return state.sounds;
  setLibraryStatus('サウンド情報を取得中…', 'loading');
  const manifest = await getJson(assetUrl('/audio/manifest.json'));
  const files = [...new Set([manifest.profileFile, manifest.mortisAudioProfileFile, manifest.deathAudioProfileFile].filter(Boolean))];
  const profiles = await Promise.all(files.map(file => getJson(assetUrl(`/audio/${file.split('/').map(encodeURIComponent).join('/')}`))));
  const sounds = new Map();
  for (const profile of profiles) {
    for (const [name, spec] of Object.entries(profile.sounds || {})) {
      sounds.set(name, {id: name, category: 'sound', name, rows: spec.rows || [], files: spec.files || []});
    }
  }
  state.sounds = [...sounds.values()].sort((a, b) => a.name.localeCompare(b.name, 'ja'));
  $('count-sounds').textContent = state.sounds.length.toLocaleString('ja-JP');
  return state.sounds;
}

async function selectTab(tab) {
  if (!categories[tab]) return;
  state.tab = tab;
  $('active-category').textContent = String(tab).toUpperCase();
  for (const button of document.querySelectorAll('.tab')) {
    const active = button.dataset.tab === tab;
    button.setAttribute('aria-selected', String(active));
    button.classList.toggle('active', active);
  }
  if (tab === 'sounds' && !state.sounds) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'サウンド一覧を読み込んでいます…';
    $('asset-grid').replaceChildren(empty);
    try { await loadSounds(); }
    catch (error) {
      const message = document.createElement('div');
      message.className = 'empty-state';
      message.textContent = `サウンド一覧を取得できませんでした。${error.message}`;
      $('asset-grid').replaceChildren(message);
      setLibraryStatus('取得エラー', 'error');
      $('visible-count').textContent = '0';
      return;
    }
  }
  renderList();
}

async function init() {
  for (const button of document.querySelectorAll('.tab')) button.addEventListener('click', () => selectTab(button.dataset.tab));
  $('asset-search').addEventListener('input', renderList);
  $('asset-grid').addEventListener('keydown', event => { if (event.key === 'Escape') $('asset-search').focus(); });
  $('reset-view').addEventListener('click', resetModelView);
  $('copy-asset-id').addEventListener('click', async () => {
    if (!state.selected?.id) return;
    try {
      await navigator.clipboard.writeText(String(state.selected.id));
      $('copy-asset-id').textContent = 'コピー済み';
      setTimeout(() => { $('copy-asset-id').textContent = 'IDをコピー'; }, 1300);
    } catch {
      $('copy-asset-id').textContent = 'コピー不可';
    }
  });
  try {
    state.catalog = await getJson(localUrl('./asset-catalog.json'));
    $('asset-version').textContent = `ASSET ${state.catalog.assetVersion || 'UNKNOWN'}`;
    $('count-characters').textContent = state.catalog.characters.length.toLocaleString('ja-JP');
    $('count-npcs').textContent = state.catalog.npcs.length.toLocaleString('ja-JP');
    $('count-objects').textContent = state.catalog.objects.length.toLocaleString('ja-JP');
    $('catalog-total').textContent = (state.catalog.characters.length + state.catalog.npcs.length + state.catalog.objects.length).toLocaleString('ja-JP');
    $('active-category').textContent = 'CHARACTERS';
    setLibraryStatus('カタログ準備完了', 'ready');
    if (ASSET_IS_REMOTE) $('source-note').textContent = '一覧は同梱カタログ、モデル・演出素材は設定された素材サーバーから直接取得します。';
    renderList();
  } catch (error) {
    const message = document.createElement('div');
    message.className = 'empty-state';
    message.textContent = `アセットカタログを読み込めませんでした。${error.message}`;
    $('asset-grid').replaceChildren(message);
    setLibraryStatus('取得エラー', 'error');
  }
}

window.addEventListener('beforeunload', () => {
  cancelAnimationFrame(state.raf);
  state.resizeObserver?.disconnect();
  if (state.modelRoot) disposeModel(state.modelRoot);
  state.renderer?.dispose();
});
void init();
