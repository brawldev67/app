import {perspectiveRasterScale} from './battle-native-text.mjs';

const directory = new URL('./six-mode-hud/knockout/', import.meta.url);
let loading, artwork;

export function loadKnockoutVariants() {
  if (!loading) {
    loading = Promise.all([
      fetch(new URL('variants.json', directory)).then(response => {
        if (!response.ok) throw Error('Knockout variants HTTP ' + response.status);
        return response.json();
      }),
      new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(Error('Knockout variant sprites unavailable'));
        image.src = new URL('variants.png', directory);
      }),
    ]).then(([data, image]) => {
      if (data.assetVersion !== '70.820.1') throw Error('Knockout variant artwork version differs');
      return artwork = {...data, image};
    }).catch(error => { loading = null; throw error; });
  }
  return loading;
}

const powerDirectory = new URL('./six-mode-hud/power-count/', import.meta.url);
let powerAtlas, powerTask, retryAt = 0;

export function prepareCharacterPower() {
  if (powerTask) return powerTask;
  powerTask = Promise.all([
    fetch(new URL('manifest.json', powerDirectory)).then(r => {
      if (!r.ok) throw Error('Power count artwork HTTP ' + r.status);
      return r.json();
    }),
    new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(Error('Power count artwork unavailable'));
      image.src = new URL('badges.png', powerDirectory);
    }),
  ]).then(([spec, image]) => {
    if (spec.assetVersion !== '70.820.1') throw Error('Power count artwork version differs');
    return powerAtlas = {...spec, image};
  }).catch(error => {powerTask = null; retryAt = Date.now() + 5000; throw error;});
  return powerTask;
}

const regularBadge = mode => mode === 35 ? 'power_level_buff' :
  mode === 72 || mode === 78 ? 'player_buffs_loaded' : 'player_buffs';

export function nativePowerBadge(mode, object, frame, loadingBattleType, modeFlags) {
  const state = object?.renderState, value = state?.field_2e4;
  if (!Number.isInteger(mode) || mode === 48 || !Number.isInteger(value) || value <= 0) return null;
  const basic = regularBadge(mode);
  // 872938 allocates the second TextField only when HasTokensToHold is set.
  if (!modeFlags.HasTokensToHold.includes(mode) || loadingBattleType === 5) return basic;
  const bounty = modeFlags.PlayerCollectBountyStars.includes(mode);
  let scorer = object;
  if (Number.isInteger(state.field_3f0) && state.field_3f0 >= 0) {
    // 87aa18/fa3770: unique property 20 can borrow a character's score.
    scorer = frame?.objects?.find(o => o.kind === 'character' && o.objectId % 1000000 === state.field_3f0) ?? object;
  }
  const wire = scorer.renderState?.field_274;
  const score = Number.isInteger(wire) ? wire + (bounty ? 2 : 0) : null;
  const alternate = (score !== null && score !== 0) || (bounty && Number.isInteger(state.characterType) && state.characterType !== 13);
  if (alternate) return Number.isInteger(loadingBattleType) ? 'player_buffs_mod' : null;
  return score === null ? null : basic;
}

function paintCount(health, entry, spec, baseline, image, name, mode) {
  const d = entry.diagnostics, state = entry.object.renderState, value = state.field_2e4;
  const anchor = spec.anchors[entry.variant], ordinary = baseline.anchors[entry.variant];
  if (!anchor || !ordinary) return;
  const ctx = health.context, text = String(value);
  const options = {fontSize:spec.size, color:'#' + (spec.color & 0xffffff).toString(16).padStart(6,'0'),
    rasterScale:perspectiveRasterScale(entry.scale * health.pixelRatio), outline:spec.outline};
  const player = health.roster?.find(p => p.playerIndex === entry.object.playerIndex);
  const hasName = entry.kind === 'player' && (player?.name || player?.playerName) && ![12,27,28].includes(state.characterType);
  const alternate = name === 'player_buffs_mod';
  const x = mode === 34 && !alternate ? 20 : anchor[4];
  // 872954: with an empty name, the alternate Y is computed from the already
  // shifted ordinary node. The authored Y is retained when a name is present.
  const y = hasName ? anchor[5] : ordinary[5] + (alternate ? 34 : 17);
  ctx.save();ctx.translate(d.sourceOrigin.x,d.sourceOrigin.y);ctx.scale(entry.scale,entry.scale);
  ctx.transform(anchor[0],anchor[1],anchor[2],anchor[3],x,y);
  const textLayer = () => {
    ctx.save();ctx.transform(...spec.textMatrix);
    const [left,top,right] = spec.textBounds;
    const center = spec.align === 2 ? (left + right) / 2 : left + health.nativeText.raster(text,options).textWidth / options.rasterScale / 2;
    health.nativeText.draw(ctx,text,center,top,options);ctx.restore();
  };
  if (spec.textFirst !== false) textLayer();
  const [l,t,r,b] = spec.bounds;
  ctx.drawImage(image,...spec.rect,l,t,r-l,b-t);
  if (spec.textFirst === false) textLayer();
  ctx.restore();
  d.powerCount = {value, child:name};
  if (mode === 35) d.knockoutPower = value;
}

/** Paint on the same completed world-space layer as the character's HP badge. */
export function renderCharacterPower(renderer) {
  const health = renderer.healthUI, mode = renderer.cameraGameMode;
  if (!Number.isInteger(mode) || mode === 48 || !health?.context || renderer.frame?.preview) return;
  for (const entry of health.entries) {
    const d = entry.diagnostics, value = entry.object.renderState?.field_2e4;
    if (!d.visible || !d.sourceOrigin || !Number.isInteger(value) || value <= 0) continue;
    if (!powerAtlas) {
      if (Date.now() >= retryAt) {
        const task = prepareCharacterPower();
        if (renderer.powerCountRequest !== task) {
          renderer.powerCountRequest = task;
          task.then(() => {if (!renderer.disposed) renderer.render();}, error => {health.diagnostics.powerCountError = error.message;});
        }
      }
      return;
    }
    if (health.manifest?.assetVersion !== powerAtlas.assetVersion) return;
    const type = renderer.live?.scene?.loadingBattleType ?? renderer.loadingBattleType;
    const name = nativePowerBadge(mode,entry.object,health.frame,type,powerAtlas);
    if (name) paintCount(health,entry,powerAtlas.badges[name],powerAtlas.badges[regularBadge(mode)],powerAtlas.image,name,mode);
  }
}

// Also serve viewer tabs which loaded the previous renderer during publication.
export function drawKnockoutPower(health) {
  if (!artwork || !health?.context || health.manifest?.assetVersion !== artwork.assetVersion) return;
  for (const entry of health.entries) {
    const d = entry.diagnostics, value = entry.object.renderState?.field_2e4;
    if (d.visible && d.sourceOrigin && Number.isInteger(value) && value > 0) {
      paintCount(health,entry,artwork.power,artwork.power,artwork.image,'power_level_buff',35);
    }
  }
}
