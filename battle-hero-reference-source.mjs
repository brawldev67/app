import {animationSample} from './battle-timeline.mjs';

export const REFERENCE_PORTRAIT_PREFIX='model-reference/';
const safeFile=value=>typeof value==='string'&&value.length>0&&!value.includes('..')&&!/^(?:[a-z]+:|\/|\\)/i.test(value)&&!value.includes('\\');
const identityMatches=(portrait,model)=>portrait&&model&&portrait.brawlerId===model.brawlerId
  &&portrait.sourceName===model.sourceName&&portrait.geometrySha256===model.geo?.sha256;

/** Keep the native portrait bank immutable and fill only declared defaults. */
export function withDefaultReferencePortraits(portraits,modelManifest){
  const models={...portraits.models},defaults=new Set(Object.values(modelManifest.defaultSkins??{}).filter(Number.isInteger));
  const resources=new Map(),added=[],retained=[],unavailable=[];
  for(const skinId of defaults){
    const key=String(skinId),model=modelManifest.models?.[key];
    if(!model?.geo||!safeFile(model.geo.file)||!Number.isInteger(model.brawlerId)){unavailable.push(skinId);continue;}
    if(identityMatches(models[key],model)){retained.push(skinId);continue;}
    let idle=model.clips?.idle??null;
    // An unselected authored Idle variant is intentionally left in bind pose.
    try{if(!safeFile(idle?.file)||!animationSample(idle,0))idle=null;}catch{idle=null;}
    const kind=idle?'ingame-idle-reference':'source-bind-pose-reference';
    const resourceFile=REFERENCE_PORTRAIT_PREFIX+skinId+'/'+(idle?'idle':'geometry');
    resources.set(resourceFile,(idle??model.geo).file);
    const clip=idle?{...idle,file:resourceFile}:{file:resourceFile,source:model.geo.source,sourceColumn:null,
      animation:{staticPose:true},startFrame:0,endFrame:0,speed:1,looping:false,faceFreezeFrame:-1};
    models[key]={skinId,brawlerId:model.brawlerId,sourceName:model.sourceName,geometrySha256:model.geo.sha256,
      scalePercent:100,characterOffsetsPercent:[0,0],skinOffsetsPercent:[0,0],clip,face:null,
      nativeAnimationId:null,battleIntroVFX:false,lobbyEffect:null,originalLobbyPoseVerified:false,
      referencePortrait:{kind,modelSkinId:skinId,placement:'source pose bounds fitted to the existing portrait camera',
        face:'existing ingame default face PNG; no LobbyLoopFace claim',originalLobbyPoseVerified:false}};
    added.push({skinId,kind});
  }
  return {manifest:{...portraits,models,referencePortraits:{defaultSkins:defaults.size,added,retained,unavailable,
    originalLobbyPoseVerified:false,originalPortraitEntriesPreserved:Object.keys(portraits.models??{}).length}},resources};
}

/** Explicit source DefaultSkin aliases use the same prepared visual identity. */
export function referencePortraitRequest(manifest,portraits,{skinId,brawlerId,instanceKey=String(skinId),phaseStep=0}={}){
  const source=portraits.models?.[String(skinId)],model=manifest.models?.[String(skinId)];
  if(!source?.referencePortrait)return null;
  if(manifest.defaultSkins?.[String(brawlerId)]!==skinId||!identityMatches(source,model))
    throw Error('Explicit default-skin reference portrait binding required');
  return {skinId,brawlerId:model.brawlerId,instanceKey:String(instanceKey),phaseStep,sourceBrawlerId:brawlerId};
}

/** Viewer fit, not recovered native BattleIntroScale/offset metadata. */
export function referencePortraitFit(min,max,{width=320,height=322,verticalFovDegrees=20,distance=Math.hypot(5,105),fill=.78}={}){
  if(!Array.isArray(min)||!Array.isArray(max)||min.length!==3||max.length!==3||![...min,...max,width,height,distance,fill].every(Number.isFinite)
    ||width<=0||height<=0||distance<=0||fill<=0||fill>1)throw Error('Finite source portrait bounds required');
  const dimensions=max.map((value,index)=>Math.max(0,value-min[index]));
  if(!(dimensions[0]>0||dimensions[1]>0))throw Error('Nonempty source portrait bounds required');
  const visibleHeight=2*distance*Math.tan(verticalFovDegrees*Math.PI/360),visibleWidth=visibleHeight*width/height;
  const scale=Math.min(dimensions[0]>0?visibleWidth*fill/dimensions[0]:Infinity,dimensions[1]>0?visibleHeight*fill/dimensions[1]:Infinity);
  const center=min.map((value,index)=>(value+max[index])/2);
  return {scale,position:center.map(value=>-value*scale),bounds:[min,max],nativePlacementVerified:false,
    policy:'fit source Idle/bind-pose bounds to78% of the existing portrait camera; centre in the card'};
}
