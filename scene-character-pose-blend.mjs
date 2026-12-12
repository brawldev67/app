// Current86dba0, narrowly staged for one bone and two ordered contributions.
// Inputs are the mapped local TRS returned by86f884, before matrix conversion.
// Sampling, name/parent retarget, priorities and application order are separate.
import {nativeCharacterLocalPoseMatrix} from './scene-character-pose.mjs';

const f=Math.fround,fm=(a,b,c)=>f(a*b+c);
const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e7);

// 86f508 ->86f738, restricted to one geometry-only parent whose rotation is
// identity and scale is one. Such SSC parents are present in Mortis geometry
// but absent from walk/attack clips. Preserve the child's zero-scale quaternion.
export function nativeLocalPoseBelowTranslationParent(pose,parentTranslation){
  if(!pose||pose.matrix!==undefined||!vector(pose.rotation,4)||!vector(pose.translation,3)||!vector(pose.scale,3)||!vector(parentTranslation,3))
    throw new TypeError('Explicit source local TRS and translation-only parent required');
  return{rotation:pose.rotation.map(f),translation:pose.translation.map((v,i)=>f(f(v)-f(parentTranslation[i]))),scale:pose.scale.map(f)};
}

export function nativeTwoLayerLocalPoseBlend(contributions){
  if(!Array.isArray(contributions)||contributions.length!==2)throw new TypeError('Exactly two native-ordered contributions required');
  const rows=contributions.map(row=>{
    const pose=row?.pose;
    if(!pose||pose.matrix!==undefined||!vector(pose.rotation,4)||!vector(pose.translation,3)||!vector(pose.scale,3))
      throw new TypeError('Explicit mapped local TRS required; matrix-only pose cannot restore its quaternion');
    if(!Number.isFinite(row.weight)||row.weight<0||row.weight>1)throw new TypeError('Explicit resolved native bone weight required');
    return{weight:f(row.weight),rotation:pose.rotation.map(f),translation:pose.translation.map(f),scale:pose.scale.map(f)};
  });
  const first=rows[0],next=rows[1],rotation=first.rotation.map(v=>f(v*first.weight)),
    translation=first.translation.map(v=>f(v*first.weight)),scale=first.scale.map(v=>f(v*first.weight));
  // NEON dot order: four products, pairwise adds, then the pair sum. The
  // hemisphere reference is the accumulated quaternion, not a separate pose.
  const products=next.rotation.map((v,i)=>f(v*rotation[i]));
  const dot=f(f(products[0]+products[1])+f(products[2]+products[3])),sign=dot<0?-1:1,signedWeight=f(next.weight*sign);
  for(let i=0;i<4;i++)rotation[i]=fm(next.rotation[i],signedWeight,rotation[i]);
  for(let i=0;i<3;i++){
    translation[i]=fm(next.translation[i],next.weight,translation[i]);
    scale[i]=fm(next.scale[i],next.weight,scale[i]);
  }
  // Do not normalize here: whole6e5978 passes this quaternion directly to the
  // separately measured6e5138 matrix builder, including zero-scale inputs.
  return{rotation,translation,scale,localMatrix3x4:nativeCharacterLocalPoseMatrix({rotation,translation,scale}),
    secondQuaternionSign:sign,quaternionNormalized:false};
}
