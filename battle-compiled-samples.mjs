// A sample is immutable after its owner observation is attached. Keep its draw
// order and its exact numeric values, and build render plans only for a draw.
const VALUES = 8;
const TAIL_VALUES = 12;

class VisualPage {
  constructor(capacity, emitters) {
    this.capacity = capacity;
    this.emitters = emitters;
    this.used = 0;
    this.templates = [];
    this.ids = new Map();
    this.templateIndices = new Uint32Array(capacity);
    this.values = new Float64Array(capacity * VALUES);
    this.colors = null;
    this.mirroredAngles = null;
    this.tails = null;
  }

  write(visual) {
    const row = this.used++;
    let templateIndex = this.ids.get(visual.id);
    const particle = visual.kind === 'compiled-particle';
    if (templateIndex === undefined) {
      // An id is one particle birth or one authored MovieClip in this event.
      const {rootFrame, ageSeconds, parentScale, angleDegrees, alpha, effectPosition,
        scaledEffectPosition, particleScale, color, colorBytes, liquidTail, flippedParticleAngle,
        ...base} = visual;
      templateIndex = this.templates.length;
      this.templates.push({base, particle, followsOwner: this.emitters[base.emitter]?.emitter.followEmitter === true});
      this.ids.set(visual.id, templateIndex);
    }
    this.templateIndices[row] = templateIndex;
    const offset = row * VALUES;
    this.values.set(particle ? visual.scaledEffectPosition : visual.effectPosition, offset);
    this.values[offset + 3] = visual.rootFrame;
    this.values[offset + 4] = visual.ageSeconds;
    this.values[offset + 5] = visual.parentScale;
    this.values[offset + 6] = visual.angleDegrees;
    this.values[offset + 7] = particle ? visual.particleScale : visual.alpha;
    if (particle) {
      this.colors ??= new Uint8Array(this.capacity * 4);
      this.colors.set(visual.colorBytes, row * 4);
      if (visual.flippedParticleAngle !== undefined) {
        this.mirroredAngles ??= new Float64Array(this.capacity).fill(NaN);
        this.mirroredAngles[row] = visual.flippedParticleAngle;
      }
      if (visual.liquidTail) {
        // A page may mix ordinary particles and tails. Only tails need these
        // columns. A positive authored length identifies populated rows.
        const tail = visual.liquidTail, start = row * TAIL_VALUES;
        this.tails ??= new Float64Array(this.capacity * TAIL_VALUES);
        this.tails.set(tail.position, start);
        this.tails.set(tail.anchor, start + 3);
        this.tails.set(tail.delta, start + 6);
        this.tails[start + 9] = tail.step;
        this.tails[start + 10] = tail.spriteWidth;
        this.tails[start + 11] = tail.length;
      }
    }
  }

  seal() {
    this.ids = null;
    this.emitters = null;
    if (this.used === this.capacity) return;
    this.templateIndices = this.templateIndices.slice(0, this.used);
    this.values = this.values.slice(0, this.used * VALUES);
    if (this.colors) this.colors = this.colors.slice(0, this.used * 4);
    if (this.mirroredAngles) this.mirroredAngles = this.mirroredAngles.slice(0, this.used);
    if (this.tails) this.tails = this.tails.slice(0, this.used * TAIL_VALUES);
    this.capacity = this.used;
  }

  get byteLength() {
    return this.templateIndices.byteLength + this.values.byteLength + (this.colors?.byteLength ?? 0)
      + (this.mirroredAngles?.byteLength ?? 0) + (this.tails?.byteLength ?? 0);
  }

  read(row, owner) {
    const {base, particle, followsOwner} = this.templates[this.templateIndices[row]];
    const offset = row * VALUES, v = this.values;
    const position = [v[offset], v[offset + 1], v[offset + 2]];
    const plan = Object.assign({}, base, {
      rootFrame: v[offset + 3], ageSeconds: v[offset + 4], parentScale: v[offset + 5], angleDegrees: v[offset + 6]
    });
    if (particle) {
      plan.scaledEffectPosition = position;
      plan.particleScale = v[offset + 7];
      const i = row * 4, c = this.colors;
      plan.colorBytes = [c[i], c[i + 1], c[i + 2], c[i + 3]];
      plan.color = plan.colorBytes.map(x => x / 255);
      if (this.mirroredAngles && !Number.isNaN(this.mirroredAngles[row])) plan.flippedParticleAngle = this.mirroredAngles[row];
      const t = this.tails, j = row * TAIL_VALUES;
      if (t && t[j + 11] > 0) {
        plan.liquidTail = {
          position: [t[j], t[j + 1], t[j + 2]], anchor: [t[j + 3], t[j + 4], t[j + 5]],
          delta: [t[j + 6], t[j + 7], t[j + 8]], step: t[j + 9], spriteWidth: t[j + 10],
          age: plan.ageSeconds, length: t[j + 11]
        };
      }
    } else {
      plan.effectPosition = position;
      plan.alpha = v[offset + 7];
    }
    if (owner && followsOwner) plan.referenceOwnerPosition = {...owner};
    return plan;
  }
}

class CompiledSample {
  constructor(timeMs, page, start, visualCount) {
    this.timeMs = timeMs;
    this.page = page;
    this.start = start;
    this.visualCount = visualCount;
    this.owner = null;
  }

  bindReferenceOwner(owner, requireAll = false) {
    if (requireAll) {
      for (let i = this.start; i < this.start + this.visualCount; i++) {
        if (!this.page.templates[this.page.templateIndices[i]].followsOwner) throw Error('Unexpected HC detached emitter');
      }
    }
    if (this.visualCount) this.owner = {...owner};
  }

  get visuals() {
    const result = new Array(this.visualCount);
    for (let i = 0; i < result.length; i++) result[i] = this.page.read(this.start + i, this.owner);
    return result;
  }
}

export class CompiledSampleWriter {
  constructor(emitters) {
    this.emitters = emitters;
    this.page = null;
    this.nextCapacity = 8;
  }

  append(timeMs, visuals) {
    if (!visuals.length) return new CompiledSample(timeMs, null, 0, 0);
    if (!this.page || this.page.used + visuals.length > this.page.capacity) {
      this.page?.seal();
      const capacity = Math.max(this.nextCapacity, visuals.length);
      this.page = new VisualPage(capacity, this.emitters);
      this.nextCapacity = Math.min(capacity * 2, 1024);
    }
    const start = this.page.used;
    for (const visual of visuals) this.page.write(visual);
    return new CompiledSample(timeMs, this.page, start, visuals.length);
  }

  finish() {
    this.page?.seal();
    this.page = null;
  }
}
