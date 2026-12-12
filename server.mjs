// 簡易サーバー: node server.mjs [port]   (依存なし / Node 18+)
// ・ローカルにあるファイルはそのまま配信
// ・無いもの(glb/テクスチャ等)と /data/* のAPIは UPSTREAM (既定 https://api.bsinfox.com) から取得し、.cache/ に保存
// ・本家と同じ /data/live_match/ 配下で開くと、live-page.mjs の apiPath がそのまま動く
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const cacheDir = path.join(root, '.cache');
const port = Number(process.argv[2] || process.env.PORT || 8080);
let sharedUrl = '';

const upstream = (process.env.UPSTREAM || 'https://api.bsinfox.com').replace(/\/$/, '');
const PREFIX = '/data/live_match';
const nativeLog = console.log.bind(console);
const LOG_LIMIT = 1800;
const logEntries = [];
let nextLogId = 0;
const startedAt = Date.now();
let assetCatalogCache = null;

function getAssetCatalog() {
  if (assetCatalogCache) return assetCatalogCache;
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'bank', 'manifest.json'), 'utf8'));
  const convert = (category, id, spec) => {
    const geo = spec?.geo;
    if (!geo?.file || typeof geo.file !== 'string' || geo.file.includes('..') || geo.file.startsWith('/')) return null;
    return {
      category, id: String(id), name: String(spec.characterName || spec.bindings?.[0]?.name || spec.name || spec.sourceName || id),
      variant: String(spec.name || spec.sourceName || ''), sourceName: String(spec.sourceName || ''),
      brawlerId: Number.isFinite(Number(spec.brawlerId)) ? Number(spec.brawlerId) : null,
      kind: String(spec.kind || spec.characterTypeSource || ''), file: geo.file, source: String(geo.source || ''),
      bytes: Number(geo.storedBytes) || 0, nodes: Number(geo.nodes) || 0, meshes: Number(geo.meshes) || 0,
      animationRoles: Object.keys(spec.clips || {}).filter(role => spec.clips[role]?.file),
    };
  };
  const list = (category, source) => Object.entries(source || {}).map(([id, spec]) => convert(category, id, spec)).filter(Boolean);
  assetCatalogCache = {
    format: 'bsinfo-asset-catalog', assetVersion: manifest.assetVersion || null,
    characters: list('character', manifest.models), npcs: list('npc', manifest.npcModels), objects: list('object', manifest.objects),
  };
  return assetCatalogCache;
}

function lanAddresses() {
  const candidates = [];
  const privateIPv4 = address => /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(address);
  const virtualName = /^(utun|tun|tap|bridge|awdl|llw|lo|vmnet|vboxnet|docker|br-|virbr|tailscale|wg)/i;
  for (const [name, rows] of Object.entries(os.networkInterfaces())) {
    for (const row of rows || []) {
      const family = typeof row.family === 'string' ? row.family : row.family === 4 ? 'IPv4' : '';
      if (family !== 'IPv4' || row.internal || !privateIPv4(row.address)) continue;
      candidates.push({name, address: row.address, priority: virtualName.test(name) ? 9
        : /^(en0|en1|wi-?fi|wireless)/i.test(name) ? 0
        : /^(eth|eno|ens|enp|ethernet)/i.test(name) ? 1 : 4});
    }
  }
  candidates.sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name, 'en', {numeric: true}));
  return [...new Set(candidates.map(item => item.address))];
}

function writeLog(...parts) {
  // Viewer logs are available from the browser UI. Mask UUID-like session IDs
  // so a public deployment does not expose upstream session identifiers.
  const message = parts.map(value => typeof value === 'string' ? value : JSON.stringify(value))
    .join(' ').replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi, '[session-id]');
  const level = /(?:^|\s)(?:ERR|ERROR|STREAM ERR|UNHANDLED|FATAL|5\d\d)(?:\s|$)/i.test(message) ? 'error'
    : /(?:^|\s)(?:404|4\d\d|WARN)(?:\s|$)/i.test(message) ? 'warn' : 'info';
  const entry = {id: ++nextLogId, time: new Date().toISOString(), level, message};
  logEntries.push(entry);
  if (logEntries.length > LOG_LIMIT) logEntries.splice(0, logEntries.length - LOG_LIMIT);
  nativeLog(...parts);
}
const types = {'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml',
  '.ttf':'font/ttf','.woff2':'font/woff2','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.aac':'audio/aac','.m4a':'audio/mp4','.wasm':'application/wasm'};

const inside = (base, p) => { const f = path.join(base, path.normalize(p)); return f.startsWith(base) ? f : null; };
const isFile = f => { try { return fs.statSync(f).isFile(); } catch { return false; } };

function send(res, file) {
  res.writeHead(200, {'content-type': types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store'});
  fs.createReadStream(file).pipe(res);
}

async function readRequestBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}

async function proxy(req, res, p, search) {
  // /data/* はAPI(そのまま転送・キャッシュしない)。それ以外は /data/live_match/<p> → <p> の順に探してキャッシュする
  const rel = p.startsWith(PREFIX + '/') ? p.slice(PREFIX.length) : p;
  const isApi = rel.startsWith('/data/');
  const urls = isApi ? [upstream + p] : [upstream + PREFIX + rel, upstream + rel];
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const body = hasBody ? await readRequestBody(req) : undefined;
  for (const u of urls) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 60000);
    // ブラウザが閉じた/停止したら上流の接続も切る(ライブ配信が残り続けないように)
    const onClose = () => abort.abort();
    res.on('close', onClose);
    try {
      const origin = process.env.VIEWER_ORIGIN || upstream;
      const referer = process.env.VIEWER_REFERER || (upstream + PREFIX + '/live.html');
      const headers = {'content-type': req.headers['content-type'] || '', origin, referer};
      if (req.headers.accept) headers.accept = req.headers.accept;
      if (req.headers['last-event-id']) headers['last-event-id'] = req.headers['last-event-id'];
      const r = await fetch(u + search, {method: req.method, body, headers, signal: abort.signal});
      const ct = r.headers.get('content-type') || '';
      if (r.status === 404 || (r.ok && ct.includes('text/html') && !isApi)) { clearTimeout(timer); res.off('close', onClose); continue; }
      // ライブ観戦はSSE(終わらない配信)。溜め込まず届いた分をすぐブラウザへ流す。
      // 60秒タイムアウトはヘッダ到着までだけ(配信の途中では切らない)。
      if (ct.includes('text/event-stream')) {
        clearTimeout(timer);
        res.writeHead(r.status, {'content-type': ct, 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no', connection: 'keep-alive'});
        res.flushHeaders();
        res.socket?.setNoDelay(true);
        writeLog(r.status, 'stream', u);
        try {
          for await (const chunk of r.body) { if (!res.write(chunk)) await new Promise(ok => res.once('drain', ok)); }
        } catch (e) { if (!abort.signal.aborted) writeLog('STREAM ERR', u, e.cause?.code || e.message); }
        res.end();
        writeLog('end', 'stream', u);
        return;
      }
      const buf = Buffer.from(await r.arrayBuffer());
      clearTimeout(timer);
      if (r.ok && !isApi && req.method === 'GET') {
        const f = inside(cacheDir, rel);
        if (f) { fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, buf); }
      }
      res.writeHead(r.status, {'content-type': ct || 'application/octet-stream', 'cache-control': 'no-store'});
      res.end(buf);
      writeLog(r.status, 'proxy', u);
      return;
    } catch (e) {
      clearTimeout(timer);
      if (res.destroyed || res.writableEnded) return;
      writeLog('ERR', u, e.cause?.code || e.message);
    } finally { res.off('close', onClose); }
  }
  writeLog('404', p);
  res.writeHead(404, {'content-type': 'text/plain; charset=utf-8'}).end('not found: ' + p);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = decodeURIComponent(url.pathname);
  if (p === '/' || p === '/live.html') { res.writeHead(302, {location: PREFIX + '/live.html' + url.search}).end(); return; }
  if (p === '/battle-card-studio') { res.writeHead(302, {location: '/battle-card-studio.html' + url.search}).end(); return; }
  if (p === '/asset-store') { res.writeHead(302, {location: '/asset-store.html' + url.search}).end(); return; }
  const rel = p.startsWith(PREFIX + '/') ? p.slice(PREFIX.length) : p;
  if (rel === '/static-config.js' && req.method === 'GET') {
    res.writeHead(200, {'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store'}).end(
      "window.BSINFO_RUNTIME_CONFIG = { assetOrigin: '', assetPrefix: '' };\n"
    );
    return;
  }
  if (rel === '/viewer-health' && req.method === 'GET') {
    res.writeHead(200, {'content-type': types['.json'], 'cache-control': 'no-store'}).end(JSON.stringify({
      status: 'ok', uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000), upstream, now: new Date().toISOString(), port,
      bindAddress: '0.0.0.0', sharedUrl,
    }));
    return;
  }
  if (rel === '/viewer-asset-catalog' && req.method === 'GET') {
    try {
      res.writeHead(200, {'content-type': types['.json'], 'cache-control': 'public, max-age=3600'}).end(JSON.stringify(getAssetCatalog()));
    } catch (error) {
      writeLog('ASSET CATALOG ERR', error.message);
      res.writeHead(500, {'content-type': 'application/json; charset=utf-8'}).end(JSON.stringify({error: 'asset_catalog_unavailable'}));
    }
    return;
  }
  if (rel === '/viewer-logs' && req.method === 'GET') {
    const query = new URLSearchParams(url.search);
    const since = Math.max(0, Number(query.get('since')) || 0);
    const limit = Math.min(500, Math.max(1, Number(query.get('limit')) || 300));
    const entries = since
      ? logEntries.filter(entry => entry.id > since).slice(-limit)
      : logEntries.slice(-limit);
    res.writeHead(200, {'content-type': types['.json'], 'cache-control': 'no-store'}).end(JSON.stringify({
      entries, cursor: nextLogId, retained: logEntries.length, limit: LOG_LIMIT,
    }));
    return;
  }
  if (rel === '/viewer-document') return send(res, path.join(root, 'live.html'));
  for (const base of [root, cacheDir]) {
    const f = inside(base, rel);
    if (f && isFile(f)) return send(res, f);
  }
  if (rel === '/viewer-config.json') { res.writeHead(200, {'content-type': types['.json']}).end('{}'); return; }
  await proxy(req, res, p, url.search);
});
server.on('error', e => {
  if (e.code === 'EADDRINUSE') {
    writeLog(`PORT ${port} は既に使用中です。起動済みのBSInfoサーバーを閉じてから、もう一度起動してください。`);
    process.exitCode = 1;
    return;
  }
  writeLog('SERVER ERR', e.stack || e.message);
  process.exitCode = 1;
});
server.on('listening', () => {
  writeLog('BSInfo Live Viewer 起動完了（全ネットワークから接続可能）');
  const address = lanAddresses()[0];
  if (address) {
    sharedUrl = `http://${address}:${port}/`;
    writeLog(`全端末共通URL: ${sharedUrl}`);
    writeLog('同じWi-Fi/LANに接続した端末は、このURLをそのまま開いてください');
    if (process.env.OPEN && process.platform === 'darwin') {
      import('node:child_process').then(c => c.execFile('open', [sharedUrl]));
    }
  } else {
    writeLog('LAN用IPv4アドレスを検出できません。Wi-FiまたはEthernetに接続してから再起動してください。');
  }
  writeLog(`欠けているファイルと /data/* API は ${upstream} から取得します`);
});

server.listen(port, '0.0.0.0');

process.on('unhandledRejection', reason => writeLog('UNHANDLED', reason?.stack || reason?.message || String(reason)));
