// One download per URL for files several UI layers read (fonts, small manifests).
// Callers get their own copy, so a FontFace or worker can take ownership of it.
const cache = new Map();

export function sharedBytes(url, label = 'Shared asset') {
  const key = String(url);
  if (!cache.has(key)) {
    const task = fetch(key).then(response => {
      if (!response.ok) throw Error(`${label} HTTP ${response.status}`);
      return response.arrayBuffer();
    });
    task.catch(() => cache.delete(key));
    cache.set(key, task);
  }
  return cache.get(key).then(bytes => bytes.slice(0));
}

export function sharedJson(url, label = 'Shared manifest') {
  return sharedBytes(url, label).then(bytes => JSON.parse(new TextDecoder().decode(bytes)));
}
