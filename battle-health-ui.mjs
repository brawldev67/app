import {hasLateWorldPacket,compiledPacketGroupOrder} from './battle-world-pass-order.mjs';
import {sharedBytes, sharedJson} from './battle-shared-bytes.mjs';
import * as THREE from '/assets/vendor/three/build/three.module.js';
import {NativeHudText, perspectiveRasterScale} from './battle-native-text.mjs';
import {NativeHealthNumberText} from './battle-native-health-text.mjs';
import {nativeFitTextSize, multiplyScMatrix} from './battle-native-hud-state.mjs';
import {nativeHealthCssScale} from './battle-native-health-placement.mjs';
import {nativeHealthTextOrigin} from './battle-native-health-text-origin.mjs';
import {sha256Hex} from './battle-digest.mjs';
import {drawHealthFillCaps} from './battle-bar-slices.mjs';
import {BattleDamageUI} from './battle-damage-ui.mjs';
import {BattleHealthStatus} from './battle-health-status.mjs';
import {hitPulse} from './battle-character-hit-feedback.mjs';
import {frameTeamOverrides, healthBarTeam} from './battle-health-team.mjs';

const STACKER_PET_ID = 16000444;
// characters.csv Safe, SafeVoxel, SafeDeepsea and SafeKatanaKingdom (Pvp_Base used by Heist).
const HEIST_SAFES = new Set([16000123, 16000212, 16000226, 16000273]);
// CharacterView 0x87ced0..0x87cf30: while the hit pulse runs, health_bar grows and turns white.
const HIT_SCALE_PER_PULSE = .18, HIT_WHITE_PER_PULSE = .6;
// CSS px around the badge box (status icons, outline) before a badge counts as outside the view.
const OFFSCREEN_MARGIN = 24;
const healthOf = object => ({current: object.health ?? object.hp, maximum: object.maxHealth ?? object.maxHp});
const validTeam = value => Number.isInteger(value) && value >= 0;
const finitePoint = value => value && [value.x, value.y, value.z].every(Number.isFinite);
const cleanLabel = value => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 80) : '';
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const overlaps = (a, b) => a.x < b.x + b.width + 3 && a.x + a.width + 3 > b.x && a.y < b.y + b.height + 3 && a.y + a.height + 3 > b.y;

function focusFromFrame(frame, roster, playerIndex) {
  if (!Number.isInteger(playerIndex)) return null;
  const owner = roster.find(row => row.playerIndex === playerIndex);
  return frame?.objects?.find(object => object.kind === 'character' && object.playerIndex === playerIndex
    && (object.renderState?.characterType === 0 || object.renderState?.characterType == null
      && object.resourceId === owner?.brawlerId && (object.skinOverride?.id == null || object.skinOverride.id === owner?.skinId))) ?? null;
}

/** A local screen-space presentation of the original SC health badge artwork.
 * Decoded objects are read only. Final native HUD/controller parity is not asserted.
 */
export class BattleHealthUI {
  constructor(canvas, {assetBase = './health-ui/', scale = 1.2, maxPixelRatio = 2, placement = 'native-billboard'} = {}) {
    this.canvas = canvas; this.base = new URL(assetBase, import.meta.url); this.scale = scale; this.maxPixelRatio = maxPixelRatio;
    this.placement = placement;
    this.overlay = document.createElement('canvas'); this.overlay.className = 'battle-health-overlay';
    this.overlay.setAttribute('aria-hidden', 'true');
    Object.assign(this.overlay.style, {position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '2'});
    this.parent = canvas.parentElement; this.previousParentPosition = this.parent?.style.position;
    if (this.parent) {
      this.changedParentPosition = getComputedStyle(this.parent).position === 'static';
      if (this.changedParentPosition) this.parent.style.position = 'relative';
      this.parent.appendChild(this.overlay);
    }
    // Badge parts that native draws after the reload bars (Vince's moth counter) sit above the
    // ammo overlay (battle-reload-ui.mjs, z-index 3).
    this.topOverlay = document.createElement('canvas'); this.topOverlay.className = 'battle-health-top-overlay';
    this.topOverlay.setAttribute('aria-hidden', 'true');
    Object.assign(this.topOverlay.style, {position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '4'});
    this.parent?.appendChild(this.topOverlay);
    this.topContext = this.topOverlay.getContext('2d');
    this.context = this.overlay.getContext('2d'); this.point = new THREE.Vector3(); this.viewPoint = new THREE.Vector3();
    this.nativeText = new NativeHudText({fontFamily: 'BSInfoHealthLilita, BSInfoHealthFallback, sans-serif'});
    this.nativeNumberText = new NativeHealthNumberText();
    this.damageUI = new BattleDamageUI(this.parent, {redraw: () => this.endFrame()});
    // Shield gear bar/icon and frost stack (health-ui/status/).
    this.statusBadges = new BattleHealthStatus(new URL('status/', this.base), {redraw: () => this.endFrame()});
    this.entries = []; this.viewport = [1, 1]; this.roster = []; this.images = new Map();
    this.diagnostics = {status: 'loading', source: '70.820.1 sc/ui.sc', sourceArtwork: true, nativeRuntimeParity: false,
      scalePolicy: placement === 'native-billboard' ? 'native6.25 world units per SC unit; camera-facing perspective' : 'reference constant CSS pixels',
      layoutPolicy: placement === 'native-billboard' ? 'actor foot plus source HealthBarOffsetY; no collision relocation' : 'reference fixed actor anchor',
      nativeNameRatioParity: false, nameScalePolicy: placement === 'native-billboard' ? 'source TextField size/matrix plus native fit' : 'reference name/HP ratio .7',
      referenceNameToHealthRatio: placement === 'native-billboard' ? null : .7,
      text: this.nativeText.diagnostics, healthText: this.nativeNumberText.diagnostics,
      nameText: this.nativeNumberText.nameDiagnostics, hpChanges: this.damageUI.diagnostics, objects: {}, visible: 0};
    this.ready = this.load().catch(error => {this.diagnostics.status = 'error'; this.diagnostics.error = error.message; return false;});
  }

  // Optional layer: a missing file only leaves the safe bar without dividers.
  loadSafeDividers(manifest) {
    fetch(new URL('safe-dividers.json', this.base)).then(response => response.ok ? response.json() : null).then(async spec => {
      if (spec?.format !== 'bsinfo-health-safe-dividers' || spec.assetVersion !== manifest.assetVersion) return;
      const layers = {};
      await Promise.all(Object.entries(spec.layers).map(async ([variant, layer]) => {
        const image = new Image(); image.src = new URL(layer.file, this.base).href; await image.decode();
        layers[variant] = {image, bounds: layer.bounds};
      }));
      if (!this.disposed) {this.safeDividers = layers; if (this.entries.length) this.endFrame();}
    }).catch(error => {this.diagnostics.safeDividersError = error.message;});
  }

  async load() {
    const response = await fetch(new URL('manifest.json', this.base));
    if (!response.ok) throw Error(`Health badge manifest: HTTP ${response.status}`);
    const manifest = await response.json();
    if (manifest.format !== 'bsinfo-source-health-badges' || manifest.assetVersion !== '70.820.1') throw Error('Unsupported health badge bank');
    await Promise.all(Object.values(manifest.variants).flatMap(spec => [spec.background, spec.fill]).map(async file => {
      const bitmap = new Image(); bitmap.src = new URL(file, this.base).href; await bitmap.decode(); this.images.set(file, bitmap);
    }));
    const layoutResponse = await fetch(new URL('native-layout.json', this.base));
    if (!layoutResponse.ok) throw Error('Native health layout HTTP ' + layoutResponse.status);
    const layoutBytes = await layoutResponse.arrayBuffer();
    this.nativeLayout = JSON.parse(new TextDecoder().decode(layoutBytes));
    if (this.nativeLayout.format !== 'bsinfo-native-health-layout') throw Error('Unknown native health layout');
    const characterResponse = await fetch(new URL('character-settings.json', this.base));
    if (!characterResponse.ok) throw Error('Health character settings HTTP ' + characterResponse.status);
    const characterSettings = await characterResponse.json();
    if (characterSettings.format !== 'bsinfo-health-character-settings' || characterSettings.assetVersion !== manifest.assetVersion)
      throw Error('Health character settings version differs');
    this.characterSettings = characterSettings.characters;
    const fallbackManifest = await sharedJson(new URL('../goal-ui/fallback-font.json', this.base), 'Health fallback font manifest');
    const fallbackBytes = await sharedBytes(new URL('../goal-ui/' + fallbackManifest.file, this.base), 'Health fallback font');
    if (fallbackBytes.byteLength !== fallbackManifest.bytes || await sha256Hex(fallbackBytes) !== fallbackManifest.sha256)
      throw Error('Health fallback source font differs');
    const fallback = new FontFace('BSInfoHealthFallback', fallbackBytes); await fallback.load();
    const fontBytes = await sharedBytes(new URL(manifest.font, this.base), 'Health source font');
    const font = new FontFace('BSInfoHealthLilita', fontBytes);
    await font.load();
    await this.nativeNumberText.load({layout: this.nativeLayout,
      layoutSha256: await sha256Hex(layoutBytes), fontSha256: await sha256Hex(fontBytes)});
    if (this.disposed) return false;
    document.fonts.add(font); document.fonts.add(fallback); this.font = font; this.fallbackFont = fallback; this.manifest = manifest;
    Object.assign(this.diagnostics, {status: 'ready', assetVersion: manifest.assetVersion,
      sourceSha256: manifest.source['sc/ui.sc'].sha256, sourceExports: Object.fromEntries(Object.entries(manifest.variants).map(([key, value]) => [key, value.export]))});
    this.loadSafeDividers(manifest);
    if (this.entries.length) this.endFrame();
    return true;
  }

  resize(width, height) {
    width = Math.max(1, width); height = Math.max(1, height); this.viewport = [width, height];
    const ratio = clamp(globalThis.devicePixelRatio || 1, 1, this.maxPixelRatio);
    if (this.overlay.width !== Math.round(width * ratio) || this.overlay.height !== Math.round(height * ratio)) {
      this.overlay.width = Math.round(width * ratio); this.overlay.height = Math.round(height * ratio);
    }
    if (this.topOverlay.width !== this.overlay.width || this.topOverlay.height !== this.overlay.height) {
      this.topOverlay.width = this.overlay.width; this.topOverlay.height = this.overlay.height;
    }
    this.pixelRatio = ratio; this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  async prepareTimeline(timeline) {
    await this.ready;
    await Promise.all([this.damageUI.prepareTimeline(timeline),this.nativeNumberText.prepareRecordingNames(timeline)]);
  }

  async prepareLive(scene) {
    await this.ready;
    if(this.disposed)return this.diagnostics;
    this.nativeNumberText.clearRecordingNames('disabled-for-live-generation');
    this.roster=scene.roster;this.entries=[];
    await this.damageUI.prepareLive(scene);
    return this.damageUI.diagnostics;
  }

  appendLiveFrames(frames,retention) {return this.damageUI.appendLiveFrames(frames,retention);}

  beginFrame({frame, camera, viewport = this.viewport, roster = this.roster, focusPlayerIndex = null, focusObject = null, viewTeamIndex = null, mapYDirection = null} = {}) {
    this.frame = frame; this.camera = camera; this.roster = roster; this.focusPlayerIndex = focusPlayerIndex;
    this.damageMapYDirection=mapYDirection;
    this.focusObject = focusObject ?? focusFromFrame(frame, roster, focusPlayerIndex);
    this.focusTeam = validTeam(this.focusObject?.teamIndex) ? this.focusObject.teamIndex
      : roster.find(row => row.playerIndex === focusPlayerIndex)?.teamIndex;
    this.viewTeamIndex = validTeam(viewTeamIndex) ? viewTeamIndex : null;
    this.friendlyTeam = this.viewTeamIndex ?? (validTeam(this.focusTeam) ? this.focusTeam : null);
    this.teamBasis = this.viewTeamIndex != null ? 'explicit-spectator-team' : this.friendlyTeam != null ? 'local-camera-team-fallback' : 'unknown';
    this.teamOverrides = frameTeamOverrides(frame);
    this.entries = []; this.diagnostics.objects = {}; this.diagnostics.visible = 0;
    this.diagnostics.focusPlayerIndex = focusPlayerIndex; this.diagnostics.focusTeamIndex = validTeam(this.focusTeam) ? this.focusTeam : null;
    this.diagnostics.viewTeamIndex = this.viewTeamIndex; this.diagnostics.teamBasis = this.teamBasis;
    this.resize(viewport[0], viewport[1]);
  }

  submit(object, {position, worldHeight = 0, rosterRow, kind = 'player', visible = true, label} = {}) {
    const health = healthOf(object), row = rosterRow ?? this.roster.find(row => row.playerIndex === object.playerIndex);
    const name = kind === 'npc' ? cleanLabel(label) : cleanLabel(label) || cleanLabel(row?.name) || cleanLabel(row?.playerName)
      || cleanLabel(object.name) || (Number.isInteger(object.playerIndex) ? `PLAYER ${object.playerIndex + 1}` : '');
    const {team, original: originalTeam, source: teamSource} = healthBarTeam(object, {kind, row, overrides: this.teamOverrides});
    const focused = kind === 'player' && Number.isInteger(this.focusPlayerIndex) && object.playerIndex === this.focusPlayerIndex;
    let relation, variant;
    // Camera focus never selects the local-player green artwork. A bound
    // spectator team takes precedence over the camera target's affiliation.
    if (validTeam(team) && validTeam(this.friendlyTeam)) {relation = team === this.friendlyTeam ? 'ally' : 'opponent'; variant = relation === 'ally' ? 'ally' : 'enemy';}
    else {relation = 'unknown'; variant = 'ally';}
    const diagnostics = {objectId: object.objectId, playerIndex: object.playerIndex, teamIndex: team,
      ...(teamSource ? {originalTeamIndex: originalTeam, teamSource} : {}), current: health.current, maximum: health.maximum,
      kind, label: name, labelSource: label ? 'provided' : row?.name || row?.playerName || object.name ? 'recorded-name' : kind === 'player' ? 'player-index-fallback' : 'none',
      relation, variant, focused, viewTeamIndex: this.viewTeamIndex, teamBasis: this.teamBasis, visible: false, reason: 'pending', anchor: null, bounds: null,
      sourceExport: this.manifest?.variants[variant]?.export ?? null};
    this.diagnostics.objects[object.objectId] = diagnostics;
    // UniqueProperty IS_STACKER_PET: libg 0x87c9dc..0x87c9fc hides its number and bars (Astra 0286).
    let reason = !visible ? 'actor-hidden' : object.resourceId === STACKER_PET_ID ? 'native-stacker-pet-hidden' : !Number.isFinite(health.current) || !Number.isFinite(health.maximum) ? 'health-unavailable'
      : health.maximum <= 0 ? 'invalid-maximum' : health.current <= 0 ? 'dead-health'
      : object.alive === false || object.dead === true ? 'explicit-dead' : object.respawning === true ? 'explicit-respawning'
      : !finitePoint(position) || !Number.isFinite(worldHeight) ? 'anchor-unavailable' : null;
    if (reason) {diagnostics.reason = reason; return diagnostics;}
    const world = {x: position.x, y: position.y + worldHeight, z: position.z};
    diagnostics.worldAnchor = {...world}; diagnostics.fraction = clamp(health.current / health.maximum, 0, 1);
    this.entries.push({object, health, kind, label: name, variant, relation, focused, world, foot: {...position}, diagnostics});
    return diagnostics;
  }

  fitText(value, layout) {
    // Depends only on the label and authored layout; measured once instead of every frame.
    const memoKey = JSON.stringify([value, layout.size, layout.bounds, this.nativeText.fontFamily]);
    const memo = (this.fitMemo ??= new Map()).get(memoKey);
    if (memo) return memo;
    const result = this.fitTextUncached(value, layout);
    if (this.fitMemo.size > 512) this.fitMemo.clear();
    this.fitMemo.set(memoKey, result);
    return result;
  }

  fitTextUncached(value, layout) {
    const c = this.context, bounds = layout.bounds;
    const fit = nativeFitTextSize(Math.trunc(layout.size), {width: bounds[2] - bounds[0], height: bounds[3] - bounds[1]}, size => {
      if (size === 0) return {width: 0, height: 0};
      c.font = `${size}px ${this.nativeText.fontFamily}`;
      const metrics = c.measureText(value);
      return {width: metrics.width, height: (metrics.fontBoundingBoxAscent ?? metrics.actualBoundingBoxAscent)
        + (metrics.fontBoundingBoxDescent ?? metrics.actualBoundingBoxDescent)};
    });
    return {...fit, value, metricBackend: 'browser original TTF; native NTI metrics not captured'};
  }

  bindWorldPacket(scene) {
    const active=hasLateWorldPacket(scene);
    if(!active){
      if(this.worldBadge)this.worldBadge.group.visible=false;
      this.context=this.overlay.getContext('2d');
      return;
    }
    if(!this.worldBadge){
      const canvas=document.createElement('canvas'), texture=new THREE.CanvasTexture(canvas);
      texture.generateMipmaps=false; texture.premultiplyAlpha=true; texture.minFilter=THREE.LinearFilter;
      const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,depthFunc:THREE.AlwaysDepth,
        blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
        uniforms:{image:{value:texture}},vertexShader:'varying vec2 texCoord;void main(){ texCoord=uv; gl_Position=vec4(position.xy,0.,1.); }',
        fragmentShader:'varying vec2 texCoord;uniform sampler2D image;void main(){gl_FragColor=texture2D(image,texCoord);}'});
      const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material), group=new THREE.Group();
      group.name='health-badge-direct-packet';group.renderOrder=compiledPacketGroupOrder(6,0,1,true);mesh.frustumCulled=false;
      group.add(mesh);scene.add(group);
      // This badge consumes the direct bank before compiled packets. Track only the competing FX for lazy uploads.
      this.worldBadge={canvas,texture,mesh,group};
    }
    const packet=this.worldBadge,canvas=packet.canvas;
    // three keeps the texture size it first allocated; a resized canvas needs a new texture (see battle-gem-carriers.mjs).
    if(canvas.width!==this.overlay.width||canvas.height!==this.overlay.height){canvas.width=this.overlay.width;canvas.height=this.overlay.height;packet.texture.dispose();}
    packet.group.visible=true;
    this.context=canvas.getContext('2d');this.context.setTransform(this.pixelRatio,0,0,this.pixelRatio,0,0);
  }

  endFrame() {
    const c = this.context, [width, height] = this.viewport;
    c.clearRect(0, 0, width, height); this.diagnostics.visible = 0;
    this.topContext.setTransform(1, 0, 0, 1, 0, 0); this.topContext.clearRect(0, 0, this.topOverlay.width, this.topOverlay.height);
    const overlay=this.overlay.getContext('2d');
    if(c!==overlay) {
      overlay.setTransform(this.pixelRatio,0,0,this.pixelRatio,0,0);overlay.clearRect(0,0,width,height);
      this.worldBadge.texture.needsUpdate=true;
    }
    if (!this.manifest || !this.camera || this.disposed) {
      for (const entry of this.entries) entry.diagnostics.reason = this.disposed ? 'disposed' : !this.manifest ? 'assets-pending' : 'camera-unavailable';
      return;
    }
    this.camera.updateMatrixWorld(); const planned = [];
    for (const entry of this.entries) {
      const {diagnostics: d} = entry; d.visible = false;
      const settings = this.characterSettings[entry.object.resourceId] ?? this.nativeLayout.characters[entry.object.resourceId];
      const nativePlacement = this.placement === 'native-billboard' && settings && settings.HealthBarOffsetY !== '';
      // GameObjectSprite XYZ are logic/300; the native UI stage submits Z*180.
      const world = nativePlacement ? {...entry.foot, y: entry.foot.y * .6} : entry.world; d.worldAnchor = {...world};
      this.viewPoint.set(world.x, world.y, world.z).applyMatrix4(this.camera.matrixWorldInverse);
      this.point.set(world.x, world.y, world.z).project(this.camera);
      if (this.viewPoint.z >= 0 || ![this.point.x, this.point.y, this.point.z].every(Number.isFinite)
          || this.point.z < -1 || this.point.z > 1) {d.reason = 'outside-camera-depth'; continue;}
      const x = (this.point.x + 1) * width / 2, y = (1 - this.point.y) * height / 2;
      d.anchor = {x, y};
      // The anchor is near the feet and the bar stands above it: only a bar wholly outside the view is skipped (below).
      const spec = this.manifest.variants[entry.variant];
      const scale = nativePlacement ? nativeHealthCssScale({viewDepth: -this.viewPoint.z, verticalProjectionScale: this.camera.projectionMatrix.elements[5],
        viewportHeight: height, perspective: this.camera.isPerspectiveCamera === true}) : this.scale * (entry.kind === 'npc' ? .83 : 1);
      if (!(scale > 0)) {d.reason = 'native-billboard-scale-unavailable'; continue;}
      // The old screenshot-based .7 ratio belongs only to reference-screen.
      // Native placement retains authored TextField size and matrix ancestry.
      const referenceNameSize = nativePlacement ? spec.name.size : spec.number.size * .7;
      const nameFit = entry.kind === 'npc' ? null : this.fitText(entry.label, spec.name);
      const nameSize = nameFit ? referenceNameSize * nameFit.fontSize / nameFit.originalSize : referenceNameSize;
      const nameLayout = {...spec.name, size: nameSize,
        bounds: nativePlacement ? spec.name.bounds.slice() : [spec.name.bounds[0], spec.number.bounds[1] - referenceNameSize - 1.2, spec.name.bounds[2], spec.number.bounds[1] - 1.2]};
      const text = entry.kind === 'npc' || nameSize === 0 ? '' : entry.label;
      // The camera-depth scale changes every frame, so the memo holds the unscaled
      // width (text width is linear in font size) instead of measuring each frame.
      const widthKey = `${nameSize}px ${this.nativeText.fontFamily}|${text}`;
      let unscaledWidth = (this.widthMemo ??= new Map()).get(widthKey);
      if (unscaledWidth === undefined) {
        c.font = `${nameSize}px ${this.nativeText.fontFamily}`; unscaledWidth = text ? c.measureText(text).width : 0;
        if (this.widthMemo.size > 1024) this.widthMemo.clear();
        this.widthMemo.set(widthKey, unscaledWidth);
      }
      const nameWidth = text ? unscaledWidth * scale + 7 : 0;
      const boxWidth = Math.max((spec.bounds[2] - spec.bounds[0]) * scale, nameWidth);
      const top = text ? nameLayout.bounds[1] : spec.number.bounds[1];
      const boxHeight = (spec.bounds[3] - top) * scale + 4;
      const directOrigin = nativePlacement ? {x, y: y + Number(settings.HealthBarOffsetY) * scale} : null;
      const desiredX = x - boxWidth / 2, desiredY = nativePlacement ? directOrigin.y + top * scale : y - boxHeight - 5;
      if (desiredX + boxWidth < -OFFSCREEN_MARGIN || desiredX > width + OFFSCREEN_MARGIN
          || desiredY + boxHeight < -OFFSCREEN_MARGIN || desiredY > height + OFFSCREEN_MARGIN) {d.reason = 'bar-offscreen'; continue;}
      Object.assign(entry, {spec, nameLayout, scale, text, top, nativePlacement, directOrigin, desiredX, desiredY, boxWidth, boxHeight});
      d.fontPixels = {name: nameSize * scale, health: spec.number.size * scale};
      d.nameFit = nameFit;
      d.sourceToCssScale = scale; d.placement = nativePlacement ? 'native-layer6-camera-facing-billboard' : 'reference-screen';
      d.sourceHealthBarOffsetY = nativePlacement ? Number(settings.HealthBarOffsetY) : null;
      d.nativeGlyphStagePointSize = nativePlacement ? this.nativeLayout.nativeGlyphStagePointSize : null;
      d.nativeHeightScale = nativePlacement ? .6 : null;
      planned.push(entry);
    }
    // Keep the selected player readable first. Ties are stable by identity.
    planned.sort((a, b) => Number(b.focused) - Number(a.focused) || Number(a.kind === 'npc') - Number(b.kind === 'npc')
      || b.diagnostics.anchor.y - a.diagnostics.anchor.y || String(a.object.objectId).localeCompare(String(b.object.objectId)));
    const occupied = [];
    for (const entry of planned) {
      const {boxWidth: w, boxHeight: h, diagnostics: d} = entry;
      if (entry.nativePlacement) {
        const box = {x: entry.desiredX, y: entry.desiredY, width: w, height: h};
        d.overlap = occupied.some(existing => overlaps(box, existing)); occupied.push(box);
        d.bounds = box; d.displacement = {x: 0, y: 0}; d.labelDrawn = entry.text; d.sourceExport = entry.spec.export;
        d.visible = true; d.reason = 'visible'; this.diagnostics.visible++; continue;
      }
      // Unknown future characters still stay attached to their actor. Moving
      // badges sideways to avoid overlaps made names jump between frames.
      const box = {x: entry.desiredX, y: entry.desiredY, width: w, height: h};
      d.overlap = occupied.some(existing => overlaps(box, existing)); occupied.push(box);
      d.bounds = box; d.displacement = {x: box.x - entry.desiredX, y: box.y - entry.desiredY};
      d.labelDrawn = entry.text; d.sourceExport = entry.spec.export; d.visible = true; d.reason = 'visible';
      this.diagnostics.visible++;
    }
    // Lines are behind every badge, so a crowded actor cannot draw a connector
    // over another actor's number or name.
    for (const entry of planned) this.drawLeader(entry, entry.diagnostics.bounds);
    for (const entry of planned) this.draw(entry, entry.diagnostics.bounds);
    this.damageUI.render(overlay, {frame: this.frame, health: this.diagnostics, viewport: this.viewport,
      pixelRatio: this.pixelRatio, viewTeamIndex: this.viewTeamIndex, camera: this.camera, mapYDirection: this.damageMapYDirection});
  }

  /** Starts drawing health_bar on a side canvas so its white flash cannot touch what lies under the badge. */
  beginHitFlash(c, entry, pulse) {
    const [base, , , , pivotX, pivotY] = this.nativeLayout.variants[entry.variant].number.matrices[0];
    const grow = (base + pulse * HIT_SCALE_PER_PULSE) / base, {bounds} = entry.spec, number = entry.spec.number.bounds;
    const left = Math.min(bounds[0], number[0]) - 2, top = Math.min(bounds[1], number[1]) - 2;
    const right = Math.max(bounds[2], number[2]) + 2, bottom = Math.max(bounds[3], number[3]) + 2;
    const matrix = c.getTransform(), {width, height} = c.canvas;
    const toX = x => matrix.a * (pivotX + (x - pivotX) * grow) + matrix.e, toY = y => matrix.d * (pivotY + (y - pivotY) * grow) + matrix.f;
    const x = Math.max(0, Math.floor(toX(left))), y = Math.max(0, Math.floor(toY(top)));
    const rect = [x, y, Math.min(width, Math.ceil(toX(right))) - x, Math.min(height, Math.ceil(toY(bottom))) - y];
    if (!(rect[2] > 0 && rect[3] > 0)) return null;
    const layer = this.flashLayer ??= [0, 1].map(() => {
      const canvas = document.createElement('canvas');
      return {canvas, context: canvas.getContext('2d')};
    });
    for (const {canvas} of layer) if (canvas.width !== width || canvas.height !== height) {canvas.width = width; canvas.height = height;}
    const g = layer[0].context;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(...rect); g.setTransform(matrix);
    g.translate(pivotX, pivotY); g.scale(grow, grow); g.translate(-pivotX, -pivotY);
    return {layer, rect, context: g, white: Math.trunc(Math.min(1, pulse * HIT_WHITE_PER_PULSE) * 255)};
  }

  endHitFlash(c, {layer, rect, context: g, white}) {
    const [{canvas}, {canvas: maskCanvas, context: mask}] = layer, [x, y, w, h] = rect;
    // Additive white limited to what health_bar actually drew.
    mask.setTransform(1, 0, 0, 1, 0, 0); mask.globalCompositeOperation = 'source-over'; mask.clearRect(x, y, w, h);
    mask.drawImage(canvas, x, y, w, h, x, y, w, h);
    mask.globalCompositeOperation = 'source-in'; mask.fillStyle = `rgb(${white},${white},${white})`; mask.fillRect(x, y, w, h);
    g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'none'; g.globalCompositeOperation = 'lighter';
    g.drawImage(maskCanvas, x, y, w, h, x, y, w, h); g.globalCompositeOperation = 'source-over';
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(canvas, x, y, w, h, x, y, w, h); c.restore();
  }

  drawLeader(entry, box) {
    const c = this.context, d = entry.diagnostics;
    if (entry.nativePlacement) return;
    if (Math.abs(d.displacement.x) > 8 || Math.abs(d.displacement.y) > 8) {
      c.beginPath(); c.moveTo(box.x + box.width / 2, box.y + box.height); c.lineTo(d.anchor.x, d.anchor.y - 2);
      c.strokeStyle = 'rgba(10,15,29,.7)'; c.lineWidth = 2.5; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1; c.stroke();
    }
  }

  draw(entry, box) {
    const c = this.context, {spec, scale, diagnostics: d} = entry, b = spec.bounds;
    const originX = entry.directOrigin?.x ?? box.x + box.width / 2 - (b[0] + b[2]) / 2 * scale;
    const originY = entry.directOrigin?.y ?? box.y - entry.top * scale + 2;
    d.sourceOrigin = {x: originX, y: originY};
    d.barBounds = {x: originX + b[0] * scale, y: originY + b[1] * scale,
      width: (b[2] - b[0]) * scale, height: (b[3] - b[1]) * scale};
    d.fillShape = 'source rounded caps with horizontally resized center';
    c.save(); c.translate(originX, originY); c.scale(scale, scale);
    // Frames between ticks carry the display time, so the bars move at the screen's rate.
    const timeMs = this.frame?.presentationTimeMs ?? this.frame?.timeMs;
    const pulse = hitPulse(entry.object.characterHitPulse, timeMs);
    const flash = pulse > 0 ? this.beginHitFlash(c, entry, pulse) : null;
    d.hitPulse = pulse;
    // g receives everything inside health_bar: bars, shield and the HP number.
    const g = flash?.context ?? c;
    if (entry.relation === 'unknown') g.filter = 'grayscale(1)';
    g.drawImage(this.images.get(spec.background), b[0], b[1], b[2] - b[0], b[3] - b[1]);
    const fill = spec.fillBounds;
    // bar2 trails under bar1 after damage.
    d.healthGhost = this.statusBadges.drawHealthGhost(g, entry.variant, entry.object, entry.health, timeMs);
    drawHealthFillCaps(g, this.images.get(spec.fill), b, fill, d.fraction);
    // health_bar/safe_dividers (clip 25862) sits above bar1 on a Heist safe, whose HP-threshold
    // component registers 75/50/25 % (mailbox 0472-astra); it is shown even at full HP.
    const dividers = HEIST_SAFES.has(entry.object.resourceId) ? this.safeDividers?.[entry.variant] : null;
    if (dividers) g.drawImage(dividers.image, dividers.bounds[0], dividers.bounds[1], dividers.bounds[2] - dividers.bounds[0], dividers.bounds[3] - dividers.bounds[1]);
    d.safeDividers = Boolean(dividers);
    // health_bar/bar_shield and icon_shield sit above bar1; the number adds the shield amount.
    const shield = this.statusBadges.drawShield(g, entry.variant, entry.object); g.filter = 'none';
    d.shieldGear = shield;
    const shownHealth = String(entry.health.current + (shield?.current ?? 0));
    const text = (target, value, layout, color) => {
      const x = (layout.bounds[0] + layout.bounds[2]) / 2, y = layout.bounds[1];
      const glyph = this.nativeText.draw(target, value, x, y, {fontSize: layout.size, color,
        rasterScale: perspectiveRasterScale(scale * this.pixelRatio), outlineColor: '#000000'});
      return {pixelFontSize: glyph.pixelFontSize, margins: glyph.margins};
    };
    if (entry.nativePlacement) {
      const source = this.nativeLayout.variants[entry.variant];
      const drawSource = (target, value, row, size, color, referenceScale = 1, pixelSnapping = false) => {
        const sourceMatrix = row.matrices.reduce(multiplyScMatrix, [1, 0, 0, 1, 0, 0]), bounds = row.field.bounds;
        const origin = nativeHealthTextOrigin(sourceMatrix, bounds, {pixelSnapping}), matrix = origin.matrix;
        target.save(); target.transform(...matrix); target.translate((bounds[0] + bounds[2]) / 2, bounds[1]); target.scale(referenceScale, referenceScale);
        const glyph = this.nativeText.draw(target, value, 0, 0, {fontSize: size, color, outlineColor: '#000000', rasterScale: this.nativeLayout.nativeGlyphStagePointSize});
        target.restore(); return {glyphSeed: 'browser-TTF', perGlyphAtlas: false, nativeRasterParity: false, fullNativeStringParity: false,
          pixelFontSize: glyph.pixelFontSize, margins: glyph.margins, sourceFontSize: size, sourceMatrix, referenceScale,
          pixelSnapping, nativeOriginOffset: origin.offset, nativeDrawOrigin: origin.drawOrigin};
      };
      // HP keeps TextField+88's constructor1; the player-name controller
      // explicitly clears it. Snap in the SC Stage before billboard projection.
      const healthText = this.nativeNumberText.draw(g, shownHealth, source.number,
        {fontSize: source.number.field.size, glyphStagePointSize: this.nativeLayout.nativeGlyphStagePointSize, pixelSnapping: true});
      d.nativeText = {health: healthText.drawn ? healthText : {...drawSource(g, shownHealth, source.number,
        source.number.field.size, '#ffffff', 1, true), fallbackReason: healthText.reason}};
      if (flash) this.endHitFlash(c, flash);
      if (entry.text) {
        const color = entry.relation === 'unknown' ? '#f0f0f0' : spec.name.color;
        const nameText = this.nativeNumberText.drawName(c, entry.text, source.name,
          {fontSize: d.nameFit.fontSize, glyphStagePointSize: this.nativeLayout.nativeGlyphStagePointSize, pixelSnapping: false, color});
        d.nativeText.name = nameText.drawn ? nameText : {...drawSource(c, entry.text, source.name, d.nameFit.fontSize, color), fallbackReason: nameText.reason};
      }
    } else {
      d.nativeText = {health: text(g, shownHealth, spec.number, '#ffffff')};
      if (flash) this.endHitFlash(c, flash);
      if (entry.text) {
        const color=entry.relation==='unknown'?'#f0f0f0':spec.name.color;
        const offsetY=entry.nameLayout.bounds[1]-spec.name.bounds[1],sourceSize=d.nameFit.fontSize;
        const referenceScale=entry.nameLayout.size/sourceSize,centerX=(spec.name.bounds[0]+spec.name.bounds[2])/2;
        // Keep the existing reference badge anchor. Only replace its glyphs;
        // the raw source TextField matrix is applied once inside the adapter.
        c.save();c.translate(centerX,entry.nameLayout.bounds[1]);c.scale(referenceScale,referenceScale);c.translate(-centerX,-spec.name.bounds[1]);
        const nameText=this.nativeNumberText.drawName(c,entry.text,this.nativeLayout.variants[entry.variant].name,
          {fontSize:sourceSize,glyphStagePointSize:this.nativeLayout.nativeGlyphStagePointSize,pixelSnapping:false,color});
        c.restore();
        d.nativeText.name=nameText.drawn?{...nameText,placement:'native glyphs with reference-screen badge anchor',referenceNameOffsetY:offsetY,referenceNameScale:referenceScale}
          :{...text(c,entry.text,entry.nameLayout,color),glyphSeed:'browser-TTF',fallbackReason:nameText.reason};
      }
    }
    // frost_stack follows health_bar and player_name in every badge.
    d.frost = this.statusBadges.drawFrost(c, entry.variant, entry.object, timeMs);
    // ash_upgrade_level / surge_upgrade_level sit between frost_stack and shield_stack.
    d.upgradeLevel = this.statusBadges.drawUpgradeLevel(c, entry.variant, entry.object, timeMs);
    // Star Power / Super shields (Bibi, Gus ...): shield_stack with its own number.
    d.specialShield = this.statusBadges.drawSpecialShield(c, entry.variant, entry.object, timeMs,
      (value, x, y, size) => this.nativeText.draw(c, value, x, y, {fontSize: size, color: '#ffffff',
        rasterScale: perspectiveRasterScale(scale * this.pixelRatio), outlineColor: '#000000'}));
    // Silence, taunt, fear and stasis marks; brawler_skill_effects follows shield_stack in every badge.
    d.skillIcons = this.statusBadges.drawSkillIcons(c, entry.variant, entry.object, timeMs);
    // Vince's stacker_moth_counter follows brawler_skill_effects in every badge.
    const top = this.topContext;
    top.save();
    top.setTransform(c.getTransform()); top.globalAlpha = c.globalAlpha;
    d.stackerCounter = this.statusBadges.drawStackerCounter(top, entry.variant, entry.object, (value, x, y, size, color, align) => {
      const options = {fontSize: size, color, rasterScale: perspectiveRasterScale(scale * this.pixelRatio), outlineColor: '#000000'};
      const item = this.nativeText.raster(value, options);
      this.nativeText.draw(top, value, align === 0 ? x + item.textWidth / 2 / item.rasterScale : x, y, options);
    }, {ammoBarsUnderBadges: this.ammoBarsUnderBadges === true});
    top.restore();
    c.restore();
  }

  dispose() {
    this.disposed = true; this.overlay.remove(); this.topOverlay.remove(); this.images.clear(); this.entries = []; this.nativeText.dispose(); this.nativeNumberText.dispose();
    this.damageUI.dispose(); this.statusBadges.dispose();
    if(this.worldBadge){const {group,mesh,texture}=this.worldBadge;group.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();texture.dispose();}
    if (this.font) document.fonts.delete(this.font);
    if (this.fallbackFont) document.fonts.delete(this.fallbackFont);
    if (this.changedParentPosition && this.parent?.style.position === 'relative') this.parent.style.position = this.previousParentPosition;
    this.diagnostics.status = 'disposed';
  }
}
