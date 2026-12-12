import * as THREE from '/assets/vendor/three/build/three.module.js';

const materialsOf = node => Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
const visibleInTree = node => {for (let current = node; current; current = current.parent) if (!current.visible) return false; return true;};

// Borrow geometry, skeleton, morph weights and live source uniforms. No source
// mesh, model asset, pose, material or texture is rewritten or disposed here.
export class BattleModelProxies {
  constructor({depthOnly = false, alphaThreshold = .1} = {}) {
    this.scene = new THREE.Scene(); this.depthOnly = depthOnly; this.alphaThreshold = alphaThreshold;
    this.meshes = new Map(); this.materials = new Map(); this.roots = [];
    this.diagnostics = {meshes: 0, skinnedMeshes: 0, instancedMeshes: 0, sourceAlphaMaterials: 0, fallbackMaterials: 0};
  }
  material(source) {
    let material = this.materials.get(source);
    if (material && material.userData.sourceVersion === source.version) return material;
    if (material) material.dispose();
    if (source.isShaderMaterial && source.fragmentShader.includes('vec4 color=diffuse;')) {
      let fragment = source.fragmentShader.replace(/if\(silhouetteBody\)\{[\s\S]*?return;\s*\}/, '')
        .replace(/gl_FragColor\s*=\s*[^;]*;/g, '');
      const end = fragment.lastIndexOf('}');
      fragment = fragment.slice(0, end) + `if(color.a < ${this.alphaThreshold.toFixed(4)}) discard; gl_FragColor=vec4(1.,1.,1.,color.a);\n` + fragment.slice(end);
      material = new THREE.ShaderMaterial({vertexShader: source.vertexShader, fragmentShader: fragment,
        uniforms: {...source.uniforms}, defines: {...source.defines}, side: source.side,
        depthTest: true, depthWrite: this.depthOnly || source.depthWrite, transparent: !this.depthOnly,
        blending: this.depthOnly ? THREE.NoBlending : THREE.NormalBlending, colorWrite: !this.depthOnly, toneMapped: false});
      this.diagnostics.sourceAlphaMaterials++;
    } else {
      material = new THREE.MeshBasicMaterial({color: 0xffffff, map: source.map, alphaMap: source.alphaMap,
        opacity: source.opacity, alphaTest: Math.max(source.alphaTest || 0, this.alphaThreshold), side: source.side,
        depthTest: true, depthWrite: this.depthOnly || source.depthWrite, transparent: !this.depthOnly,
        colorWrite: !this.depthOnly, toneMapped: false});
      this.diagnostics.fallbackMaterials++;
    }
    material.name = `battle-${this.depthOnly ? 'depth' : 'coverage'}:${source.name}`;
    material.visible = source.visible !== false && source.userData?.gameBlendMode !== 1;
    material.userData = {sourceVersion: source.version}; this.materials.set(source, material); return material;
  }
  setRoots(roots) {this.roots = roots.filter(Boolean);}
  sync() {
    const active = new Set(), activeMaterials = new Set(), skeletons = new Set(); let visible = 0, skinned = 0, instanced = 0;
    for (const root of this.roots) {
      // updateWorldMatrix alone does not dispatch SkinnedMesh's
      // updateMatrixWorld override (which refreshes attached bind inverses).
      root.updateWorldMatrix(true, false); root.updateMatrixWorld(true);
      root.traverse(source => {
        if (!source.isMesh || !source.layers.isEnabled(0)) return;
        const sourceMaterials = materialsOf(source);
        if (!sourceMaterials.length || sourceMaterials.every(material => material.userData?.gameBlendMode === 1 || material.visible === false)) return;
        let proxy = this.meshes.get(source);
        const materials = sourceMaterials.map(material => {activeMaterials.add(material); const proxy = this.material(material); proxy.visible = material.visible !== false && material.userData?.gameBlendMode !== 1; return proxy;});
        if (!proxy) {
          const selected = Array.isArray(source.material) ? materials : materials[0];
          proxy = source.isSkinnedMesh ? new THREE.SkinnedMesh(source.geometry, selected)
            : source.isInstancedMesh ? new THREE.InstancedMesh(source.geometry, selected, source.count) : new THREE.Mesh(source.geometry, selected);
          proxy.matrixAutoUpdate = false; proxy.frustumCulled = false; this.scene.add(proxy); this.meshes.set(source, proxy);
        }
        proxy.material = Array.isArray(source.material) ? materials : materials[0];
        proxy.geometry = source.geometry; proxy.matrix.copy(source.matrixWorld); proxy.matrixWorld.copy(source.matrixWorld);
        proxy.matrixWorldNeedsUpdate = true; proxy.visible = visibleInTree(source); proxy.renderOrder = source.renderOrder;
        if (source.isSkinnedMesh) {
          proxy.skeleton = source.skeleton; proxy.bindMode = source.bindMode;
          proxy.bindMatrix.copy(source.bindMatrix); proxy.bindMatrixInverse.copy(source.bindMatrixInverse); skeletons.add(source.skeleton); skinned++;
        }
        if (source.isInstancedMesh) {proxy.instanceMatrix = source.instanceMatrix; proxy.count = source.count; instanced++;}
        if (source.morphTargetInfluences) {proxy.morphTargetInfluences = source.morphTargetInfluences; proxy.morphTargetDictionary = source.morphTargetDictionary;}
        if (proxy.visible) visible++; active.add(source);
      });
    }
    for (const [source, proxy] of this.meshes) if (!active.has(source)) {this.scene.remove(proxy); this.meshes.delete(source);}
    for (const [source, material] of this.materials) if (!activeMaterials.has(source)) {material.dispose(); this.materials.delete(source);}
    // Multiple offscreen passes can share Three's per-render skeleton cache.
    // Refresh derived bone textures after placement/pose changes before any
    // proxy is drawn; otherwise the first shadow after a seek can lag a pose.
    for (const skeleton of skeletons) skeleton.update();
    Object.assign(this.diagnostics, {meshes: visible, skinnedMeshes: skinned, instancedMeshes: instanced});
  }
  dispose() {
    for (const material of this.materials.values()) material.dispose();
    this.materials.clear(); this.meshes.clear(); this.scene.clear(); this.roots = [];
  }
}
