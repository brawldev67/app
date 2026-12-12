import * as THREE from '/assets/vendor/three/build/three.module.js';
import {NativeBoxMaterials} from '/assets/native-box-materials.mjs';
import {installAuthoredVertexFeatures,bindAuthoredVertexActor} from './battle-authored-vertex.mjs';
import {heroHitRed} from './battle-character-hit-feedback.mjs';

// The shared renderer writes linear RGB for its outline/composite target. This
// viewer writes to the display canvas directly, so retain native display RGB.
export class BattleMaterials extends NativeBoxMaterials {
  constructor(base, options = {}) {super(base, options); this.diagnostics = {specularFinalizeRepairs: 0, materials: 0, shaderFamilies: {}, unsupportedAuthoredFeatures: {}};}
  async createMaterial(original) {
    const material = await super.createMaterial(original), extras = original.userData ?? {};
    const flags = new Set(extras.gameConstants ?? []), ref = extras.gameVariables?.textures?.lightmapSpecular;
    // Current341f52 libg8b8370..839c sets specialization322 when a resolved
    // lightmapSpecular exists without the original SPECULAR keyword. It does not
    // set307/308 in that branch, so the lightmap addend has unit reflectance.
    if (!flags.has('SPECULAR') && ref && ref.split('#')[0] !== '.') {
      const texture = await this.texture(ref);
      if (texture) {
        material.defines.LIGHTMAP_SPECULAR = 1; material.uniforms.lightmapSpecular.value = texture;
        delete material.defines.SPECULAR_TEX; delete material.defines.COMBINE_DIFFUSE_AND_SPECULAR;
        delete material.defines.NATIVE_SPECULAR_ADD_DIRECTLY; material.uniforms.specular.value.set(1, 1, 1, 1);
        this.diagnostics.specularFinalizeRepairs++;
      }
    }
    const oldStraight = 'vec4(linearColor(color.rgb),color.a)', oldPremultiplied = 'vec4(linearColor(color.rgb/max(color.a,.0001))*color.a,color.a)';
    if (!material.fragmentShader.includes(oldStraight) || !material.fragmentShader.includes(oldPremultiplied)) throw Error('Shared material output contract changed; audit before adapting');
    material.fragmentShader = material.fragmentShader.replace(oldStraight, 'vec4(color.rgb,color.a)').replace(oldPremultiplied, 'vec4(color.rgb,color.a)')
      .replace('vec3 blue=linearColor(vec3(7.,0.,112.)/255.);', 'vec3 blue=vec3(7.,0.,112.)/255.;');
    const point = ' #ifdef NATIVE_CLIP_PLANE\n nativeClipDistance';
    if (!material.vertexShader.includes(point)) throw Error('Shared material vertex contract changed');
    material.vertexShader = material.vertexShader.replace(point, ` vec4 nativePlacedPosition=vec4(transformed,1.);
 vec3 nativePlacedNormal=objectNormal;
 #ifdef USE_INSTANCING
 nativePlacedPosition=instanceMatrix*nativePlacedPosition;
 nativePlacedNormal=mat3(instanceMatrix)*nativePlacedNormal;
 #endif
${point}`).replaceAll('modelMatrix*vec4(transformed,1.)', 'modelMatrix*nativePlacedPosition')
      .replace('mat3(modelViewMatrix)*objectNormal', 'mat3(modelViewMatrix)*nativePlacedNormal')
      .replace('projectionMatrix*modelViewMatrix*vec4(transformed,1.)', 'projectionMatrix*modelViewMatrix*nativePlacedPosition');
    const authoredVertex=installAuthoredVertexFeatures(material,extras.gameVariables);
    const lateStencil=' #ifdef NATIVE_STENCIL_LAST\n color=nativeFaceColor(color);';
    if(!material.fragmentShader.includes(lateStencil))throw Error('Character color transform shader placement changed');
    material.fragmentShader='uniform float characterHitRed;\nuniform vec3 characterStatusAdd;\n'+material.fragmentShader.replace(lateStencil,
      ' color.rgb+=characterStatusAdd*color.a;\n color.r+=characterHitRed*color.a;\n'+lateStencil);
    material.uniforms.characterHitRed={value:0};
    material.uniforms.characterStatusAdd={value:new THREE.Vector3()};
    const unsupported = ['enableGlow', 'enableGlowDirectional', 'enableGlowSpherical']
      .filter(name => extras.gameVariables?.booleans?.[name] === true);
    for (const name of unsupported) this.diagnostics.unsupportedAuthoredFeatures[name] = (this.diagnostics.unsupportedAuthoredFeatures[name] ?? 0) + 1;
    material.userData.battleMaterialPolicy = {canvasOutput: 'display-rgb', normalLookup: 'view-model-normal',
      nativeGamma300State: 'unobserved', specularFinalize: '341f52:8b8370..8b8520', instanceMatricesApplied: true,
      androidFragmentReferenceSha256: '4e3bc1eabeffbf8e685799a996d0c51e75eccc5b4322c7fbf4fa7a50943c2f48', authoredVertexFeatures:authoredVertex,unsupportedAuthoredFeatures: unsupported};
    material.depthFunc = THREE.LessEqualDepth; material.needsUpdate = true;
    // Current flatbuffer material mode5 is straight SRC_ALPHA on both
    // channels (native590bac/76b340), distinct from source premultiplied mode0.
    if(extras.gameBlendMode===5){material.transparent=true;material.depthWrite=false;material.premultipliedAlpha=false;
      material.blending=THREE.CustomBlending;material.blendEquation=material.blendEquationAlpha=THREE.AddEquation;
      material.blendSrc=material.blendSrcAlpha=THREE.SrcAlphaFactor;material.blendDst=material.blendDstAlpha=THREE.OneMinusSrcAlphaFactor;
      material.userData.battleMaterialPolicy.nativeMode5Blend='SRC_ALPHA/ONE_MINUS_SRC_ALPHA, both RGB and alpha';}
    // Mode6 is additive SRC_ALPHA/ONE on both channels (same table 0x2350f8/0x235114/0x235130;
    // private/battle-spray-native-20261117/material-blend-native.json), e.g. the gem spawner glow.
    if(extras.gameBlendMode===6){material.transparent=true;material.depthWrite=false;material.premultipliedAlpha=false;
      material.blending=THREE.CustomBlending;material.blendEquation=material.blendEquationAlpha=THREE.AddEquation;
      material.blendSrc=material.blendSrcAlpha=THREE.SrcAlphaFactor;material.blendDst=material.blendDstAlpha=THREE.OneFactor;
      material.userData.battleMaterialPolicy.nativeMode6Blend='SRC_ALPHA/ONE, both RGB and alpha';}
    // Mode2 multiplies: DST_COLOR/ONE_MINUS_SRC_ALPHA with the add equation (same tables; factor 6 is
    // GL_DST_COLOR in the enum table 0x237f38), e.g. the faint shadow disc 'sd' under the spawn pads.
    if(extras.gameBlendMode===2){material.transparent=true;material.premultipliedAlpha=false;
      material.blending=THREE.CustomBlending;material.blendEquation=material.blendEquationAlpha=THREE.AddEquation;
      material.blendSrc=material.blendSrcAlpha=THREE.DstColorFactor;material.blendDst=material.blendDstAlpha=THREE.OneMinusSrcAlphaFactor;
      material.userData.battleMaterialPolicy.nativeMode2Blend='DST_COLOR/ONE_MINUS_SRC_ALPHA, both RGB and alpha';}
    this.diagnostics.materials++; const shader = extras.gameShader ?? 'unspecified';
    this.diagnostics.shaderFamilies[shader] = (this.diagnostics.shaderFamilies[shader] ?? 0) + 1;
    return material;
  }
  bindActorRoot(root,actor,direction){bindAuthoredVertexActor(root,actor,direction);}
  // 0x895ecc: a status with UseColorMod adds its colour to the body.
  setStatusColor(actor,add){
    const key=add?add.join():'';
    if(key===(actor.statusColorKey??''))return;
    actor.statusColorKey=key;
    actor.statusMaterials??=[...new Set(this.materialsOf(actor.root).map(material=>material.uniforms?.characterStatusAdd).filter(Boolean))];
    for(const uniform of actor.statusMaterials)uniform.value.set(...(add??[0,0,0]).map(value=>value/255));
  }
  materialsOf(root){
    const out=[];
    root.traverse(node=>{for(const material of Array.isArray(node.material)?node.material:[node.material])if(material)out.push(material);});
    return out;
  }
  setHitFeedback(actor,pulse,timeMs){
    const red=heroHitRed(pulse,timeMs);
    if(red===(actor.hitRed??0))return;
    actor.hitRed=red;
    if(!actor.hitMaterials){
      const uniforms=new Set();actor.root.traverse(node=>{
        for(const material of Array.isArray(node.material)?node.material:[node.material]){
          if(material?.uniforms?.characterHitRed)uniforms.add(material.uniforms.characterHitRed);
        }
      });actor.hitMaterials=[...uniforms];
    }
    for(const uniform of actor.hitMaterials)uniform.value=red/255;
  }
}
