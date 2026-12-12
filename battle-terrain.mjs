import * as THREE from '/assets/vendor/three/build/three.module.js';
import {GLTFLoader} from '/assets/vendor/three/examples/jsm/loaders/GLTFLoader.js';
import {clone as cloneSkeleton} from '/assets/vendor/three/examples/jsm/utils/SkeletonUtils.js';
import {BattleMaterials} from './battle-materials.mjs';
import {applyNativeMainDepthRange} from './battle-native-depth-ranges.mjs';
import {backgroundNodeRules} from './terrain-background-node-rules.mjs';
import {BattleOrbSpawners} from './battle-orb-spawners.mjs';
import {BattleBushFade} from './battle-bush-fade.mjs';
import {ArenaConnectorHistory,ArenaConnectorModels} from './battle-arena-connectors.mjs';
import {BattleDamageTiles,indestructibleDecorationPose as loopingTilePose} from './battle-damage-tiles.mjs';
import {BattleMechaVanRails} from './battle-mechavan-rails.mjs';
import {BattleTerrainStencil} from './battle-terrain-stencil.mjs';

const backgroundKinds = new Set(['ground', 'environment', 'maskedEnvironment']);
const HIDDEN_INSTANCE = new THREE.Matrix4().makeScale(0, 0, 0);

// 842f24..842f78 and 8433e4..843430 choose the meshes ending in this
// suffix and move the tile to Scene 0. The compact GLB retains mesh data
// even when a different intact variant is the only active scene root.
async function destroyedTileModel(parser) {
  const nodes=parser.json.nodes??[], meshes=parser.json.meshes??[], parents=new Map();
  for(let i=0;i<nodes.length;i++)for(const child of nodes[i].children??[])parents.set(child,i);
  const selected=nodes.flatMap((node,i)=>Number.isInteger(node.mesh)&&
    [node.name,meshes[node.mesh]?.name].some(name=>name?.endsWith('_destroyed'))?[i]:[]);
  if(!selected.length)return null;
  const group=new THREE.Group();
  const transform=i=>{
    const node=nodes[i];
    return node.matrix?new THREE.Matrix4().fromArray(node.matrix):new THREE.Matrix4().compose(
      new THREE.Vector3().fromArray(node.translation??[0,0,0]),
      new THREE.Quaternion().fromArray(node.rotation??[0,0,0,1]),
      new THREE.Vector3().fromArray(node.scale??[1,1,1]));
  };
  for(const index of selected){
    const source=await parser.getDependency('node',index);
    const node=cloneSkeleton(source),parentMatrix=new THREE.Matrix4();
    let parent=parents.get(index);
    while(parent!==undefined){parentMatrix.premultiply(transform(parent));parent=parents.get(parent);}
    node.applyMatrix4(parentMatrix);
    // Each matching source node contributes its own mesh primitives. Explicit
    // child nodes are evaluated independently above (including nested variants).
    const children=nodes[index].children??[];
    if(children.length){
      const original=[...source.children], copied=[...node.children];
      original.forEach((child,i)=>{if(children.includes(parser.associations.get(child)?.nodes))node.remove(copied[i]);});
    }
    group.add(node);
  }
  return group;
}

function hiddenBackgroundNodes(manifest, definition, gameMode) {
  if (!Number.isInteger(gameMode) || gameMode < 0) return new Set();
  let rules = definition.backgroundModeNodeRules;
  if (!rules) {
    // Older portable archives still contain the original GroundModel resource names.
    const groundModels = definition.instances.filter(p => p.kind === 'ground')
      .map(p => manifest.resources[p.resourceKey]?.geo?.source ?? p.resourceKey.split('#')[0]);
    for (const p of definition.omitted ?? []) if (p.kind === 'ground' && p.sourceModel) groundModels.push(p.sourceModel);
    rules = backgroundNodeRules.filter(rule => groundModels.some(name => name.includes(rule.groundModelContains)));
  }
  return new Set(rules.filter(rule => rule.onlyVariation !== undefined
    ? gameMode === rule.onlyVariation : gameMode !== rule.exceptVariation).flatMap(rule => rule.nodes));
}

async function loopingTileTexture(resource, name, size, frames, columns) {
  if (!resource) return null;
  const ref = `sc/effects.sc#${size},${size},${name}`;
  const textures = new Set();
  for (const mesh of resource.meshes) {
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const texture = material.uniforms?.diffuseTex?.value;
      if (material.userData.gameVariables?.textures?.diffuseTex === ref && texture?.isTexture) textures.add(texture);
    }
  }
  if (!textures.size) return null;
  const atlas = new Image();
  atlas.src = new URL('./fx-library/70.820.1/terrain-textures/'+name+'.png', import.meta.url).href;
  await atlas.decode();
  if (atlas.naturalWidth !== size*columns || atlas.naturalHeight !== size*Math.ceil(frames/columns)) throw Error('Unexpected tile texture atlas: '+name);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw Error('Tile texture canvas unavailable');
  context.globalCompositeOperation = 'copy';
  let previous = -1;
  return timeMs => {
    if (!Number.isFinite(timeMs)) return;
    // The source clip loops at 15 fps. The replay clock gives it a stable phase when seeking.
    const frame = Math.floor(Math.max(0, timeMs) * 15 / 1000) % frames;
    if (frame === previous) return;
    context.drawImage(atlas, (frame%columns)*size, Math.floor(frame/columns)*size, size, size, 0, 0, size, size);
    for (const texture of textures) {texture.image = canvas; texture.needsUpdate = true;}
    previous = frame;
  };
}

const SPAWN_KINDS = new Set(['SpawnPoint1', 'SpawnPoint2', 'ReSpawnPoint1', 'ReSpawnPoint2']);
const NEIGHBOUR_SELECTED_KINDS = new Set(['Fence', 'IndestructibleFence', 'Water', 'RopeFence', 'PayloadTrack', 'ArenaConnector']);

export class BattleTerrain {
  constructor(scene, {manifest, assetBase = '/terrain/', instancing = true, stencilBuffer = false} = {}) {
    this.scene = scene; this.manifest = manifest; this.assetBase = assetBase;
    const manager = new THREE.LoadingManager();
    // The terrain exporter names its baked SC textures rtt-*.png. Their native
    // materials select premultiplied alpha at upload, which ImageBitmap ignores.
    manager.addHandler(/^rtt-[\w.-]+\.png$/i, new THREE.TextureLoader(manager));
    this.loader = new GLTFLoader(manager);
    const coordinates = manifest?.coordinateSystem;
    if (coordinates?.upAxis !== 'Z' || coordinates.space !== 'native-world' || coordinates.unitsPerTile !== 300) throw Error('Verified native-world Z-up terrain required');
    this.materials = new BattleMaterials(assetBase, {yUpClipPlane: true}); this.resources = new Map();
    this.arenaConnectorHistory=new ArenaConnectorHistory();
    this.waterStencil=new BattleTerrainStencil({assetVersion:manifest.assetVersion,stencilBuffer});
    this.group = new THREE.Group(); this.group.name = 'native-terrain-display'; this.group.visible = false; scene.add(this.group);
    this.instances = []; this.batches = []; this.instancing = instancing; this.generation = 0; this.disposed = false;
    this.diagnostics = {status: 'unprepared', instances: 0, resources: 0, currentMapId: null, depthRangeParity: false,
      originalVariantRngRecovered: false, materials: this.materials.diagnostics, waterStencil:this.waterStencil.diagnostics};
  }
  async resource(key, tile = false) {
    const cacheKey=(tile?'tile:':'scene:')+key;
    if (!this.resources.has(cacheKey)) this.resources.set(cacheKey, (async () => {
      const spec = this.manifest.resources[key]; if (!spec?.geo?.file || spec.geo.file.includes('/')) throw Error(`Missing flat terrain resource: ${key}`);
      const gltf = await this.loader.loadAsync(this.assetBase + spec.geo.file);
      const destroyed=tile?await destroyedTileModel(gltf.parser):null;
      await this.materials.apply(gltf.scene);
      if(destroyed)await this.materials.apply(destroyed);
      const selected = new Set(spec.selectedNodes ?? []); let visibleMeshes = 0;
      const sourceNodes = gltf.parser.json.nodes ?? [];
      for (const name of selected) if (!sourceNodes.some(node => node.name === name)) throw Error(`Missing exact source node ${name}: ${key}`);
      // GLTFLoader sanitizes spaces and punctuation in Object3D.name. Resolve
      // selections through the loader's source-node association, not that alias.
      gltf.scene.traverse(node => {
        const index = gltf.parser.associations.get(node)?.nodes;
        if (Number.isInteger(index)) node.userData.sourceNodeName = sourceNodes[index]?.name;
        if (!node.isMesh) return;
        // A multi-primitive glTF node becomes a Group with one Three mesh per primitive.
        // Stop at the closest source node so an independently named child keeps its own mesh.
        for (let owner = node; owner; owner = owner.parent) {
          const source = sourceNodes[gltf.parser.associations.get(owner)?.nodes];
          if (!source) continue;
          if (Number.isInteger(source.mesh)) node.userData.terrainMeshNodeName = source.name;
          break;
        }
      });
      gltf.scene.traverse(node => {
        if (!node.isMesh) return;
        let allowed = selected.size === 0;
        for (let parent = node; parent && !allowed; parent = parent.parent) allowed = selected.has(parent.userData.sourceNodeName);
        if(tile&&[node.userData.terrainMeshNodeName,node.userData.sourceNodeName].some(name=>name?.endsWith('_destroyed')))allowed=false;
        if (!allowed) node.layers.disable(0); else visibleMeshes++;
      });
      if (!visibleMeshes) throw Error(`Exact selected terrain nodes contain no meshes: ${key}`);
      gltf.scene.updateMatrixWorld(true);
      const meshes = []; gltf.scene.traverse(node => {if (node.isMesh && node.layers.isEnabled(0)) meshes.push(node);});
      const staticOpaque = gltf.animations.length === 0 && meshes.every(node => !node.isSkinnedMesh && !node.morphTargetInfluences?.length
        && (Array.isArray(node.material) ? node.material : [node.material]).every(material => !material.transparent && material.depthWrite && material.depthTest
          && material.userData.gameShader === 'uber' && !material.userData.gameConstants?.includes('SCREEN_COLORIZE')
          && !Object.values(material.userData.gameVariables?.textures ?? {}).some(ref => /\.sc(?:#|$)/.test(ref))));
      this.diagnostics.resources++; return {root: gltf.scene, spec, visibleMeshes, meshes, staticOpaque, destroyed, tileClip: gltf.animations[0]};
    })());
    return this.resources.get(cacheKey);
  }
  observeArenaConnectorFrames(frames,reset=false) {
    if (reset) this.arenaConnectorHistory=new ArenaConnectorHistory();
    for (const frame of frames) this.arenaConnectorHistory.observe(frame);
  }
  async prepareMap(map, gameMode) {
    if (this.map?.id === map.id && this.gameMode === gameMode && this.diagnostics.status === 'ready') return true;
    const generation = ++this.generation, definition = this.manifest.maps?.[String(map.id)];
    this.group.visible = false; this.diagnostics.status = 'loading';
    this.orbSpawners?.dispose(); this.orbSpawners = null;
    if (!definition) {this.diagnostics.status = 'not-in-bank'; return false;}
    if (definition.width !== map.width || definition.height !== map.height) throw Error('Terrain bank/map dimensions differ');
    const hiddenNodes = hiddenBackgroundNodes(this.manifest, definition, gameMode);
    await this.materials.load();
    // Spawn pads (SpawnPoint1/2, ReSpawnPoint1/2): the map's '1'/'6' cells hold the blue model and '2'/'7'
    // the red one. Native maps are mirrored for the second team (DisableMapMirroring), so the viewer's own
    // spawn cells always carry the blue model; with the flipped camera the other colour is shown instead.
    const spawnAlternate = new Map();
    for (const instance of definition.instances) {
      if (!SPAWN_KINDS.has(instance.kind)) continue;
      const other = instance.resourceKey.replace(/_(blue|red)\.glb#/, (_, colour) => (colour === 'blue' ? '_red' : '_blue') + '.glb#');
      if (other !== instance.resourceKey && this.manifest.resources?.[other]) spawnAlternate.set(instance, other);
    }
    const used = [...new Set([...definition.instances.map(instance => instance.resourceKey), ...spawnAlternate.values()])];
    const tiles=new Set(definition.instances.filter(row=>Number.isInteger(row.tileIndex)&&row.visibleWhen==='notCurrentOpen').map(row=>row.resourceKey));
    const resources = new Map(await Promise.all(used.map(async key => [key, await this.resource(key,tiles.has(key))])));
    const fast = this.manifest.assetVersion === '70.820.1' ? resources.get('sc3d/speedup_tile_geo.glb#all') : null;
    let updateFastTile = null, textureError = null;
    if (fast) {
      try {updateFastTile = await loopingTileTexture(fast,'tex_tile_speed_up',64,15,15);} catch (error) {textureError = error.message;}
    }
    const slow = this.manifest.assetVersion === '70.820.1' ? resources.get('sc3d/slowdown_tile_geo.glb#all') : null;
    let updateSlowTile = null, slowTextureError = null;
    if (slow) {
      try {updateSlowTile = await loopingTileTexture(slow,'tex_tile_speed_down',64,30,6);} catch (error) {slowTextureError = error.message;}
    }
    let updateBouncerTile = null, bouncerTextureError = null;
    const hockeyBumper = 'sc3d/airhockey_themed_bb_geo.glb#all';
    if (this.manifest.assetVersion === '70.820.1' && definition.instances.some(i=>i.kind==='Bouncer' && i.resourceKey===hockeyBumper)) {
      try {updateBouncerTile = await loopingTileTexture(resources.get(hockeyBumper),'tex_teleport_1',128,25,5);}
      catch (error) {bouncerTextureError = error.message;}
    }
    const connectorResource=resources.get('sc3d/moba_connector_geo.glb#all');
    const arenaConnectors=connectorResource&&definition.instances.some(row=>row.arenaConnector)?new ArenaConnectorModels():null;
    if (arenaConnectors) await arenaConnectors.prepare(connectorResource);
    const damageTiles = definition.instances.some(instance => instance.damageTile) ? new BattleDamageTiles() : null;
    if (damageTiles) await damageTiles.prepareFog(resources);
    const mechaVanRails = definition.instances.some(row => row.mechaVanRail) ? new BattleMechaVanRails() : null;
    if (mechaVanRails) {
      try {await mechaVanRails.prepareTextures(resources);}
      catch (error) {mechaVanRails.textureError = error.message;}
    }
    if (this.disposed || generation !== this.generation) {damageTiles?.dispose(); return false;}
    this.damageTiles?.dispose(); this.damageTiles = damageTiles;
    this.arenaConnectors=arenaConnectors;this.diagnostics.arenaConnectors=arenaConnectors?.diagnostics??null;
    this.mechaVanRails = mechaVanRails;
    this.diagnostics.mechaVanRailTextureError = mechaVanRails?.textureError ?? null;
    this.decorationPoses = [];
    this.waterStencil.prepare(resources);
    this.diagnostics.damageTiles = damageTiles?.diagnostics ?? null;
    this.updateFastTile = updateFastTile;
    this.updateSlowTile = updateSlowTile;
    this.diagnostics.slowTileTexture = updateSlowTile ? 'source SC 15 fps, replay clock' : slowTextureError;
    this.updateBouncerTile = updateBouncerTile;
    this.diagnostics.bouncerTexture = updateBouncerTile ? 'source SC 15 fps, replay clock' : bouncerTextureError;
    this.diagnostics.fastTileTexture = updateFastTile ? 'source SC 15 fps, replay clock' : textureError;
    this.bushFade?.dispose(); this.bushFade = null;
    for (const mesh of this.batches) mesh.dispose();
    this.group.clear(); this.instances = []; this.batches = []; this.spawnPads = []; this.map = map; this.gameMode = gameMode;
    const nativeRoot = new THREE.Group(); nativeRoot.name = 'native-world-z-up'; nativeRoot.rotation.x = -Math.PI / 2;
    nativeRoot.scale.setScalar(1 / 300); nativeRoot.position.set(-map.width / 2, 0, -map.height / 2); this.group.add(nativeRoot);
    // Fixed after placement; with the static terrain subtree (battle-scene-matrix.mjs) the
    // frozen scenery below is not recomputed on every frame.
    nativeRoot.updateMatrix(); nativeRoot.matrixAutoUpdate = false; this.group.userData.staticMatrixSubtree = true;
    this.orbSpawners = new BattleOrbSpawners(nativeRoot, this.manifest.assetVersion, definition, this.manifest.coordinateSystem.referenceEnvironmentFlip);
    this.diagnostics.orbSpawner = this.orbSpawners.diagnostics;
    if (gameMode === 0) void this.orbSpawners.prepare();
    // Background scenery (kind 'environment') belongs to the screen, not to a team side: when the
    // camera views from the other side it is turned with the camera about the map centre, so the
    // far-side props stay behind the arena instead of covering it.
    const environmentRoot = new THREE.Group(); environmentRoot.name = 'native-environment'; environmentRoot.matrixAutoUpdate = false; nativeRoot.add(environmentRoot);
    this.environmentRoot = environmentRoot; this.environmentCenter = [map.width * 150, -map.height * 150]; this.environmentFlipped = false;
    const candidates = new Map(); let batchedPlacements = 0, hiddenBackgroundMeshes = 0;
    // 0x841c54: every ground-model mesh named score_blue_* / score_red_* is shown only when it
    // names the current team score; the model starts at 0-0 (0x8412f4).
    const scoreDigits = []; this.scoreDigits = scoreDigits; this.scoreboard = {blue: 0, red: 0};
    const ordinaryModel = (record, resource) => {
      const model = cloneSkeleton(resource.root); record.root.add(model);
      const background = backgroundKinds.has(record.spec.kind);
      model.traverse(node => {
        if (!node.isMesh) return;
        if (background && hiddenNodes.has(node.userData.terrainMeshNodeName)) {
          node.layers.disableAll(); hiddenBackgroundMeshes++;
        }
        const digit = background ? /^score_(blue|red)_(\d+)$/.exec(node.userData.terrainMeshNodeName ?? '') : null;
        if (digit) {scoreDigits.push({team: digit[1], value: Number(digit[2]), node}); node.visible = digit[2] === '0';}
        const layer=this.waterStencil.bind(node,record.spec.layer);
        node.renderOrder = layer; node.userData.terrainLayer = layer;applyNativeMainDepthRange(node,layer);
      });
      if (record.spec.damageTile) this.damageTiles.add(record.spec, model, resource.tileClip);
      if (record.spec.arenaConnector) this.arenaConnectors.add(record.spec,model);
      if (record.spec.mechaVanRail) this.mechaVanRails.add(record.spec.mechaVanRail,model);
      let posed = false;
      if (record.spec.kind === 'IndestructibleDeco3' || record.spec.kind === 'Bouncer' || record.spec.kind === 'WallyWall') {
        const pose=loopingTilePose(model,resource.tileClip,resource.spec.geo.animation);
        if (pose) {pose(0); this.decorationPoses.push(pose); posed = true;}
      }
      // Performance: scenery nobody animates keeps its local matrices. three.js otherwise
      // recomposes and multiplies every terrain node on each frame (about 1,500 nodes on a
      // 21x33 map); a parent change still pushes a forced world update down.
      if (!posed && !resource.tileClip && !record.spec.damageTile && !record.spec.arenaConnector && !record.spec.mechaVanRail) {
        model.traverse(node => {if (!node.isBone && !node.isSkinnedMesh) {node.updateMatrix(); node.matrixAutoUpdate = false;}});
      }
      this.materials.setPresentationOffset(model, [-map.width / 2, 0, -map.height / 2]);
    };
    for (const instance of definition.instances) {
      const {x, y, z} = instance.position ?? {};
      if (![x, y, z, instance.rotationDegrees, instance.scale].every(Number.isFinite) || instance.scale <= 0) throw Error(`Invalid terrain transform: ${instance.id}`);
      const resource = resources.get(instance.resourceKey), placement = new THREE.Group(); placement.name = instance.id;
      placement.position.set(x, y, z); placement.rotation.z = THREE.MathUtils.degToRad(instance.rotationDegrees); placement.scale.setScalar(instance.scale);
      placement.updateMatrix(); placement.matrixAutoUpdate = false; (instance.kind === 'environment' ? environmentRoot : nativeRoot).add(placement);
      const record = {spec: instance, root: placement, batchRefs: [], destroyedTemplate:resource.destroyed}; this.instances.push(record);
      if (this.instancing && Number.isInteger(instance.tileIndex) && !instance.arenaConnector && resource.staticOpaque && !instance.mechaVanRail) {
        const key = `${instance.resourceKey}|${instance.layer}|${Math.floor(x / 2400)},${Math.floor(-y / 2400)}`;
        if (!candidates.has(key)) candidates.set(key, {resource, records: []}); candidates.get(key).records.push(record);
      } else ordinaryModel(record, resource);
      const alternate = spawnAlternate.get(instance);
      if (alternate && record.root.children.length === 1) {
        ordinaryModel(record, resources.get(alternate));
        const [own, other] = record.root.children;
        other.visible = false;
        this.spawnPads.push({own, other});
      }
      // The battle tile view (83d618) has no branch for the spawn tiles' CustomSCW models; in battle the pads are
      // the 'spawnpoint' effect (battle-character-looped-fx.mjs, libg 0xc2e904). Keep the models loaded but hidden.
      if (SPAWN_KINDS.has(instance.kind)) placement.visible = false;
    }
    for (const [key, {resource, records}] of candidates) {
      if (records.length < 2) {ordinaryModel(records[0], resource); continue;}
      batchedPlacements += records.length;
      for (const source of resource.meshes) {
        const mesh = new THREE.InstancedMesh(source.geometry, source.material, records.length); mesh.name = `static-terrain:${key}:${source.name}`;
        const layer=this.waterStencil.bind(mesh,records[0].spec.layer);
        mesh.renderOrder = layer; mesh.userData.terrainLayer = layer; mesh.userData.terrainBatch = true;
        applyNativeMainDepthRange(mesh,layer);
        records.forEach((record, index) => {
          const matrix = new THREE.Matrix4().multiplyMatrices(record.root.matrix, source.matrixWorld);
          mesh.setMatrixAt(index, matrix); record.batchRefs.push({mesh, index, matrix, local: source.matrixWorld.clone()});
        });
        mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); nativeRoot.add(mesh); this.batches.push(mesh);
        this.materials.setPresentationOffset(mesh, [-map.width / 2, 0, -map.height / 2]);
      }
    }
    this.diagnostics.modeHiddenGround = {gameMode, nodes: [...hiddenNodes], meshes: hiddenBackgroundMeshes};
    this.diagnostics.instancing = {enabled: this.instancing, chunkTiles: 8, batchedPlacements, batchMeshes: this.batches.length,
      excluded: 'backgrounds, animated/skinned/morph models, SC textures, transparency, non-uber shaders, screen colorize, disabled depth'};
    this.bushFade = new BattleBushFade({map, assetVersion: this.manifest.assetVersion ?? null, records: this.instances, offset: [-map.width / 2, 0, -map.height / 2], materials: this.materials});
    this.diagnostics.bushFade = this.bushFade.diagnostics;
    this.diagnostics.destroyed={source:'8432d4 _destroyed -> Scene 0',templates:[...resources.values()].filter(row=>row.destroyed).length,visible:0};
    this.openTiles = null; this.diagnostics.status = 'ready'; this.diagnostics.currentMapId = map.id; this.diagnostics.instances = this.instances.length;
    this.group.updateMatrixWorld(true); return true;
  }
  setBallScoreboard(board) {
    if (!this.scoreDigits?.length || !board || (board.blue === this.scoreboard?.blue && board.red === this.scoreboard?.red)) return;
    this.scoreboard = {blue: board.blue, red: board.red};
    for (const digit of this.scoreDigits) digit.node.visible = digit.value === board[digit.team];
    this.diagnostics.scoreboard = {...this.scoreboard, meshes: this.scoreDigits.length};
  }
  setEnvironmentFlip(flip) {
    const root = this.environmentRoot; if (!root || Boolean(flip) === this.environmentFlipped) return;
    this.environmentFlipped = Boolean(flip); const [cx, cy] = this.environmentCenter;
    for (const pad of this.spawnPads ?? []) {pad.own.visible = !this.environmentFlipped; pad.other.visible = this.environmentFlipped;}
    this.diagnostics.spawnPads = {count: this.spawnPads?.length ?? 0, swapped: this.environmentFlipped};
    root.position.set(flip ? 2 * cx : 0, flip ? 2 * cy : 0, 0); root.rotation.z = flip ? Math.PI : 0; root.updateMatrix(); root.updateMatrixWorld(true);
    // Tile models: the native tile builders (0x839eb0 -> 0x83ade4, 0x8434f4, 0x848788) start every tile's angle at
    // 180 when the map is flipped (global 0x1519990), so the second team sees each wall, bush and crate from its
    // front like the first team. Neighbour-selected pieces (fence, water, rope, track, connector) are chosen by the
    // selector itself with the flipped neighbour direction (0x83c388, 0x842f9c) and keep their reference pose here.
    const turn = this.environmentFlipped ? Math.PI : 0;
    for (const record of this.instances ?? []) {
      if (!Number.isInteger(record.spec.tileIndex) || NEIGHBOUR_SELECTED_KINDS.has(record.spec.kind)) continue;
      record.root.rotation.z = THREE.MathUtils.degToRad(record.spec.rotationDegrees) + turn;
      record.root.updateMatrix();
      for (const ref of record.batchRefs) {
        ref.matrix.multiplyMatrices(record.root.matrix, ref.local);
        ref.mesh.setMatrixAt(ref.index, ref.matrix); ref.mesh.instanceMatrix.needsUpdate = true;
      }
      if (record.destroyedRoot) {
        record.destroyedRoot.matrix.copy(record.root.matrix);
        record.destroyedRoot.matrix.decompose(record.destroyedRoot.position, record.destroyedRoot.quaternion, record.destroyedRoot.scale);
      }
      this.applyBatchVisibility(record);
    }
    for (const mesh of this.batches ?? []) mesh.computeBoundingSphere();
    this.orbSpawners?.setEnvironmentFlip(this.environmentFlipped);
    this.group.updateMatrixWorld(true);
    this.diagnostics.environmentFlip = {flipped: this.environmentFlipped, tilesTurned: Boolean(turn),
      basis: 'background turned with the camera; tile models +180 (native 0x848788), neighbour-selected pieces unchanged'};
  }
  setFrame(frame, direction, useImpostors = false, viewTeam) {
    if (this.diagnostics.status !== 'ready') return;
    this.group.visible = frame?.preview !== true;
    this.group.scale.z = direction === 'row-up' ? -1 : 1;
    this.orbSpawners?.setFrame(frame);
    if (this.scoreboardSource && this.scoreDigits?.length && frame && frame.preview !== true) this.setBallScoreboard(this.scoreboardSource(frame));
    this.updateFastTile?.(frame?.presentationTimeMs ?? frame?.timeMs);
    this.updateSlowTile?.(frame?.presentationTimeMs ?? frame?.timeMs);
    this.updateBouncerTile?.(frame?.presentationTimeMs ?? frame?.timeMs);
    this.damageTiles?.setFrame(frame);
    if (this.arenaConnectors) {
      if (this.gameMode===48) this.arenaConnectorHistory.observe(frame);
      this.arenaConnectors.setFrame(frame,viewTeam,this.arenaConnectorHistory);
    }
    this.mechaVanRails?.setFrame(frame);
    const decorationTime=frame?.presentationTimeMs ?? frame?.timeMs;
    if (Number.isFinite(decorationTime)) for (const pose of this.decorationPoses) pose(decorationTime);
    const indices = frame?.openTiles ?? [];
    if (indices !== this.openTiles || frame?.tileOriginalOpen !== this.originalOpen) {
      const open = new Set(indices); this.openTiles = indices; this.originalOpen = frame?.tileOriginalOpen;
      for (const instance of this.instances) {
        const currentOpen = open.has(instance.spec.tileIndex) || this.originalOpen?.[instance.spec.tileIndex] === '1';
        const visible = SPAWN_KINDS.has(instance.spec.kind) ? false
          : instance.spec.visibleWhen === 'notCurrentOpen' ? !currentOpen : instance.spec.visibleWhen === 'currentOpen' ? currentOpen : true;
        const changed = visible !== instance.root.visible;
        instance.root.visible = visible;
        if (changed) this.applyBatchVisibility(instance);
        if(instance.destroyedTemplate&&instance.spec.visibleWhen==='notCurrentOpen'){
          if(currentOpen&&!instance.destroyedRoot){
            const debris=cloneSkeleton(instance.destroyedTemplate);
            debris.name='destroyed-tile:'+instance.spec.tileIndex;
            debris.applyMatrix4(instance.root.matrix);
            debris.traverse(node=>{if(node.isMesh){node.userData.terrainLayer=0;node.userData.destroyedTile=instance.spec.tileIndex;
              node.renderOrder=0;applyNativeMainDepthRange(node,0);}});
            instance.root.parent.add(debris);
            this.materials.setPresentationOffset(debris,[-this.map.width/2,0,-this.map.height/2]);
            instance.destroyedRoot=debris;
          }
          if(instance.destroyedRoot)instance.destroyedRoot.visible=currentOpen;
        }
      }
      this.diagnostics.visibleInstances = this.instances.filter(instance => instance.root.visible).length;
      this.diagnostics.destroyed.visible=this.instances.filter(instance=>instance.destroyedRoot?.visible).length;
    }
    if (this.bushFade) {
      this.bushFade.useImpostors = useImpostors;
      this.bushFade.update(frame, instance => this.applyBatchVisibility(instance));
    }
  }
  // A see-through grass tile is drawn by the bush overlay, not by its opaque batch.
  applyBatchVisibility(instance) {
    const shown = instance.root.visible && !this.bushFade?.seeThrough(instance.spec.tileIndex);
    for (const ref of instance.batchRefs) {
      ref.mesh.setMatrixAt(ref.index, shown ? ref.matrix : HIDDEN_INSTANCE); ref.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  hasItemModel(object) {return this.diagnostics.status === 'ready' && this.group.visible && this.orbSpawners?.has(object) === true;}
  dispose() {
    this.disposed = true; this.generation++; this.scene.remove(this.group);
    this.waterStencil.dispose();
    this.updateFastTile = null; this.updateBouncerTile = null;
    this.updateSlowTile = null;
    this.damageTiles?.dispose(); this.damageTiles = null;
    this.arenaConnectors=null; this.decorationPoses = [];
    this.mechaVanRails = null;
    this.orbSpawners?.dispose(); this.orbSpawners = null; this.bushFade?.dispose(); this.bushFade = null;
    for (const mesh of this.batches) mesh.dispose();
    const geometry = new Set(), materials = new Set(), textures = new Set();
    this.group.traverse(node => {if (node.geometry) geometry.add(node.geometry); node.skeleton?.dispose();
      for (const material of Array.isArray(node.material) ? node.material : node.material ? [node.material] : []) {materials.add(material);
        for (const uniform of Object.values(material.uniforms ?? {})) if (uniform.value?.isTexture) textures.add(uniform.value);}});
    for (const value of [...geometry, ...materials, ...textures]) value.dispose();
  }
}
