import {stationaryNpcSourceType,mobileNpcSourceType} from './scene-battle-npc-transform.mjs';

export const NPC_DEFAULT_APPEARANCE_BASIS='explicit source DefaultSkin display override';
const DEFAULT_SCOPE='characters.DefaultSkin only: Hero models and existing default NPC/object bindings';
const skinId=value=>Number.isInteger(value)&&value>=29000000&&value<30000000;
const characterId=value=>Number.isInteger(value)&&value>=16000000&&value<17000000;

/** Source publisher enrich_default_manifest admits NPC rows only when both
 * Character.DefaultSkin name and inventory skin ID agree. This helper accepts
 * that declared bank, and refuses a resource with multiple/malformed rows.
 * It reads metadata only; no owner/skin inference and no cache side effects. */
export function defaultNpcAppearanceCatalog(manifest){
  if(manifest?.scope!==DEFAULT_SCOPE||manifest.prebuilt?.stage!=='default-heroes-published'
    ||!manifest.npcModels||typeof manifest.npcModels!=='object')return null;
  const candidates=new Map(),invalid=new Set();
  for(const [key,row]of Object.entries(manifest.npcModels)){
    const rid=row?.resourceId;if(!characterId(rid))continue;
    if(!skinId(row.skinId)||key!==`${rid}:${row.skinId}`||typeof row.sourceName!=='string'||!row.sourceName){invalid.add(rid);continue;}
    if(!candidates.has(rid))candidates.set(rid,new Set());candidates.get(rid).add(row.skinId);
  }
  const selected=new Map(),ambiguous=[];
  for(const [rid,skins]of candidates){if(invalid.has(rid)||skins.size!==1)ambiguous.push(rid);else selected.set(rid,[...skins][0]);}
  return {selected,ambiguous,basis:NPC_DEFAULT_APPEARANCE_BASIS};
}

/** Keep the wire appearance on the original packet. Static bases without an
 * override use the declared Character.DefaultSkin of their own resource. */
export function defaultNpcAppearanceFrame(frame,scene,manifest,catalog,bindings){
  if(scene?.defaultAppearance!==true||scene.assetVersion!==manifest?.assetVersion||!Array.isArray(frame?.objects))return frame;
  if(catalog===undefined)catalog=defaultNpcAppearanceCatalog(manifest);
  if(!catalog)return frame;
  const overrides=[];
  const objects=frame.objects.map(object=>{
    if(object?.kind!=='character'||!characterId(object.resourceId))return object;
    const selected=catalog.selected.get(object.resourceId);
    if(!skinId(selected)||selected===object.skinOverride?.id)return object;
    const receivedType=object.renderState?.characterType,key=`${object.resourceId}:${selected}`;
    const type=stationaryNpcSourceType(receivedType)??mobileNpcSourceType(receivedType);
    const baseDefault=object.skinOverride===null&&type
      &&(manifest.npcModels[key]?.characterTypeSource===type||bindings?.get(key)?.effectiveCharacterTypes?.includes(receivedType));
    if(!skinId(object.skinOverride?.id)&&!baseDefault)return object;
    const original=object.sourceSkinOverride??object.skinOverride;
    overrides.push({objectId:object.objectId,resourceId:object.resourceId,
      sourceSkinId:original?.id??null,displaySkinId:selected});
    return {...object,sourceSkinOverride:original,
      skinOverride:{...object.skinOverride,id:selected,reference:[29,selected-29000000]},
      skinBinding:'explicit-source-default-skin-display-override',
      npcAppearanceBinding:{basis:manifest.npcModels[`${object.resourceId}:${selected}`]?.initialSkinBasis??NPC_DEFAULT_APPEARANCE_BASIS,resourceId:object.resourceId,
        sourceSkinId:original?.id??null,displaySkinId:selected,wireSkinEqualityClaimed:false}};
  });
  if(!overrides.length)return frame;
  return {...frame,objects,defaultNpcAppearance:{basis:NPC_DEFAULT_APPEARANCE_BASIS,
    originalFrameModified:false,wireSkinEqualityClaimed:false,overriddenObjects:overrides.length,overrides}};
}
