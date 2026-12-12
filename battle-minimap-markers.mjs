import {sha256Hex} from './battle-digest.mjs';
import {nativeFullInvisible} from './battle-visibility.mjs';

// This paints on an already-drawn terrain image. project() returns UV for the
// FULL image: do not add the frame border, viewport offset or another Y flip.
export class BattleMinimapMarkers{
  constructor({base=new URL('./minimap-markers/',import.meta.url)}={}){
    this.base=base;this.images=new Map();this.disposed=false;
    this.diagnostics={status:'loading',visible:0,skipped:{},source:'current Character IsPicto still/last frame',
      colorPolicy:'authored picto colors; no invented team tint',positionPolicy:'current supplied frame only; no retained unseen positions',
      projection:'caller full-image UV reference',originalNativeProjectionRecovered:false,originalVisibilityHistoryRecovered:false,
      hiddenPolicy:'explicit hidden/full-invisible and unknown visibility inputs are excluded',npcExceptionsSupported:false};
    this.ready=this.prepare();
  }
  prepare(){
    if(this.task)return this.task;
    this.task=(async()=>{
      const response=await fetch(new URL('manifest.json',this.base));if(!response.ok)throw Error('Minimap marker source HTTP '+response.status);
      const manifest=await response.json();
      if(manifest.format!=='bsinfo-native-minimap-markers'||manifest.assetVersion!=='70.820.1'||manifest.nativeVersion!=='70.757')throw Error('Unknown minimap marker source version');
      await Promise.all(Object.entries(manifest.icons).map(async([id,spec])=>{
        if(!/^\d+-[a-f0-9]{12}\.png$/.test(spec.file))throw Error('Invalid minimap marker filename');
        const result=await fetch(new URL(spec.file,this.base));if(!result.ok)throw Error('Minimap marker PNG HTTP '+result.status);
        const bytes=await result.arrayBuffer();if(bytes.byteLength!==spec.bytes||await sha256Hex(bytes)!==spec.sha256)throw Error('Minimap marker source hash differs');
        const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'})),image=new Image();
        try{image.src=url;await image.decode();if(!this.disposed)this.images.set(Number(id),image);}finally{URL.revokeObjectURL(url);}
      }));
      this.manifest=manifest;if(!this.disposed)Object.assign(this.diagnostics,{status:'ready',preparedCharacters:this.images.size,nativeKinds:manifest.nativeKinds,
        sourceImageExtentUnits:manifest.imageExtentUnits,childPhasePolicy:'static root still/last; nested phase0 reference'});return true;
    })().catch(error=>{this.diagnostics.status='error';this.diagnostics.error=error.message;return false;});return this.task;
  }
  draw(ctx,{frame,project,width=ctx.canvas.width,height=ctx.canvas.height,roster=[],viewTeamIndex,ownObjectId=null,mapZoom=1,spectator=true}={}){
    const d=this.diagnostics;d.visible=0;d.markers=[];d.skipped={};
    const skip=reason=>{d.skipped[reason]=(d.skipped[reason]??0)+1;};
    if(this.disposed||d.status!=='ready'||frame?.preview===true||!frame)return d;
    if(typeof project!=='function'||![width,height,mapZoom].every(Number.isFinite)||width<=0||height<=0||mapZoom<0)throw Error('Full-image minimap projection and positive drawing dimensions required');
    const players=new Map(roster.map(row=>[row.playerIndex,row]));if(!players.size){skip('roster-unavailable');return d;}
    const candidates=[];
    for(const object of frame.objects??[]){
      const raw=object.renderState??object.raw??{},row=players.get(object.playerIndex),type=raw.characterType;
      if(object.kind!=='character'||![0,26].includes(type)||!row||row.brawlerId!==object.resourceId){skip('outside-roster-Hero');continue;}
      if(!(Number.isFinite(object.health)&&object.health>0)||object.dead===true||object.alive===false){skip('not-alive');continue;}
      if(object.bodyComplete===false||object.partial===true||object.complete===false){skip('partial-object');continue;}
      if(object.visible===false||object.hidden===true){skip('explicitly-hidden');continue;}
      const hidden=nativeFullInvisible({...object.statusEffectState,flag240:raw.flag_240??(raw.hasFlags_240===false?false:undefined),field250:raw.field_250,field258:raw.field_258});
      if(hidden!==false){skip(hidden===true?'full-invisible':'visibility-input-unavailable');continue;}
      const position=object.position;if(!Number.isFinite(position?.x)||!Number.isFinite(position?.y)){skip('position-unavailable');continue;}
      const image=this.images.get(object.resourceId),spec=this.manifest.icons[object.resourceId];if(!image||!spec){skip('source-picto-unprepared:'+object.resourceId);continue;}
      const own=Number.isSafeInteger(ownObjectId)&&object.objectId===ownObjectId,knownTeam=Number.isInteger(viewTeamIndex)&&Number.isInteger(object.teamIndex),ally=knownTeam&&object.teamIndex===viewTeamIndex;
      if(!spectator&&!own&&!ally){skip('player-view-enemy-sight-gate-unbound');continue;}
      const style=own?'own':ally?'ally':'enemy',uv=project(position);
      if(!uv||![uv.x,uv.y].every(Number.isFinite)){skip('projection-unavailable');continue;}
      candidates.push({object,image,spec,style,uv,teamClassificationKnown:knownTeam||own});
    }
    const counts=new Map();for(const row of candidates)counts.set(row.object.playerIndex,(counts.get(row.object.playerIndex)??0)+1);
    const [iw,ih]=this.manifest.imageExtentUnits,markerScale=Math.min(.5+.5*mapZoom,2),scale=Math.min(width/iw,height/ih);
    const rows=candidates.filter(row=>{if(counts.get(row.object.playerIndex)===1)return true;skip('ambiguous-player-Hero');return false;});
    // Native 9a77c0 moves kinds 4,0,1,3,2 to the end, in that order.
    // Only the ordinary Hero kinds 0,3,2 are supported here.
    rows.sort((a,b)=>({enemy:0,ally:1,own:2}[a.style]-{enemy:0,ally:1,own:2}[b.style]));
    ctx.save();ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    for(const row of rows){
      const native=this.manifest.nativeKinds[row.style],size=native.maxExtent*markerScale*scale;let x=row.uv.x*width,y=row.uv.y*height,clamped=false;
      if(row.style!=='enemy'){
        const inset=Math.min(this.manifest.friendInset*markerScale,Math.min(iw,ih)/4),mx=inset*width/iw,my=inset*height/ih;
        const dx=x-width/2,dy=y-height/2,divisor=Math.max(1,Math.abs(dx)/(width/2-mx),Math.abs(dy)/(height/2-my));
        clamped=divisor>1;x=width/2+dx/divisor;y=height/2+dy/divisor;
      }
      if(x+size/2<0||x-size/2>width||y+size/2<0||y-size/2>height){skip('outside-capture');continue;}
      const pixelScale=size/row.spec.nominalPixels,center=row.spec.rasterCenterPx;
      ctx.drawImage(row.image,x-center[0]*pixelScale,y-center[1]*pixelScale,row.spec.pixels[0]*pixelScale,row.spec.pixels[1]*pixelScale);d.visible++;
      d.markers.push({objectId:row.object.objectId,playerIndex:row.object.playerIndex,resourceId:row.object.resourceId,nativeKind:native.kind,style:row.style,
        teamClassificationKnown:row.teamClassificationKnown,sourceExport:row.spec.export,sourceFrame:row.spec.rootFrame,uv:{...row.uv},x,y,size,clamped});
    }
    ctx.restore();Object.assign(d,{spectatorGate:spectator?'declared replay-spectator reference':'own/ally only; enemy sight fade unavailable',mapZoom,markerScale,
      positionInput:frame.presentationMotion?'caller presentation frame (interpolation remains reference)':'current observed frame',ownMarkerPolicy:'explicit ownObjectId only; camera focus is not ownership'});return d;
  }
  dispose(){this.disposed=true;this.images.clear();this.diagnostics.status='disposed';}
}
