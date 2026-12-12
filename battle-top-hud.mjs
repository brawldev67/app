import {sharedBytes, sharedJson} from './battle-shared-bytes.mjs';
import {NativeHudText} from './battle-native-text.mjs';
import {sha256Hex} from './battle-digest.mjs';
import {nativeGoalPresentation} from './battle-native-goal.mjs';
import {nativeLineAdvance} from './battle-native-text-layout.mjs';
import {nativeStageViewport} from './battle-native-stage.mjs';
import {nativeTextRasterScale} from './battle-native-text-raster.mjs';
import {BattleClockUI} from './battle-clock-ui.mjs';
import {attachPressAnimation} from './battle-replay-hud.mjs';
import {BattleModeHUD} from './battle-mode-hud.mjs';

// Source artwork/relative text layout; screen anchoring remains a viewer fit.
export class BattleTopHUD {
  constructor(surface,{spectatingButton,assetBase='./top-hud/'}={}){
    this.surface=surface;this.button=spectatingButton;this.base=new URL(assetBase,import.meta.url);this.images=new Map();
    const fontFamily='BSInfoHealthLilita, BSInfoGameFallback, sans-serif';
    this.text=new NativeHudText({fontFamily});this.goalText=new NativeHudText({maxEntries:12,fontFamily});this.canvas=document.createElement('canvas');this.canvas.className='battle-top-overlay';
    this.clock=new BattleClockUI();this.modeHUD=new BattleModeHUD();
    this.canvas.setAttribute('aria-hidden','true');surface.append(this.canvas);this.ctx=this.canvas.getContext('2d');
    this.buttonCanvas=document.createElement('canvas');this.buttonCanvas.setAttribute('aria-hidden','true');
    this.button.replaceChildren(this.buttonCanvas);this.button.classList.add('source-spectating-button');
    // Press feedback (scale down, spring back). The source clip has a single frame; values are a viewer fit.
    this.pressAbort=new AbortController();attachPressAnimation(this.button,this.pressAbort.signal);
    this.diagnostics={status:'loading',source:'sc/ui.sc',screenAnchoring:'local viewport fit',scores:'not-bound',mode:null};
    this.ready=this.load().catch(error=>{this.diagnostics.status='error';this.diagnostics.error=error.message;return false;});
  }
  async load(){
    const response=await fetch(new URL('manifest.json',this.base));if(!response.ok)throw Error('Top HUD HTTP '+response.status);
    this.manifest=await response.json();if(this.manifest.format!=='bsinfo-native-top-hud')throw Error('Unknown top HUD manifest');
    const texts=await fetch(new URL('texts.json',this.base));if(!texts.ok)throw Error('Spectator texts HTTP '+texts.status);this.spectatorTexts=(await texts.json()).texts;
    const goalResponse=await fetch(new URL('../goal-ui/source.json',this.base));if(!goalResponse.ok)throw Error('Goal HUD HTTP '+goalResponse.status);
    this.goalSource=await goalResponse.json();if(this.goalSource.format!=='bsinfo-native-goal-source')throw Error('Unknown native goal source');
    const fontManifest=await sharedJson(new URL('../goal-ui/fallback-font.json',this.base),'Goal fallback font manifest');
    const fontBytes=await sharedBytes(new URL('../goal-ui/'+fontManifest.file,this.base),'Goal fallback font');
    if(fontBytes.byteLength!==fontManifest.bytes||await sha256Hex(fontBytes)!==fontManifest.sha256)throw Error('Goal fallback font hash differs');
    this.fallbackFont=new FontFace('BSInfoGameFallback',fontBytes);await this.fallbackFont.load();document.fonts.add(this.fallbackFont);
    this.diagnostics.fallbackFont={source:fontManifest.sourceMember,sha256:fontManifest.sha256,nativeFallbackScaleParity:false};
    await Promise.all(Object.entries(this.manifest.variants).map(async([name,spec])=>{
      const r=await fetch(new URL(spec.file,this.base));if(!r.ok)throw Error('Top HUD artwork HTTP '+r.status);
      const bytes=await r.arrayBuffer();if(bytes.byteLength!==spec.bytes||await sha256Hex(bytes)!==spec.sha256)throw Error('Top HUD artwork hash differs');
      const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));const img=new Image();
      try{img.src=url;await img.decode();}finally{URL.revokeObjectURL(url);}this.images.set(name,img);
    }));
    await this.loadScoreStates();
    await this.modeHUD.ready;this.diagnostics.modeHUD=this.modeHUD.diagnostics;
    await this.clock.ready;this.diagnostics.clock=this.clock.diagnostics;this.diagnostics.status='ready';return true;
  }
  // Score panel states (points_gfx_container f0/f1/f2). Optional: without them the f0 artwork above is used.
  async loadScoreStates(){
    this.scoreStates=null;
    try{
      const response=await fetch(new URL('score-states.json',this.base));
      if(!response.ok)throw Error('Score states HTTP '+response.status);
      const manifest=await response.json();
      if(manifest.format!=='bsinfo-native-score-panel-states')throw Error('Unknown score states manifest');
      const images=new Map();
      await Promise.all(Object.entries(manifest.states).flatMap(([panel,frames])=>Object.entries(frames).map(async([frame,state])=>{
        const bytes=await fetch(new URL(state.file,this.base)).then(r=>{if(!r.ok)throw Error('Score state artwork HTTP '+r.status);return r.arrayBuffer();});
        if(bytes.byteLength!==state.bytes||await sha256Hex(bytes)!==state.sha256)throw Error('Score state artwork hash differs');
        const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));const img=new Image();
        try{img.src=url;await img.decode();}finally{URL.revokeObjectURL(url);}
        images.set(panel+':'+frame,img);
      })));
      this.scoreStates={manifest,images};
      this.diagnostics.scoreStates={status:'ready',selection:'native 8fd6e0..8fd738 (mailbox 0143): active = own score > opponent; frame 1 if active, 2 if active and max(target-elapsed,0)<16, else 0. Tie flag (player+268) not recovered: ties show frame 0 as a reference.'};
    }catch(error){this.diagnostics.scoreStates={status:'unavailable',error:error.message};}
  }
  // Native HasCornerScoreNumbers selection (mailbox 0143). mode 15 always uses frame 0.
  scoreFrame(team,totals,tick){
    if(this.plan?.recordingBinding?.gameMode===15)return {frame:0,basis:'mode15'};
    const own=totals.get(team)??0,others=[...totals.entries()].filter(([key])=>key!==team).map(([,value])=>value);
    const opponent=others.length?Math.max(...others):0;
    if(own===opponent)return {frame:0,basis:'tie-flag-unrecovered-reference'};
    if(own<opponent)return {frame:0,basis:'native-not-leading'};
    const clock=this.clock.states?.get(tick);
    const remaining=clock&&Number.isFinite(clock.targetSeconds)&&Number.isFinite(clock.elapsedSeconds)?Math.max(clock.targetSeconds-clock.elapsedSeconds,0):null;
    return {frame:remaining!==null&&remaining<16?2:1,basis:remaining===null?'native-leading-clock-unknown':'native-leading',remainingSeconds:remaining};
  }
  prepareTimeline(timeline,plan){
    this.clock.prepareTimeline(timeline);this.modeHUD.prepareTimeline(timeline);
    this.plan=null;
    const decoded=timeline?.source?.sourceFiles?.find(row=>row.role==='decoded');
    if(plan?.recordingBinding?.gameMode===5&&plan.recordingBinding.mapId===timeline?.mapId&&plan.recordingBinding.decodedFramesSha256===decoded?.sha256){
      this.plan=plan;this.diagnostics.scores='observed-score-baselines-and-native-goal-events';this.diagnostics.mode=5;
    }else{this.diagnostics.scores='not-bound';this.diagnostics.mode=null;}
  }
  resize(canvas,width,height,ratio){if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);}}
  drawText(ctx,value,field,{originX=0,originY=0,scale=1,ratio=1,maxWidth,color='#ffffff'}={}){
    const [a,, ,d]=field.matrix,bounds=field.transformedBounds;
    let size=field.size*Math.abs(d)*scale;
    const available=maxWidth??(bounds[2]-bounds[0])*scale;
    const measure=this.text.raster(value,{fontSize:size,rasterScale:ratio,outline:field.outline});
    if(measure.textWidth/ratio>available&&available>0)size*=available/(measure.textWidth/ratio);
    const x=originX+(bounds[0]+bounds[2])/2*scale,y=originY+bounds[1]*scale;
    return this.text.draw(ctx,value,x,y,{fontSize:size,rasterScale:ratio,outline:field.outline,color});
  }
  render(timeMs,{label,preview=false,goal,tick,frame}={}){
    if(this.diagnostics.status!=='ready')return;
    const width=this.surface.clientWidth,height=this.surface.clientHeight,ratio=Math.min(2,devicePixelRatio||1),ctx=this.ctx;
    if(!(width>0&&height>0))return; // surface not laid out yet (e.g. during the first resize)
    this.resize(this.canvas,width,height,ratio);ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
    const stage=nativeStageViewport({width,height,pixelRatio:ratio}),scale=stage.cssScale;
    this.diagnostics.stage=stage;this.diagnostics.screenAnchoring='native Stage point size with browser canvas/safe-area reference';
    this.clock.render(ctx,{tick,timeMs,width,stage,preview});
    // ingame_hud_top_left export origin, derived from where the score panel (score_1_bh) is fitted.
    const scorePlacement=this.modeHUD.manifest?.placements?.score_1_bh?.matrix;
    if(scorePlacement){
      const [bl,bt]=this.manifest.variants.blue.bounds;
      this.modeHUD.draw(ctx,{frame,preview,scale,ratio,anchor:{x:10-bl*scale-scorePlacement[4]*scale,y:8-bt*scale-scorePlacement[5]*scale}});
    }
    if(this.plan&&!preview){
      const values=new Map(Object.entries(this.plan.observedScoreBaselines).map(([id,row])=>[Number(id),row.score]));
      for(const event of this.plan.events){if(event.timeMs>timeMs)break;values.set(event.playerIndex,event.score);}
      const totals=new Map();for(const player of this.plan.players)totals.set(player.team,(totals.get(player.team)??0)+(values.get(player.playerIndex)??0));
      const own=this.plan.nativeOwnTeam,enemy=[...totals.keys()].find(team=>team!==own);
      const frames={},bases={};
      for(const [name,team,side]of [['blue',own,'left'],['red',enemy,'right']]){
        if(!totals.has(team))continue;
        // Anchor every state at the f0 panel's screen position so the panel grows in place.
        const spec=this.manifest.variants[name],[l,t,r,b]=spec.bounds,w=(r-l)*scale;
        const originX=(side==='left'?10:width-w-10)-l*scale,originY=8-t*scale;
        const selected=this.scoreStates?this.scoreFrame(team,totals,tick):{frame:0,basis:'f0-artwork-only'};
        const frame=selected.frame;frames[name]=frame;bases[name]=selected;
        const state=this.scoreStates?.manifest.states[name]?.[String(frame)];
        if(state){
          const [sl,st,sr,sb]=state.bounds;
          ctx.drawImage(this.scoreStates.images.get(name+':'+frame),originX+sl*scale,originY+st*scale,(sr-sl)*scale,(sb-st)*scale);
          this.drawText(ctx,String(totals.get(team)),state.points,{originX,originY,scale,ratio,color:state.pointsColor});
        }else{
          ctx.drawImage(this.images.get(name),originX+l*scale,originY+t*scale,w,(b-t)*scale);
          this.drawText(ctx,String(totals.get(team)),spec.texts['points_gfx_container/points_container/points'],{originX,originY,scale,ratio});
        }
      }
      this.diagnostics.teamScores=Object.fromEntries(totals);this.diagnostics.scoreFrames=frames;this.diagnostics.scoreFrameBasis=bases;
    }
    this.diagnostics.goal=null;
    if(goal&&!preview){
      const presentation=nativeGoalPresentation(this.goalSource,goal.text,goal.ageMs,{parentMatrix:[scale,0,0,scale,width/2,0]});
      this.diagnostics.goal={visible:presentation.visible,queueAgeSeconds:presentation.queueAgeSeconds,scale:presentation.scale,sourcePath:presentation.sourcePath,
        rasterScale:nativeTextRasterScale(stage.pointSize),rasterBasis:'Stage point size; popup scaling belongs to the display transform',
        originalOnsetRecovered:false,originalRenderCadenceRecovered:false,multilineLayout:'native ceil line advance, browser raster font metrics; NTI raster parity unproven'};
      if(presentation.visible){
        const matrix=presentation.matrix,rasterScale=nativeTextRasterScale(stage.pointSize);
        ctx.save();ctx.transform(...matrix);
        const lines=presentation.text.split('\n');let lineY=presentation.textY;
        ctx.font=`${presentation.fontSize*rasterScale}px ${this.goalText.fontFamily}`;
        for(const line of lines){
          this.goalText.draw(ctx,line,presentation.textX,lineY,{fontSize:presentation.fontSize,rasterScale,color:presentation.color,fillAlpha:presentation.fillAlpha,outline:true,outlineColor:goal.outlineColor??presentation.outlineColor,outlineAlpha:presentation.outlineAlpha});
          const metrics=ctx.measureText(line),ascent=metrics.fontBoundingBoxAscent??metrics.actualBoundingBoxAscent,descent=metrics.fontBoundingBoxDescent??metrics.actualBoundingBoxDescent;
          lineY+=nativeLineAdvance({ascent,descent,pixelScale:rasterScale});
        }
        ctx.restore();
      }
    }
    const spec=this.manifest.variants.spectating,[l,t,r,b]=spec.bounds,s=scale;
    const w=(r-l)*s,h=(b-t)*s,canvas=this.buttonCanvas;this.button.style.width=w+'px';this.button.style.height=h+'px';
    this.resize(canvas,w,h,ratio);const context=canvas.getContext('2d');context.setTransform(ratio,0,0,ratio,0,0);context.clearRect(0,0,w,h);
    context.drawImage(this.images.get('spectating'),0,0,w,h);
    const free=this.button.dataset.cameraMode!=='follow',playerLabel=this.button.dataset.playerLabel;
    const title=this.spectatorTexts[free?'TID_SPECTATE_FOLLOW':'TID_SPECTATE_FOLLOWING'];
    this.drawText(context,title,spec.texts.following_txt,{originX:-l*s,originY:-t*s,scale:s,ratio});
    this.drawText(context,playerLabel||this.spectatorTexts.TID_SPECTATE_AUTO,spec.texts.name_txt,{originX:-l*s,originY:-t*s,scale:s,ratio});
    this.button.setAttribute('aria-label',`${title}${playerLabel||this.spectatorTexts.TID_SPECTATE_AUTO}`);
  }
  dispose(){this.pressAbort?.abort();this.modeHUD?.dispose();this.canvas.remove();this.buttonCanvas.remove();this.text.dispose();this.goalText.dispose();this.clock.dispose();this.images.clear();if(this.fallbackFont)document.fonts.delete(this.fallbackFont);}
}
