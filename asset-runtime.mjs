const configuredOrigin = String(globalThis.BSINFO_RUNTIME_CONFIG?.assetOrigin ?? '').trim();
const normalizedOrigin = configuredOrigin ? new URL(configuredOrigin, globalThis.location?.href ?? 'http://localhost/').origin : '';
const configuredPrefix = String(globalThis.BSINFO_RUNTIME_CONFIG?.assetPrefix ?? '').trim();
const normalizedPrefix = configuredPrefix ? `/${configuredPrefix.split('/').filter(Boolean).join('/')}` : '';

export const ASSET_ORIGIN = normalizedOrigin;
export const ASSET_IS_REMOTE = Boolean(normalizedOrigin && normalizedOrigin !== globalThis.location?.origin);

/** Resolve an upstream asset path; static hosting uses the configured upstream prefix. */
export function assetUrl(path) {
  const base = normalizedOrigin || globalThis.location?.origin || 'http://localhost';
  const cleanPath = String(path ?? '').replace(/^\/+/, '');
  const prefix = normalizedOrigin ? normalizedPrefix : '';
  return new URL(`${prefix}/${cleanPath}`, `${base.replace(/\/$/, '')}/`).href;
}

/** Resolve a file that is part of this static site, relative to the calling module. */
export function localUrl(path, moduleUrl = import.meta.url) {
  return new URL(path, moduleUrl).href;
}
