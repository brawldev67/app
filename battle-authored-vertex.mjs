import * as THREE from '/assets/vendor/three/build/three.module.js';

// Original Android uber.vert.shader, specializations2016/2008/2006 and2012.
// These transformations are after skinning. The model's texture/UV is retained.
const bindings=new WeakMap();
const point=' #ifdef NATIVE_CLIP_PLANE\n nativeClipDistance';
const materialList=node=>Array.isArray(node.material)?node.material:node.material?[node.material]:[];
export function authoredVertexSettings(variables={}){
  const b=variables.booleans??{},f=variables.floats??{};
  if(!b.enableFlattenOverride&&!b.enableSnapAngle&&!b.enableIngameVertexOffset)return null;
  return {flatten:b.enableFlattenOverride===true,snap:b.enableSnapAngle===true&&Number.isFinite(f.snapAngleIngame)&&f.snapAngleIngame!==0,
    snapDegrees:f.snapAngleIngame??0,offset:b.enableIngameVertexOffset===true,
    outlineLift:b.hasNormalOutline?(f.outlineWidth??0)*(f.outlineIngameMul??1):0};
}
export function installAuthoredVertexFeatures(material,variables){
  const s=authoredVertexSettings(variables);if(!s)return false;
  if(!material.vertexShader.includes(point))throw Error('Authored vertex insertion contract changed');
  const declarations=`uniform mat4 nativeAuthoredActor;uniform mat4 nativeAuthoredInverse;
uniform float nativeAuthoredViewSign;uniform float nativeAuthoredYSign;
uniform float nativeAuthoredSnapDegrees;uniform float nativeAuthoredOutlineLift;\n`;
  const code=` vec4 authoredWorld=modelMatrix*nativePlacedPosition;
 vec4 authoredLocal=nativeAuthoredInverse*authoredWorld;
 authoredLocal.y+=nativeAuthoredOutlineLift;
 ${s.flatten?`authoredLocal.z*=.5;
 vec3 authoredNormal=transpose(mat3(nativeAuthoredActor))*mat3(modelMatrix)*nativePlacedNormal;
 authoredNormal.z*=2.;
 nativePlacedNormal=inverse(mat3(modelMatrix))*normalize(transpose(mat3(nativeAuthoredInverse))*authoredNormal);`:''}
 ${s.snap?`float authoredStep=radians(-nativeAuthoredViewSign*nativeAuthoredSnapDegrees);
 vec3 authoredForward=normalize(nativeAuthoredActor[2].xyz);
 float authoredAngle=-(mod(atan(nativeAuthoredYSign*authoredForward.z,authoredForward.x)-authoredStep*.25,authoredStep)-authoredStep);
 float authoredCos=cos(authoredAngle),authoredSin=sin(authoredAngle);
 authoredLocal.xz=mat2(authoredCos,-authoredSin,authoredSin,authoredCos)*authoredLocal.xz;`:''}
 authoredWorld=nativeAuthoredActor*authoredLocal;
 ${s.offset?`vec3 authoredRelative=authoredWorld.xyz-nativeAuthoredActor[3].xyz;
 authoredRelative.y-=70./300.;
 authoredRelative.z+=nativeAuthoredYSign*nativeAuthoredViewSign*(-105./300.);
 float authoredTilt=radians(nativeAuthoredYSign*nativeAuthoredViewSign*35.);
 float authoredTiltCos=cos(authoredTilt),authoredTiltSin=sin(authoredTilt);
 authoredRelative.yz=mat2(authoredTiltCos,authoredTiltSin,-authoredTiltSin,authoredTiltCos)*authoredRelative.yz;
 authoredWorld.xyz=authoredRelative+nativeAuthoredActor[3].xyz;`:''}
 nativePlacedPosition=inverse(modelMatrix)*authoredWorld;
`;
  material.vertexShader=declarations+material.vertexShader.replace(point,code+point);
  Object.assign(material.uniforms,{nativeAuthoredActor:{value:new THREE.Matrix4()},nativeAuthoredInverse:{value:new THREE.Matrix4()},
    nativeAuthoredViewSign:{value:1},nativeAuthoredYSign:{value:-1},nativeAuthoredSnapDegrees:{value:s.snapDegrees},nativeAuthoredOutlineLift:{value:s.outlineLift}});
  material.userData.nativeAuthoredVertex=s;
  const before=material.onBeforeRender;
  material.onBeforeRender=function(renderer,scene,camera,geometry,object,...rest){
    before?.call(this,renderer,scene,camera,geometry,object,...rest);
    const binding=bindings.get(this);let actor=binding?.actor;
    if(!actor){actor=object;while(actor?.parent&&!actor.parent.isScene)actor=actor.parent;}
    if(!actor)return;actor.updateWorldMatrix(true,false);
    this.uniforms.nativeAuthoredActor.value.copy(actor.matrixWorld);this.uniforms.nativeAuthoredInverse.value.copy(actor.matrixWorld).invert();
    this.uniforms.nativeAuthoredViewSign.value=camera.matrixWorldInverse.elements[0]>0?1:-1;
    this.uniforms.nativeAuthoredYSign.value=binding?.ySign??-1;this.uniformsNeedUpdate=true;
  };
  return true;
}
export function bindAuthoredVertexActor(root,actor,direction='row-down'){
  root.traverse(node=>{for(const material of materialList(node))if(material.userData?.nativeAuthoredVertex)
    bindings.set(material,{actor,ySign:direction==='row-up'?1:-1});});
}
// Use the same affine expressions for atlas bounds. Flatten/snap/offset can
// otherwise move a correctly shaded mesh outside its pre-transform crop.
export function authoredVertexContexts(mesh,camera){
  const contexts=materialList(mesh).map(material=>{
    const settings=material.userData?.nativeAuthoredVertex,binding=bindings.get(material);if(!settings||!binding)return null;
    binding.actor.updateWorldMatrix(true,false);const matrix=binding.actor.matrixWorld.clone();
    return {settings,matrix,inverse:matrix.clone().invert(),viewSign:camera.matrixWorldInverse.elements[0]>0?1:-1,ySign:binding.ySign};
  });
  return contexts.some(Boolean)?contexts:[];
}
export function transformAuthoredVertexPoint(value,{settings:s,matrix,inverse,viewSign,ySign}){
  value.applyMatrix4(inverse);value.y+=s.outlineLift;if(s.flatten)value.z*=.5;
  if(s.snap){const e=matrix.elements,step=-viewSign*s.snapDegrees*Math.PI/180,heading=Math.atan2(ySign*e[10],e[8]);
    const argument=heading-step*.25,angle=-(argument-step*Math.floor(argument/step)-step),c=Math.cos(angle),sn=Math.sin(angle),x=value.x,z=value.z;
    value.x=c*x+sn*z;value.z=-sn*x+c*z;}
  value.applyMatrix4(matrix);
  if(s.offset){const e=matrix.elements,y=value.y-e[13]-70/300,z=value.z-e[14]+ySign*viewSign*(-105/300),angle=ySign*viewSign*35*Math.PI/180,c=Math.cos(angle),sn=Math.sin(angle);
    value.y=c*y-sn*z+e[13];value.z=sn*y+c*z+e[14];}
  return value;
}
