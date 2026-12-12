import * as THREE from '/assets/vendor/three/build/three.module.js';
import {BattleMaterials} from './battle-materials.mjs';
import {applyNativeMainDepthRange} from './battle-native-depth-ranges.mjs';
import {nativeSprayPlacement} from './spray-ui/runtime/scene-battle-sprays.mjs';

// Live sprays: every item whose ItemData Type is 37 (Spray). The server passes the wire
// SprayData row (+d8, table 68) in fxState.wire.field_d8; the item view draws
// sc3d/spray_2x2.glb with that row's export rendered into a 128x128 texture. The textures
// are baked offline with the recorded viewer's bake (tools/bake-live-sprays.mjs), so one
// spray costs one small PNG instead of its whole SC atlas. Placement, mesh, material and
// layer are the recorded BattleSprays path. Not drawn here: the deploy particles/sound and
// the premium shine (battle-spray-effects.mjs is still bound to its one recording).
// Matches saved before the server sent +d8 have no row and keep their old presentation.
export class BattleLiveSprays {
  constructor(scene, {assetBase = '/spray-ui/live/'} = {}) {
    this.scene = scene; this.base = assetBase; this.disposed = false;
    this.group = new THREE.Group(); this.group.name = 'native-live-sprays'; scene.add(this.group);
    this.meshes = new Map(); this.materials = new Map(); this.resources = new Set();
    this.diagnostics = {status: 'loading', visible: 0, rows: [], failedRows: [], withoutRow: 0,
      source: 'baked 128x128 SprayData export on sc3d/spray_2x2.glb', deployFx: 'not-connected'};
    this.ready = this.load().catch(error => {this.diagnostics.status = 'error'; this.diagnostics.error = error.message; return false;});
  }
  async json(file) {
    const response = await fetch(this.base + file);
    if (!response.ok) throw Error('Live spray HTTP ' + response.status + ': ' + file);
    return response.json();
  }
  async load() {
    this.manifest = await this.json('manifest.json');
    if (this.manifest.format !== 'bsinfo-live-sprays') throw Error('Unknown live spray bank');
    const [mesh, contract] = await Promise.all([this.json(this.manifest.meshFile), this.json(this.manifest.contractFile)]);
    if (this.disposed) return false;
    this.mesh = mesh; this.resources = new Set(this.manifest.resources);
    this.factory = new BattleMaterials(this.base);
    this.factory.spec = {textures: {'sc3d/diffuse_lightmap.sctx#repeat': {src: contract.material.lightmapTexture.file}}};
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(mesh.positions.flat(), 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(mesh.normals.flat(), 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(mesh.uv.flat(), 2));
    geometry.setIndex(mesh.indices); geometry.computeBoundingSphere(); this.geometry = geometry;
    this.diagnostics.status = 'ready'; return true;
  }
  row(object) {
    const index = object?.fxState?.wire?.field_d8;
    return Number.isInteger(index) ? this.manifest?.sprays?.[index] ?? null : null;
  }
  // The PNG rows are the bake's framebuffer rows (PNG row 0 = framebuffer bottom). Uploaded unflipped the
  // spray read mirrored on the floor in both view directions (2026-11-28, spray_skill_issue: the text showed
  // as the PNG itself looks, upside down). Flipping the rows on decode puts the image top at v 1.
  async texture(file) {
    const response = await fetch(this.base + file);
    if (!response.ok) throw Error('Live spray texture HTTP ' + response.status);
    const bitmap = await createImageBitmap(await response.blob(), {premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY'});
    const texture = new THREE.Texture(bitmap);
    Object.assign(texture, {flipY: false, premultiplyAlpha: false, generateMipmaps: false, colorSpace: THREE.NoColorSpace,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping});
    texture.needsUpdate = true; return texture;
  }
  material(row) {
    if (!this.materials.has(row.index)) {
      const task = (async () => {
        const source = this.mesh.sourceMaterial, original = new THREE.MeshBasicMaterial();
        original.map = await this.texture(row.texture);
        original.userData = {gameShader: source.shader, gameBlendMode: source.blendMode, gameConstants: source.constants, gameVariables: structuredClone(source.variables)};
        original.userData.gameVariables.textures.diffuseTex = row.textureDescriptor;
        const material = await this.factory.convert(original); original.dispose();
        if (this.disposed) {material.dispose(); material.map?.dispose(); return null;}
        this.diagnostics.rows.push(row.index); return material;
      })().catch(error => {
        if (!this.diagnostics.failedRows.some(entry => entry.index === row.index)) this.diagnostics.failedRows.push({index: row.index, error: error.message});
        return null;
      });
      this.materials.set(row.index, {task, value: undefined});
      task.then(value => {const entry = this.materials.get(row.index); if (entry) entry.value = value;});
    }
    return this.materials.get(row.index).value;
  }
  handlesObject(object) {
    return this.diagnostics.status === 'ready' && !this.disposed && this.resources.has(object?.resourceId) && Boolean(this.row(object));
  }
  setFrame(frame, {mapWidth, mapHeight, worldYFlip = true, environmentFlip = false} = {}) {
    this.diagnostics.visible = 0; this.diagnostics.withoutRow = 0;
    const present = new Set();
    if (this.diagnostics.status === 'ready' && !this.disposed && Number.isFinite(mapWidth) && Number.isFinite(mapHeight)) {
      const conversion = new THREE.Matrix4().set(1 / 300, 0, 0, -mapWidth / 2, 0, 0, 1 / 300, 0, 0, -1 / 300, 0, (worldYFlip ? -1 : 1) * mapHeight / 2, 0, 0, 0, 1);
      for (const object of frame?.objects ?? []) {
        if (object.kind !== 'item' || !this.resources.has(object.resourceId)) continue;
        const row = this.row(object), p = object.position;
        if (!row) {this.diagnostics.withoutRow++; continue;}
        if (![p?.x, p?.y].every(Number.isInteger)) continue;
        const material = this.material(row); if (!material) continue;
        let mesh = this.meshes.get(object.objectId);
        if (!mesh) {
          mesh = new THREE.Mesh(this.geometry, material); mesh.name = 'spray:' + object.objectId; mesh.matrixAutoUpdate = false;
          applyNativeMainDepthRange(mesh, 0); this.group.add(mesh); this.meshes.set(object.objectId, mesh);
        }
        mesh.material = material; mesh.userData.spraySource = {sprayId: row.sprayId, spriteKey: row.spriteKey};
        const m = nativeSprayPlacement({positionLogic: [p.x, p.y, 0], environmentFlip: Boolean(environmentFlip), worldYFlip: Boolean(worldYFlip)}).nativeMatrix3x4;
        mesh.matrix.set(m[0], m[3], m[6], m[9], m[1], m[4], m[7], m[10], m[2], m[5], m[8], m[11], 0, 0, 0, 1).premultiply(conversion);
        mesh.matrixWorldNeedsUpdate = true; mesh.visible = true; present.add(object.objectId); this.diagnostics.visible++;
      }
    }
    for (const [id, mesh] of this.meshes) if (!present.has(id)) {mesh.removeFromParent(); this.meshes.delete(id);}
  }
  dispose() {
    this.disposed = true; this.group.removeFromParent(); this.meshes.clear(); this.geometry?.dispose();
    for (const entry of this.materials.values()) entry.task.then(material => {material?.map?.dispose(); material?.dispose();});
    this.materials.clear();
    for (const task of this.factory?.cache.values() ?? []) Promise.resolve(task).then(texture => texture?.dispose?.()).catch(() => {});
  }
}
