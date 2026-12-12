export function mechaVanRailNode(rail, progress) {
  if (progress === null) return rail.initial;
  if (!rail.active) return rail.normal;
  // 839844..83987c appends "_active" for reached ordinary pieces and
  // unreached charging pieces. The final empty name hides the end cap.
  const reached = rail.index <= progress;
  return reached !== (rail.normal === 'track_straight_charging') ? rail.active : rail.normal;
}

export class BattleMechaVanRails {
  constructor() {this.rows = []; this.progress = null; this.textures = [];}

  async prepareTextures(resources) {
    const base = new URL('./fx-library/70.820.1/terrain-textures/',import.meta.url);
    const atlas = new Image();
    atlas.src = new URL('mechavan-rails.png',base).href;
    const [data] = await Promise.all([fetch(new URL('mechavan-rails.json',base)).then(response => {
      if (!response.ok) throw Error('MechaVan rail texture frames unavailable');
      return response.json();
    }),atlas.decode()]);
    if (data.version !== '70.820.1' || atlas.naturalWidth !== data.width || atlas.naturalHeight !== data.height)
      throw Error('MechaVan rail texture atlas differs');
    const targets = new Map();
    for (const [key,resource] of resources) {
      if (!key.startsWith('sc3d/mechavan_track_geo.glb#')) continue;
      resource.root.traverse(node => {
        if (!node.isMesh) return;
        for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
          const ref = material.userData.gameVariables?.textures?.diffuseTex, texture = material.uniforms?.diffuseTex?.value;
          if (!data.textures[ref] || !texture?.isTexture) continue;
          if (!targets.has(ref)) targets.set(ref,new Set());
          targets.get(ref).add(texture);
        }
      });
    }
    this.atlas = atlas;
    for (const [ref,textures] of targets) {
      const frames = data.textures[ref], canvas = document.createElement('canvas');
      canvas.width = frames.width; canvas.height = frames.height;
      const context = canvas.getContext('2d');
      if (!context) throw Error('MechaVan rail texture canvas unavailable');
      context.globalCompositeOperation = 'copy';
      this.textures.push({frames,textures,canvas,context,previous:-1});
    }
  }

  add(rail, model) {
    const variants = new Set([rail.initial, rail.normal, rail.active].filter(Boolean)), meshes = [];
    model.traverse(node => {
      if (!node.isMesh) return;
      for (let parent = node; parent; parent = parent.parent) {
        const name = parent.userData.sourceNodeName;
        if (!variants.has(name)) continue;
        node.layers.enable(0);
        node.visible = name === rail.initial;
        meshes.push({node,name});
        break;
      }
    });
    this.rows.push({rail,meshes});
  }

  setFrame(frame) {
    const timeMs = frame?.presentationTimeMs ?? frame?.timeMs;
    if (Number.isFinite(timeMs)) for (const binding of this.textures) {
      const {frames,canvas,context,textures} = binding;
      const index = Math.floor(Math.max(0,timeMs) * frames.fps / 1000) % frames.frames;
      if (index === binding.previous) continue;
      const x = frames.x + index % frames.columns * frames.width;
      const y = frames.y + Math.floor(index / frames.columns) * frames.height;
      context.drawImage(this.atlas,x,y,frames.width,frames.height,0,0,canvas.width,canvas.height);
      for (const texture of textures) {texture.image = canvas; texture.needsUpdate = true;}
      binding.previous = index;
    }
    const mode = frame?.hudState?.mode;
    const value = mode?.family === 'mecha-van' ? mode.field_12d : null;
    const progress = Number.isInteger(value) && value >= 0 && value <= 255 ? Math.min(254,value) : null;
    if (progress === this.progress) return;
    this.progress = progress;
    for (const {rail,meshes} of this.rows) {
      const selected = mechaVanRailNode(rail,progress);
      for (const {node,name} of meshes) node.visible = name === selected;
    }
  }
}
