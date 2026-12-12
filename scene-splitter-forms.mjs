// Native v70.757 c0e460..c0e718 queues head_s scale 0 for SplitterLegs.
// 897c84..897cd4 multiplies the local pose scale; translation and rotation remain authored.
const SOURCE=Object.freeze({resourceId:16000234,skinId:29000628,confName:'SplitterLegsDefault',
  file:'rt_geo-11b22fa38bfb.glb.gz',source:'sc3d/rt_geo.glb',
  sourceSha256:'c2d08511e25309fb7bff5eb8642c2aa7853ec56cc81d0b6bfb159eb968cb2a95',
  sha256:'b49ac31c3f0bc050eaa85f789d893ff7ae341039e36c8895717a5d9b232cc1a9'});

export function splitterLegsHeadMask(object,spec,binding){
  if(object?.kind!=='character'||object.resourceId!==SOURCE.resourceId||object.skinOverride?.id!==SOURCE.skinId
    ||object.renderState?.characterType!==4||spec?.resourceId!==SOURCE.resourceId||spec.skinId!==SOURCE.skinId
    ||spec.confName!==SOURCE.confName||binding?.resourceId!==SOURCE.resourceId||binding.skinId!==SOURCE.skinId
    ||binding.confName!==SOURCE.confName||binding.characterType!==4||binding.uniquePropertySource!=='IS_SPLITTER'
    ||binding.characterName!=='SplitterLegs'||binding.characterScalePercent!==116||spec.characterScalePercent!==116
    ||spec.geo?.file!==SOURCE.file||spec.geo.source!==SOURCE.source||spec.geo.sourceSha256!==SOURCE.sourceSha256||spec.geo.sha256!==SOURCE.sha256
    ||binding.geometry?.source!==SOURCE.source||binding.geometry.sourceSha256!==SOURCE.sourceSha256||binding.geometry.preparedSha256!==SOURCE.sha256)
    return null;
  return {bone:'head_s',scale:0,source:'native-SplitterLegs-local-head-scale',nativeVersion:'70.757'};
}

export function applySplitterLegsHeadMask(entity,object){
  const request=splitterLegsHeadMask(object,entity?.spec,entity?.template?.binding);
  if(!request)return null;
  const node=entity.root?.getObjectByName(request.bone),elements=node?.matrix?.elements;
  if(!elements||elements.length!==16||!Array.from(elements).every(Number.isFinite))
    return {...request,applied:false,reason:'source-head-bone-unavailable'};
  // Matrix columns encode local rotation times local scale. Native scales all
  // three axes to zero, so the translation and the rest of the actor remain.
  for(const index of [0,1,2,4,5,6,8,9,10])elements[index]=0;
  node.matrixAutoUpdate=false;node.matrixWorldNeedsUpdate=true;
  return {...request,applied:true};
}

