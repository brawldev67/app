const $ = id => document.getElementById(id);
const PLAYER_STORAGE_KEY = 'bsinfo-live-registered-players-v1';

const normalizeTag = value => String(value ?? '').trim().replace(/^#/, '').toUpperCase();
const validTag = tag => /^[0289PYLQGRJCUV]{3,16}$/.test(tag) || /^\d+-\d+$/.test(tag);

function setupConsolePanel() {
  const button = $('console-fab');
  const panel = $('console-panel');
  const output = $('console-lines');
  if (!button || !panel || !output) return;

  const closeButton = $('console-close');
  const clearButton = $('console-clear');
  const copyButton = $('console-copy');
  const filter = $('console-filter');
  const counter = $('console-counter');
  const feedStatus = $('console-feed-status');
  let opened = false;
  let cursor = 0;
  let pollTimer = 0;
  let entries = [];

  const setFeedStatus = (message, kind = '') => {
    feedStatus.textContent = message;
    feedStatus.dataset.state = kind;
  };

  function render() {
    const selected = filter.value;
    const visible = selected === 'all' ? entries : entries.filter(entry => entry.level === selected);
    const nearBottom = output.scrollHeight - output.scrollTop - output.clientHeight < 60;
    const fragment = document.createDocumentFragment();
    for (const entry of visible) {
      const line = document.createElement('div');
      line.className = 'console-line';
      line.dataset.level = entry.level || 'info';
      const time = document.createElement('time');
      time.dateTime = entry.time || '';
      const date = new Date(entry.time);
      time.textContent = Number.isNaN(date.getTime()) ? '--:--:--' : date.toLocaleTimeString('ja-JP', {hour12: false});
      const message = document.createElement('span');
      message.textContent = entry.message || '';
      line.append(time, message);
      fragment.append(line);
    }
    output.replaceChildren(fragment);
    if (!visible.length) {
      const empty = document.createElement('div');
      empty.className = 'console-empty';
      empty.textContent = entries.length ? 'このフィルターに一致するログはありません。' : 'ログはまだありません。サーバーの通信が始まるとここに表示されます。';
      output.append(empty);
    }
    if (nearBottom) output.scrollTop = output.scrollHeight;
    counter.textContent = `${visible.length.toLocaleString('ja-JP')} 件表示 · ${entries.length.toLocaleString('ja-JP')} 件保持`;
  }

  async function fetchLogs(initial = false) {
    try {
      const url = new URL('/viewer-logs', location.origin);
      if (initial || !cursor) url.searchParams.set('limit', '400');
      else url.searchParams.set('since', String(cursor));
      const response = await fetch(url, {cache: 'no-store'});
      if (!response.ok) throw new Error(`ログ取得に失敗しました (HTTP ${response.status})`);
      const body = await response.json();
      if (Array.isArray(body.entries) && body.entries.length) {
        entries.push(...body.entries);
        entries = entries.slice(-600);
      }
      cursor = Math.max(cursor, Number(body.cursor) || 0, ...((body.entries || []).map(entry => Number(entry.id) || 0)));
      render();
      const newest = entries.at(-1)?.time;
      const updated = newest ? new Date(newest).toLocaleTimeString('ja-JP', {hour12: false}) : '待機中';
      setFeedStatus(`サーバー接続中 · 最終ログ ${updated}`, 'ok');
    } catch (error) {
      setFeedStatus(error.message || 'サーバーに接続できません。', 'error');
    }
  }

  function stopPolling() {
    if (pollTimer) clearTimeout(pollTimer);
    pollTimer = 0;
  }
  async function poll() {
    if (!opened) return;
    await fetchLogs();
    if (opened) pollTimer = setTimeout(poll, 1300);
  }
  function open() {
    opened = true;
    panel.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    void fetchLogs(!cursor).then(() => {
      if (opened && !pollTimer) pollTimer = setTimeout(poll, 1300);
    });
  }
  function close() {
    opened = false;
    stopPolling();
    panel.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.focus({preventScroll: true});
  }

  button.addEventListener('click', () => opened ? close() : open());
  closeButton?.addEventListener('click', close);
  filter.addEventListener('change', render);
  clearButton?.addEventListener('click', () => {
    entries = [];
    render();
    setFeedStatus('表示をクリアしました。新しいログを待っています。', 'ok');
  });
  copyButton?.addEventListener('click', async () => {
    const text = entries.map(entry => `${new Date(entry.time).toLocaleString('ja-JP')} ${entry.message}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setFeedStatus('ログをコピーしました。', 'ok');
    } catch {
      setFeedStatus('クリップボードを利用できません。', 'error');
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && opened) {
      event.preventDefault();
      close();
    }
  });
}

function setupPlayerRegistry(getPlayerStatus) {
  const tagInput = $('tag');
  const nameInput = $('player-name');
  const registerButton = $('register-player');
  const list = $('registered-player-list');
  const empty = $('registered-player-empty');
  const source = $('source-kind');
  const form = $('spectate-form');
  if (!tagInput || !registerButton || !list) return;

  let players = [];
  let observed = new Map();
  try {
    const raw = JSON.parse(localStorage.getItem(PLAYER_STORAGE_KEY) || '[]');
    if (Array.isArray(raw)) players = raw.filter(row => row && validTag(normalizeTag(row.tag))).map(row => ({
      tag: normalizeTag(row.tag), name: String(row.name || '').trim().slice(0, 40),
      lastStatus: row.lastStatus || '', lastCheckedAt: Number(row.lastCheckedAt) || 0,
    }));
  } catch { players = []; }

  const save = () => {
    try { localStorage.setItem(PLAYER_STORAGE_KEY, JSON.stringify(players)); }
    catch { /* Private browsing or a full storage quota should not block the viewer. */ }
  };

  function resolveStatus(player, current) {
    const tag = player.tag;
    const targetMatches = normalizeTag(current?.targetTag) === tag;
    const rosterMatches = Array.isArray(current?.rosterTags) && current.rosterTags.some(value => normalizeTag(value) === tag);
    let live = '';
    if (current?.liveMode !== false && (targetMatches || (current?.brawlTVActive && rosterMatches))) {
      if (current?.unavailable && targetMatches) live = 'unavailable';
      else if (current?.terminal && targetMatches && current.state === 'completed') live = 'ended';
      else if (current?.terminal && targetMatches) live = 'unknown';
      else if (current?.hasFrames && (targetMatches || current?.brawlTVActive)) live = 'playing';
      else if (current?.active && targetMatches) live = 'waiting';
    }
    if (live) {
      const previous = observed.get(tag);
      if (!previous || previous.status !== live || Date.now() - previous.at > 15000) {
        observed.set(tag, {status: live, at: Date.now()});
      }
      if (player.lastStatus !== live || Date.now() - player.lastCheckedAt > 15000) {
        player.lastStatus = live;
        player.lastCheckedAt = Date.now();
        save();
      }
      return {status: live, recent: false};
    }
    const last = observed.get(tag);
    if (last && Date.now() - last.at < 90000) return {status: last.status, recent: true};
    if (player.lastStatus && Date.now() - player.lastCheckedAt < 5 * 60 * 1000) return {status: player.lastStatus, recent: true};
    return {status: 'unknown', recent: false};
  }

  const statusText = {
    playing: '試合中', waiting: '試合を検索中', ended: '試合終了',
    unavailable: '観戦不可', unknown: '未確認',
  };

  function render() {
    const entry = $('player-entry');
    if (entry && source) entry.hidden = source.value !== 'spectate';
    const current = getPlayerStatus?.() || {};
    const fragment = document.createDocumentFragment();
    for (const player of players) {
      const state = resolveStatus(player, current);
      const card = document.createElement('div');
      card.className = 'registered-player';
      const identity = document.createElement('div');
      identity.className = 'registered-player-identity';
      const name = document.createElement('strong');
      name.textContent = player.name || `#${player.tag}`;
      const tag = document.createElement('small');
      tag.textContent = `#${player.tag}`;
      identity.append(name, tag);

      const badge = document.createElement('span');
      badge.className = 'player-status';
      badge.dataset.state = state.status;
      badge.textContent = statusText[state.status] || statusText.unknown;
      if (state.recent && state.status !== 'unknown') {
        badge.title = '最後に観測できた状態です。現在の試合状況を保証するものではありません。';
      }

      const actions = document.createElement('div');
      actions.className = 'registered-player-actions';
      const call = document.createElement('button');
      call.type = 'button';
      call.className = 'player-call';
      call.textContent = '呼び出す';
      call.disabled = Boolean(current.active) || !source?.querySelector('option[value="spectate"]');
      call.addEventListener('click', () => {
        if (!source?.querySelector('option[value="spectate"]')) return;
        source.value = 'spectate';
        source.dispatchEvent(new Event('change', {bubbles: true}));
        tagInput.value = player.tag;
        if (nameInput) nameInput.value = player.name;
        form?.requestSubmit();
      });
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'player-remove';
      remove.setAttribute('aria-label', `${player.name || player.tag} を登録解除`);
      remove.title = '登録解除';
      remove.textContent = '×';
      remove.addEventListener('click', () => {
        players = players.filter(row => row.tag !== player.tag);
        observed.delete(player.tag);
        save();
        render();
      });
      actions.append(call, remove);
      card.append(identity, badge, actions);
      fragment.append(card);
    }
    list.replaceChildren(fragment);
    empty.hidden = players.length > 0;
  }

  registerButton.addEventListener('click', () => {
    const tag = normalizeTag(tagInput.value);
    if (!validTag(tag)) {
      tagInput.setCustomValidity('正しいプレイヤータグまたはhigh-low IDを入力してください。');
      tagInput.reportValidity();
      tagInput.addEventListener('input', () => tagInput.setCustomValidity(''), {once: true});
      return;
    }
    const name = String(nameInput?.value || '').trim().slice(0, 40);
    const existing = players.find(row => row.tag === tag);
    if (existing) {
      existing.name = name || existing.name;
    } else {
      players.unshift({tag, name, lastStatus: '', lastCheckedAt: 0});
    }
    players = players.slice(0, 60);
    tagInput.value = tag;
    save();
    render();
    const status = $('status');
    if (status) {
      status.className = '';
      status.textContent = existing ? `#${tag} の登録情報を更新しました。` : `#${tag} を登録しました。次回から「呼び出す」で観戦できます。`;
    }
  });

  source?.addEventListener('change', () => {
    const entry = $('player-entry');
    if (entry) entry.hidden = source.value !== 'spectate';
  });
  const entry = $('player-entry');
  if (entry && source) entry.hidden = source.value !== 'spectate';
  render();
  setInterval(render, 1200);
}

function setupConnectionPanel(getPlayerStatus) {
  const localState = $('connection-local-state');
  const apiState = $('connection-api-state');
  const sessionState = $('connection-session-state');
  const streamState = $('connection-stream-state');
  const detail = $('connection-updated');
  const lanUrl = $('connection-lan-url');
  const copyLan = $('connection-copy-lan');
  if (!localState || !apiState || !sessionState || !streamState) return;
  let preferredLanUrl = '';

  const set = (node, label, state, sub = '') => {
    node.textContent = label;
    node.dataset.state = state;
    const subtitle = node.parentElement?.querySelector('.connection-sub');
    if (subtitle) subtitle.textContent = sub;
  };

  const apiPath = path => location.pathname.startsWith('/data/live_match/') ? `/data/live_match${path}` : path;
  async function probeLocal() {
    try {
      const response = await fetch('/viewer-health', {cache: 'no-store'});
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      set(localState, '正常', 'ok', `稼働 ${Math.floor(data.uptimeSeconds || 0)} 秒`);
      const hostname = location.hostname.toLowerCase();
      const isLocalAddress = hostname === 'localhost' || hostname === '127.0.0.1' || /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(hostname);
      preferredLanUrl = isLocalAddress ? (data.sharedUrl || `${location.origin}/`) : `${location.origin}/`;
      if (lanUrl) lanUrl.textContent = preferredLanUrl || 'URLを取得できません';
      if (copyLan) copyLan.disabled = !preferredLanUrl;
    } catch (error) {
      set(localState, '未接続', 'error', error.message || 'ローカルサーバーに接続できません');
      if (lanUrl) lanUrl.textContent = '取得できません';
      if (copyLan) copyLan.disabled = true;
    }
  }
  async function probe() {
    const checkedAt = new Date();
    await probeLocal();
    const started = performance.now();
    try {
      const response = await fetch(apiPath('/data/brawltv/status'), {cache: 'no-store'});
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      await response.json().catch(() => null);
      set(apiState, '接続済み', 'ok', `${Math.round(performance.now() - started)} ms`);
    } catch (error) {
      set(apiState, '接続エラー', 'error', error.message || 'APIに接続できません');
    }
    detail.textContent = `最終確認 ${checkedAt.toLocaleTimeString('ja-JP', {hour12: false})}`;
  }
  copyLan?.addEventListener('click', async () => {
    if (!preferredLanUrl) return;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(preferredLanUrl);
      else {
        const field = document.createElement('textarea'); field.value = preferredLanUrl; field.style.position = 'fixed'; field.style.opacity = '0';
        document.body.append(field); field.select();
        const copied = document.execCommand('copy'); field.remove();
        if (!copied) throw new Error('clipboard unavailable');
      }
      copyLan.textContent = 'コピーしました';
      setTimeout(() => { if (copyLan.isConnected) copyLan.textContent = 'URLをコピー'; }, 1500);
    } catch {
      copyLan.textContent = 'コピーできません';
    }
  });

  function renderLiveState() {
    const current = getPlayerStatus?.() || {};
    if (current.brawlTVActive) set(sessionState, 'BrawlTV 再生中', 'live', '配信元: BrawlTV');
    else if (current.active) set(sessionState, current.hasFrames ? '観戦中' : '試合を検索中', current.hasFrames ? 'live' : 'pending', current.targetTag ? `対象 #${current.targetTag}` : 'セッションを準備中');
    else if (current.terminal) set(sessionState, current.frameCount ? '試合終了' : 'セッション終了', 'idle', current.state || '終了');
    else set(sessionState, '未接続', 'idle', '観戦セッションはありません');

    const sourceStatus = current.sourceStatus || 'idle';
    const streamLabels = {
      live: ['受信中', 'live'], connecting: ['接続中', 'pending'], 'waiting-scene': ['映像待ち', 'pending'],
      reconnecting: ['再接続中', 'warn'], resetting: ['再同期中', 'pending'], ended: ['配信終了', 'idle'],
      closed: ['停止中', 'idle'], idle: ['待機', 'idle'],
    };
    const [label, state] = streamLabels[sourceStatus] || ['状態不明', 'idle'];
    set(streamState, label, state, current.hasFrames ? `${current.frameCount.toLocaleString('ja-JP')} フレーム受信` : 'まだ映像データはありません');
  }

  void probe();
  setInterval(renderLiveState, 900);
  setInterval(probe, 20000);
  setInterval(probeLocal, 4000);
}

function setupPerformanceSettings() {
  const checkbox = $('lightweight-mode');
  const apply = $('performance-apply');
  const note = $('performance-note');
  if (!checkbox || !apply || !note) return;
  const key = 'bsinfo-lightweight-beta-v1';
  let enabled = false;
  try { enabled = localStorage.getItem(key) === '1'; } catch { /* Storage may be blocked. */ }
  checkbox.checked = enabled;
  note.textContent = enabled
    ? '軽量化は保存済みです。再読み込みすると低解像度描画・30FPS制御・再生バッファ縮小が適用されます。'
    : '通常の描画設定で動作します。軽量化をONにすると、低負荷描画・30FPS制御・再生バッファ縮小を適用します。';
  checkbox.addEventListener('change', () => {
    try { localStorage.setItem(key, checkbox.checked ? '1' : '0'); }
    catch { checkbox.checked = enabled; note.textContent = 'このブラウザでは設定を保存できません。'; return; }
    enabled = checkbox.checked;
    note.textContent = enabled
      ? '軽量化をONにしました。再読み込み後に低解像度描画・30FPS制御・再生バッファ縮小が適用されます。'
      : '軽量化をOFFにしました。再読み込み後に通常の描画設定へ戻ります。';
    apply.hidden = false;
  });
  apply.addEventListener('click', () => location.reload());
}

export function initViewerEnhancements() {
  if (document.documentElement.classList.contains('embed')) return;
  const getPlayerStatus = () => window.liveBattleViewer?.playerStatus || {};
  setupConsolePanel();
  setupPlayerRegistry(getPlayerStatus);
  setupConnectionPanel(getPlayerStatus);
  setupPerformanceSettings();
}
