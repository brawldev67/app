import * as THREE from 'three';

// Merged drawing of consecutive SC sprite shapes (battle-sc-sprites.mjs).
//
// Every SC shape is its own Mesh, so a busy fight costs one draw call per shape (about 1,400 on
// a saved Golden Bay round), each with a program/uniform/VAO setup inside Three. The phone is
// CPU-bound on exactly that work. Here Three still culls and sorts every shape as before, but the
// draw itself is intercepted in renderer.renderBufferDirect: consecutive shapes that can share one
// draw are collected and drawn together. Any other object, an incompatible shape or the end of the
// transparent list draws the collection first, so the order of every draw is unchanged.
//
// Shapes share a draw when their GL state matches (depth, stencil, depth range, culling) and:
// - their textures fit in the batch's TEXTURE_SLOTS units (each vertex carries its slot);
// - their blending is the same, or one is SC mode 0 (ONE, ONE_MINUS_SRC_ALPHA) and the other SC
//   mode 8 (RGB ONE, ONE; alpha ZERO, ONE). Drawn under mode 0 with fragment alpha 0, a mode 8
//   shape gives src + dst * (1 - 0) for RGB and 0 + dst * (1 - 0) for alpha: the same arithmetic.
//
// Each shape's vertices are moved to view space on the CPU with the same modelViewMatrix Three
// computed for it; the projection is applied on the GPU. Colour uniforms become flat vertex
// attributes. The fragment expression is the SC sprite shader's. textureLod(…, 0.) samples the
// single level these atlases have, without derivatives inside the slot branches.

const STRIDE = 14; // view xyz, uv, colorMul rgba, colorAdd rgb + colorAddAlpha, slot + 8 * additive
const TEXTURE_SLOTS = 8;
const SENTINEL_ORDER = 1e9;

function shaderSources(precision) {
  const vertex = `#version 300 es
precision ${precision} float;
precision ${precision} int;
uniform mat4 projectionMatrix;
layout(location=0) in vec3 viewPosition;
layout(location=1) in vec2 uv;
layout(location=2) in vec4 colorMul;
layout(location=3) in vec4 colorAdd;
layout(location=4) in float flags;
out vec2 vUv;
flat out vec4 vColorMul;
flat out vec4 vColorAdd;
flat out int vSlot;
flat out int vAdditive;
void main() {
  int value = int(flags + .5);
  vUv = uv;
  vColorMul = colorMul;
  vColorAdd = colorAdd;
  vSlot = value & 7;
  vAdditive = value >> 3;
  gl_Position = projectionMatrix * vec4(viewPosition, 1.);
}`;
  const samples = Array.from({length: TEXTURE_SLOTS}, (_, slot) =>
    `${slot ? 'else ' : ''}${slot < TEXTURE_SLOTS - 1 ? `if (vSlot == ${slot}) ` : ''}s = textureLod(maps[${slot}], vUv, 0.);`).join('\n  ');
  const fragment = `#version 300 es
precision ${precision} float;
precision ${precision} int;
uniform sampler2D maps[${TEXTURE_SLOTS}];
in vec2 vUv;
flat in vec4 vColorMul;
flat in vec4 vColorAdd;
flat in int vSlot;
flat in int vAdditive;
layout(location=0) out highp vec4 fragColor;
void main() {
  vec4 s;
  ${samples}
  fragColor = vec4((s.rgb * vColorMul.rgb + vColorAdd.rgb * s.a) * vColorMul.a, s.a * vColorMul.a * (1. + vColorAdd.w));
  if (vAdditive == 1) fragColor.a = 0.;
}`;
  return {vertex, fragment};
}

// SC mode 0 -> 0, SC mode 8 -> 1, anything else -> -1 (merges only with identical blending).
function blendClass(m) {
  if (m.blending !== THREE.CustomBlending || m.blendEquation !== THREE.AddEquation || m.blendEquationAlpha !== THREE.AddEquation || m.blendSrc !== THREE.OneFactor) return -1;
  if (m.blendDst === THREE.OneMinusSrcAlphaFactor && m.blendSrcAlpha === THREE.OneFactor && m.blendDstAlpha === THREE.OneMinusSrcAlphaFactor) return 0;
  if (m.blendDst === THREE.OneFactor && m.blendSrcAlpha === THREE.ZeroFactor && m.blendDstAlpha === THREE.OneFactor) return 1;
  return -1;
}

// Every other material field that state.setMaterial turns into GL state, written out field by
// field: a loop over a name list was 6% of the frame in a CPU profile.
function sameFixedState(a, b) {
  return a.depthTest === b.depthTest && a.depthWrite === b.depthWrite && a.depthFunc === b.depthFunc &&
    a.stencilWrite === b.stencilWrite && a.stencilRef === b.stencilRef && a.stencilFunc === b.stencilFunc && a.stencilZPass === b.stencilZPass &&
    a.stencilFail === b.stencilFail && a.stencilZFail === b.stencilZFail && a.stencilWriteMask === b.stencilWriteMask &&
    a.stencilFuncMask === b.stencilFuncMask && a.colorWrite === b.colorWrite && a.side === b.side &&
    a.polygonOffset === b.polygonOffset && a.polygonOffsetFactor === b.polygonOffsetFactor && a.polygonOffsetUnits === b.polygonOffsetUnits &&
    a.alphaToCoverage === b.alphaToCoverage;
}

function sameBlend(a, b) {
  return a.blending === b.blending && a.blendSrc === b.blendSrc && a.blendDst === b.blendDst && a.blendSrcAlpha === b.blendSrcAlpha &&
    a.blendDstAlpha === b.blendDstAlpha && a.blendEquation === b.blendEquation && a.blendEquationAlpha === b.blendEquationAlpha &&
    a.premultipliedAlpha === b.premultipliedAlpha && a.blendAlpha === b.blendAlpha && a.blendColor.equals(b.blendColor);
}

const batchers = new WeakMap();

export class ScDrawBatcher {
  static install(renderer, scene) {
    let batcher = batchers.get(renderer);
    if (!batcher) {
      batcher = new ScDrawBatcher(renderer);
      batchers.set(renderer, batcher);
    }
    batcher.addScene(scene);
    return batcher;
  }

  constructor(renderer) {
    this.renderer = renderer;
    this.gl = renderer.getContext();
    this.scenes = new Map();
    // ?scBatch=0 draws every shape separately, for comparison.
    this.enabled = !(globalThis.location && new URL(globalThis.location.href).searchParams.get('scBatch') === '0');
    this.vertices = new Float32Array(4096 * STRIDE);
    this.indices = new Uint32Array(8192);
    this.vertexCount = 0;
    this.indexCount = 0;
    this.material = null;
    this.blend = -1;
    this.textures = [];
    this.glTextures = [];
    this.range = [0, 1];
    this.frame = -1;
    // Mode 0 state for batches that mix SC modes 0 and 8; the other fields are copied per draw.
    this.mixedState = new THREE.Material();
    Object.assign(this.mixedState, {transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendEquationAlpha: THREE.AddEquation,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor});
    this.diagnostics = {draws: 0, shapes: 0, passedThrough: 0};
    this.trackDepthRange();
    // GL objects die with the context; Three rebuilds its own after a restore, this rebuilds lazily.
    renderer.domElement?.addEventListener?.('webglcontextlost', () => {
      this.programState = null;
      this.material = null;
      this.textures.length = this.glTextures.length = 0;
    });
    const original = renderer.renderBufferDirect, batcher = this;
    renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      if (batcher.scenes.has(scene)) {
        if (object === batcher.scenes.get(scene)) {
          batcher.flush(camera);
          return;
        }
        if (batcher.enabled && batcher.add(camera, geometry, material, object, group)) return;
        batcher.flush(camera);
        batcher.diagnostics.passedThrough++;
      }
      return original.call(this, camera, scene, geometry, material, object, group);
    };
  }

  // Compiled packets set gl.depthRange in onBeforeRender and reset it in onAfterRender. The value
  // in force when a shape reaches renderBufferDirect is part of its state.
  trackDepthRange() {
    const gl = this.gl, setRange = gl.depthRange.bind(gl);
    this.depthRange = [0, 1];
    this.setDepthRange = setRange;
    gl.depthRange = (near, far) => {
      this.depthRange[0] = near;
      this.depthRange[1] = far;
      setRange(near, far);
    };
  }

  // A zero-size transparent mesh sorted after everything else marks the end of the scene's list.
  addScene(scene) {
    if (this.scenes.has(scene)) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    const sentinel = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({transparent: true, depthTest: false, depthWrite: false}));
    sentinel.name = 'sc-batch-end';
    sentinel.frustumCulled = false;
    const group = new THREE.Group();
    group.name = 'sc-batch-end';
    group.renderOrder = SENTINEL_ORDER;
    group.add(sentinel);
    scene.add(group);
    this.scenes.set(scene, sentinel);
  }

  textureReady(texture) {
    if (!texture) return null;
    const properties = this.renderer.properties.get(texture);
    return properties.__webglTexture && properties.__version === texture.version ? properties.__webglTexture : null;
  }

  add(camera, geometry, material, object, group) {
    if (material.userData.scSprite !== true || group !== null || !object.isMesh || object.isInstancedMesh || object.isSkinnedMesh) return false;
    const uniforms = material.uniforms;
    if (material.transparent !== true || material.side !== THREE.DoubleSide || material.wireframe || uniforms.isMask.value || !material.colorWrite) return false;
    const position = geometry.attributes.position, uv = geometry.attributes.uv, index = geometry.index;
    if (!index || !position || !uv || position.isInterleavedBufferAttribute || uv.isInterleavedBufferAttribute || position.itemSize !== 3 || uv.itemSize !== 2) return false;
    if (geometry.drawRange.start !== 0 || geometry.drawRange.count < index.count) return false;
    const texture = uniforms.map.value, glTexture = this.textureReady(texture);
    if (!glTexture || !this.ready()) return false;

    const frame = this.renderer.info.render.frame;
    if (frame !== this.frame) {
      // A render that threw part way must not leak its shapes into the next one.
      this.frame = frame;
      this.vertexCount = this.indexCount = 0;
      this.material = null;
      this.textures.length = this.glTextures.length = 0;
    }
    const blend = blendClass(material);
    if (this.material && (this.depthRange[0] !== this.range[0] || this.depthRange[1] !== this.range[1] ||
      (this.material !== material && !sameFixedState(material, this.material)) ||
      (blend < 0 || this.blend < 0 ? this.material !== material && !sameBlend(material, this.material) : false) ||
      (this.textures.length === TEXTURE_SLOTS && !this.textures.includes(texture)))) this.flush(camera);
    if (!this.material) {
      this.material = material;
      this.blend = blend;
      this.range[0] = this.depthRange[0];
      this.range[1] = this.depthRange[1];
    }
    let slot = this.textures.indexOf(texture);
    if (slot < 0) {
      slot = this.textures.length;
      this.textures.push(texture);
      this.glTextures.push(glTexture);
    }

    const count = position.count, indexCount = index.count;
    this.reserve(count, indexCount);
    const e = object.modelViewMatrix.elements, p = position.array, t = uv.array, out = this.vertices;
    const mul = uniforms.colorMul.value, add = uniforms.colorAdd.value, addAlpha = uniforms.colorAddAlpha.value;
    const flags = slot + (blend === 1 ? 8 : 0);
    let o = this.vertexCount * STRIDE;
    for (let i = 0; i < count; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
      out[o] = e[0] * x + e[4] * y + e[8] * z + e[12];
      out[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      out[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      out[o + 3] = t[i * 2];
      out[o + 4] = t[i * 2 + 1];
      out[o + 5] = mul.x; out[o + 6] = mul.y; out[o + 7] = mul.z; out[o + 8] = mul.w;
      out[o + 9] = add.x; out[o + 10] = add.y; out[o + 11] = add.z; out[o + 12] = addAlpha;
      out[o + 13] = flags;
      o += STRIDE;
    }
    const source = index.array, indices = this.indices, base = this.vertexCount;
    for (let i = 0, j = this.indexCount; i < indexCount; i++, j++) indices[j] = source[i] + base;
    this.vertexCount += count;
    this.indexCount += indexCount;
    this.diagnostics.shapes++;
    return true;
  }

  reserve(vertices, indices) {
    if ((this.vertexCount + vertices) * STRIDE > this.vertices.length) {
      const grown = new Float32Array(Math.max(this.vertices.length * 2, (this.vertexCount + vertices) * STRIDE));
      grown.set(this.vertices.subarray(0, this.vertexCount * STRIDE));
      this.vertices = grown;
    }
    if (this.indexCount + indices > this.indices.length) {
      const grown = new Uint32Array(Math.max(this.indices.length * 2, this.indexCount + indices));
      grown.set(this.indices.subarray(0, this.indexCount));
      this.indices = grown;
    }
  }

  // Compiled on first use. A device that rejects the program keeps drawing shapes one by one.
  ready() {
    if (this.programState) return true;
    try {
      this.program();
      return true;
    } catch (error) {
      this.enabled = false;
      this.diagnostics.error = String(error?.message ?? error);
      return false;
    }
  }

  program() {
    if (this.programState) return this.programState;
    const gl = this.gl, {vertex, fragment} = shaderSources(this.renderer.capabilities.precision);
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error('SC batch shader: ' + gl.getShaderInfoLog(shader));
      return shader;
    };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('SC batch program: ' + gl.getProgramInfoLog(program));
    const previousVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const vao = gl.createVertexArray(), vertexBuffer = gl.createBuffer(), indexBuffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    const bytes = STRIDE * 4;
    [[0, 3, 0], [1, 2, 3], [2, 4, 5], [3, 4, 9], [4, 1, 13]].forEach(([location, size, offset]) => {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, bytes, offset * 4);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bindVertexArray(previousVao);
    this.renderer.state.useProgram(program);
    for (let slot = 0; slot < TEXTURE_SLOTS; slot++) gl.uniform1i(gl.getUniformLocation(program, `maps[${slot}]`), slot);
    this.programState = {program, vao, vertexBuffer, indexBuffer, projection: gl.getUniformLocation(program, 'projectionMatrix')};
    return this.programState;
  }

  stateMaterial() {
    const first = this.material;
    if (this.blend < 0) return first;
    const state = this.mixedState;
    state.depthTest = first.depthTest; state.depthWrite = first.depthWrite; state.depthFunc = first.depthFunc;
    state.stencilWrite = first.stencilWrite; state.stencilRef = first.stencilRef; state.stencilFunc = first.stencilFunc;
    state.stencilZPass = first.stencilZPass; state.stencilFail = first.stencilFail; state.stencilZFail = first.stencilZFail;
    state.stencilWriteMask = first.stencilWriteMask; state.stencilFuncMask = first.stencilFuncMask;
    state.colorWrite = first.colorWrite; state.side = first.side; state.alphaToCoverage = first.alphaToCoverage;
    state.polygonOffset = first.polygonOffset; state.polygonOffsetFactor = first.polygonOffsetFactor; state.polygonOffsetUnits = first.polygonOffsetUnits;
    return state;
  }

  flush(camera) {
    if (!this.material) return;
    const stateMaterial = this.stateMaterial(), textures = this.glTextures;
    this.material = null;
    if (this.frame !== this.renderer.info.render.frame || !this.indexCount) {
      this.vertexCount = this.indexCount = 0;
      this.textures.length = textures.length = 0;
      return;
    }
    const gl = this.gl, state = this.renderer.state, programState = this.program();
    state.setMaterial(stateMaterial, false);
    state.useProgram(programState.program);
    gl.uniformMatrix4fv(programState.projection, false, camera.projectionMatrix.elements);
    // Unused slots get the first texture too: WebGL validates every sampler of the program against
    // whatever its unit holds (a depth or integer texture there would fail the draw).
    for (let slot = 0; slot < TEXTURE_SLOTS; slot++) state.bindTexture(gl.TEXTURE_2D, textures[slot] ?? textures[0], gl.TEXTURE0 + slot);
    const previousVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    gl.bindVertexArray(programState.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, programState.vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.vertices, gl.STREAM_DRAW, 0, this.vertexCount * STRIDE);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.indices, gl.STREAM_DRAW, 0, this.indexCount);
    const restoreNear = this.depthRange[0], restoreFar = this.depthRange[1];
    const ownRange = this.range[0] !== restoreNear || this.range[1] !== restoreFar;
    if (ownRange) this.setDepthRange(this.range[0], this.range[1]);
    gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_INT, 0);
    if (ownRange) this.setDepthRange(restoreNear, restoreFar);
    gl.bindVertexArray(previousVao);
    const info = this.renderer.info.render;
    info.calls++;
    info.triangles += this.indexCount / 3;
    this.diagnostics.draws++;
    this.vertexCount = this.indexCount = 0;
    this.textures.length = textures.length = 0;
  }
}
