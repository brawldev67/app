/*
 * Static-hosting configuration.
 * The API origin is used only for asset files that are not included in this ZIP.
 * When running through server.mjs, the server replaces this file with a same-origin configuration.
 */
window.BSINFO_RUNTIME_CONFIG = {
  assetOrigin: 'https://api.bsinfox.com',
  assetPrefix: '/data/live_match'
};
