import {deriveSixModeHudState,hasTwoTeamGemHUD} from './battle-six-mode-hud-state.mjs';

const f=Math.fround;
const sides=['blue','red'];

export function gemScoreBar(scene){
  const mines=(scene.map?.rows??[]).reduce((count,row)=>count+row.split('8').length-1,0);
  const double=mines>1;
  // 8fee94..8fef40. The double-mine global 145ad14 is 20. The single-mine global 145ad10 is 10.
  return {mines,double,target:double?20:scene.modeData?.field_e0>0?scene.modeData.field_e0:10};
}
function progress(row,time,fps){
  return Math.min(row.targetFrame,row.fromFrame+Math.max(0,Math.floor((time-row.barTime)*fps/1000)));
}
function scoreStep(previous,score,time,part,target){
  const targetFrame=Math.trunc((part.frames-1)*Math.min(score,target)/target);
  const oldScore=previous?.score??0,current=previous?progress(previous,time,part.fps):0;
  const pulseAt=score>oldScore?time:score<oldScore?null:previous?.pulseAt??null;
  if(previous?.targetFrame===targetFrame&&previous.score===score)return previous;
  if(previous?.targetFrame===targetFrame)return {...previous,score,pulseAt};
  return {score,pulseAt,targetFrame,barTime:time,fromFrame:Math.min(current,targetFrame)};
}
export function gemScorePulse(elapsedMs){
  if(!Number.isFinite(elapsedMs)||elapsedMs<0)return {scale:1,white:0};
  const phase=f(Math.max(0,f(Math.PI)-f(10*elapsedMs/1000))),wave=f(Math.max(0,Math.sin(phase)));
  return {scale:f(1+f(.3)*wave),white:Math.trunc(f(200*wave))};
}
function artwork(ctx,host,part,image,frame,place,white){
  if(!image)return;
  const [l,t,r,b]=part.bounds,w=(r-l)*part.scale,h=(b-t)*part.scale;
  const sx=(frame%part.columns)*w,sy=Math.floor(frame/part.columns)*h;
  if(white)host.objectiveHUD.paint(ctx,image,{bounds:part.bounds,sheet:{file:part.file,rectangle:[sx,sy,w,h]}},place,white);
  else ctx.drawImage(image,sx,sy,w,h,place.originX+l*place.scale,place.originY+t*place.scale,(r-l)*place.scale,(b-t)*place.scale);
}

export class BattleGemScoreHUD{
  constructor(){this.states=new Map();}
  reset(scene){this.scene=scene;this.previous=[];this.states.clear();this.bar=hasTwoTeamGemHUD(scene?.gameMode)?gemScoreBar(scene):null;}
  async prepare(base){
    if(!this.layout){const response=await fetch(new URL('gem-score-layout.json',base));if(!response.ok)throw Error('Gem score artwork HTTP '+response.status);this.layout=await response.json();}
    if(this.layout.assetVersion!==this.scene.assetVersion)throw Error('Gem score artwork version differs');
    return Object.values(this.layout.parts).map(p=>p.file);
  }
  append(frames,history){
    if(!hasTwoTeamGemHUD(this.scene?.gameMode)||!this.layout)return;
    const own=this.scene.observerContext?.loadingOwnPlayerTeam===1?1:0;
    for(const frame of frames){
      if(frame.complete===false||frame.generation!==this.scene.generation||!Number.isInteger(frame.tick)||!Number.isFinite(frame.timeMs))continue;
      const scores=deriveSixModeHudState(this.scene,frame).teams;
      const row=[];
      for(const {teamIndex,score}of scores){
        if(!Number.isSafeInteger(score))continue;
        const side=sides[teamIndex===own?0:1],part=this.layout.parts[side+'-'+(this.bar.double?20:10)];
        row[teamIndex]=scoreStep(this.previous[teamIndex],score,frame.timeMs,part,this.bar.target);
        this.previous[teamIndex]=row[teamIndex];
      }
      this.states.set(frame.tick,row);
      if(this.states.size>history.capacity)this.states.delete(this.states.keys().next().value);
    }
  }
  drawSide(ctx,host,{frame,side,team,score,width,scale,ratio,gemCountdown}){
    if(!this.layout||!Number.isSafeInteger(score))return null;
    const layout=this.layout.sides[side],points=this.layout.points;
    const bar=layout[this.bar.double?'score_bar_20':'score_bar'],part=this.layout.parts[bar.group],counter=this.layout.parts.counter;
    const state=this.states.get(frame.tick)?.[team],time=frame.presentationTimeMs??frame.timeMs;
    const targetFrame=Math.trunc((part.frames-1)*Math.min(score,this.bar.target)/this.bar.target);
    const barFrame=state?progress(state,time,part.fps):targetFrame,fx=gemScorePulse(state?.pulseAt==null?null:time-state.pulseAt);
    const anchor=host.gemArt.panels[side].anchor,originX=(side==='blue'?0:width)+anchor[0]*scale,originY=anchor[1]*scale;
    const place=(matrix,amount=1)=>({originX:originX+matrix[4]*scale,originY:originY+matrix[5]*scale,scale:scale*amount,ratio});
    artwork(ctx,host,part,host.images.get(part.file),barFrame,place(bar.matrix),fx.white);
    if(gemCountdown?.active&&gemCountdown.leadingTeamIndex===team){
      const layer=host.gemArt.panels[side].layers.bar_countdown,img=host.images.get(layer.file);
      const age=Math.max(0,(frame.tick-gemCountdown.startTick)*.05+((frame.presentationTimeMs??frame.timeMs)-frame.timeMs)/1000);
      const i=Math.floor(age*layer.fps)%layer.count,[l,t,r,b]=layer.bounds,w=r-l,h=b-t,cols=Math.min(4,layer.count);
      if(img)ctx.drawImage(img,(i%cols)*w*2,Math.floor(i/cols)*h*2,w*2,h*2,originX+l*scale,originY+t*scale,w*scale,h*scale);
    }
    const origin=place(layout.points_container.matrix,fx.scale);
    artwork(ctx,host,counter,host.images.get(counter.file),0,origin,fx.white);
    const rect=points.transformedBounds;let fontSize=points.size*Math.abs(points.matrix[3])*origin.scale;
    const text=String(score),outlineColor='#'+fx.white.toString(16).padStart(2,'0').repeat(3);
    const font={rasterScale:ratio,outline:points.outline,outlineColor,color:'#ffffff'};
    const measure=host.text.raster(text,{...font,fontSize}),available=(rect[2]-rect[0])*origin.scale;
    if(available>0&&measure.textWidth/ratio>available)fontSize*=available/(measure.textWidth/ratio);
    // The source field is verticalAlign 0 (top), align 2 (centre): the first baseline sits at the field
    // top plus the font ascent. Centring it in the 51-unit field put the count low on the gem (user
    // report 2026-11-23); the browser em-box top put it 2.3 units above the native baseline (11-22).
    host.text.draw(ctx,text,origin.originX+(rect[0]+rect[2])/2*origin.scale,origin.originY+rect[1]*origin.scale,{...font,fontSize,nativeTop:true});
    return {team,score,barFrame,targetFrame,bar:bar.group,maxScore:this.bar.target,mineCodes:this.bar.mines,pulseAt:state?.pulseAt??null,
      ...fx,pointsOrigin:[origin.originX,origin.originY],barOrigin:[originX+bar.matrix[4]*scale,originY+bar.matrix[5]*scale]};
  }
}
