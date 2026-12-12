/* Load this parser-blocking script before any ES module. It points the bare `three`
 * import to the same origin in server mode and to the configured asset origin on static hosts. */
(() => {
  const configured = String(window.BSINFO_RUNTIME_CONFIG?.assetOrigin || '').trim();
  const origin = configured ? new URL(configured, location.href).origin : location.origin;
  const prefix = configured ? String(window.BSINFO_RUNTIME_CONFIG?.assetPrefix || '').replace(/\/+$/, '') : '';
  const three = new URL(`${prefix}/assets/vendor/three/build/three.module.js`, origin).href;
  const importMap = {imports: {three}};
  document.write(`<script type="importmap">${JSON.stringify(importMap)}<\/script>`);
})();
