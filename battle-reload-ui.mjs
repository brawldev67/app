import {sha256Hex} from './battle-digest.mjs';
import {nativeReloadStateAt, nativeReloadSelection, nativeReloadVisibility, sampleNativeReloadGraph,
  nativeReloadMaximum, nativeReloadSlots, nativeReloadHoldMode, nativeHoldCharge1000} from './battle-native-reload.mjs';
import {drawReloadShapeCaps} from './battle-bar-slices.mjs';
import RELOAD_SKILLS from './battle-reload-skills.mjs';

const finiteBox = b => b && [b.x,b.y,b.width,b.height].every(Number.isFinite);
const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
export const RELOAD_LIFT = 1.7;
function leafBounds(manifest,leaves) {
  const bounds=[Infinity,Infinity,-Infinity,-Infinity];
  for(const leaf of leaves){
    const [l,t,r,b]=manifest.shapes[leaf.shapeId].bounds,m=leaf.matrix;
    for(const [x,y]of [[l,t],[r,t],[l,b],[r,b]]){const px=m[0]*x+m[2]*y+m[4],py=m[1]*x+m[3]*y+m[5];bounds[0]=Math.min(bounds[0],px);bounds[1]=Math.min(bounds[1],py);bounds[2]=Math.max(bounds[2],px);bounds[3]=Math.max(bounds[3],py);}
  }
  return bounds;
}

/** User-requested selected-spectator ammo overlay. Native ownership visibility
 * remains separate. It never substitutes health changes or estimates ammo. */
export class BattleReloadUI {
  constructor(canvas,{assetBase='./reload-ui/',presentationScale=1.2,maxPixelRatio=2,liveOnly=false}={}) {
    this.canvas=canvas;this.base=new URL(assetBase,import.meta.url);this.scale=presentationScale;this.maxPixelRatio=maxPixelRatio;this.liveOnly=liveOnly;
    this.images=new Map();this.tinted=new Map();this.bound=false;
    this.overlay=document.createElement('canvas');this.overlay.className='battle-reload-overlay';this.overlay.setAttribute('aria-hidden','true');
    Object.assign(this.overlay.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'3'});
    canvas.parentElement?.appendChild(this.overlay);this.context=this.overlay.getContext('2d');
    this.diagnostics={status:'loading',visible:false,nativeVisibilityFalse:true,spectatorVisibilityOverride:false,
      placement:'source reload child relative to health badge origin',nativeNineSliceParity:false,source:'original sc/ui.sc reload clips',
      shapePolicy:'source horizontal scaling-grid caps; remaining native nine-slice behavior unverified'};
    this.ready=this.load().catch(error=>{this.diagnostics.status='error';this.diagnostics.error=error.message;return false;});
  }
  async load() {
    const response=await fetch(new URL('manifest.json',this.base));if(!response.ok)throw Error('Reload manifest HTTP '+response.status);
    const manifest=await response.json();if(manifest.format!=='bsinfo-native-reload-source-graph')throw Error('Unknown reload bank');
    this.manifest=manifest;
    this.shapeGrids=new Map();
    for(const node of Object.values(manifest.nodes))if(node.scalingGrid&&node.children?.length===1)
      this.shapeGrids.set(node.children[0][0],node.scalingGrid);
    const widthSample=sampleNativeReloadGraph(manifest,{clip:'reload',matrix:[1,0,0,1,0,0],
      slots:[1,2,3].map(index=>({name:'attack_'+index,frame:0,visible:index===1}))});
    const widthBounds=leafBounds(manifest,widthSample.leaves);this.firstSlotWidth=Math.fround(widthBounds[2]-widthBounds[0]);
    await Promise.all(Object.entries(manifest.shapes).map(async([id,spec])=>{
      const r=await fetch(new URL(spec.file,this.base));if(!r.ok)throw Error('Reload shape HTTP '+r.status);
      const bytes=await r.arrayBuffer();if(bytes.byteLength!==spec.bytes||await sha256Hex(bytes)!==spec.sha256)throw Error('Reload source shape hash differs');
      const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'})),image=new Image();
      try{image.src=url;await image.decode();}finally{URL.revokeObjectURL(url);}this.images.set(id,image);
    }));
    // The recorded sidecar belongs to one recording (classic viewer). Live frames carry the ammo
    // themselves (renderAll), so a missing or different sidecar no longer blocks the bank.
    if(this.liveOnly||!manifest.stateSidecar){this.diagnostics.status='ready';return true;}
    try{
      const r=await fetch(new URL(manifest.stateSidecar.file,this.base));if(!r.ok)throw Error('Reload state HTTP '+r.status);
      const bytes=await r.arrayBuffer();if(await sha256Hex(bytes)!==manifest.stateSidecar.sha256)throw Error('Reload sidecar hash differs');
      this.sidecar=JSON.parse(new TextDecoder().decode(bytes));
      if(this.sidecar.format!=='bsinfo-native-reload-state'||this.sidecar.sources.decoded.sha256!==manifest.stateSidecar.decodedFramesSha256)
        throw Error('Reload state source differs');
    }catch(error){this.sidecar=null;this.diagnostics.sidecarError=error.message;}
    this.diagnostics.status='ready';this.prepareTimeline(this.timeline);return true;
  }
  prepareTimeline(timeline) {
    this.timeline=timeline;
    const decoded=timeline?.source?.sourceFiles?.find(row=>row.role==='decoded');
    this.bound=Boolean(this.sidecar&&decoded?.sha256===this.sidecar.sources.decoded.sha256);
    this.diagnostics.recordingBound=this.bound;this.diagnostics.recordingSourceSha256=decoded?.sha256??null;
    return this.bound;
  }
  tint(shapeId,color) {
    const image=this.images.get(String(shapeId));if(!image)throw Error('Reload source shape missing');
    if(color.every((value,index)=>Math.abs(value-(index<4?1:0))<1e-7))return image;
    const key=shapeId+'|'+color.join(',');if(this.tinted.has(key))return this.tinted.get(key);
    const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
    const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(image,0,0);const pixels=c.getImageData(0,0,canvas.width,canvas.height);
    // Canvas exposes straight alpha. This is the equivalent of the SC
    // premultiplied (texture.rgb*mul + add*texture.a)*mul.a shader.
    for(let at=0;at<pixels.data.length;at+=4){
      for(let channel=0;channel<3;channel++)pixels.data[at+channel]=pixels.data[at+channel]*color[channel]+255*color[4+channel];
      pixels.data[at+3]*=color[3];
    }
    c.putImageData(pixels,0,0);this.tinted.set(key,canvas);return canvas;
  }
  render({frame,focusObject,tick=frame?.tick,enabled=true,healthDiagnostics,presentationScale}={}) {
    const width=this.canvas.clientWidth,height=this.canvas.clientHeight,ratio=clamp(devicePixelRatio||1,1,this.maxPixelRatio),c=this.context;
    if(this.overlay.width!==Math.round(width*ratio)||this.overlay.height!==Math.round(height*ratio)){
      this.overlay.width=Math.round(width*ratio);this.overlay.height=Math.round(height*ratio);
    }
    c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,width,height);
    Object.assign(this.diagnostics,{visible:false,spectatorVisibilityOverride:false,reason:'pending',objectId:focusObject?.objectId??null});
    const reject=reason=>{this.diagnostics.reason=reason;return this.diagnostics;};
    if(!enabled)return reject('disabled');if(this.disposed)return reject('disposed');
    if(this.diagnostics.status!=='ready')return reject('assets-pending');if(!this.bound)return reject('recording-not-bound');
    if(!focusObject||focusObject.kind!=='character')return reject('no-selected-hero');
    const actor=this.sidecar.actors[focusObject.objectId];
    if(!actor||actor.resourceId!==focusObject.resourceId||actor.playerIndex!==focusObject.playerIndex)return reject('selected-object-not-source-hero');
    const state=nativeReloadStateAt(this.sidecar,focusObject.objectId,tick);
    if(!state)return reject('ammo-state-unavailable');
    if(!(state.health>0)||!((focusObject.health??focusObject.hp)>0)||focusObject.dead===true||focusObject.alive===false)return reject('selected-hero-dead');
    const health=healthDiagnostics?.objects?.[focusObject.objectId];
    if(!health?.visible||!finiteBox(health.bounds))return reject('health-anchor-unavailable');
    presentationScale ??= health.sourceToCssScale ?? this.scale;
    if(!Number.isFinite(presentationScale)||presentationScale<=0)return reject('presentation-scale-unavailable');
    // Ally/enemy badges share the small source geometry. The player reload
    // transform belongs to the larger green own-player badge.
    const sourceVariant=health.variant==='player'||health.variant==='focused'?'player':'enemy';
    const sourceMatrices=Object.fromEntries(Object.entries(this.manifest.variants[sourceVariant].children).map(([name,spec])=>[name,this.manifest.matrices[spec.matrix].map(Math.fround)]));
    // Source frame0 bounds are explicit input to the proven native selector.
    const selection=nativeReloadSelection({maxAmmo:state.maxAmmo,sourceMatrices,firstSlotWidth:this.firstSlotWidth});
    if(selection.clip!==state.clip)return reject('reload-selector-state-differs');
    const sample=sampleNativeReloadGraph(this.manifest,{variant:sourceVariant,clip:state.clip,slots:state.slots,matrix:selection.matrix,charged:state.charged});
    const bounds=leafBounds(this.manifest,sample.leaves);
    const s=presentationScale,w=(bounds[2]-bounds[0])*s,h=(bounds[3]-bounds[1])*s;
    const origin=health.sourceOrigin;
    if(!origin||![origin.x,origin.y].every(Number.isFinite))return reject('health-source-origin-unavailable');
    const x=origin.x+bounds[0]*s,y=origin.y+bounds[1]*s;
    c.save();c.translate(origin.x,origin.y);c.scale(s,s);
    for(const leaf of sample.leaves)drawReloadShapeCaps(c,this.tint(leaf.shapeId,leaf.color),
      this.manifest.shapes[leaf.shapeId].bounds,this.shapeGrids.get(leaf.shapeId),leaf.matrix);
    c.restore();
    const nativeVisibility=nativeReloadVisibility({objectId:focusObject.objectId,modeOwnObjectId:this.sidecar.scope.modeOwnObjectId});
    Object.assign(this.diagnostics,{visible:true,reason:'selected-spectator-recorded-ammo',nativeVisibility,nativeVisibilityFalse:!nativeVisibility.visible,
      spectatorVisibilityOverride:true,ammo1000:state.ammo1000,maxAmmo:state.maxAmmo,sourceClip:state.clip,sourceFrames:state.slots.map(row=>row.frame),
      sourceVariant,sourceOrigin:{...origin},
      slotVisibility:state.slots.map(row=>row.visible),bounds:{x,y,width:w,height:h},draws:sample.leaves.length,
      nativeNineSliceParity:sample.nativeNineSliceParity,sourceTick:state.tick,rawAmmoPreserved:true});
    return this.diagnostics;
  }
  /** Everyone's ammo bar (user request), under each visible health badge. Ammo is the wire
   * SkillClient+1c of the main attack (renderState.skills[0].field_1c, ammo x 1000); capacity and bar type come
   * from the native SkillData values (battle-reload-skills.mjs). HoldToShoot skills divide the ammo by the
   * maximum (0x87d8a8); hold-aim skills show the received hold ticks. Passive capacity modifiers
   * (types 48/347/348) and the charged tint are not applied. */
  renderAll({frame,enabled=true,healthDiagnostics}={}) {
    const width=this.canvas.clientWidth,height=this.canvas.clientHeight,ratio=clamp(devicePixelRatio||1,1,this.maxPixelRatio),c=this.context;
    if(this.overlay.width!==Math.round(width*ratio)||this.overlay.height!==Math.round(height*ratio)){
      this.overlay.width=Math.round(width*ratio);this.overlay.height=Math.round(height*ratio);
    }
    c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,width,height);
    const d=this.diagnostics;d.visible=false;d.drawn=0;d.mode='live-all';d.skipped={};d.bars=[];
    const skip=reason=>{d.skipped[reason]=(d.skipped[reason]??0)+1;};
    if(!enabled||this.disposed||d.status!=='ready'||!frame||frame.preview===true)return d;
    for(const object of frame.objects??[]){
      if(object.kind!=='character')continue;
      const skill=(object.renderState?.skills??object.characterFx?.state?.skills)?.[0];
      if(!skill||!Number.isInteger(skill.field_1c)){skip('ammo-unavailable');continue;}
      // Some frames carry only skill candidates; the hero's main attack gives the same bar.
      const spec=RELOAD_SKILLS.skills[skill.skillDataId]??RELOAD_SKILLS.heroes[object.resourceId];
      if(!spec){skip('skill-unknown');continue;}
      if(!((object.health??object.hp)>0)){skip('dead');continue;}
      const health=healthDiagnostics?.objects?.[object.objectId];
      if(!health?.visible||!health.sourceOrigin||![health.sourceOrigin.x,health.sourceOrigin.y].every(Number.isFinite)){skip('health-hidden');continue;}
      const scale=health.sourceToCssScale??this.scale;
      if(!Number.isFinite(scale)||scale<=0){skip('scale');continue;}
      // Every badge in the viewer uses the small ally/enemy artwork, focused or not; the
      // 'player' reload transform belongs to the larger own-player badge and lands on the HP number.
      const variant='enemy';
      const sourceMatrices=Object.fromEntries(Object.entries(this.manifest.variants[variant].children)
        .map(([name,item])=>[name,this.manifest.matrices[item.matrix].map(Math.fround)]));
      const maxAmmo=Math.max(nativeReloadMaximum({base:spec[0],modifier48:-1,flat347:0,percent348:0}),Math.ceil(skill.field_1c/1000));
      // 0x8747e0: the base WeaponSkill's (CharacterData+328) AttackPattern 17 also selects the single bar (Angelo).
      const holdPattern=RELOAD_SKILLS.heroes[object.resourceId]?.[1]??null;
      const selection=nativeReloadSelection({maxAmmo,attackPattern:spec[1],useNormalAmmoIndicator:spec[2]===1,useHoldAim:spec[3]===1,
        holdPattern,sourceMatrices,firstSlotWidth:this.firstSlotWidth});
      // Hold-aim skills (Nori, Angelo, ...) fill the bar from the hold ticks. Native reads Character+398, the
      // local player's input float; for other players the received hold ticks (Character+394, tag a5,
      // renderState.field_394) stand in for it (provisional). Without them the bar keeps showing the ammo.
      const hold=nativeReloadHoldMode({attackPattern:spec[1],useHoldAim:spec[3]===1,useNormalAmmoIndicator:spec[2]===1});
      const holdTicks=object.renderState?.field_394;
      const charge1000=hold&&Number.isInteger(holdTicks)&&Number.isInteger(spec[4])
        ?nativeHoldCharge1000({holdTicks,attackPattern:spec[1],customValue:spec[4]}):null;
      const slots=nativeReloadSlots({ammo1000:skill.field_1c,maxAmmo,capacity:selection.capacity,holdToShoot:spec[5]===1,charge1000});
      const sample=sampleNativeReloadGraph(this.manifest,{variant,clip:selection.clip,slots,matrix:selection.matrix});
      // Viewer fit: the in-game bar sits right under the HP bar (user screenshot 2026-11-29), ~RELOAD_LIFT source units higher.
      c.save();c.translate(health.sourceOrigin.x,health.sourceOrigin.y);c.scale(scale,scale);c.translate(0,-RELOAD_LIFT);
      for(const leaf of sample.leaves)drawReloadShapeCaps(c,this.tint(leaf.shapeId,leaf.color),
        this.manifest.shapes[leaf.shapeId].bounds,this.shapeGrids.get(leaf.shapeId),leaf.matrix);
      c.restore();d.drawn++;
      d.bars.push({objectId:object.objectId,clip:selection.clip,source:charge1000!==null?'hold-ticks':spec[5]===1?'hold-to-shoot':'ammo',
        frames:slots.map(row=>row.visible?row.frame:null)});
    }
    d.visible=d.drawn>0;return d;
  }
  dispose(){this.disposed=true;this.overlay.remove();this.images.clear();this.tinted.clear();this.diagnostics.status='disposed';}
}
