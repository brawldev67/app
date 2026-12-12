const directory = new URL('./six-mode-hud/bounty-stars/', import.meta.url);
const excludedCharacterTypes = new Set([13, 17, 25]);
let artworkTask;

function loadArtwork() {
  if (!artworkTask) {
    const manifest = fetch(new URL('manifest.json', directory)).then(response => {
      if (!response.ok) throw Error('Bounty stars HTTP ' + response.status);
      return response.json();
    });
    const image = new Image();
    image.src = new URL('stars.png', directory);
    artworkTask = Promise.all([manifest, image.decode()]).then(([data]) => ({...data, image}))
      .catch(error => { artworkTask = null; throw error; });
  }
  return artworkTask;
}

export async function prepareBountyStars(renderer, scene) {
  if (![3, 15].includes(scene.gameMode)) {
    renderer.bountyStars = null;
    return;
  }
  const state = {scene, shifted: scene.eventModifiers?.some(id => [21, 39, 42].includes(id)) === true};
  renderer.bountyStars = state;
  try {
    const artwork = await loadArtwork();
    if (artwork.assetVersion !== scene.assetVersion) throw Error('Bounty stars asset version differs');
    state.artwork = artwork;
  } catch (error) {
    renderer.healthUI.diagnostics.bountyStarError = error.message;
  }
}

// 87aa14..87aa78 obtains the character score. 87ba50..87bf70 chooses
// the seven-frame clip, the blue-star holder, and the power-cube layout.
export function selectBountyStars(object, frame, shifted) {
  const state = object.renderState;
  if (!state || !Number.isInteger(state.characterType) || excludedCharacterTypes.has(state.characterType)) return null;
  let scorer = object;
  if (Number.isInteger(state.field_3f0) && state.field_3f0 >= 0) {
    scorer = frame.objects.find(other => other.kind === 'character' && other.objectId % 1000000 === state.field_3f0) ?? object;
  }
  const wireScore = scorer.renderState?.field_274;
  if (!Number.isInteger(wireScore) || wireScore < 0 || wireScore > 255) return null;
  const score = wireScore + 2;
  const hasPlayer = Number.isInteger(object.playerIndex) && object.playerIndex >= 0;
  const player = hasPlayer && frame.hudState?.playerState?.find(row => row.playerIndex === object.playerIndex);
  const blue = player?.flag_15c === true;
  const alternate = hasPlayer && shifted && state.field_2e4 > 0;
  const child = (blue ? 'wanted_blue_star' : 'wanted_star') + (alternate ? '_mod' : '');
  return {score, blue, child};
}

export function renderBountyStars(renderer) {
  const state = renderer.bountyStars;
  if (!state?.artwork || state.scene.loadingBattleType === 5) return;
  const health = renderer.healthUI, art = state.artwork, ctx = health.context;
  for (const entry of health.entries) {
    const diagnostic = entry.diagnostics;
    if (!diagnostic.visible || !diagnostic.sourceOrigin) continue;
    const selection = selectBountyStars(entry.object, health.frame, state.shifted);
    if (!selection) continue;
    const slot = art.anchors[entry.variant][selection.child], frames = art.clips[slot.clip];
    const index = Math.min(selection.score - 1, frames.length - 1), sprite = frames[index];
    const [left, top, right, bottom] = sprite.bounds;
    ctx.save();
    ctx.translate(diagnostic.sourceOrigin.x, diagnostic.sourceOrigin.y);
    ctx.scale(entry.scale, entry.scale);
    ctx.transform(...slot.matrix);
    ctx.drawImage(art.image, ...sprite.rect, left, top, right - left, bottom - top);
    ctx.restore();
    diagnostic.bountyStars = {...selection, displayed: index + 1};
  }
}
