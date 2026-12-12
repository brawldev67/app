// Exact Surge default source geometry; native70.757 / asset70.820.1.
const SOURCE = {
  "assetVersion": "70.820.1",
  "resourceId": 16000038,
  "skinId": 29000184,
  "confName": "PowerLevelerDefault",
  "geo": {
    "file": "surge_geo-8fe3ee714720.glb.gz",
    "source": "sc3d/surge_geo.glb",
    "sourceSha256": "df7ebaf11e80a015c0b5f2dbad2f5873ba8a7f73f27c7f699a8d783fa08378e7",
    "sha256": "7c28ae3e3191196a2fc21608bb75c6d76b064eba02e71afcfaff8c2a053498cd"
  },
  "meshes": [
    {
      "nodeIndex": 24,
      "meshIndex": 10,
      "name": "earsGeo_transform_state_0_1_2:PIV",
      "stageCharacters": [
        "0",
        "1",
        "2"
      ]
    },
    {
      "nodeIndex": 25,
      "meshIndex": 11,
      "name": "bottlesGeo_transform_state_0_1:PIV",
      "stageCharacters": [
        "0",
        "1"
      ]
    },
    {
      "nodeIndex": 46,
      "meshIndex": 0,
      "name": "wingsGeo_transform_state_2_3_4:PIV",
      "stageCharacters": [
        "2",
        "3",
        "4"
      ]
    },
    {
      "nodeIndex": 47,
      "meshIndex": 1,
      "name": "backpackGeowingsGeo_transform_state_2_3_4:PIV",
      "stageCharacters": [
        "2",
        "3",
        "4"
      ]
    },
    {
      "nodeIndex": 48,
      "meshIndex": 2,
      "name": "starGeo_transform_state_0_3:PIV",
      "stageCharacters": [
        "0",
        "3"
      ]
    },
    {
      "nodeIndex": 49,
      "meshIndex": 3,
      "name": "helmetGeo_transform_state_3_4:PIV",
      "stageCharacters": [
        "3",
        "4"
      ]
    },
    {
      "nodeIndex": 50,
      "meshIndex": 4,
      "name": "head_gemGeo_transform_state_3:PIV",
      "stageCharacters": [
        "3"
      ]
    },
    {
      "nodeIndex": 51,
      "meshIndex": 5,
      "name": "head_deco_smallGeo_transform_state_3:PIV",
      "stageCharacters": [
        "3"
      ]
    },
    {
      "nodeIndex": 52,
      "meshIndex": 6,
      "name": "glassesGeo_transform_state_0_3_4:PIV",
      "stageCharacters": [
        "0",
        "3",
        "4"
      ]
    },
    {
      "nodeIndex": 53,
      "meshIndex": 13,
      "name": "sword_baseGeo_transform_state_4:PIV",
      "stageCharacters": [
        "4"
      ]
    },
    {
      "nodeIndex": 54,
      "meshIndex": 14,
      "name": "laser_outGeo_transform_state_4:PIV",
      "stageCharacters": [
        "4"
      ]
    },
    {
      "nodeIndex": 55,
      "meshIndex": 15,
      "name": "laser_inGeo_transform_state_4:PIV",
      "stageCharacters": [
        "4"
      ]
    },
    {
      "nodeIndex": 56,
      "meshIndex": 16,
      "name": "head_deco_bigGeo_transform_state_4:PIV",
      "stageCharacters": [
        "4"
      ]
    }
  ]
};
// Native v70.757 c08030..c080c4 updates the geometry mask only when
// Character+358 differs from CharacterModel+2d0. The observed source
// reference starts at a complete adjacent grade change, never at first sight.
const own = (object,key) => Object.prototype.hasOwnProperty.call(object??{},key);
const integer = value => Number.isInteger(value) && Number.isFinite(value);
const validGeneration = value => typeof value==='string'&&value.length>0 || integer(value);
// Every Surge skin (user 11/29: hidden parts were shown): the stage meshes are found by their source node names
// "<part>_transform_state_<stages>" (SOURCE above is the default skin's list of them).
function exactModel(model,assetVersion){
  return assetVersion===SOURCE.assetVersion && model?.brawlerId===SOURCE.resourceId;
}
function geometryOf(model){return model?.geo?.sha256??null;}
function actorIdentity(object){
  if(![object.objectId,object.playerIndex,object.teamIndex].every(integer))return null;
  return [object.objectId,object.resourceId,object.playerIndex,object.teamIndex,object.skinOverride?.id].join(':');
}
function sourceObject(object,model,assetVersion){
  return exactModel(model,assetVersion) && object?.kind==='character' && object.resourceId===SOURCE.resourceId &&
    !object.heroForm && !object.shadowClone && object.renderState?.characterType===0;
}
export function advanceSurgeStageVisibility({frame,object,model,previous=null,assetVersion,generation}){
  if(!sourceObject(object,model,assetVersion))return null;
  const s=object.renderState,identity=actorIdentity(object),grade=s.field_358;
  const observed=frame?.complete===true && frame.preview!==true && integer(frame.tick) &&
    Number.isFinite(frame.timeMs) && frame.timeMs>=0 && validGeneration(generation) && identity &&
    Number.isFinite(object.health) && object.health>0 && object.statusEffectState?.stasis===false &&
    own(s,'field_358') && integer(grade) && grade>=0 && grade<=3 && typeof s.flag_346==='boolean';
  if(!observed)return null;
  const state={kind:'surge-observed-stage',identity,generation,tick:frame.tick,timeMs:frame.timeMs,grade,
    assetVersion:SOURCE.assetVersion,geometrySha256:geometryOf(model),known:false,stageCharacter:null};
  const continuous=previous?.kind===state.kind && previous.identity===identity && previous.generation===generation &&
    previous.assetVersion===SOURCE.assetVersion && previous.geometrySha256===state.geometrySha256 &&
    integer(previous.tick) && previous.tick===frame.tick-1 && Number.isFinite(previous.timeMs) && previous.timeMs<=frame.timeMs &&
    integer(previous.grade) && previous.grade>=0 && previous.grade<=3;
  // First sight (or after a gap): the mask of the current grade. The native cache before the first observed change
  // is not received; showing every stage's parts at once was wrong (user 11/29).
  if(!continuous)return {...state,known:true,stageCharacter:s.flag_346?'4':String(grade+1),
    changedAtTick:frame.tick,changedFromGrade:null,changedToGrade:grade,hyperchargeAtChange:s.flag_346};
  if(previous.grade!==grade){
    // c01d78 selects ASCII'4' for PowerLevelsType1 with the observed HC flag;
    // otherwise its input is field358+ASCII'1'. Same-grade HC changes do not
    // invoke that native branch, so they do not replace an established mask.
    return {...state,known:true,stageCharacter:s.flag_346?'4':String(grade+1),
      changedAtTick:frame.tick,changedFromGrade:previous.grade,changedToGrade:grade,hyperchargeAtChange:s.flag_346};
  }
  if(previous.known===true && ['1','2','3','4'].includes(previous.stageCharacter)){
    return {...state,known:true,stageCharacter:previous.stageCharacter,changedAtTick:previous.changedAtTick,
      changedFromGrade:previous.changedFromGrade,changedToGrade:previous.changedToGrade,hyperchargeAtChange:previous.hyperchargeAtChange};
  }
  return state;
}
export function surgeStageVisibilityPayload(state){
  if(state?.known!==true || state.kind!=='surge-observed-stage' || !['1','2','3','4'].includes(state.stageCharacter))return null;
  return {kind:'surge-source-mesh-visibility',assetVersion:SOURCE.assetVersion,nativeVersion:'70.757',
    geometrySha256:state.geometrySha256,identity:state.identity,generation:state.generation,tick:state.tick,
    receivedGrade:state.grade,stageCharacter:state.stageCharacter,changedAtTick:state.changedAtTick,
    changedFromGrade:state.changedFromGrade,changedToGrade:state.changedToGrade,hyperchargeAtChange:state.hyperchargeAtChange,
    basis:'complete-adjacent-observed-grade-change; native stage-mask branch; unchanged-grade HC keeps that mask',
    originalNativeModelCacheRecovered:false};
}
// The converted geometry has one mesh per bound source node. Match the
// parser's original node/mesh associations; sanitized Three.js names are not
// used as an identity substitute. Other nodes, skeletons and actor UI are untouched.
function stagesOfName(name){
  const match=/_transform_state_((?:\d_?)+)/.exec(typeof name==='string'?name:'');
  return match?match[1].split('_').filter(Boolean):null;
}
function binding(actor){
  if(actor.surgeStageMeshBinding?.root===actor.root)return actor.surgeStageMeshBinding;
  const records=[];
  actor.root.traverse(node=>{
    if(!node.isMesh)return;
    let stages=null;
    for(let at=node;at&&at!==actor.root.parent&&!stages;at=at.parent)stages=stagesOfName(at.name);
    if(stages)records.push({node,spec:{name:node.name,stageCharacters:stages},originalVisible:node.visible});
  });
  const value={root:actor.root,supported:records.length>0,records,sourceMeshCount:records.length};
  actor.surgeStageMeshBinding=value;return value;
}
export function applySurgeStageVisibility(actor,object){
  if(!exactModel(actor?.spec,SOURCE.assetVersion))return null;
  const b=binding(actor);
  if(!b.supported)return {supported:false,reason:'surge-source-mesh-association-unavailable',matched:b.records.length,expected:b.sourceMeshCount};
  const p=object?.surgeSourceVisibility,s=object?.renderState,identity=actorIdentity(object??{});
  const active=sourceObject(object,actor.spec,SOURCE.assetVersion) && p?.kind==='surge-source-mesh-visibility' &&
    p.assetVersion===SOURCE.assetVersion && p.nativeVersion==='70.757' && p.geometrySha256===geometryOf(actor.spec) &&
    p.identity===identity && p.receivedGrade===s?.field_358 && own(s,'field_358') && typeof s.flag_346==='boolean' &&
    Number.isFinite(object.health) && object.health>0 && object.statusEffectState?.stasis===false && ['1','2','3','4'].includes(p.stageCharacter);
  const changed=[],hidden=[];
  for(const {node,spec,originalVisible} of b.records){
    const visible=active?originalVisible!==false&&spec.stageCharacters.includes(p.stageCharacter):originalVisible;
    if(node.visible!==visible)changed.push(spec.name);
    node.visible=visible;if(!visible)hidden.push(spec.name);
  }
  return {supported:true,active:Boolean(active),stageCharacter:active?p.stageCharacter:null,
    sourceMeshCount:b.sourceMeshCount,hidden,changed,reason:active?'observed-source-stage-mask':'native-stage-cache-unobserved; source geometry visibility restored'};
}
