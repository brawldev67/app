import * as THREE from '/assets/vendor/three/build/three.module.js';
import {viewerQuality} from './battle-quality.mjs';
import {updateShownMatricesOnly} from './battle-scene-matrix.mjs';
import {ScDrawBatcher} from './battle-sc-batch.mjs';
import {prepareBountyStars, renderBountyStars} from './battle-bounty-stars.mjs';
import {prepareGemCarriers} from './battle-gem-carriers.mjs';
import {renderCharacterPower} from './battle-knockout-power.mjs';
import {GLTFLoader} from '/assets/vendor/three/examples/jsm/loaders/GLTFLoader.js';
import {BattleMaterials} from './battle-materials.mjs';
import {megPilotFor,megPilotAngles,mirrorMegPilot} from './battle-meg-pilot.mjs';
import {stackerMothFor,stackerMothShown,stackerMothYawStep} from './battle-stacker-moth.mjs';
import {referencePostRoot,applyNpcAim,resetNpcAim} from './battle-actor-bones.mjs';
import {animationSample, mapPosition, modelYawFromLogicRadians} from './battle-timeline.mjs';
import {nativeVerticalFov, nativePerspective, referenceCameraPose, nativeStartingCameraFlip, NATIVE_SETUP_BASE_ZOOM,selectCameraHero,followCameraTarget,nativeFollowPoint,cameraHeroProof,cameraViewState,CAMERA_VIEW_ZOOM_LIMITS,introCameraState,spectatorIntroCamera} from './battle-camera.mjs';
import {nativeStageViewport as cameraStageViewport} from './battle-native-stage.mjs';
import {EventCamera,eventCameraTarget} from './battle-event-camera.mjs';
import {compileBonePriorities, nativeBoneWeights} from './battle-pose.mjs';
import {nativeTwoLayerLocalPoseBlend,nativeLocalPoseBelowTranslationParent} from './scene-character-pose-blend.mjs';
import {assessCharacterVisibility} from './battle-visibility.mjs';
import {BattleTerrain} from './battle-terrain.mjs';
import {BattleMinimapScene} from './battle-minimap-scene.mjs';
import {BattleProjectiles} from './battle-projectiles.mjs';
import {hasSourceEmptyProjectileBody,projectileSpawnAreaWithoutBody} from './battle-fx-selection.mjs';
import {BattleAreaEffects} from './battle-area-effects.mjs';
import {BattleCompiledEffects,setCompiledBoneResolver} from './battle-compiled-effects.mjs';
import {BattleNpcs} from './battle-npcs.mjs';
import {animatedCharacterGeometryScale} from './scene-battle-npc-transform.mjs';
import {BattleCharacterOrientation} from './battle-character-orientation.mjs';
import {BattleHealthUI} from './battle-health-ui.mjs';
import {BattleNativeAnimation} from './battle-native-animation.mjs';
import {prepareBoltAnimation,boltPresentationObject,boltCompiledAreaOwned} from './battle-bolt-animation.mjs';
import {frogWizardPresentationObject} from './battle-animation-variants.mjs';
import {prepareSkillAnimationManifest} from './battle-skill-animation.mjs';
import {trackerPoseLayers} from './battle-tracker-stance.mjs';
import {primaryRecoilLayerAt,primaryRecoilRole} from './battle-katana-animation.mjs';
import {sampleSourcePrimaryRecoil} from './scene-observed-primary-recoil.mjs';
import {sampleOrdinaryPrimaryAnimation} from './scene-ordinary-primary-animation.mjs';
import {sampleEquivalentPrimaryAnimation} from './scene-equivalent-primary-animation.mjs';
import {sampleChesterUltimateRecoil} from './scene-chester-ultimate-recoil.mjs';
import {sampleMortisGadgetRecoil} from './scene-mortis-gadget-recoil.mjs';
import {mortisMissingMainLayersAt} from './scene-mortis-animation.mjs';
import {BattleHealingEffects} from './battle-healing-effects.mjs';
import {hitBodyOffset} from './battle-character-hit-feedback.mjs';
import {recoilKickOffset,addViewOffsets,weaponBoneScales,applyWeaponBoneScales} from './battle-character-recoil-kick.mjs';
import {sampleMainAttackFade} from './battle-main-attack-fade.mjs';
import {sampleGenericRecoil} from './battle-generic-recoil.mjs';
import {statusColorAdd} from './battle-character-state-effects.mjs';
import {BattleHyperchargeEffects} from './battle-hypercharge-effects.mjs';
import {BattleAttackUpEffects} from './battle-attack-up-effects.mjs';
import {referenceCharacterModelAngle,CHARACTER_PARENT_ANGLE_REFERENCE} from './battle-character-visual-reference.mjs';
import {BattleFloorUI} from './battle-floor-ui.mjs';
import {installBattleSort} from './battle-world-pass-order.mjs';
import {BattleNativeSurfaces} from './battle-native-surfaces.mjs';
import {applyNativeMainDepthRange} from './battle-native-depth-ranges.mjs';
import {nativeCarryableWorldZ,nativeCharacterWorldZ} from './battle-carryable.mjs';
import {ballCarryablePresentation} from './battle-ball-carryable.mjs';
import {nativePrimaryHeroBodyState} from './battle-character-lifecycle.mjs';
import {applySurgeStageVisibility} from './scene-surge-stage-visibility.mjs';
import {BattleNativeShadows} from './battle-native-shadows.mjs';
import {nativeFloorWorldMatrix} from './battle-native-hud-state.mjs';
import {BattleSprays} from './battle-sprays.mjs';
import {BattleEndPoses} from './battle-end-poses.mjs';
import {BattleSprayEffects} from './battle-spray-effects.mjs';
import {BattleLiveRenderer} from './battle-live-renderer.mjs';
import {updateConductorSigns} from './battle-conductor-signs.mjs';
import {updateSpringboards} from './battle-springboards.mjs';
import {updateInitialItemModels,combineItemShadows} from './battle-initial-item-models.mjs';
import {BattleAfterEndLandings} from './battle-after-end-landings.mjs';

const INTRO_CARD_SECONDS = 159 / 60;
const palette = ['#5bc5ff', '#aaafff', '#fa8f7a', '#e1af62', '#5edbb9', '#e788c3'];
const colorFor = index => palette[Math.abs(index | 0) % palette.length];
const tileColor = (code, map) => !map.tileTypes?.[code] ? '#5e3e67' : code === 'J' ? '#202c39'
  : map.tileTypes[code].forest ? '#297e52' : map.tileTypes[code].blocksMovement ? '#a88761' : '#354e54';
const materialsOf = node => Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
const healthOf = object => ({current: object.health ?? object.hp, maximum: object.maxHealth ?? object.maxHp});
const noOpenTiles = Object.freeze([]);

export class TacticalBattleRenderer {
  constructor(canvas, {map, mapYDirection = 'row-down'} = {}) {this.canvas = canvas; this.context = canvas.getContext('2d'); this.map = map; this.mapYDirection = mapYDirection; this.frame = null; this.roster = []; this.mapLayer = document.createElement('canvas'); this.diagnostics = {renderedObjects: [], mapRasterizations: 0};}
  async prepareRoster(roster) {this.roster = roster;}
  setMap(map) {this.map = map; this.mapCache = null;}
  setFrame(frame) {this.frame = frame; const open = frame?.openTiles ?? noOpenTiles;
    if (open !== this.openTileIndices) {this.openTileIndices = open; this.openTiles = new Set(open); this.diagnostics.openTiles = open;}}
  resize(width, height) {this.canvas.width = Math.max(1, width); this.canvas.height = Math.max(1, height);}
  render() {
    const c = this.context, map = this.map, width = this.canvas.width, height = this.canvas.height;
    if (!map || width <= 24 || height <= 24) {c.fillStyle = '#121e29'; c.fillRect(0, 0, width, height); return;}
    const size = Math.min((width - 24) / map.width, (height - 24) / map.height), ox = (width - size * map.width) / 2, oy = (height - size * map.height) / 2;
    const cache = this.mapCache;
    if (!cache || cache.map !== map || cache.direction !== this.mapYDirection || cache.open !== this.openTileIndices || cache.width !== width || cache.height !== height) {
      this.mapLayer.width = width; this.mapLayer.height = height; const terrain = this.mapLayer.getContext('2d');
      terrain.fillStyle = '#121e29'; terrain.fillRect(0, 0, width, height);
      for (let row = 0; row < map.height; row++) for (let column = 0; column < map.width; column++) {
        const code = this.openTiles?.has(row * map.width + column) ? '.' : map.rows[row][column]; terrain.fillStyle = tileColor(code, map);
        const displayRow = this.mapYDirection === 'row-down' ? row : map.height - 1 - row;
        terrain.fillRect(ox + column * size, oy + displayRow * size, size - .3, size - .3);
        if (!map.tileTypes?.[code]) {terrain.fillStyle = '#edb8ff'; terrain.font = `${Math.max(9, size * .6)}px sans-serif`; terrain.textAlign = 'center'; terrain.fillText(code, ox + (column + .5) * size, oy + (displayRow + .7) * size);}
      }
      this.mapCache = {map, direction: this.mapYDirection, open: this.openTileIndices, width, height}; this.diagnostics.mapRasterizations++;
    }
    c.drawImage(this.mapLayer, 0, 0);
    this.diagnostics.renderedObjects = [];
    for (const object of this.frame?.objects ?? []) {
      const point = mapPosition(object, map, this.mapYDirection); if (!point) continue;
      const x = ox + point.x * size, y = oy + point.y * size, radius = size * .46;
      const owner = this.roster.find(row => row.playerIndex === object.playerIndex);
      const character = (object.kind === 'character' || object.kind == null && Number.isInteger(object.playerIndex))
        && (object.resourceId == null || owner?.brawlerId === object.resourceId);
      this.diagnostics.renderedObjects.push({objectId: object.objectId, kind: object.kind, position: point, health: healthOf(object)});
      c.beginPath();
      if (character || object.kind === 'ball') c.arc(x, y, character ? radius : radius * .7, 0, Math.PI * 2);
      else if (object.kind === 'projectile') {c.moveTo(x, y - radius * .6); c.lineTo(x + radius * .6, y); c.lineTo(x, y + radius * .6); c.lineTo(x - radius * .6, y); c.closePath();}
      else c.rect(x - radius * .55, y - radius * .55, radius * 1.1, radius * 1.1);
      c.fillStyle = character ? colorFor(object.playerIndex) : object.kind === 'ball' ? '#fff6bb' : object.kind === 'projectile' ? '#ffad78' : '#d3d0e1';
      if (character || ['character', 'ball', 'projectile', 'item'].includes(object.kind)) c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 1.4; c.stroke();
      const sign = this.mapYDirection === 'row-down' ? 1 : -1;
      for (const [heading, dashed, color] of [[object.headingRadians, false, '#fff'], [object.attackHeadingRadians, false, '#ffe6a3'], [object.moveHeadingRadians, true, '#9fe5ff']]) {
        if (!Number.isFinite(heading)) continue;
        c.beginPath(); c.setLineDash(dashed ? [3, 2] : []); c.strokeStyle = color; c.moveTo(x, y); c.lineTo(x + Math.cos(heading) * radius * 1.7, y + Math.sin(heading) * radius * 1.7 * sign); c.stroke(); c.setLineDash([]);
      }
      c.textAlign = 'center'; c.font = `bold ${Math.max(9, size * .55)}px sans-serif`; c.fillStyle = '#111d29'; if (character) c.fillText(String(object.playerIndex ?? '?'), x, y + size * .19);
      const health = healthOf(object);
      if (object.kind !== 'ball' && Number.isFinite(health.current) && Number.isFinite(health.maximum) && health.maximum > 0) {c.fillStyle = '#17242d'; c.fillRect(x - size * .65, y - size * .85, size * 1.3, size * .18); c.fillStyle = '#94f3a1'; c.fillRect(x - size * .65, y - size * .85, size * 1.3 * Math.max(0, Math.min(1, health.current / health.maximum)), size * .18);}
    }
  }
  dispose() {this.mapLayer.width = this.mapLayer.height = 0; this.mapCache = null;}
}

// Pose exports can contain helpers which geometry omits. Transfer the authored
// world matrices by exact node name while detached from the scene placement.
function battleFaceEntries(spec) {
  // The battle mesh registers only IdleFace (c04bb4..c04d10) and fixes its
  // SC at zero seconds. Sandy is the initial model with a distinct WalkFace.
  if (spec.brawlerId === 16000028 && spec.skinId === 29000113 && spec.faces?.idle)
    return [['idle', spec.faces.idle]];
  return Object.entries(spec.faces ?? (spec.face ? {idle: spec.face, walk: spec.face} : {}));
}

function copyPose(root, source, actor) {
  actor.group.remove(root); source.updateMatrixWorld(true); root.updateMatrixWorld(true);
  let pairs = actor.pairs.get(source);
  if (!pairs) {const lookup = new Map(); source.traverse(node => {if (node.name && !node.isCamera) lookup.set(node.name, node);}); pairs = []; root.traverse(node => pairs.push([node, lookup.get(node.name)])); actor.pairs.set(source, pairs);}
  const local = new THREE.Matrix4();
  for (const [target, match] of pairs) {
    if (match) {if (target.parent) local.copy(target.parent.matrixWorld).invert().multiply(match.matrixWorld); else local.copy(match.matrixWorld); target.matrix.copy(local);}
    else target.matrix.copy(actor.defaults.get(target));
    // Keep exact zero-scale matrices used by hidden authored props.
    target.matrixAutoUpdate = false; target.matrixWorldNeedsUpdate = true; target.updateWorldMatrix(false, false);
  }
  actor.group.add(root); root.updateMatrixWorld(true);
}

function samplePose(actor, role, elapsed, layerState, copiedFrame=null) {
  const resource = actor.clips.get(role), spec = actor.spec.clips[role] ?? actor.endPoseSpecs?.[role];
  const native=!copiedFrame&&resource&&spec?actor.nativeAnimation?.sample(resource,spec,{skinId:actor.spec.skinId,role,elapsedSeconds:elapsed,layerState}):null;
  const sample=copiedFrame??native??animationSample(spec,elapsed);
  if (!resource || !sample) return null;
  if(!native){actor.nativeAnimation?.restore(resource);if (resource.action) {resource.action.enabled = true; resource.action.paused = false; resource.mixer.setTime(Math.min(sample.seconds, resource.clip.duration));}}
  resource.root.updateMatrixWorld(true);
  if (!actor.poseNodes) {
    actor.poseNodes = []; actor.root.traverse(node => actor.poseNodes.push(node));
    const indices = new Map(actor.poseNodes.map((node, i) => [node, i])); actor.poseParents = actor.poseNodes.map(node => indices.get(node.parent) ?? -1); actor.poseCaches = new Map();
  }
  let cache = actor.poseCaches.get(role);
  if (!cache) {
    const sourceNodes = []; resource.root.traverse(node => sourceNodes.push(node));
    const sourceIndices = new Map(sourceNodes.map((node, i) => [node, i])), lookup = new Map(), nameCounts = new Map(), targetNameCounts = new Map();
    sourceNodes.forEach((node, i) => {if (node.name) {nameCounts.set(node.name, (nameCounts.get(node.name) ?? 0) + 1);if (!lookup.has(node.name)) lookup.set(node.name, i);}});
    actor.poseNodes.forEach(node => {if (node.name) targetNameCounts.set(node.name, (targetNameCounts.get(node.name) ?? 0) + 1);});
    const priorities = compileBonePriorities(spec.priority, sourceNodes.map(node => ({name: node.name, parentIndex: sourceIndices.get(node.parent) ?? -1})));
    cache = {matches: actor.poseNodes.map(node => node.name ? sourceNodes[lookup.get(node.name)] : undefined),
      priorities: actor.poseNodes.map(node => priorities[lookup.get(node.name)] ?? 0),
      nativeLocalTrs: actor.poseNodes.map(() => null), nativeTrsReasons: actor.poseNodes.map(() => 'source-node-not-sampled'), nativeTrsMapping: actor.poseNodes.map(() => null),
      uniqueNames: actor.poseNodes.map(node => nameCounts.get(node.name) === 1 && targetNameCounts.get(node.name) === 1),
      local: actor.poseNodes.map(() => new THREE.Matrix4()), world: actor.poseNodes.map(() => new THREE.Matrix4())};
    actor.poseCaches.set(role, cache);
  }
  const nativeLocalTrs = native?.nativeLocalTrs, identity = new THREE.Matrix4();
  actor.poseNodes.forEach((node, i) => {
    const parent = actor.poseParents[i], match = cache.matches[i];
    cache.nativeLocalTrs[i] = null;
    cache.nativeTrsMapping[i] = null;
    cache.nativeTrsReasons[i] = nativeLocalTrs ? 'source-node-not-sampled' : 'source-TRS-unavailable';
    if (match) {
      cache.world[i].copy(match.matrixWorld);
      if (parent >= 0) cache.local[i].copy(cache.world[parent]).invert().multiply(cache.world[i]); else cache.local[i].copy(cache.world[i]);
      const pose = nativeLocalTrs?.get(match);
      if (pose) {
        const matchingParent = parent < 0 ? match.parent === null : cache.matches[parent] === match.parent;
        const matchingSceneParents = parent >= 0 && actor.poseNodes[parent] === actor.root && match.parent === resource.root
          && actor.defaults.get(actor.root)?.equals(identity) && resource.root.matrix.equals(identity);
        const geometryParent = parent >= 0 ? actor.poseNodes[parent] : null, grandParent = parent >= 0 ? actor.poseParents[parent] : -1;
        const geometryParentMatrix = geometryParent ? actor.defaults.get(geometryParent) : null, pe = geometryParentMatrix?.elements;
        const translationParent = !matchingParent && !matchingSceneParents && geometryParent?.name.endsWith('SSC') && !cache.matches[parent]
          && grandParent >= 0 && cache.matches[grandParent] === match.parent && pe
          && [0,5,10,15].every(at => pe[at] === 1) && [1,2,3,4,6,7,8,9,11].every(at => pe[at] === 0);
        if (!cache.uniqueNames[i]) cache.nativeTrsReasons[i] = 'ambiguous-node-name';
        else if (!matchingParent && !matchingSceneParents && !translationParent) cache.nativeTrsReasons[i] = 'parent-hierarchy-differs';
        else {
          // Copy immediately: another role can sample the same source scene.
          // Keep source quaternion even when its matrix has a zero scale axis.
          cache.nativeLocalTrs[i] = translationParent ? nativeLocalPoseBelowTranslationParent(pose, pe.slice(12,15))
            : {rotation: [...pose.rotation], translation: [...pose.translation], scale: [...pose.scale]};
          cache.nativeTrsMapping[i] = translationParent ? 'translation-only-SSC-parent' : 'direct-parent';
          cache.nativeTrsReasons[i] = null;
          cache.local[i].copy(match.matrix);
          if (translationParent) cache.local[i].setPosition(...cache.nativeLocalTrs[i].translation);
        }
      }
    } else {
      cache.local[i].copy(actor.defaults.get(node));
      if (parent >= 0) cache.world[i].multiplyMatrices(cache.world[parent], cache.local[i]); else cache.world[i].copy(cache.local[i]);
    }
  });
  return {role, cache, sample, spec};
}

function applyBossLayers(actor, states){
  let idle;
  const layers=[];
  for(const state of states){
    const spec=actor.spec.clips[state.role],fps=spec.animation.frameRate;
    const start=Math.max(spec.animation.firstFrame,spec.startFrame??spec.animation.firstFrame);
    const elapsed=Math.max(0,state.frame-start)/(fps*spec.speed);
    const pose=samplePose(actor,state.role,elapsed,null,{frame:state.frame,seconds:(state.frame-spec.animation.firstFrame)/fps});
    if(state.role==='idle')idle=pose;
    else if(state.weight>0)layers.push({pose,weight:state.weight});
  }
  return applyLayeredPose(actor,layers,idle);
}

function applyLayeredPose(actor, layers, defaultPose, requireTracks=false, untrackedSourcePose=null) {
  if(requireTracks){
    for(const pose of [defaultPose,...layers.map(layer=>layer.pose)]){
      if(!pose||pose.cache.animated)continue;
      const source=actor.clips.get(pose.role);
      const animated=new Set(source.clip?.tracks.map(track=>THREE.PropertyBinding.parseTrackName(track.name).nodeName));
      // The native loader (67ec6c..67fae4) makes one track record per node of the animation file, so the
      // header's name list (+0xb8 -> +0x18) holds every node, and 86e504 maps each model node to the file node
      // with the same name. Nodes without packed data keep the file's own TRS: Colt's attack and recoil clips
      // pack only the hips and legs, and their aiming arms are such static nodes. The GLB clip has tracks for
      // the packed nodes only, so a node of the file counts as animated as well.
      const fileNodes=new Set();
      source.root?.traverse(node=>{const index=source.associations?.get(node)?.nodes;if(Number.isInteger(index))fileNodes.add(node);});
      pose.cache.animated=pose.cache.matches.map(node=>Boolean(node&&(fileNodes.has(node)||animated.has(node.name)||animated.has(node.uuid))));
    }
  }
  const selection = {boneOwners: {}, mixedBones: 0, singularBlends: 0, nativePriorityWeights: true, nativeTransformBlendParity: false,
    nativeLocalTrsBlendBones: 0, zeroScaleNativeBlends: 0, nativeLocalTrsBones: 0, nativeTranslationParentBlendBones: 0, nativeBlendBones: [], transformBlendFallbacks: {}};
  if(untrackedSourcePose)selection.untrackedSourceBaseNodes=[];
  const position = new THREE.Vector3(), scale = new THREE.Vector3(), quaternion = new THREE.Quaternion();
  actor.poseNodes.forEach((node, i) => {
    // 86d93c and 86da24 discard an unmapped track: a model node whose name is
    // not a node of the animation file (86e504 leaves its entry at -1).
    const available=pose=>requireTracks?pose?.cache.animated?.[i]===true:Boolean(pose?.cache.matches[i]);
    const present = layers.map(layer => ({layer, priority: layer.pose.cache.priorities[i], weight: available(layer.pose) ? layer.weight : 0}));
    const weights = nativeBoneWeights(present, available(defaultPose));
    const values = present.map((value, j) => ({matrix: value.layer.pose.cache.local[i], pose: value.layer.pose.cache.nativeLocalTrs?.[i],
      nativeTrsReason: value.layer.pose.cache.nativeTrsReasons?.[i] ?? 'source-TRS-unavailable', role: value.layer.pose.role,
      nativeTrsMapping: value.layer.pose.cache.nativeTrsMapping?.[i],
      weight: weights.weights[j], orderWeight: value.layer.weight, orderIndex: j, isDefault: false})).filter(value => value.weight > 0);
    if (weights.defaultWeight > 0 && defaultPose) values.push({matrix: defaultPose.cache.local[i], pose: defaultPose.cache.nativeLocalTrs?.[i],
      nativeTrsReason: defaultPose.cache.nativeTrsReasons?.[i] ?? 'source-TRS-unavailable', role: 'idle', weight: weights.defaultWeight, isDefault: true});
    if (!values.length) {
      // A new additive reference keeps the same frame's displayed base on untracked nodes.
      const source=untrackedSourcePose?.cache.matches[i];
      node.matrix.copy(source?untrackedSourcePose.cache.local[i]:actor.defaults.get(node));
      if(source&&node.name)selection.untrackedSourceBaseNodes.push(node.name);
    }
    else if (values.length === 1) {node.matrix.copy(values[0].matrix); if (values[0].pose) selection.nativeLocalTrsBones++; if (node.name) selection.boneOwners[node.name] = values[0].role;}
    else if (values.length === 2 && values.every(value => value.pose)) {
      // Native86dba0 retains the weighted quaternion without normalization.
      // Only direct parent matches supply mapped local TRS here; other mapping
      // and contribution-count cases retain the existing visible fallback.
      const ordered = values.slice().sort((a, b) => a.isDefault ? 1 : b.isDefault ? -1 : b.orderWeight - a.orderWeight || a.orderIndex - b.orderIndex);
      const blended = nativeTwoLayerLocalPoseBlend(ordered), m = blended.localMatrix3x4;
      node.matrix.set(m[0],m[3],m[6],m[9],m[1],m[4],m[7],m[10],m[2],m[5],m[8],m[11],0,0,0,1);
      selection.mixedBones++;selection.nativeLocalTrsBlendBones++;selection.nativeLocalTrsBones++;
      if (values.some(value => value.nativeTrsMapping === 'translation-only-SSC-parent')) selection.nativeTranslationParentBlendBones++;
      if (values.some(value => value.pose.scale.some(component => component === 0))) selection.zeroScaleNativeBlends++;
      if (node.name) {selection.nativeBlendBones.push(node.name);selection.boneOwners[node.name] = values.map(value => `${value.role}:${value.weight}`).join('+');}
    }
    else {
      // Native priorities/weights are reproduced; local TRS weighted blending is
      // explicit here. Native quaternion/shear sampler parity remains unclaimed.
      selection.mixedBones++;
      const reason = values.length !== 2 ? 'contribution-count-outside-two-layer-scope' : values.find(value => !value.pose)?.nativeTrsReason ?? 'source-TRS-unavailable';
      selection.transformBlendFallbacks[reason] = (selection.transformBlendFallbacks[reason] ?? 0) + 1;
      const components = values.map(value => {
        const p = new THREE.Vector3().setFromMatrixPosition(value.matrix), q = new THREE.Quaternion(), s = new THREE.Vector3();
        const e = value.matrix.elements; s.set(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
        const singular = Math.abs(s.x * s.y * s.z) < 1e-12;
        if (!singular) value.matrix.decompose(p, q, s); else selection.singularBlends++;
        return {...value, p, q, s, singular};
      });
      const reference = components.find(value => !value.singular)?.q ?? new THREE.Quaternion();
      position.set(0, 0, 0); scale.set(0, 0, 0); quaternion.set(0, 0, 0, 0);
      for (const value of components) {
        position.addScaledVector(value.p, value.weight); scale.addScaledVector(value.s, value.weight);
        const q = value.singular ? reference : value.q, factor = value.weight * (reference.dot(q) < 0 ? -1 : 1);
        quaternion.x += q.x * factor; quaternion.y += q.y * factor; quaternion.z += q.z * factor; quaternion.w += q.w * factor;
      }
      quaternion.normalize(); node.matrix.compose(position, quaternion, scale);
      if (node.name) selection.boneOwners[node.name] = values.map(value => `${value.role}:${value.weight}`).join('+');
    }
    node.matrixAutoUpdate = false; node.matrixWorldNeedsUpdate = true;
  });
  actor.root.updateMatrixWorld(true);
  if(actor.megPilot)mirrorMegPilot(actor.megPilot,layers,defaultPose,samplePose,applyLayeredPose,copyPose);
  return selection;
}

export class ModelBattleRenderer {
  constructor(canvas, {map, manifest, assetBase = '/bank/', terrainManifest, terrainAssetBase = '/terrain/', terrainInstancing = true, fxManifest, compiledEffects = false, terminalEffects = false, trailEffects = false, characterEffects = false, npcModelsEnabled = false, characterOrientationEnabled = true, characterBonesEnabled = true, nativeAnimationEnabled = true, nativeSuperAnimationEnabled = true, nativeSurfaceEnabled = true, nativeSpraysEnabled = true, referenceFootIndicators = false, mapYDirection = 'row-down', modelScale = 1} = {}) {
    manifest = prepareSkillAnimationManifest(manifest);
    setCompiledBoneResolver((objectId, bone) => this.compiledBoneOffset(objectId, bone));
    this.map = map; this.manifest = manifest; this.assetBase = assetBase; this.mapYDirection = mapYDirection; this.modelScale = modelScale;this.referenceFootIndicators=referenceFootIndicators;
    // Nothing reads the drawing buffer back; keeping it costs a full-frame copy on mobile GPUs.
    this.quality = viewerQuality();
    this.renderer = new THREE.WebGLRenderer({canvas, antialias: !this.quality.lightweight, alpha: false, stencil: true, preserveDrawingBuffer: false, powerPreference: this.quality.lightweight ? 'low-power' : 'high-performance'});
    installBattleSort(this.renderer);
    this.renderer.setPixelRatio(this.quality.pixelRatio); this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = updateShownMatricesOnly(new THREE.Scene()); this.scene.background = new THREE.Color('#121e29');
    this.scBatch = ScDrawBatcher.install(this.renderer, this.scene);
    this.overviewCamera = new THREE.OrthographicCamera(-14, 14, 20, -20, .1, 600); this.referenceCamera = new THREE.PerspectiveCamera();
    this.camera = this.overviewCamera; this.viewportAspect = 1; this.viewportSize = [1, 1]; this.focusPlayerIndex = null; this.focusBall = false; this.cameraCenter = new THREE.Vector3();
    this.manualCameraView=cameraViewState();this.viewSide='own';this.cameraFlip=false;
    this.loader = new GLTFLoader(); this.materials = new BattleMaterials(assetBase, {yUpClipPlane: true});
    this.actors = new Map(); this.roster=[]; this.sources = new Set(); this.resourceTasks = new Map(); this.ownedTextures = new Set(); this.disposed = false;
    this.objectModels = new Map(); this.objectMarkers = new Map();
    this.diagnostics = {models: 0, missingModels: [], posedNodes: 0, animationSelections: {}, cameraParity: false, battleEffectsRendered: false};
    this.diagnostics.materials = this.materials.diagnostics;
    this.terrain = terrainManifest ? new BattleTerrain(this.scene, {manifest: terrainManifest, assetBase: terrainAssetBase, instancing: terrainInstancing, stencilBuffer:this.renderer.getContext().getContextAttributes().stencil===true}) : null;
    this.terrainTask = Promise.resolve(); if (this.terrain) this.diagnostics.terrain = this.terrain.diagnostics;
    this.projectiles = fxManifest ? new BattleProjectiles(this.scene, fxManifest) : null;
    if (this.projectiles) this.diagnostics.projectiles = this.projectiles.diagnostics;
    this.areaEffects = fxManifest ? new BattleAreaEffects(this.scene, fxManifest) : null;
    if(this.areaEffects)this.diagnostics.areaEffects=this.areaEffects.diagnostics;
    this.compiledEffects=fxManifest?new BattleCompiledEffects(this.scene,fxManifest,{enabled:compiledEffects,terminalEnabled:terminalEffects,trailEnabled:trailEffects,characterEnabled:characterEffects,modelManifest:manifest}):null;
    if(this.compiledEffects)this.diagnostics.compiledEffects=this.compiledEffects.diagnostics;
    this.healingEffects=fxManifest?new BattleHealingEffects(this.scene,fxManifest,{enabled:compiledEffects,sharedBank:this.compiledEffects?.bank}):null;
    this.diagnostics.healingEffects=this.healingEffects?.diagnostics??{status:'disabled'};
    this.hyperchargeEffects=fxManifest?new BattleHyperchargeEffects(this.scene,fxManifest,{enabled:compiledEffects,sharedBank:this.compiledEffects?.bank,modelManifest:manifest}):null;
    this.diagnostics.hyperchargeEffects=this.hyperchargeEffects?.diagnostics??{status:'disabled'};
    this.attackUpEffects=fxManifest?new BattleAttackUpEffects(this.scene,fxManifest,{enabled:compiledEffects,sharedBank:this.compiledEffects?.bank,modelManifest:manifest}):null;
    this.diagnostics.attackUpEffects=this.attackUpEffects?.diagnostics??{status:'disabled'};
    this.npcs=new BattleNpcs(this.scene,manifest,{assetBase,copyPose,applyBossLayers,presentationScale:()=>this.modelScale,enabled:npcModelsEnabled});this.diagnostics.npcs=this.npcs.diagnostics;
    this.characterOrientation=new BattleCharacterOrientation(manifest,{enabled:characterOrientationEnabled,bones:characterBonesEnabled});this.diagnostics.characterOrientation=this.characterOrientation.diagnostics;
    this.healthUI=new BattleHealthUI(this.renderer.domElement);this.diagnostics.healthUI=this.healthUI.diagnostics;
    this.floorUI=new BattleFloorUI(this.scene);this.diagnostics.floorUI=this.floorUI.diagnostics;
    this.playerShadows=new BattleFloorUI(this.scene,{assetBase:'/player-shadow/',nativeLayer:1});this.diagnostics.playerShadows=this.playerShadows.diagnostics;
    this.diagnostics.playerShadows.visibilityPolicy='ordinary alive rendered main heroes; original special visibility/alpha history not recovered';
    this.nativeAnimation=new BattleNativeAnimation(manifest,{enabled:nativeAnimationEnabled,superEnabled:nativeSuperAnimationEnabled});this.diagnostics.nativeAnimation=this.nativeAnimation.diagnostics;
    this.nativeSurfaces=new BattleNativeSurfaces(this.renderer,this.scene,{enabled:nativeSurfaceEnabled&&this.quality.nativeSurfaces,maxSamples:this.quality.surfaceSamples});this.diagnostics.nativeSurfaces=this.nativeSurfaces.diagnostics;
    this.nativeShadows=new BattleNativeShadows(this.renderer,{enabled:true});this.diagnostics.nativeShadows=this.nativeShadows.diagnostics;
    this.sprays=nativeSpraysEnabled?new BattleSprays(this.scene,this.renderer):null;this.diagnostics.sprays=this.sprays?.diagnostics??{status:'staged-unverified-gpu',enabled:false};
    this.sprayEffects=nativeSpraysEnabled?new BattleSprayEffects(this.scene):null;this.diagnostics.sprayEffects=this.sprayEffects?.diagnostics??{status:'disabled'};
    this.frame = null; this.setMap(map);
  }
  async prepareLiveScene(scene) {
    this.live??=new BattleLiveRenderer(this,{capacity:scene.realtime?240:24000});
    const [prepared]=await Promise.all([this.live.prepare(scene),prepareBountyStars(this,scene),prepareGemCarriers(this,scene)]);
    return prepared;
  }
  async appendLiveFrames(frames) {
    if(!this.live)throw Error('prepareLiveScene must precede live frames');
    const carriers=this.gemCarriers, terrain=this.terrain, result=await this.live.append(frames);
    if(carriers&&carriers===this.gemCarriers)carriers.append(result);
    if(terrain&&terrain===this.terrain&&this.cameraGameMode===48)terrain.observeArenaConnectorFrames(result);
    return result;
  }
  async prepareTimeline(timeline) {
    const binding=this.compiledEffects?.manifest?.recordingBinding;
    this.viewTeamIndex=Number.isInteger(timeline.observerContext?.loadingOwnPlayerTeam)&&timeline.observerContext.loadingOwnPlayerTeam>=0
      ?timeline.observerContext.loadingOwnPlayerTeam:binding?.sourceSha256===timeline.source?.recordingSha256&&binding.mapId===timeline.mapId?binding.viewTeam:undefined;
    this.cameraGameMode=timeline.gameMode;
    if(timeline.gameMode===48)this.terrain?.observeArenaConnectorFrames(timeline.frames??[],true);
    await Promise.all([this.terrainTask,this.healthUI.prepareTimeline?.(timeline),prepareBountyStars(this,timeline)]);
    this.terrain?.bushFade?.recordTimeline(timeline.frames??[]);
    await this.nativeAnimation.prepare(timeline);
    await this.characterOrientation.prepare(timeline,this.actors,{animationHistory:this.nativeAnimation.history});
    const characterAngle=this.characterOrientation.history?.status==='native-angle-kernels-with-reference-context'?{
      parentModelAngleForObject:(object,frame)=>this.characterOrientation.sample(frame,object)?.sample.model[0]??referenceCharacterModelAngle(object),
      parentAnglePolicy:'native model1e4 kernel on declared orientation reference history; unbound actors retain '+CHARACTER_PARENT_ANGLE_REFERENCE}:undefined;
    await Promise.all([this.projectiles?.prepare(timeline),this.areaEffects?.prepare(timeline),this.compiledEffects?.prepare(timeline,characterAngle),this.npcs.prepare(timeline),this.floorUI.prepareTimeline(timeline),this.playerShadows.prepare(),this.nativeSurfaces.prepare(),this.nativeShadows.prepare(),this.sprays?.prepareTimeline(timeline,{mapWidth:this.map.width,mapHeight:this.map.height}),this.sprayEffects?.prepareTimeline(timeline),prepareBoltAnimation(this,timeline),this.healingEffects?.prepareTimeline(timeline,this.healthUI.damageUI.events,{viewTeamIndex:this.viewTeamIndex}),this.hyperchargeEffects?.prepareTimeline(timeline,{viewTeamIndex:this.viewTeamIndex}),this.attackUpEffects?.prepareTimeline(timeline,{viewTeamIndex:this.viewTeamIndex})]);
    await this.warmGpu();
  }
  // Uploads every prepared SC atlas and compiles the scene's programs while the page is still
  // loading. Otherwise each first-seen effect uploads a 4K atlas / links a program mid-playback
  // (0.3-0.7 s stalls). One texture per task so the page stays responsive between uploads.
  async warmGpu() {
    const banks = new Set([this.compiledEffects?.bank, this.projectiles?.bank, this.areaEffects?.bank, this.sprays?.bank,
      this.sprayEffects?.bank].filter(bank => bank?.textures));
    const textures = new Set();
    for (const bank of banks) for (const task of bank.textures.values()) {try {textures.add(await task);} catch {}}
    for (const texture of textures) {
      if (this.disposed) return;
      this.renderer.initTexture(texture); await new Promise(resolve => setTimeout(resolve, 0));
    }
    if (typeof this.renderer.compileAsync === 'function') await this.renderer.compileAsync(this.scene, this.camera).catch(() => {});
    this.diagnostics.gpuWarmup = {textures: textures.size, programs: this.renderer.info.programs?.length ?? null};
  }
  async prepareObjectModels(resourceIds) {
    // Fetch all files in parallel (each was one network round trip in turn);
    // materials are still applied in the original order.
    const tasks = new Map();
    for (const resourceId of resourceIds) {
      const spec = this.manifest.objects?.[resourceId];
      if (!spec || this.objectModels.has(Number(resourceId)) || tasks.has(Number(resourceId))) continue;
      const task = this.loader.loadAsync(this.assetBase + spec.geo.file); task.catch(() => {});
      tasks.set(Number(resourceId), task);
    }
    for (const resourceId of resourceIds) {
      const spec=this.manifest.objects?.[resourceId];
      if (!spec||this.objectModels.has(Number(resourceId))) continue;
      const geometry = await tasks.get(Number(resourceId));
      await this.materials.apply(geometry.scene); this.materials.enableNormalOutline(geometry.scene, true);
      this.objectModels.set(Number(resourceId), {root: geometry.scene, spec});
    }
  }
  releaseRosterActor(key){
    const actor=this.actors.get(key);if(!actor)return;
    for(const root of [actor.group,actor.ring,actor.healthBar])if(root){
      this.scene.remove(root);root.traverse(node=>{node.geometry?.dispose();node.skeleton?.dispose();for(const material of materialsOf(node))material.dispose();});
    }
    for(const texture of [actor.barTexture,...actor.faces.values()])if(texture){texture.dispose();this.ownedTextures.delete(texture);}
    this.actors.delete(key);
  }
  async loadActorClip(actor,[role,clipSpec],isCurrent,base=this.assetBase) {
    let task = this.resourceTasks.get(clipSpec.file);
    if (!task) {
      task=this.loader.loadAsync(base+clipSpec.file);this.resourceTasks.set(clipSpec.file,task);
      task.catch(()=>{if(this.resourceTasks.get(clipSpec.file)===task)this.resourceTasks.delete(clipSpec.file);});
    }
    const gltf = await task;
    if(this.disposed||!isCurrent())return;
    let resource = [...this.sources].find(source => source.root === gltf.scene);
    if (!resource) {const clip = gltf.animations[0], mixer = new THREE.AnimationMixer(gltf.scene), action = clip ? mixer.clipAction(clip) : null; if (action) {action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; action.play();} resource = {root: gltf.scene, clip, mixer, action,associations:gltf.parser.associations}; this.sources.add(resource);}
    actor.clips.set(role, resource);
  }
  /** Loads the win/lose result clips (battle-end-poses.mjs) for every hero actor; byPlayer: playerIndex -> 38 | 40. */
  async prepareEndPoses(byPlayer){
    if(!(byPlayer instanceof Map)||!byPlayer.size||!this.manifest?.assetVersion)return false;
    this.endPoses??=new BattleEndPoses();
    const poses=this.endPoses,current=()=>!this.disposed&&this.endPoses===poses;
    await poses.load(this.manifest.assetVersion);
    const load=(actor,clip,base)=>this.loadActorClip(actor,clip,current,base);
    await Promise.all([...this.actors.values()].filter(actor=>byPlayer.has(actor.row?.playerIndex))
      .map(actor=>poses.prepareActor(actor,load,this.manifest.defaultSkins).catch(error=>{poses.diagnostics.errors[actor.spec.skinId]=error.message;})));
    return current();
  }
  /** state: {byPlayer, elapsedSeconds} while the heroes show their result animation, else null. */
  setEndPose(state){this.endPoseState=state&&state.byPlayer instanceof Map&&Number.isFinite(state.elapsedSeconds)?state:null;}
  async prepareMegPilot(actor,isCurrent){
    if(actor.megPilot)return true;
    const spec=megPilotFor(actor.spec,this.manifest);
    if(!spec)return false;
    if(spec.faces?.idle?.frames!==1||spec.faces.idle.src!==spec.faces.walk?.src)
      throw Error('Meg pilot requires the authored still face');
    const geometry=await this.loader.loadAsync(this.assetBase+spec.geo.file);
    const root=geometry.scene,group=new THREE.Group(),defaults=new WeakMap();
    const pilot={spec,root,group,defaults,geometryAssociations:geometry.parser.associations,pairs:new WeakMap(),clips:new Map(),pose:null};
    let face;
    try{
      await this.materials.apply(root);
      this.materials.enableNormalOutline(root,true);
      root.updateMatrixWorld(true);
      root.traverse(node=>{
        defaults.set(node,node.matrix.clone());
        if(node.isMesh){node.frustumCulled=false;applyNativeMainDepthRange(node,3);}
        for(const material of materialsOf(node))if(material.uniforms?.nativeNormalOutlineWidth)
          material.uniforms.nativeNormalOutlineWidth.value*=material.userData.gameVariables?.floats?.outlineIngameMul??1;
      });
      face=await new THREE.TextureLoader().loadAsync(this.assetBase+spec.face.src);
      face.flipY=false;face.premultiplyAlpha=true;face.colorSpace=THREE.NoColorSpace;face.generateMipmaps=false;
      face.minFilter=face.magFilter=THREE.LinearFilter;
      this.materials.bindFace(root,face);
      const clips=Object.entries(spec.clips);
      for(let at=0;at<clips.length;at+=4)await Promise.all(clips.slice(at,at+4).map(clip=>this.loadActorClip(pilot,clip,isCurrent)));
      if(this.disposed||!isCurrent())return false;
      this.ownedTextures.add(face);
      actor.faces.set('megPilot',face);
      group.add(root);group.visible=false;actor.group.add(group);
      actor.megPilot=pilot;
      return true;
    }finally{
      if(actor.megPilot!==pilot){
        face?.dispose();
        root.traverse(node=>{node.geometry?.dispose();node.skeleton?.dispose();for(const material of materialsOf(node))material.dispose();});
      }
    }
  }
  /** Stacker's moth addon (battle-stacker-moth.mjs): its own renderer beside the hero, never a wire object. */
  async prepareStackerMoth(actor,isCurrent){
    if(actor.stackerMoth)return true;
    const spec=stackerMothFor(actor.spec,this.manifest);
    if(!spec)return false;
    const geometry=await this.loader.loadAsync(this.assetBase+spec.geo.file);
    const root=geometry.scene,group=new THREE.Group(),defaults=new WeakMap();
    const moth={spec,root,group,defaults,pairs:new WeakMap(),clips:new Map(),yaw:null,timeMs:null,shown:false};
    try{
      await this.materials.apply(root);
      this.materials.enableNormalOutline(root,true);
      root.updateMatrixWorld(true);
      root.traverse(node=>{
        defaults.set(node,node.matrix.clone());
        if(node.isMesh){node.frustumCulled=false;applyNativeMainDepthRange(node,3);}
        for(const material of materialsOf(node))if(material.uniforms?.nativeNormalOutlineWidth)
          material.uniforms.nativeNormalOutlineWidth.value*=material.userData.gameVariables?.floats?.outlineIngameMul??1;
      });
      await this.loadActorClip(moth,['idle',spec.clips.idle],isCurrent);
      if(this.disposed||!isCurrent()||!moth.clips.has('idle'))return false;
      group.add(root);group.visible=false;actor.group.add(group);
      actor.stackerMoth=moth;
      return true;
    }finally{
      if(actor.stackerMoth!==moth)
        root.traverse(node=>{node.geometry?.dispose();node.skeleton?.dispose();for(const material of materialsOf(node))material.dispose();});
    }
  }
  async prepareRoster(roster,{deferObjects=false,onActorReady,additional=false,isCurrent=()=>true}={}) {
    if(!additional)this.roster=roster.map(row=>({...row}));
    const prefetched = new Map(), loadFace = src => new THREE.TextureLoader().loadAsync(this.assetBase + src);
    for (const row of roster) {
      const key=row.shadowCloneActorKey??row.heroFormActorKey??row.playerIndex;
      const spec = this.manifest.models[String(row.skinId)], existing = this.actors.get(key);
      if (!spec || spec.brawlerId !== row.brawlerId || existing?.row.skinId === row.skinId && existing?.row.brawlerId === row.brawlerId) continue;
      const geometry = this.loader.loadAsync(this.assetBase + spec.geo.file); geometry.catch(() => {});
      const faces = battleFaceEntries(spec).map(([role, faceSpec]) => {
        const task = loadFace(faceSpec.src); task.catch(() => {}); return [role, task];});
      prefetched.set(key, {geometry, faces});
    }
    await Promise.all([this.materials.load(), this.terrainTask,this.healthUI.ready]);
    if(!deferObjects)await this.prepareObjectModels(Object.keys(this.manifest.objects??{}));
    let loaded=0;
    if(!additional)for (const actor of this.actors.values()) actor.active = false;
    for (const row of roster) {
      if (this.disposed||!isCurrent()) return;
      const spec = this.manifest.models[String(row.skinId)];
      if (!spec || spec.brawlerId !== row.brawlerId) {this.diagnostics.missingModels.push({playerIndex: row.playerIndex, skinId: row.skinId}); continue;}
      const key=row.shadowCloneActorKey??row.heroFormActorKey??row.playerIndex;
      if (this.actors.has(key)) {
        const existing = this.actors.get(key);
        if (existing.row.skinId === row.skinId && existing.row.brawlerId === row.brawlerId) {existing.row={...row};existing.active = true; continue;}
        this.releaseRosterActor(key);
      }
      const early = prefetched.get(key);
      const geometry = await (early?.geometry ?? this.loader.loadAsync(this.assetBase + spec.geo.file));
      if (this.disposed||!isCurrent()) return;
      const root = geometry.scene, group = new THREE.Group(), defaults = new WeakMap();
      root.updateMatrixWorld(true); root.traverse(node => {defaults.set(node, node.matrix.clone()); if (node.isMesh) node.frustumCulled = false;});
      await this.materials.apply(root); this.materials.enableNormalOutline(root, true);
      root.traverse(node=>{if(node.isMesh)applyNativeMainDepthRange(node,3);});
      root.traverse(node => {for (const material of materialsOf(node)) if (material.uniforms?.nativeNormalOutlineWidth) material.uniforms.nativeNormalOutlineWidth.value *= material.userData.gameVariables?.floats?.outlineIngameMul ?? 1;});
      const faces = new Map();
      const faceTasks = new Map(early?.faces ?? []);
      for (const [role, faceSpec] of battleFaceEntries(spec)) {
        const face = await (faceTasks.get(role) ?? loadFace(faceSpec.src)); face.flipY = false; face.premultiplyAlpha = true; face.colorSpace = THREE.NoColorSpace; face.generateMipmaps = false; face.minFilter = face.magFilter = THREE.LinearFilter; faces.set(role, face); this.ownedTextures.add(face);
      }
      const face = faces.get('idle'); if (face) this.materials.bindFace(root, face);
      if(this.disposed||!isCurrent())return;
      const actor = {row, spec, root, group, defaults, faces, currentFace: face, active: !additional, pairs: new WeakMap(), clips: new Map(),geometryAssociations:geometry.parser.associations,nativeAnimation:this.nativeAnimation};
      group.add(root); group.visible = false; group.scale.setScalar(this.actorScale(spec)); this.scene.add(group); this.actors.set(key, actor);
      this.materials.bindActorRoot(root,group,this.mapYDirection);
      const ring = new THREE.Mesh(new THREE.RingGeometry(.46, .52, 32), new THREE.MeshBasicMaterial({color: colorFor(row.playerIndex), side: THREE.DoubleSide})); ring.rotation.x = -Math.PI / 2; ring.position.y = .01; actor.ring = ring; this.scene.add(ring); ring.visible = false;
      const barCanvas = document.createElement('canvas'); barCanvas.width = 256; barCanvas.height = 48;
      const barTexture = new THREE.CanvasTexture(barCanvas), healthBar = new THREE.Sprite(new THREE.SpriteMaterial({map: barTexture, depthTest: false, depthWrite: false}));
      healthBar.scale.set(2.1, .4, 1); healthBar.visible = false; actor.healthBar = healthBar; actor.barCanvas = barCanvas; actor.barTexture = barTexture; this.scene.add(healthBar); this.ownedTextures.add(barTexture);
      const clips=Object.entries(spec.clips);
      for(let at=0;at<clips.length;at+=4)await Promise.all(clips.slice(at,at+4).map(clip=>this.loadActorClip(actor,clip,isCurrent)));
      if(this.disposed||!isCurrent())return;
      actor.active=true;
      this.diagnostics.models++;
      onActorReady?.(++loaded,roster.length);
    }
  }
  actorScale(spec, z = 0) {
    const native = spec.carryable ? spec.carryable.minScale + z / spec.carryable.maxZ * (spec.carryable.maxScale - spec.carryable.minScale)
      : Math.fround(34.4) * spec.characterScalePercent / 100;
    return this.modelScale * native / this.map.unitsPerTile;
  }
  setMap(map, gameMode) {
    this.cameraGameMode=gameMode;
    this.eventCamera?.reset();
    this.map = map;
    if (this.mapGroup) {this.scene.remove(this.mapGroup); this.mapGroup.traverse(node => {node.geometry?.dispose(); for (const m of materialsOf(node)) m.dispose();});}
    this.mapGroup = new THREE.Group(); this.scene.add(this.mapGroup); if (!map) return;
    this.tileInstances = new Map(); this.openTiles = new Set(); this.openTileIndices = null;
    const buckets = new Map();
    for (let row = 0; row < map.height; row++) for (let column = 0; column < map.width; column++) {
      const code = map.rows[row][column], tile = map.tileTypes?.[code];
      // Map colors and blocks are a schematic layer, not fabricated game art.
      const height = tile?.blocksMovement && code !== 'J' ? .4 : .035;
      const displayRow = this.mapYDirection === 'row-down' ? row : map.height - 1 - row;
      if (!buckets.has(code)) buckets.set(code, {height, positions: [], indices: []});
      buckets.get(code).positions.push([column + .5 - map.width / 2, height / 2 - .05, displayRow + .5 - map.height / 2]);
      buckets.get(code).indices.push(row * map.width + column);
    }
    const matrix = new THREE.Matrix4();
    for (const [code, {height, positions, indices}] of buckets) {
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.99, height, .99), new THREE.MeshBasicMaterial({color: tileColor(code, map)}), positions.length);
      positions.forEach((position, index) => {mesh.setMatrixAt(index, matrix.makeTranslation(...position)); this.tileInstances.set(indices[index], {mesh, index, position});}); mesh.instanceMatrix.needsUpdate = true;
      mesh.userData.tilePositions = positions; this.mapGroup.add(mesh);
    }
    const ground = new THREE.InstancedMesh(new THREE.BoxGeometry(.99, .035, .99), new THREE.MeshBasicMaterial({color: tileColor('.', map)}), map.width * map.height);
    for (let row = 0; row < map.height; row++) for (let column = 0; column < map.width; column++) {
      const displayRow = this.mapYDirection === 'row-down' ? row : map.height - 1 - row;
      ground.setMatrixAt(row * map.width + column, matrix.makeTranslation(column + .5 - map.width / 2, -.065, displayRow + .5 - map.height / 2));
    }
    ground.instanceMatrix.needsUpdate = true; this.mapGroup.add(ground);
    this.updateCamera();
    if (this.terrain) {
      this.terrainTask = this.terrain.prepareMap(map, gameMode).then(ready => {
        if (this.disposed) return false;
        this.terrain.setFrame(this.frame, this.mapYDirection, this.nativeSurfaces?.ready, this.viewTeamIndex); this.mapGroup.visible = !ready || this.frame?.preview === true; this.render(); return ready;
      });
      this.terrainTask.catch(error => {this.diagnostics.terrain.error = error.message;});
    }
  }
  setOpenTiles(indices) {
    if (indices === this.openTileIndices) return;
    const next = new Set(indices), matrix = new THREE.Matrix4();
    for (const index of new Set([...this.openTiles, ...next])) {
      if (this.openTiles.has(index) === next.has(index)) continue;
      const tile = this.tileInstances.get(index); if (!tile) continue;
      tile.mesh.setMatrixAt(tile.index, next.has(index) ? matrix.makeScale(0, 0, 0) : matrix.makeTranslation(...tile.position)); tile.mesh.instanceMatrix.needsUpdate = true;
    }
    this.openTiles = next; this.openTileIndices = indices; this.diagnostics.openTiles = indices;
  }
  getCameraView(){return {...this.manualCameraView,zoom:this.cameraEffectiveZoom??this.manualCameraView.zoom,requestedZoom:this.manualCameraView.zoom,
    zoomMin:this.cameraMinimumZoom??CAMERA_VIEW_ZOOM_LIMITS[0],zoomMax:Math.max(this.cameraMinimumZoom??0,CAMERA_VIEW_ZOOM_LIMITS[1]),
    mode:this.manualCameraView.mode==='free'?'free':Number.isInteger(this.focusPlayerIndex)||this.focusBall?'follow':'overview',
    panUnits:this.manualCameraView.mode==='free'?'viewer-floor-center-tiles':'viewer-floor-offset-tiles',groundBounds:this.diagnostics.camera?.groundBounds};}
  // A goal or destroyed safe holds the camera: user drags, zoom and free-camera requests are ignored meanwhile.
  // Goal/safe event camera, and the match-start camera until battle_intro reaches Brawler_intro (the battle
  // cards, frame 159 at 60 fps): manual pan/zoom would offset the automatic start pan (user request).
  get cameraInputLocked(){
    const seconds=this.introCamera?.seconds;
    return this.eventCamera?.locked===true||(this.frame?.preview!==true&&Number.isFinite(seconds)&&seconds>=0&&seconds<INTRO_CARD_SECONDS);
  }
  setCameraView(patch={}){if(this.cameraInputLocked)return this.getCameraView();this.manualCameraView=cameraViewState(this.manualCameraView,patch,this.map);this.updateCamera();if(this.healthUI)this.healthUI.camera=this.camera;return this.getCameraView();}
  resetCameraView({keepZoom=false}={}){return this.setCameraView({panX:0,panY:0,mode:'follow',zoom:keepZoom?this.manualCameraView.zoom:1});}
  enterFreeCamera(){if(this.manualCameraView.mode==='free'||this.cameraInputLocked)return this.getCameraView();this.updateCamera();
    return this.setCameraView({mode:'free',panX:this.cameraCenter.x,panY:this.cameraCenter.z});}
  cameraGroundPoint(x,y){
    this.camera.updateMatrixWorld(true);
    const nx=2*x/this.viewportSize[0],ny=-2*y/this.viewportSize[1],near=new THREE.Vector3(nx,ny,-1).unproject(this.camera),
      far=new THREE.Vector3(nx,ny,1).unproject(this.camera),delta=far.sub(near);
    const distance=-near.y/delta.y;
    if(Math.abs(delta.y)<1e-10||!Number.isFinite(distance)||distance<0)throw Error('Camera ground plane is not visible');
    return near.addScaledVector(delta,distance);
  }
  panCameraPixels(dx,dy){
    if(![dx,dy].every(Number.isFinite))throw Error('Finite camera pixel delta required');
    if(this.cameraInputLocked)return this.getCameraView();
    this.enterFreeCamera();this.updateCamera();
    const center=this.cameraGroundPoint(0,0),shift=this.cameraGroundPoint(1,0).sub(center).multiplyScalar(dx)
      .add(this.cameraGroundPoint(0,1).sub(center).multiplyScalar(dy));
    return this.setCameraView({panX:this.manualCameraView.panX+shift.x,panY:this.manualCameraView.panY+shift.z});
  }
  getViewSide(){return this.viewSide??'own';}
  setViewSide(side){if(!['own','enemy'].includes(side))throw Error('Choose own or enemy view');this.viewSide=side;if(this.frame)this.setFrame(this.frame);else this.updateCamera();return this.getViewSide();}
  updateViewSide(){
    const ownTeam=Number.isInteger(this.viewTeamIndex)?this.viewTeamIndex:null;
    const nativeFlip=nativeStartingCameraFlip(ownTeam,this.cameraGameMode);
    this.cameraFlip=this.getViewSide()==='enemy'?!nativeFlip:Boolean(nativeFlip);
    return {side:this.getViewSide(),cameraFlip:this.cameraFlip,ownTeam,gameMode:this.cameraGameMode,
      nativeFlip,basis:nativeFlip===null?'loading team or mode unavailable':'StartLoading team / game_mode_variations.DisableMapMirroring'};
  }
  /** After the last received frame: incremental (live-simulated) effect instances that are still running hold
   * their last received sample (battle-compiled-simulation advanceTo). Advance them on the display clock so loops
   * such as Gray's portals keep animating, at most 20 s past the recording end. */
  /** After the last received frame: areas of arcing projectiles that land after the end (battle-after-end-landings.mjs). */
  // Viewer-space offset from a character's model origin to one of its bones (effects with Follow Bone).
  compiledBoneOffset(objectId,bone){
    const object=this.frame?.objects?.find(o=>o.objectId===objectId);
    let root=null,group=null;
    if(object?.kind==='character'&&Number.isInteger(object.playerIndex)&&!object.shadowClone){
      for(const actor of this.actors.values())
        if(actor.row.playerIndex===object.playerIndex&&actor.row.brawlerId===object.resourceId&&!actor.row.shadowCloneActorKey){root=actor.root;group=actor.group;break;}
    }else{const npc=this.npcs?.entities.get(objectId);if(npc){root=npc.root;group=npc.group;}}
    if(!root||!group?.visible)return null;
    this.boneNodeCache??=new WeakMap();
    let cache=this.boneNodeCache.get(root);if(!cache)this.boneNodeCache.set(root,cache=new Map());
    if(!cache.has(bone))cache.set(bone,root.getObjectByName(bone)??null);
    const node=cache.get(bone);if(!node)return null;
    node.updateWorldMatrix(true,false);group.updateWorldMatrix(true,false);
    const e=node.matrixWorld.elements,g=group.matrixWorld.elements;
    return [e[12]-g[12],e[13]-g[13],e[14]-g[14]];
  }
  observeAfterEndLandings(frame,previous,beforePrevious){
    const source=this.live?.areaPlans;if(!source)return;
    if(this.afterEndLandings?.source!==source){this.afterEndLandings?.dispose();this.afterEndLandings=new BattleAfterEndLandings(this,source);}
    this.afterEndLandings.observe(frame,previous,beforePrevious);
  }
  advanceEffectsAfterEnd(timeMs){
    if(!Number.isFinite(timeMs))return;
    const end=this.frame?.timeMs??timeMs,limit=Math.min(timeMs,end+20000),seen=new Set(),found=[];
    const scan=(value,depth)=>{
      if(!value||typeof value!=='object'||seen.has(value)||depth>3)return;seen.add(value);
      for(const [key,child] of Object.entries(value)){
        if(key==='renderer'||key==='scene'||key==='camera'||key==='bank'||key==='frames')continue;
        if(Array.isArray(child)){if(key==='instances')for(const item of child)if(typeof item?.advanceTo==='function'&&Number.isFinite(item.liveReceivedThroughMs))found.push(item);}
        else if(child instanceof Map){if(key==='running'||key==='loops')for(const entry of child.values()){const item=entry?.instance??entry;if(typeof item?.advanceTo==='function'&&Number.isFinite(item.liveReceivedThroughMs))found.push(item);}}
        else if(child&&typeof child==='object'&&!child.isObject3D&&!ArrayBuffer.isView(child))scan(child,depth+1);
      }
    };
    // The running set is collected once for this last frame, not on every display frame.
    const key=`${this.frame?.generation}:${this.frame?.tick}`;
    if(this.afterEndEffects?.key!==key){scan(this.live,0);this.afterEndEffects={key,items:[...new Set(found)]};}
    let advanced=0;
    for(const item of this.afterEndEffects.items){
      if(item.finished||item.liveFailure)continue;
      if(limit-item.event.startTimeMs<=item.liveReceivedThroughMs)continue;
      try{item.advanceTo(limit);advanced++;}catch{}
    }
    this.diagnostics.afterEndEffects={instances:this.afterEndEffects.items.length,advanced,timeMs:limit};
  }
  /** Camera target [x,z] limited so that the floor seen at the viewport edges stays within ±limits. */
  visibleFloorClamp(target,limits){
    try{
      this.camera.updateMatrixWorld(true);
      const [w,h]=this.viewportSize,center=this.cameraGroundPoint(0,0);
      const left=this.cameraGroundPoint(-w/2,0),right=this.cameraGroundPoint(w/2,0),
        top=this.cameraGroundPoint(0,-h/2),bottom=this.cameraGroundPoint(0,h/2);
      const reach=[[center.x-Math.min(left.x,right.x),Math.max(left.x,right.x)-center.x],
        [center.z-Math.min(top.z,bottom.z),Math.max(top.z,bottom.z)-center.z]];
      return target.map((n,i)=>{
        const low=-limits[i]+reach[i][0],high=limits[i]-reach[i][1];
        return low>high?(low+high)/2:Math.max(low,Math.min(high,n));
      });
    }catch{return target;}
  }
  clampCameraToMap(){
    // User navigation bounds constrain the target, not the entire viewport.
    // Zooming out may show the coast/ocean; panning cannot leave the map behind.
    const padding=2,limits=[this.map.width/2+padding,this.map.height/2+padding];
    const before=[this.cameraCenter.x,this.cameraCenter.z];let after=before.map((n,i)=>Math.max(-limits[i],Math.min(limits[i],n)));
    // The free (user-moved) camera keeps the visible floor inside the map plus the same margin, so the
    // map's outer edge stays out of view; when the view is wider than that (zoomed out to 75%) it stays
    // centred and cannot move sideways (user request 2026-11-28). Follow and event cameras are unchanged.
    if(this.manualCameraView.mode==='free'&&this.camera?.isPerspectiveCamera&&this.viewportSize)after=this.visibleFloorClamp(after,limits);
    const shift=[after[0]-before[0],after[1]-before[1]];
    this.cameraCenter.x=after[0];this.cameraCenter.z=after[1];
    this.camera.position.x+=shift[0];this.camera.position.z+=shift[1];this.camera.updateMatrixWorld(true);
    this.cameraMinimumZoom=CAMERA_VIEW_ZOOM_LIMITS[0];this.cameraEffectiveZoom=this.manualCameraView.zoom;
    if(this.manualCameraView.mode==='free'){this.manualCameraView.panX=after[0];this.manualCameraView.panY=after[1];}
    this.diagnostics.camera.navigationBounds={targetMin:limits.map(n=>-n),targetMax:limits,paddingTiles:padding,target:after,
      policy:'target limited to playable map plus coast margin; viewport may show ocean',nativeBoundsRecovered:false};
    this.diagnostics.camera.groundBounds=null;
    this.diagnostics.camera.manualView={...this.manualCameraView,effectiveZoom:this.cameraEffectiveZoom};
  }
  stepEventCamera(follow){
    const camera=this.eventCamera??=new EventCamera(),frame=this.frame;
    const info=eventCameraTarget({gameMode:this.cameraGameMode},frame,this.map,camera.memory);
    const point=info&&mapPosition(info.position,this.map,this.mapYDirection);
    if(point){
      // The native target is clamped to the viewport afterwards; use the c3bd98 limits the intro camera uses
      // (SC 36 units per row; 187.2 / 151.2 on the baseline display).
      const stage=cameraStageViewport({width:this.viewportSize[0],height:this.viewportSize[1],pixelRatio:this.renderer.getPixelRatio()});
      if(stage?.logicalHeight>0){
        const halfY=stage.logicalHeight/(2*(camera.zoom??NATIVE_SETUP_BASE_ZOOM)),height=this.map.height*36;
        point.y=Math.min(height-halfY+151.2,Math.max(halfY-187.2,point.y*36))/36;
      }
    }
    const result=camera.step({nowMs:performance.now(),tick:frame?.tick??null,generation:frame?.generation??null,follow,
      target:point?[point.x-this.map.width/2,point.y-this.map.height/2]:null,targetInfo:point?info:null,
      baseZoom:NATIVE_SETUP_BASE_ZOOM,resultReceived:this.roundResultReceived===true});
    this.eventCameraDiagnostics={...result,target:point?info:null,resultReceived:this.roundResultReceived===true};
    return result;
  }
  followTarget(roster) {
    const frame=this.frame,result=followCameraTarget(frame?.objects??[],this.focusPlayerIndex,{roster,assetVersion:this.live?.scene?.assetVersion,
      previous:this.cameraFollowTarget,tick:frame?.tick,generation:frame?.generation});
    if(result.object&&!result.object.held)this.cameraFollowTarget={playerIndex:this.focusPlayerIndex,generation:frame?.generation,tick:frame?.tick,object:result.object};
    this.cameraFollowReason=result.reason;return result.object;
  }
  updateCamera() {
    if (!this.map) return;
    const viewSide=this.updateViewSide();
    const inspection=this.referenceFocusObject?.cameraTargetKind==='inspection'?this.referenceFocusObject:null;
    const focus = Number.isInteger(this.focusPlayerIndex) || this.focusBall || Boolean(inspection);
    const manual=this.manualCameraView=cameraViewState(this.manualCameraView,{},this.map);
    // 100% = the native camera the match-start animation ends on (setup zoom 0.88,
    // nativeVerticalFov); no extra local magnification.
    const opticalZoom=manual.zoom;
    if (focus) {
      const roster=this.roster;
      const reference=this.referenceFocusObject;
      const currentHero=reference?.cameraTargetKind==='hero'&&!reference.held?(this.frame?.objects??[]).find(o=>o.objectId===reference.objectId&&o.resourceId===reference.resourceId&&cameraHeroProof(o,roster)):null;
      const object=inspection??(this.focusBall?(this.frame?.objects?.find(o=>o.kind==='ball')??(reference?.kind==='ball'?reference:null)):
        reference?.cameraTargetKind==='hero'&&reference.playerIndex===this.focusPlayerIndex?(currentHero?{...reference,...currentHero}:reference):
          this.followTarget(roster));
      this.cameraFocusObject=object??null;
      const point = object && mapPosition(object, this.map, this.mapYDirection);
      // A followed Hero uses the native follow column/clamp (battle-camera.mjs nativeFollowPoint).
      const native=point&&!this.focusBall&&!inspection&&manual.mode!=='free'?nativeFollowPoint(point,this.map,this.cameraGameMode,
        cameraStageViewport({width:this.viewportSize[0],height:this.viewportSize[1],pixelRatio:this.renderer.getPixelRatio()})):null;
      this.nativeFollowCentered=native?.centeredX===true;
      const target=native??point;
      if (target) this.cameraCenter.set(target.x - this.map.width / 2, 0, target.y - this.map.height / 2);
      else this.cameraCenter.set(0, 0, 0);
    } else {this.cameraCenter.set(0, 0, 0);this.cameraFocusObject=null;this.nativeFollowCentered=false;}
    if(manual.mode==='free')this.cameraCenter.set(manual.panX,0,manual.panY);
    else{this.cameraCenter.x+=manual.panX;this.cameraCenter.z+=manual.panY;}
    const event=this.stepEventCamera([this.cameraCenter.x,this.cameraCenter.z]);
    if(event.center){this.cameraCenter.x=event.center[0];this.cameraCenter.z=event.center[1];}
    // Match-start camera (introCamera = {seconds} from the viewer while tick < introTicks).
    const recorded=this.introCamera?.recorded===true;
    const seconds=this.introCamera?.seconds;
    const cameraIntro=recorded&&this.frame?.preview!==true&&manual.mode!=='free'&&seconds<6
      ? spectatorIntroCamera(seconds,this.cameraGameMode,this.map,this.cameraFocusObject?.position,
          cameraStageViewport({width:this.viewportSize[0],height:this.viewportSize[1],pixelRatio:this.renderer.getPixelRatio()})) : null;
    if(cameraIntro){this.cameraCenter.x+=this.nativeFollowCentered?0:cameraIntro.dx;this.cameraCenter.z+=cameraIntro.dy*(this.mapYDirection==='row-up'?-1:1);}
    const intro=recorded||this.frame?.preview===true?null:introCameraState(seconds);
    if(intro){const down=this.cameraFlip?-1:1,introZ=down*intro.screenY*this.map.height/2;
      this.cameraCenter.x*=intro.follow;this.cameraCenter.z=this.cameraCenter.z*intro.follow+introZ*(1-intro.follow);}
    const poseZoom=cameraIntro?.zoom??(intro?NATIVE_SETUP_BASE_ZOOM-intro.zoomOffset:event.zoom??NATIVE_SETUP_BASE_ZOOM);
    if (focus || this.frame?.preview !== true) {
      this.camera = this.referenceCamera;
      const units = this.map.unitsPerTile, targetNative = [(this.cameraCenter.x + this.map.width / 2) * units, -(this.cameraCenter.z + this.map.height / 2) * units, 0];
      const pose = referenceCameraPose(targetNative,{zoom:poseZoom,flip:this.cameraFlip}),baseFov=nativeVerticalFov(...this.viewportSize),
        fov=2*Math.atan(Math.tan(baseFov*Math.PI/360)/opticalZoom)*180/Math.PI;
      // Match the float32 target used by the reference eye. Mixing a rounded
      // eye with an unrounded target introduces a tiny yaw and cross-axis pan.
      this.cameraCenter.set(pose.target[0]/units-this.map.width/2,pose.target[2]/units,-pose.target[1]/units-this.map.height/2);
      this.camera.position.set(pose.eye[0] / units - this.map.width / 2, pose.eye[2] / units, -pose.eye[1] / units - this.map.height / 2);
      this.camera.up.set(0, 1, 0); this.camera.lookAt(this.cameraCenter);
      Object.assign(this.camera, {fov, aspect: this.viewportAspect, near: 1000 / units, far: 30000 / units});
      this.camera.projectionMatrix.fromArray(nativePerspective(fov, this.viewportAspect, this.camera.near, this.camera.far));
      this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
      this.diagnostics.camera = {mode: manual.mode==='free'?'native-type0-reference-free':focus?'native-type0-reference-follow':'native-type0-reference-center', zoom: poseZoom, zoomBasis: intro?'match-start-intro-provisional':'native-setup-base', intro, event:this.eventCameraDiagnostics, distanceOffset: 0, cameraFlip: this.cameraFlip,
        verticalFovDegrees: fov,baseVerticalFovDegrees:baseFov,manualView:{...manual,policy:'selected Hero/ball follow target plus user floor offset'},
        distanceLogicUnits: pose.distance, nearLogicUnits: 1000, farLogicUnits: 30000, originalTrackingRecovered: false,
        target:this.cameraFocusObject?{objectId:this.cameraFocusObject.objectId,resourceId:this.cameraFocusObject.resourceId,playerIndex:this.cameraFocusObject.playerIndex,
          observedTick:this.cameraFocusObject.observedTick,held:this.cameraFocusObject.held??false,heroProof:this.cameraFocusObject.heroProof,kind:this.cameraFocusObject.cameraTargetKind??this.cameraFocusObject.kind}:null};
    } else {
      this.camera = this.overviewCamera;
      const half = (Math.max(this.map.height * .4, this.map.width / (2 * this.viewportAspect)) + 3)/opticalZoom;
      this.camera.position.set(this.cameraCenter.x, this.map.height * 1.1, this.cameraCenter.z+(this.cameraFlip?-1:1)*this.map.height * .825); this.camera.lookAt(this.cameraCenter);
      Object.assign(this.camera, {left: -half * this.viewportAspect, right: half * this.viewportAspect, top: half, bottom: -half}); this.camera.updateProjectionMatrix();
      this.diagnostics.camera = {mode: 'schematic-overview',manualView:{...manual,policy:'map center plus user floor offset'}, originalTrackingRecovered: false};
    }
    this.diagnostics.camera.viewSide=viewSide;
    this.diagnostics.camera.zoomCalibration={ui100Percent:1.4,opticalZoom,policy:'viewer framing requested by user; not a recovered game zoom'};
    this.clampCameraToMap();
  }
  showObjectMarker(object, point) {
    let marker = this.objectMarkers.get(object.objectId);
    if (!marker) {
      const model = this.objectModels.get(object.resourceId);
      let root;
      if (model && model.spec.kind === object.kind) {
        root = model.root.clone(true); root.scale.setScalar(this.actorScale(model.spec));
      } else {
        const geometry = object.kind === 'projectile' ? new THREE.OctahedronGeometry(.19) : object.kind === 'areaEffect'
          ? new THREE.RingGeometry(.24, .3, 24) : new THREE.BoxGeometry(.32, .32, .32);
        root = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({color: object.kind === 'projectile' ? '#ffad78' : object.kind === 'areaEffect' ? '#cea6fb' : '#d3d0e1', side: THREE.DoubleSide}));
        if (object.kind === 'areaEffect') root.rotation.x = -Math.PI / 2;
      }
      marker = {root, model: Boolean(model && model.spec.kind === object.kind), resourceId: object.resourceId, baseQuaternion: root.quaternion.clone()};
      this.objectMarkers.set(object.objectId, marker); this.scene.add(root);
    }
    // Current Carryable matrix applies .6 only to its final translated Z.
    // Original logical position and source MinScale/MaxScale remain unchanged.
    const spec = this.objectModels.get(marker.resourceId)?.spec, z = object.position?.z ?? 0;
    const worldZ=spec?.carryable?nativeCarryableWorldZ(z,spec.carryable.zOffset):z;
    marker.root.position.set(point.x - this.map.width / 2, worldZ / this.map.unitsPerTile + (marker.model ? 0 : .08), point.y - this.map.height / 2);
    // An area effect without source visuals (e.g. the Hot Zone capture gauge) is not drawn as a
    // placeholder ring: a stray ring in the arena read as a rendering bug. Projectiles keep theirs.
    const hiddenPlaceholder = !marker.model && object.kind === 'areaEffect';
    marker.root.visible = !hiddenPlaceholder;
    if (marker.model) marker.root.scale.setScalar(this.actorScale(spec, z));
    if (marker.model && object.kind === 'ball') {
      const carryable = ballCarryablePresentation(this.frame, object);
      if (carryable.known && this.mapYDirection === 'row-down') marker.root.quaternion.fromArray(carryable.viewerQuaternion);
      else marker.root.quaternion.copy(marker.baseQuaternion);
      if (this.diagnostics.carryables?.tick !== this.frame.tick) this.diagnostics.carryables = {tick: this.frame.tick, objects: {}};
      this.diagnostics.carryables.objects[object.objectId] = {...carryable, outline: 'native-source-model-atlas', rawPositionPreserved: true,
        legacyRowUpRotationSupported: false};
    }
    return marker.model ? 'source-model' : hiddenPlaceholder ? 'unsupported-area-hidden' : 'schematic-marker';
  }
  setFrame(frame) {
    this.setOpenTiles(frame?.openTiles ?? noOpenTiles);
    if (this.terrain) {this.terrain.setFrame(frame, this.mapYDirection, this.nativeSurfaces?.ready, this.viewTeamIndex); this.mapGroup.visible = this.terrain.diagnostics.status !== 'ready' || frame?.preview === true;}
    this.frame = frame; for (const actor of this.actors.values()) {actor.group.visible = false; actor.ring.visible = false; actor.healthBar.visible = false;}
    for (const marker of this.objectMarkers.values()) marker.root.visible = false;
    this.updateCamera();this.projectiles?.setFrame(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection,cameraFlip:this.cameraFlip});
    this.areaEffects?.setFrame(frame,{map:this.map,direction:this.mapYDirection,cameraFlip:this.cameraFlip});
    this.compiledEffects?.setFrame(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection,cameraFlip:this.cameraFlip});
    this.afterEndLandings?.setFrame(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection,cameraFlip:this.cameraFlip});
    this.live?.projectilePlans?.setFrame?.(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection,cameraFlip:this.cameraFlip});
    this.live?.characterSprites?.setFrame(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection,cameraFlip:this.cameraFlip});
    this.live?.deathEffects?.setFrame?.(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection,roundEndTimeMs:this.roundEndEffectsTimeMs});
    this.live?.shellyDash?.setFrame?.(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection});
    this.live?.characterFx?.setFrame?.(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection,cameraFlip:this.cameraFlip});
    // These glows require the visible SCW source from this same presentation frame.
    const earlyItemModels=frame?.initialItemModelPlans?.some(plan=>plan.sourceGroundModel)?updateInitialItemModels(this,frame):null;
    this.live?.items?.setFrame?.(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection,itemModelDraws:earlyItemModels});
    const conductorSigns=updateConductorSigns(this,frame);
    const springboards=updateSpringboards(this,frame);
    const initialItemModels=earlyItemModels??updateInitialItemModels(this,frame);
    this.live?.ballEffects?.setFrame(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection});
    this.live?.poisonFog?.setFrame(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection});
    this.live?.characterLoopedFx?.setFrame(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection});
    this.healingEffects?.setFrame(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection});
    this.hyperchargeEffects?.setFrame(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection});
    this.attackUpEffects?.setFrame(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection});
    this.stunEffects?.setFrame(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection});
    this.npcs.setFrame(frame,{map:this.map,direction:this.mapYDirection,cameraFlip:this.cameraFlip});
    this.floorUI.setFrame(frame,{map:this.map,direction:this.mapYDirection,viewTeamIndex:this.viewTeamIndex,cameraFlip:this.cameraFlip});
    this.playerShadows.beginFrame();
    this.sprays?.setFrame(frame,{mapWidth:this.map.width,mapHeight:this.map.height,worldYFlip:this.mapYDirection==='row-down',environmentFlip:this.cameraFlip});
    this.sprayEffects?.setFrame(frame,{map:this.map,camera:this.camera,direction:this.mapYDirection});
    this.characterOrientation.beginFrame();
    this.nativeAnimation.beginFrame();
    this.healthUI.beginFrame({frame,camera:this.camera,viewport:this.viewportSize,roster:this.roster,focusPlayerIndex:this.focusPlayerIndex,
      focusObject:this.cameraFocusObject,viewTeamIndex:frame?.preview===true?undefined:this.viewTeamIndex,mapYDirection:this.mapYDirection});
    this.diagnostics.battleEffectsRendered=Boolean(this.projectiles?.diagnostics.visible||this.areaEffects?.diagnostics.visible||this.compiledEffects?.diagnostics.particles||this.compiledEffects?.diagnostics.movieclips);
    this.diagnostics.battleEffectsComplete=false;
    this.diagnostics.animationSelections = {}; this.diagnostics.layerSelections = {}; this.diagnostics.visibility = {}; this.diagnostics.unrenderedObjects = []; this.diagnostics.renderedObjects = [];
    for (const sourceObject of frame?.objects ?? []) {
      const object=frogWizardPresentationObject(frame,boltPresentationObject(this,frame,sourceObject));
      const point = mapPosition(object, this.map, this.mapYDirection); if (!point) continue;
      const itemModel=object.kind==='item'&&(conductorSigns?.[object.objectId]??springboards?.[object.objectId]??initialItemModels?.[object.objectId]);
      if(itemModel){
        const marker=this.objectMarkers.get(object.objectId);if(marker)marker.root.visible=false;
        this.diagnostics.renderedObjects.push({objectId:object.objectId,kind:object.kind,resourceId:object.resourceId,position:point,...itemModel});continue;
      }
      if(this.sprays?.handlesObject(object)){const marker=this.objectMarkers.get(object.objectId);if(marker)marker.root.visible=false;
        this.diagnostics.renderedObjects.push({objectId:object.objectId,kind:object.kind,resourceId:object.resourceId,position:point,representation:'source-spray-plane'});continue;}
      const projectileResource=object.kind==='projectile'?this.live?.projectilePlans?.manifest?.resources?.[object.resourceId]:null;
      const followedArea=projectileResource?.nativeMetadata?.branches?.followedAreaLogic;
      const spawnedArea=projectileSpawnAreaWithoutBody(projectileResource);
      if(followedArea||spawnedArea){
        this.diagnostics.renderedObjects.push({objectId:object.objectId,kind:object.kind,resourceId:object.resourceId,position:point,
          representation:followedArea?'source-followed-area-carrier':'source-area-spawn-carrier',areaLogic:followedArea||spawnedArea,visible:false});continue;
      }
      if(hasSourceEmptyProjectileBody(projectileResource)){
        this.diagnostics.renderedObjects.push({objectId:object.objectId,kind:object.kind,resourceId:object.resourceId,position:point,
          representation:'source-projectile-without-body',visible:false});continue;
      }
      const modelBody=object.kind==='projectile'&&this.live?.projectilePlans?.models?.active.get(object.objectId);
      if(object.kind==='projectile'&&this.live?.projectilePlans?.manifest?.resources?.[object.resourceId]?.nativeMetadata?.branches?.animationRigOnly){
        this.diagnostics.renderedObjects.push({objectId:object.objectId,kind:object.kind,resourceId:object.resourceId,position:point,
          representation:'source-projectile-animation-rig',visible:false,rigActive:Boolean(modelBody?.group.visible)});continue;
      }
      if(modelBody&&!this.projectiles?.entities.has(object.objectId)){
        this.diagnostics.renderedObjects.push({objectId:object.objectId,kind:object.kind,resourceId:object.resourceId,position:point,
          representation:'source-projectile-model',visible:modelBody.group.visible});continue;
      }
      const projectile=this.projectiles?.entities.get(object.objectId);
      if(object.kind==='projectile'&&projectile){
        this.diagnostics.renderedObjects.push({objectId:object.objectId,kind:object.kind,resourceId:object.resourceId,position:point,
          representation:projectile.hidden?'source-sc-hidden':'source-sc-billboard',visible:!projectile.hidden});continue;
      }
      const area=object.kind==='areaEffect'?this.areaEffects?.entities.get(object.objectId):null;
      if(area){this.diagnostics.renderedObjects.push({objectId:object.objectId,kind:object.kind,resourceId:object.resourceId,position:point,
        representation:'source-sc-ground-reference',alphaByte:area.plan.nativeAlphaByte,visible:area.plan.nativeAlphaByte>0});continue;}
      if(object.kind==='areaEffect'&&this.live?.areaPlans?.ownsObject(sourceObject)){
        const marker=this.objectMarkers.get(object.objectId);if(marker)marker.root.visible=false;
        this.diagnostics.renderedObjects.push({objectId:object.objectId,kind:object.kind,resourceId:object.resourceId,position:point,
          representation:'source-live-area-effects'});continue;
      }
      if(object.kind==='item'&&this.live?.items?.drawsObject(object.objectId)){
        const marker=this.objectMarkers.get(object.objectId);if(marker)marker.root.visible=false;
        this.diagnostics.renderedObjects.push({objectId:object.objectId,kind:object.kind,resourceId:object.resourceId,position:point,
          representation:'source-live-item'});continue;
      }
      // No placeholder box for an item the terrain draws as a real model (gem mine), a cosmetic
      // item (spray) or an item whose skin row has no body (BoxOf*: only a ground glow).
      const itemHidden=object.kind!=='item'?null:this.terrain?.hasItemModel?.(object)?'terrain-model':this.live?.items?.placeholderPolicy?.(object);
      if(itemHidden){
        const marker=this.objectMarkers.get(object.objectId);if(marker)marker.root.visible=false;
        this.diagnostics.renderedObjects.push({objectId:object.objectId,kind:object.kind,resourceId:object.resourceId,position:point,
          representation:itemHidden==='terrain-model'?'source-terrain-item-model':'unsupported-item-hidden',reason:itemHidden});continue;
      }
      if(boltCompiledAreaOwned(this,object)){this.diagnostics.renderedObjects.push({objectId:object.objectId,kind:object.kind,resourceId:object.resourceId,position:point,
        representation:'source-compiled-area'});continue;}
      const npc=this.npcs.entities.get(object.objectId);
      if(npc){
        npc.healthBar.visible=false;
        if(frame.preview!==true&&npc.group.visible&&object.health>0){
          const shadow=this.floorUI.shadowState(object,this.cameraFlip);
          if(shadow.available)this.playerShadows.submit(object.objectId,{variant:'ally',children:['player_shadow'],nativeWorldMatrix:shadow.nativeWorldMatrix,
            map:this.map,direction:this.mapYDirection,stateEvidence:shadow.stateEvidence});
          else this.playerShadows.diagnostics.skipped[object.objectId]=shadow;
        }
        this.healthUI.submit(object,{position:npc.group.position,worldHeight:Math.max(.5,npc.template.sourceHeight*npc.group.scale.y+.25),kind:'npc',visible:npc.group.visible});
        this.diagnostics.renderedObjects.push({objectId:object.objectId,kind:object.kind,resourceId:object.resourceId,skinId:object.skinOverride.id,
          position:point,representation:'source-npc-model',health:healthOf(object)});continue;
      }
      const clone=object.shadowClone?this.live?.clones?.sample(frame,object):null;
      const actorKey=object.shadowClone?.actorKey??object.heroForm?.actorKey??object.playerIndex,actor=this.actors.get(actorKey);
      if (object.kind === 'character') this.diagnostics.visibility[object.objectId] = assessCharacterVisibility(object, actor?.spec.brawlerId === object.resourceId ? actor.spec : undefined);
      if (object.kind != null && object.kind !== 'character' || !actor?.active || object.shadowClone&&!clone
          || object.resourceId != null && object.resourceId !== actor.spec.brawlerId
          || object.skinOverride?.id != null && object.skinOverride.id !== actor.spec.skinId) {
        const sc=object.kind==='character'?this.live?.characterSprites?.body(object.objectId):null;
        const representation=sc?(sc.anchor.visible?'source-character-sc':'source-character-sc-hidden'):this.showObjectMarker(object,point);
        if(object.kind==='character'){
          const hero=Boolean(cameraHeroProof(object,this.roster)),root=sc?.anchor??this.objectMarkers.get(object.objectId).root;
          if(sc&&root.visible&&object.health>0){
            const shadow=this.floorUI.shadowState(object,this.cameraFlip);
            if(shadow.available)this.playerShadows.submit(object.objectId,{variant:'ally',children:['player_shadow'],nativeWorldMatrix:shadow.nativeWorldMatrix,
              map:this.map,direction:this.mapYDirection,stateEvidence:shadow.stateEvidence});
          }
          this.healthUI.submit(object,{position:root.position,worldHeight:hero?1.65*this.modelScale:.5,
            rosterRow:hero?this.roster.find(row=>row.playerIndex===object.playerIndex):undefined,kind:hero?'player':'npc',visible:root.visible});
        }
        this.diagnostics.renderedObjects.push({objectId: object.objectId, kind: object.kind, resourceId: object.resourceId, position: point, representation,...(sc?{visible:sc.anchor.visible}:{})});
        continue;
      }
      this.characterOrientation.resetPose(actor);
      if(actor.megPilot){resetNpcAim(actor.megPilot);actor.megPilot.pose=null;actor.megPilot.group.visible=false;}
      if(actor.stackerMoth)actor.stackerMoth.group.visible=false;
      else if(!actor.stackerMothTask&&!clone&&!object.heroForm&&stackerMothFor(actor.spec,this.manifest)){
        actor.stackerMothTask=this.prepareStackerMoth(actor,()=>!this.disposed&&this.actors.get(actorKey)===actor)
          .catch(error=>{(this.diagnostics.stackerMoth??={}).error=error.message;});
      }
      const orientation=this.characterOrientation.sample(frame,object);
      const source = actor.clips.get(object.animationRole), spec = actor.spec.clips[object.animationRole];
      const baseRole=object.animationEvidence?.animationBaseRole??object.animationRole;
      const variantLocomotion=baseRole!==object.animationRole&&(baseRole==='walk'||baseRole==='idle');
      const nativeState=actor.clips.has('idle')&&!variantLocomotion?this.nativeAnimation.frameState(frame,object):null;
      const face = actor.faces.get(object.animationRole) ?? actor.faces.get(baseRole) ?? actor.faces.get('idle');
      if (face && face !== actor.currentFace) {this.materials.bindFace(actor.root, face); actor.currentFace = face;}
      let sample = animationSample(spec, object.animationElapsedSeconds);
      if (source && sample) {
        const gadget=object.gadgetRecoil;
        const extra=object.animationClockFrozen?0:Math.max(0,(frame.presentationTimeMs??frame.timeMs)-frame.timeMs)/1000;
        const gadgetState=gadget&&primaryRecoilLayerAt(gadget.layer,extra);
        const gadgetPose=gadgetState?.weight>0&&actor.clips.has(gadget.role)?
          samplePose(actor,gadget.role,(gadgetState.frame-gadgetState.startFrame)/(gadgetState.fps*gadgetState.speed)):null;
        const gadgetLayer=gadgetPose?{pose:gadgetPose,weight:gadgetState.weight}:null;
        const tracker=object.trackerStanceClock?trackerPoseLayers(frame,object,actor.spec):null;
        const mortis=object.mortisMissingMain?mortisMissingMainLayersAt(object.mortisMissingMain,extra):null;
        const sourceRecoil=object.sourcePrimaryRecoil?.resourceId===actor.spec.brawlerId&&object.sourcePrimaryRecoil?.skinId===actor.spec.skinId&&actor.clips.has('idle')
          ?sampleSourcePrimaryRecoil(object.sourcePrimaryRecoil,extra):null;
        const sourceSecondary=object.sourceSecondaryRecoil?.resourceId===actor.spec.brawlerId&&object.sourceSecondaryRecoil?.skinId===actor.spec.skinId&&actor.clips.has('idle')
          ?sampleChesterUltimateRecoil(object.sourceSecondaryRecoil,extra):null;
        const sourceMortisGadget=object.sourceMortisGadgetRecoil?.resourceId===actor.spec.brawlerId&&object.sourceMortisGadgetRecoil?.skinId===actor.spec.skinId&&actor.clips.has('idle')
          ?sampleMortisGadgetRecoil(object.sourceMortisGadgetRecoil,extra):null;
        const ordinaryPrimarySample=object.ordinaryPrimarySourceClock?.resourceId===actor.spec.brawlerId&&object.ordinaryPrimarySourceClock?.skinId===actor.spec.skinId&&actor.clips.has('idle')
          ?sampleOrdinaryPrimaryAnimation(object.ordinaryPrimarySourceClock,extra):null;
        const equivalentPrimary=!ordinaryPrimarySample&&object.equivalentPrimarySourceClock?.resourceId===actor.spec.brawlerId&&object.equivalentPrimarySourceClock?.skinId===actor.spec.skinId&&actor.clips.has('idle')
          ?sampleEquivalentPrimaryAnimation(object.equivalentPrimarySourceClock,extra):null;
        const ordinaryPrimary=ordinaryPrimarySample??equivalentPrimary;
        // Per-shot recoil of heroes without a source-bound module (battle-generic-recoil.mjs).
        const genericRecoil=object.genericRecoil?sampleGenericRecoil(object.genericRecoil,actor.spec,extra).filter(row=>actor.clips.has(row.role)):[];
        const recoilLayers=()=>genericRecoil.map(row=>({pose:samplePose(actor,row.role,row.elapsedSeconds),weight:row.weight}));
        const endState=this.endPoseState,endId=object.health>0?endState?.byPlayer.get(object.playerIndex):undefined;
        const endSelect=endId?this.endPoses?.select(actor,endId,endState.elapsedSeconds):null;
        const endPose=endSelect&&actor.clips.has(endSelect.role)?samplePose(actor,endSelect.role,endSelect.elapsedSeconds):null;
        if(endPose){
          // Win/lose result animation after the last battle frame (battle-end-poses.mjs).
          actor.layerDiagnostics=applyLayeredPose(actor,[],endPose);sample=endPose.sample;
          this.diagnostics.layerSelections[actorKey]={layers:[],endPose:endSelect.role,frame:endPose.sample.frame};
        }else if(ordinaryPrimary){
          const layerAge=layer=>(layer.frame-layer.startFrame)/(layer.fps*layer.speed);
          const idle=samplePose(actor,'idle',baseRole==='idle'?object.animationElapsedSeconds:(object.idleElapsedSeconds??0)),layers=[];
          let untrackedSourcePose=baseRole==='idle'?idle:null;
          if(object.locomotionRole==='walk'&&actor.clips.has('walk')){
            const walk=samplePose(actor,'walk',baseRole==='walk'?object.animationElapsedSeconds:(object.locomotionElapsedSeconds??0));
            layers.push({pose:walk,weight:object.locomotionWeight??1});if(baseRole==='walk')untrackedSourcePose=walk;
          }
          if(ordinaryPrimary.mainReferenceKnown){
            if(ordinaryPrimary.mainLayer?.weight>0)
              layers.push({pose:samplePose(actor,'attack',layerAge(ordinaryPrimary.mainLayer),ordinaryPrimary.mainLayer),weight:ordinaryPrimary.mainLayer.weight});
          }else if(baseRole!=='walk'&&baseRole!=='idle')
            layers.push({pose:samplePose(actor,object.animationRole,object.animationElapsedSeconds),weight:1});
          if(ordinaryPrimary.recoilLayer?.weight>0)
            layers.push({pose:samplePose(actor,'recoil',layerAge(ordinaryPrimary.recoilLayer),ordinaryPrimary.recoilLayer),weight:ordinaryPrimary.recoilLayer.weight});
          if(gadgetLayer)layers.push(gadgetLayer);
          actor.layerDiagnostics=applyLayeredPose(actor,layers,idle,true,untrackedSourcePose??idle);
          this.diagnostics.layerSelections[actorKey]={layers:layers.map(layer=>layer.pose.role),...(equivalentPrimary?{equivalentPrimarySource:true,nativeRecoilSideResolved:false}:{ordinaryPrimarySource:true}),
            nativePriorityWeights:true,nativeTransformBlendParity:false,
            mainReferenceKnown:ordinaryPrimary.mainReferenceKnown,
            weightBasis:equivalentPrimary?'Received source-reference clock with equivalent recoil16/24; native side and scheduled mode unresolved':'Received ordinary main/recoil source clocks; authored track priorities',
            samples:layers.map(layer=>({role:layer.pose.role,frame:layer.pose.sample.frame,weight:layer.weight}))};
        }else if(sourceRecoil&&actor.clips.has(sourceRecoil.role)||sourceSecondary&&actor.clips.has(sourceSecondary.role)||sourceMortisGadget&&actor.clips.has(sourceMortisGadget.role)){
          // Adding recoil must retain the sample of an already displayed idle/walk main.
          const idle=samplePose(actor,'idle',baseRole==='idle'?object.animationElapsedSeconds:(object.idleElapsedSeconds??0)),layers=[];
          let untrackedSourcePose=baseRole==='idle'?idle:null;
          if(object.locomotionRole==='walk'&&actor.clips.has('walk')){
            const walk=samplePose(actor,'walk',baseRole==='walk'?object.animationElapsedSeconds:(object.locomotionElapsedSeconds??0));
            layers.push({pose:walk,weight:object.locomotionWeight??1});
            if(baseRole==='walk')untrackedSourcePose=walk;
          }
          if(baseRole!=='walk'&&baseRole!=='idle')
            layers.push({pose:samplePose(actor,object.animationRole,object.animationElapsedSeconds),weight:1});
          if(sourceRecoil?.layer.weight>0)layers.push({pose:samplePose(actor,sourceRecoil.role,sourceRecoil.elapsedSeconds),weight:sourceRecoil.layer.weight});
          if(sourceSecondary?.layer.weight>0)layers.push({pose:samplePose(actor,sourceSecondary.role,sourceSecondary.elapsedSeconds),weight:sourceSecondary.layer.weight});
          if(sourceMortisGadget?.layer.weight>0)layers.push({pose:samplePose(actor,sourceMortisGadget.role,sourceMortisGadget.elapsedSeconds),weight:sourceMortisGadget.layer.weight});
          if(gadgetLayer)layers.push(gadgetLayer);
          actor.layerDiagnostics=applyLayeredPose(actor,layers,idle,true,untrackedSourcePose);
          this.diagnostics.layerSelections[actorKey]={layers:layers.map(layer=>layer.pose.role),...(sourceRecoil?{sourcePrimaryRecoil:true}:{}),...(sourceSecondary?{sourceSecondaryRecoil:true}:{}),...(sourceMortisGadget?{sourceMortisGadgetRecoil:true}:{}),untrackedSourceBaseRole:untrackedSourcePose?.role??null,
            nativePriorityWeights:true,nativeTransformBlendParity:false,
            weightBasis:sourceMortisGadget?'Received Mortis gadget source clock; authored track priorities':sourceSecondary?'Received primary/secondary source clocks; authored track priorities':'Received primary recoil source clock; authored track priorities',
            samples:layers.map(layer=>({role:layer.pose.role,frame:layer.pose.sample.frame,weight:layer.weight}))};
        }else if(tracker){
          const idle=samplePose(actor,'idleVariant0',object.idleElapsedSeconds??0);
          const layers=tracker.layers.map(layer=>({pose:samplePose(actor,layer.role,layer.elapsed),weight:layer.weight}));
          actor.layerDiagnostics=applyLayeredPose(actor,layers,idle,true);
          this.diagnostics.layerSelections[actorKey]={stage:tracker.stage,nativePriorityWeights:true,
            samples:layers.map(layer=>({role:layer.pose.role,frame:layer.pose.sample.frame,weight:layer.weight}))};
        }else if(actor.spec.skinId===29001640&&(object.noriRecoil||object.animationEvidence?.reason==='native-katana-kid-primary')
            ||actor.spec.skinId===29001155&&object.primaryVariantRecoil
            ||actor.spec.skinId===29000007&&(Object.hasOwn(object,'luchadorAttackLayer')||object.primaryVariantRecoil)){
          const idle=samplePose(actor,'idle',object.idleElapsedSeconds??0),layers=[];
          if(object.locomotionRole==='walk')layers.push({pose:samplePose(actor,'walk',object.locomotionElapsedSeconds??0),weight:object.locomotionWeight??1});
          const trackedAttack=Object.hasOwn(object,'luchadorAttackLayer');
          if(baseRole!=='walk'&&baseRole!=='idle'&&!(trackedAttack&&baseRole==='attack'))
            layers.push({pose:samplePose(actor,object.animationRole,object.animationElapsedSeconds),weight:1});
          if(trackedAttack){
            const main=primaryRecoilLayerAt(object.luchadorAttackLayer,extra);
            if(main?.weight>0){
              const pose=samplePose(actor,'attack',(main.frame-main.startFrame)/(main.fps*main.speed));
              layers.push({pose,weight:main.weight});
              if(baseRole==='attack')sample=pose.sample;
            }
          }
          for(const [id,previous]of Object.entries(object.noriRecoil??object.primaryVariantRecoil??{})){
            const layer=primaryRecoilLayerAt(previous,extra),role=primaryRecoilRole(actor.spec,id);
            if(layer?.weight>0&&actor.clips.has(role)){
              const elapsed=(layer.frame-layer.startFrame)/(layer.fps*layer.speed);
              layers.push({pose:samplePose(actor,role,elapsed),weight:layer.weight});
            }
          }
          if(gadgetLayer)layers.push(gadgetLayer);
          actor.layerDiagnostics=applyLayeredPose(actor,layers,idle,true);
          this.diagnostics.layerSelections[actorKey]={layers:layers.map(x=>x.pose.role),nativePriorityWeights:true,
            samples:layers.map(x=>({role:x.pose.role,frame:x.pose.sample.frame,weight:x.weight}))};
        }else if(object.frogWizardExit?.layer?.weight>0&&actor.clips.has('transformBack')){
          const {stage,layer}=object.frogWizardExit,elapsed=layer.frame/layer.fps;
          const idleRole='idleVariant'+stage,walkRole='walkVariant'+stage;
          const idle=samplePose(actor,idleRole,object.idleElapsedSeconds??0);
          const layers=[];
          if(object.locomotionRole==='walk')layers.push({pose:samplePose(actor,walkRole,object.locomotionElapsedSeconds??0),weight:object.locomotionWeight??1});
          if(object.animationRole!==walkRole&&object.animationRole!==idleRole)
            layers.push({pose:samplePose(actor,object.animationRole,object.animationElapsedSeconds),weight:1});
          const exit=samplePose(actor,'transformBack',elapsed);layers.push({pose:exit,weight:layer.weight});
          actor.layerDiagnostics=applyLayeredPose(actor,layers,idle,true);
          this.diagnostics.layerSelections[actorKey]={layers:layers.map(entry=>entry.pose.role),nativeId:3037,
            frame:exit.sample.frame,weight:layer.weight,stage,pendingStage:object.frogWizardExit.pending,nativePriorityWeights:true};
        }else if(object.animationEvidence?.skillSkinAnimation===true&&
            actor.clips.has(object.animationEvidence.skillLocomotion?.idleRole)&&
            actor.clips.has(object.animationEvidence.skillLocomotion?.walkRole)){
          const {idleRole,walkRole}=object.animationEvidence.skillLocomotion;
          const idle=samplePose(actor,idleRole,object.idleElapsedSeconds??0),layers=[];
          if(object.locomotionRole==='walk')layers.push({pose:samplePose(actor,walkRole,object.locomotionElapsedSeconds??0),weight:object.locomotionWeight??1});
          const main=samplePose(actor,object.animationRole,object.animationElapsedSeconds);
          sample=main.sample;layers.push({pose:main,weight:1});
          if(gadgetLayer)layers.push(gadgetLayer);
          // These models name their base poses by form. Keep their authored
          // lower-body priorities and omit parked nodes without animation tracks.
          actor.layerDiagnostics=applyLayeredPose(actor,layers,idle,true);
          this.diagnostics.layerSelections[actorKey]={layers:layers.map(layer=>layer.pose.role),
            mixedBones:actor.layerDiagnostics.mixedBones,nativePriorityWeights:true,nativeTransformBlendParity:false,
            weightBasis:object.locomotionWeightBasis,skillLocomotion:{idleRole,walkRole},
            samples:layers.map(layer=>({role:layer.pose.role,frame:layer.pose.sample.frame,weight:layer.weight}))};
        }else if((object.leaperMainClock&&actor.spec.skinId===29000738||object.commonSuperSourceClock?.sourceRole==='super'&&[29000184,29000595].includes(actor.spec.skinId))&&actor.clips.has('idle')){
          const idle=samplePose(actor,'idle',object.idleElapsedSeconds??0),layers=[];
          if(object.locomotionRole==='walk'&&actor.clips.has('walk'))layers.push({pose:samplePose(actor,'walk',object.locomotionElapsedSeconds??0),weight:object.locomotionWeight??1});
          const main=samplePose(actor,object.animationRole,object.animationElapsedSeconds);sample=main.sample;layers.push({pose:main,weight:1});
          if(gadgetLayer)layers.push(gadgetLayer);
          actor.layerDiagnostics=applyLayeredPose(actor,layers,idle,true);
          this.diagnostics.layerSelections[actorKey]={layers:layers.map(layer=>layer.pose.role),nativePriorityWeights:true,
            nativeTransformBlendParity:false,weightBasis:object.leaperMainClock?'Leaper authored track priorities; main weight reference':'Common super authored track priorities; source weight reference',
            samples:layers.map(layer=>({role:layer.pose.role,frame:layer.pose.sample.frame,weight:layer.weight}))};
        }else if(mortis){
          // Empty DeployAnim still fades the observed attack8 and advances its
          // source clock. The idle entry is a base pose, never a new layer5.
          const age=layer=>(layer.frame-layer.startFrame)/(layer.fps*layer.speed);
          const idle=samplePose(actor,'idle',age(mortis.idle),mortis.idle),layers=[];
          if(object.locomotionRole==='walk'&&actor.clips.has('walk'))
            layers.push({pose:samplePose(actor,'walk',object.locomotionElapsedSeconds??0),weight:object.locomotionWeight??1});
          const attack=mortis.attack.weight>0?samplePose(actor,'attack',age(mortis.attack),mortis.attack):null;
          if(attack)layers.push({pose:attack,weight:mortis.attack.weight});
          if(gadgetLayer)layers.push(gadgetLayer);
          actor.layerDiagnostics=applyLayeredPose(actor,layers,idle,Boolean(gadgetLayer));
          sample=object.animationRole==='attack'&&attack?attack.sample:idle.sample;
          this.diagnostics.layerSelections[actorKey]={layers:layers.map(layer=>layer.pose.role),mixedBones:actor.layerDiagnostics.mixedBones,
            nativePriorityWeights:true,nativeTransformBlendParity:false,weightBasis:'Mortis missing-main5 fade on observed reference history',
            requestedNativeMainId:mortis.nativeMainId,mainLayerAvailable:mortis.nativeMainId!==5,
            samples:layers.map(layer=>({role:layer.pose.role,frame:layer.pose.sample.frame,weight:layer.weight})),
            attackFrame:mortis.attack.frame,attackWeight:mortis.attack.weight};
        }else if(nativeState){
          const states=nativeState.sample.layers,idle=samplePose(actor,'idle',0,states.idle),layers=[];
          // samplePose copies each role's matrices immediately. Several roles
          // share one source scene (all four attack roles for Rico).
          for(const role of ['walk','attack','super','superOvercharged','recoil','pushback','superRecoil'])if(states[role]?.weight>0){const pose=samplePose(actor,role,0,states[role]);if(pose)layers.push({pose,weight:states[role].weight});}
          if(gadgetLayer)layers.push(gadgetLayer);
          actor.layerDiagnostics=applyLayeredPose(actor,layers,idle,Boolean(gadgetLayer));
          sample=layers.find(layer=>layer.pose.role===object.animationRole)?.pose.sample??idle.sample;
          this.diagnostics.layerSelections[actorKey]={layers:layers.map(layer=>layer.pose.role),mixedBones:actor.layerDiagnostics.mixedBones,
            nativePriorityWeights:true,nativeTransformBlendParity:false,weightBasis:'native-fade-and-four-velocity-samples; declared-reference-history',
            weights:Object.fromEntries(layers.map(layer=>[layer.pose.role,layer.weight]))};
        }else if(!gadgetLayer&&object.mainAttackFade&&actor.clips.has('idle')&&Object.keys(object.mainAttackFade.layers).every(role=>actor.clips.has(role))){
          // Generic attack main 8..15 with its FadingTimeMs fade in/out (battle-main-attack-fade.mjs).
          const attacks=sampleMainAttackFade(object.mainAttackFade,extra).filter(([role])=>actor.clips.has(role));
          const age=layer=>(layer.frame-layer.startFrame)/(layer.fps*layer.speed);
          const idle=samplePose(actor,'idle',baseRole==='idle'?object.animationElapsedSeconds:(object.idleElapsedSeconds??0)),layers=[];
          if(object.locomotionRole==='walk'&&actor.clips.has('walk'))
            layers.push({pose:samplePose(actor,'walk',baseRole==='walk'?object.animationElapsedSeconds:(object.locomotionElapsedSeconds??0)),weight:object.locomotionWeight??1});
          if(!['walk','idle'].includes(baseRole)&&object.animationRole!==object.mainAttackFade.mainRole&&!Object.hasOwn(object.mainAttackFade.layers,object.animationRole))
            layers.push({pose:samplePose(actor,object.animationRole,object.animationElapsedSeconds),weight:1});
          for(const [role,layer] of attacks){
            const pose=samplePose(actor,role,age(layer),layer);
            if(pose){layers.push({pose,weight:layer.weight});if(role===object.animationRole)sample=pose.sample;}
          }
          layers.push(...recoilLayers());
          actor.layerDiagnostics=applyLayeredPose(actor,layers,idle,true,baseRole==='idle'?idle:null);
          this.diagnostics.layerSelections[actorKey]={layers:layers.map(layer=>layer.pose.role),mainAttackFade:true,nativePriorityWeights:true,
            nativeTransformBlendParity:false,weightBasis:'attack main 8..15 FadingTimeMs fade (c0be24) on observed main history',
            samples:layers.map(layer=>({role:layer.pose.role,frame:layer.pose.sample.frame,weight:layer.weight}))};
        }else if (gadgetLayer || genericRecoil.length&&actor.clips.has('idle') || object.locomotionRole === 'walk' && !['walk', 'idle', 'pushback', 'deploy'].includes(baseRole) && actor.clips.has('walk')&&actor.clips.has('idle')) {
          const idle = samplePose(actor, 'idle', object.idleElapsedSeconds ?? 0), layers=[];
          const walk=object.locomotionRole==='walk'&&!['walk','idle','pushback','deploy'].includes(baseRole)?
            samplePose(actor,'walk',object.locomotionElapsedSeconds??0):null;
          if(walk)layers.push({pose:walk,weight:object.locomotionWeight??1});
          const main = samplePose(actor, object.animationRole, object.animationElapsedSeconds);
          sample=main.sample;
          layers.push({pose:main,weight:1});
          layers.push(...recoilLayers());
          if(gadgetLayer)layers.push(gadgetLayer);
          actor.layerDiagnostics = applyLayeredPose(actor,layers,idle,Boolean(gadgetLayer));
          this.diagnostics.layerSelections[actorKey] = {layers: layers.map(layer=>layer.pose.role), mixedBones: actor.layerDiagnostics.mixedBones,
            nativePriorityWeights: true, nativeTransformBlendParity: false, weightBasis: object.locomotionWeightBasis};
        } else {
          const native=this.nativeAnimation.sample(source,spec,{skinId:actor.spec.skinId,role:object.animationRole,elapsedSeconds:object.animationElapsedSeconds});
          if(native)sample=native;
          else{this.nativeAnimation.restore(source);if (source.action) {source.action.enabled = true; source.action.paused = false; source.mixer.setTime(Math.min(sample.seconds, source.clip.duration));}}
          copyPose(actor.root, source.root, actor); actor.layerDiagnostics = null;
          if(actor.megPilot)mirrorMegPilot(actor.megPilot,[],{role:object.animationRole,sample},samplePose,applyLayeredPose,copyPose);
        }
        this.diagnostics.animationSelections[actorKey] = {role: object.animationRole, csvName: spec.csvName, frame: sample.frame,
          nativeLayerClock:Boolean(nativeState||mortis||object.leaperMainClock),nativePackedSampling:Boolean(sample.nativeSampling),
          ...(gadgetState?{gadgetRecoil:{nativeId:gadget.nativeId,frame:gadgetState.frame,weight:gadgetState.weight,
            activationTick:gadget.activationTick,activationAngle:gadget.activationAngle,started:gadget.started}}:{})};
      } else {
        actor.root.traverse(node => {node.matrix.copy(actor.defaults.get(node)); node.matrixAutoUpdate = false; node.matrixWorldNeedsUpdate = true;}); actor.root.updateMatrixWorld(true);
        this.diagnostics.animationSelections[actorKey] = {role: null};
      }
      actor.group.position.set(point.x - this.map.width / 2, nativeCharacterWorldZ(object.position?.z ?? 0) / this.map.unitsPerTile, point.y - this.map.height / 2);
      // Native base-facing: move angle+90, then180-angle. Converted authored
      // models face local+Z (front/back GPU comparison); turn smoothing and
      // upper/lower-body twists remain separate.
      const modelAngle=clone?.state.modelAngle??orientation?.sample.model[0];
      const displayedHeading=modelAngle===undefined?object.headingRadians:Math.PI/2-modelAngle*Math.PI/180;
      actor.group.rotation.y = modelYawFromLogicRadians(displayedHeading, this.mapYDirection);
      const surgeVisibility=applySurgeStageVisibility(actor,object);
      if(surgeVisibility)(this.diagnostics.surgeStageVisibility??={})[actorKey]=surgeVisibility;
      const bodyState=nativePrimaryHeroBodyState(object,actor.spec);
      const modelScale=clone?animatedCharacterGeometryScale(clone.state.modelScaleField1f0,clone.state.spawnFactor29c,object.position?.z??0)
        *this.modelScale/this.map.unitsPerTile:this.actorScale(actor.spec);
      actor.group.scale.setScalar(modelScale);actor.group.visible=bodyState.hidePrimaryBody!==true;
      if(frame.preview!==true&&actor.group.visible&&object.health>0&&(object.renderState?.characterType===0||clone)){
        const shadow=this.floorUI.shadowState(object,this.cameraFlip);
        if(shadow.available)this.playerShadows.submit(object.objectId,{variant:'ally',children:['player_shadow'],nativeWorldMatrix:shadow.nativeWorldMatrix,
          map:this.map,direction:this.mapYDirection,stateEvidence:shadow.stateEvidence});
        else this.playerShadows.diagnostics.skipped[object.objectId]=shadow;
      }
      // 897c34: local weapon scale, descendant world-pose construction, then world-axis orientation.
      if(!clone&&object.characterWeaponScale)applyWeaponBoneScales(actor,weaponBoneScales(object.characterWeaponScale,frame.presentationTimeMs??frame.timeMs));
      const boneOrientation=orientation??(clone?this.characterOrientation.liveCloneState(actor,clone.state.heroAngles):null);
      this.characterOrientation.apply(actor,object,boneOrientation,{map:this.map,direction:this.mapYDirection,pendingPose:Boolean(source&&sample)});
      if(actor.megPilot && actor.group.visible && actor.megPilot.pose){
        const pilot=actor.megPilot, angles=megPilotAngles(orientation?.sample?.model,this.mapYDirection);
        if(angles){
          pilot.group.rotation.y=angles.localYRadians;
          pilot.group.visible=true;
          pilot.group.updateWorldMatrix(true,true);
          const request={aliases:['HeadBone','head_s','head_hc','head_s_hc'],angleDegrees:angles.head};
          const aim=applyNpcAim(pilot,referencePostRoot(pilot.group,this.map,this.mapYDirection),[request],{angleDegrees:angles.head});
          pilot.pose={...pilot.pose,yawDegrees:angles.yaw,headDegrees:angles.head,matchedHeadBones:aim.matchedBones};
        }
      }
      const moth=actor.stackerMoth;
      if(moth){
        // c07638 0xc09718 shows it at moths >= SuperPowerThreshold3; c0ca84 copies position and scale
        // (moth.group is a child of actor.group) and turns the yaw toward the hero at 5 per second.
        const received=object.renderState?.stackerMoths;
        if(Number.isInteger(received))moth.moths=received;
        const timeMs=frame.presentationTimeMs??frame.timeMs;
        const shown=!clone&&actor.group.visible&&object.health>0&&stackerMothShown(moth.moths);
        if(shown){
          const delta=moth.shown&&Number.isFinite(moth.timeMs)?(timeMs-moth.timeMs)/1000:null;
          moth.yaw=stackerMothYawStep(moth.shown?moth.yaw:null,actor.group.rotation.y,delta);
          moth.group.rotation.y=moth.yaw-actor.group.rotation.y;
          const pose=samplePose(moth,'idle',(timeMs??0)/1000);
          if(pose)copyPose(moth.root,moth.clips.get('idle').root,moth);
          moth.group.visible=Boolean(pose);
        }
        moth.shown=moth.group.visible;moth.timeMs=timeMs;
      }
      this.diagnostics.renderedObjects.push({objectId:object.objectId,kind:object.kind,resourceId:object.resourceId,position:point,
        representation:clone?'source-shadow-clone-model':'source-model',health:healthOf(object),visible:actor.group.visible,nativeDeathBody:bodyState,
        ...(clone?{actorKey,displaySkin:actor.spec.skinId,enemy:object.shadowClone.enemy,modelScale}:{}),
        ...(actor.megPilot?.group.visible?{attachedPilot:{resourceId:16000209,skinId:29000405,...actor.megPilot.pose}}:{}),
        ...(moth?{stackerMoth:{resourceId:16000461,skinId:29001849,moths:moth.moths??null,visible:moth.group.visible,
          yawLagDegrees:moth.group.visible?Math.atan2(Math.sin(moth.group.rotation.y),Math.cos(moth.group.rotation.y))*180/Math.PI:null}}:{})});
      actor.ring.position.set(actor.group.position.x,.012,actor.group.position.z);actor.ring.visible=!clone&&(frame?.preview===true||this.referenceFootIndicators);
      actor.healthBar.visible=false;
      const rawHudFoot={x:actor.group.position.x,y:(object.position?.z??0)/this.map.unitsPerTile,z:actor.group.position.z};
      this.healthUI.submit(object,{position:rawHudFoot,worldHeight:1.65*this.modelScale,rosterRow:clone?undefined:actor.row,kind:clone?'npc':'player',visible:bodyState.healthUiVisible??actor.group.visible});
      // The body shakes under a hit (view offset times 5 logic units); its badge and shadow stay put.
      const hitOffset=addViewOffsets(hitBodyOffset(object.characterHitPulse,frame.presentationTimeMs??frame.timeMs),
        recoilKickOffset(object.characterRecoilKick,frame.presentationTimeMs??frame.timeMs));
      if(hitOffset){
        actor.group.position.x+=hitOffset[0]*5/this.map.unitsPerTile;
        actor.group.position.z+=hitOffset[1]*5/this.map.unitsPerTile*(this.mapYDirection==='row-down'?1:-1);
      }
      this.materials.setPresentationOffset(actor.root, [actor.group.position.x, actor.group.position.y, actor.group.position.z]);
      this.materials.setHitFeedback(actor,object.characterHitPulse,frame.presentationTimeMs??frame.timeMs);
      this.materials.setStatusColor(actor,statusColorAdd(object));
      this.materials.setAnimationTime(actor.root, (frame.presentationTimeMs ?? frame.timeMs ?? 0) / 1000);
      if(actor.megPilot?.group.visible){
        const pilot=actor.megPilot;
        this.materials.setPresentationOffset(pilot.root,actor.group.position.toArray());
        this.materials.setHitFeedback(pilot,object.characterHitPulse,frame.presentationTimeMs??frame.timeMs);
        this.materials.setStatusColor(pilot,statusColorAdd(object));
        this.materials.setAnimationTime(pilot.root,(frame.presentationTimeMs??frame.timeMs??0)/1000);
      }
      if(moth?.group.visible){
        this.materials.setPresentationOffset(moth.root,actor.group.position.toArray());
        this.materials.setAnimationTime(moth.root,(frame.presentationTimeMs??frame.timeMs??0)/1000);
      }
    }
    this.live?.projectilePlans?.mender?.setFrame(frame);
    this.live?.areaPlans?.setFrame?.(frame);
    this.updateCamera();this.healthUI.camera=this.camera;
  }
  setRenderPixelRatio(ratio) {
    this.renderer.setPixelRatio(ratio); this.quality = {...this.quality, pixelRatio: ratio};
    if (this.viewportSize) this.resize(...this.viewportSize);
  }
  resize(width, height) {
    width = Math.max(1, width); height = Math.max(1, height); this.renderer.setSize(width, height, false);
    this.viewportAspect = width / height; this.viewportSize = [width, height]; this.updateCamera();this.healthUI.resize(width,height);
  }
  renderTerrainForView(flip) {
    this.terrain?.setEnvironmentFlip?.(flip);
    this.nativeShadows.renderTerrain(this.terrain,{map:this.map,direction:this.mapYDirection,frame:this.frame,environmentFlip:flip,
      generatedItems:combineItemShadows(this.conductorSigns?.generatedShadows,this.initialItemModels?.generatedShadows)});
  }
  render() {
    this.renderTerrainForView(this.cameraFlip);
    const actors=[...this.actors.values()].filter(actor=>actor.group.visible).map(actor=>({id:actor.row.shadowCloneActorKey??actor.row.heroFormActorKey??'player-'+actor.row.playerIndex,
      root:actor.megPilot||actor.stackerMoth?.group.visible?actor.group:actor.root,group:actor.group,sourceObject:this.frame?.objects?.find(o=>o.kind==='character'&&o.playerIndex===actor.row.playerIndex
        &&o.resourceId===actor.row.brawlerId&&o.shadowClone?.actorKey===actor.row.shadowCloneActorKey)}));
    for(const [id,npc]of this.npcs.entities)if(npc.group.visible)actors.push({id,root:npc.root,group:npc.group,sourceObject:this.frame?.objects?.find(o=>o.objectId===id)});
    for(const [id,marker]of this.objectMarkers)if(marker.model&&marker.root.visible){
      const sourceObject=this.frame?.objects?.find(o=>o.objectId===id&&o.kind==='ball');
      if(sourceObject)actors.push({id:'ball-'+id,root:marker.root,group:marker.root,sourceObject});
    }
    if (this.terrain?.group.visible && this.frame?.preview!==true) actors.push(...(this.terrain.bushFade?.impostorRows() ?? []));
    this.healthUI.bindWorldPacket(this.scene);this.healthUI.endFrame();
    renderBountyStars(this);
    this.gemCarriers?.draw();
    renderCharacterPower(this);
    this.nativeSurfaces.render(this.scene,this.camera,actors,{map:this.map,direction:this.mapYDirection,frame:this.frame});
  }
  captureMinimap(options) {
    if(this.disposed)throw Error('Battle renderer is disposed');
    this.minimap??=new BattleMinimapScene(this);this.diagnostics.minimap=this.minimap.diagnostics;
    return this.minimap.capture(options);
  }
  dispose() {
    this.disposed = true;
    this.conductorSigns?.dispose();
    this.springboards?.dispose();
    this.initialItemModels?.dispose();
    this.live?.dispose();
    this.minimap?.dispose();
    this.terrain?.dispose();
    this.projectiles?.dispose();
    this.areaEffects?.dispose();
    this.healingEffects?.dispose();
    this.hyperchargeEffects?.dispose();
    this.attackUpEffects?.dispose();
    this.compiledEffects?.dispose();
    this.npcs.dispose();
    this.gemCarriers?.dispose();
    this.characterOrientation.dispose();
    this.healthUI.dispose();
    this.floorUI.dispose();
    this.playerShadows.dispose();
    this.nativeSurfaces.dispose();
    this.nativeShadows.dispose();
    this.sprays?.dispose();
    this.sprayEffects?.dispose();
    this.nativeAnimation.dispose();
    for (const source of this.sources) {source.mixer.stopAllAction(); source.mixer.uncacheRoot(source.root);}
    const geometries = new Set(), materials = new Set(), textures = new Set(this.ownedTextures), skeletons = new Set();
    this.scene.traverse(node => {if (node.geometry) geometries.add(node.geometry); if (node.skeleton) skeletons.add(node.skeleton); for (const m of materialsOf(node)) {materials.add(m); if (m.map) textures.add(m.map); for (const u of Object.values(m.uniforms ?? {})) if (u.value?.isTexture) textures.add(u.value);}});
    for (const value of [...geometries, ...materials, ...textures, ...skeletons]) value.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss();
  }
}
