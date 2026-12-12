import {TeamObjectiveHUD} from './battle-team-objective-hud.mjs';
import {deriveSixModeHudState, hasTwoBaseHealthHUD, hasTwoTeamGemHUD} from './battle-six-mode-hud-state.mjs';
import {BattleGemScoreHUD} from './battle-gem-score-hud.mjs';
import {NativeHudText} from './battle-native-text.mjs';
import {nativeStageViewport} from './battle-native-stage.mjs';
import {BattleKnockoutHUD, isKnockoutMode} from './battle-knockout-hud.mjs';

const PREFIX={3:'bounty',17:'hotzone',51:'hotzone',20:'ko',35:'ko',43:'ko',50:'ko'};
function hudArtwork(mode) {
  return hasTwoTeamGemHUD(mode) ? 'gem' : hasTwoBaseHealthHUD(mode) ? 'heist' : PREFIX[mode];
}

// Independent artwork/value adapter. Ball keeps its existing score/goal HUD.
export class BattleSixModeHUD {
  constructor({base=new URL('./six-mode-hud/',import.meta.url)}={}) {
    this.objectiveHUD=new TeamObjectiveHUD();this.gemScores=new BattleGemScoreHUD();
    this.base=base;this.images=new Map();this.loads=new Map();this.version=0;
    this.text=new NativeHudText({fontFamily:'BSInfoHealthLilita, BSInfoGameFallback, sans-serif',maxEntries:160});
    this.diagnostics={status:'idle',visible:false,values:'received snapshots only',transitions:'static authored SC states'};
  }
  image(file) {
    if(!this.loads.has(file))this.loads.set(file,new Promise((resolve,reject)=>{
      const img=new Image();img.onload=()=>{this.images.set(file,img);resolve(img);};img.onerror=()=>reject(Error('HUD image unavailable: '+file));img.src=new URL(file,this.base);
    }));return this.loads.get(file);
  }
  async prepareTimeline(scene) {
    this.objectiveHUD.reset();this.gemScores.reset(scene);this.diagnostics.gemScores={};
    const version=++this.version;this.scene=scene;this.diagnostics.visible=false;
    this.diagnostics.knockout=null;
    this.knockout=isKnockoutMode(scene?.gameMode)?new BattleKnockoutHUD(this):null;
    this.knockout?.bind(scene);
    const prefix=hudArtwork(scene?.gameMode);this.diagnostics.gameMode=scene?.gameMode;
    if(!prefix){this.diagnostics.status='not-applicable';return;}
    this.diagnostics.status='loading';
    try {
      this.manifest??=await fetch(new URL('manifest.json',this.base)).then(r=>{if(!r.ok)throw Error('Six-mode HUD HTTP '+r.status);return r.json();});
      if(this.manifest.assetVersion!==scene.assetVersion)throw Error('Six-mode HUD version differs');
      const names=Object.keys(this.manifest.panels).filter(name=>prefix==='ko'
        ?name.startsWith('round-')
        :prefix!=='gem'&&name.startsWith(prefix+'-'));
      const files=new Set(names.map(name=>{const p=this.manifest.panels[name];return p.sheet?.file??p.file;}));
      if(prefix==='gem'){
        this.gemArt??=await fetch(new URL('gem-countdown.json',this.base)).then(r=>{if(!r.ok)throw Error('Gem countdown artwork HTTP '+r.status);return r.json();});
        if(this.gemArt.version!==scene.assetVersion)throw Error('Gem countdown artwork version differs');
        for(const file of await this.gemScores.prepare(this.base))files.add(file);
        for(const panel of Object.values(this.gemArt.panels))for(const layer of Object.values(panel.layers))files.add(layer.file);
      }
      if(prefix==='ko'&&scene.defaultAppearance!==true)for(const row of scene.roster??[]){const file=this.manifest.icons[row.brawlerId];if(file)files.add(file);}
      await Promise.all([...files].map(file=>this.image(file)).concat(this.knockout?.load(this.base)??[]));
      if(version!==this.version)return;
      this.diagnostics.status='ready';this.diagnostics.images=files.size;
    }catch(error){if(version===this.version){this.diagnostics.status='error';this.diagnostics.error=error.message;}}
  }
  paint(ctx,name,{originX,originY,scale}) {
    const p=this.manifest.panels[name],img=p&&this.images.get(p.sheet?.file??p.file);if(!img)return null;
    const [l,t,r,b]=p.bounds;
    if(p.sheet)ctx.drawImage(img,...p.sheet.rectangle,originX+l*scale,originY+t*scale,(r-l)*scale,(b-t)*scale);
    else ctx.drawImage(img,originX+l*scale,originY+t*scale,(r-l)*scale,(b-t)*scale);
    return p;
  }
  label(ctx,value,field,{originX,originY,scale,ratio}) {
    if(!field)return;const b=field.transformedBounds;
    let size=field.size*Math.abs(field.matrix[3])*scale;
    const available=(b[2]-b[0])*scale,measure=this.text.raster(value,{fontSize:size,rasterScale:ratio,outline:field.outline});
    if(available>0&&measure.textWidth/ratio>available)size*=available/(measure.textWidth/ratio);
    this.text.draw(ctx,value,originX+(b[0]+b[2])/2*scale,originY+b[1]*scale,{fontSize:size,rasterScale:ratio,outline:field.outline,color:'#ffffff'});
  }
  draw(ctx,{frame,gemCountdown,suppressGemCountdown=false,knockoutResultCode=null,width,height,ratio=1,stage,preview=false}={}) {
    this.diagnostics.visible=false;
    if(preview||this.diagnostics.status!=='ready'||!frame||!(width>0&&height>0))return;
    stage??=nativeStageViewport({width,height,pixelRatio:ratio});const scale=stage.cssScale;
    if(this.knockout){
      this.diagnostics.knockout=this.knockout.draw(ctx,frame,width,scale,ratio,knockoutResultCode);
      this.diagnostics.visible=Boolean(this.diagnostics.knockout);
      this.diagnostics.state=deriveSixModeHudState(this.scene,frame);
      return;
    }
    const state=deriveSixModeHudState(this.scene,frame),prefix=hudArtwork(state.gameMode);if(!prefix)return;
    const observed=this.scene.observerContext?.loadingOwnPlayerTeam,own=observed===1?1:0;
    this.diagnostics.viewTeamBasis=observed===0||observed===1?'loading-observer-team':'team0-view-reference';
    for(const [side,team] of [['blue',own],['red',1-own]]) {
      const value=state.teams.find(row=>row.teamIndex===team);if(!value)continue;
      const number=(prefix==='heist'||prefix==='hotzone')?value.percent:value.score;
      let selector;
      if(number===null||number===undefined)continue;
      else if(prefix==='gem'){
        const result=this.gemScores.drawSide(ctx,this,{frame,side,team,score:number,width,scale,ratio,gemCountdown});
        if(result){this.diagnostics.gemScores[side]=result;this.diagnostics.visible=true;}
        continue;
      }
      else if(prefix==='bounty')selector=Number(value.hasSpecialStar===true);
      else selector=Math.min(100,Math.max(0,number));
      const name=`${prefix}-${side}-${selector}`,p=this.manifest.panels[name];if(!p)continue;
      const [l,t,r,b]=p.bounds,originX=(side==='blue'?10:width-(r-l)*scale-10)-l*scale,originY=8-t*scale;
      const objective=prefix==='heist'||prefix==='hotzone';
      const flash=objective?this.objectiveHUD.sample(frame,team):null;
      // Both Hot Zone bars belong to ingame_hud_top_left. Heist uses opposite corners.
      const place=objective
        ? {originX:prefix==='heist'&&side==='red'?width:0,originY:(prefix==='hotzone'?(side==='red'?1.5:0):.5)*scale,scale:scale*flash.scale,ratio}
        : {originX,originY,scale,ratio};
      if(flash?.white>0 && p.sheet)this.objectiveHUD.paint(ctx,this.images.get(p.sheet.file),p,place,flash.white);
      else this.paint(ctx,name,place);
      if(objective)(this.diagnostics.objectives??={})[side]={team,percent:number,originX:place.originX,originY:place.originY,barX:place.originX+l*place.scale,barY:place.originY+t*place.scale,...flash};
      const field=Object.entries(p.texts).find(([path])=>path==='hpNumber'||path.endsWith('/points'))?.[1];
      this.label(ctx,String(number)+(['heist','hotzone'].includes(prefix)?'%':''),field,place);
      this.diagnostics.visible=true;
    }
    if(prefix==='gem')this.drawGemCountdown(ctx,suppressGemCountdown?null:gemCountdown,{frame,width,scale,ratio});
    this.diagnostics.state=state;
  }
  drawGemCountdown(ctx,cue,{frame,width,scale,ratio}){
    this.diagnostics.gemCountdown=cue??null;
    if(!cue?.active||cue.leadingTeamIndex===null||cue.viewTeamIndex===null)return;
    const age=(frame.tick-cue.startTick)*.05+Math.max(0,((frame.presentationTimeMs??frame.timeMs)-frame.timeMs)/1000);
    const frameNumber=Math.min(this.gemArt.announcement.length-1,Math.max(0,Math.floor(age*60)));
    const poses=this.gemArt.announcement[frameNumber],lang=(document.documentElement.lang||navigator.language).startsWith('ja')?'ja':'en';
    const labels=this.gemArt.labels[lang],blue=cue.leadingTeamIndex===cue.viewTeamIndex;
    const draw=(field,value,color='#ffffff',sizeScale=1,style={})=>{
      if(!value||!field||field.alpha<=0)return;
      // 8fe38c scales timer_container (the field's enclosing clip) around its own origin, so the
      // text grows from that point rather than from the field's top-left corner.
      const [cx,cy]=field.container?.slice(4)??field.matrix.slice(4),[l,t,r]=field.bounds;
      const a=field.matrix[0]*sizeScale,d=field.matrix[3]*sizeScale;
      const x=cx+(field.matrix[4]-cx)*sizeScale,y=cy+(field.matrix[5]-cy)*sizeScale;
      ctx.save();ctx.globalAlpha*=field.alpha;
      // The TextField's own ARGB alpha (timer: 0xB1, semi-transparent); older data without colours stays opaque.
      const fillAlpha=Number.isInteger(field.color)?((field.color>>>24)||255)/255:1;
      this.text.draw(ctx,value,width/2+(x+(l+r)*a/2)*scale,(y+t*d)*scale,{fontSize:field.size*Math.abs(d)*scale,rasterScale:ratio,outline:field.outline,color,fillAlpha,...style});ctx.restore();
    };
    // 8fe1bc -> 8fe2c8..8fe2f8 turns the timer's SC outline=false into a black 153/255 outline
    // before drawing (mailbox 0471); NativeHudText's bottom-heavy edge gives the drop shadow.
    const timerStyle={outline:true,outlineColor:'#000000',outlineAlpha:153/255};
    draw(poses.team_text,labels[blue?'blue':'red'],blue?'#37e3f7':'#ff0000');
    draw(poses.countdown_text,labels.title);
    if(cue.seconds<=15){
      // 8fe304..8fe38c pulses the timer on each newly displayed second.
      const dt=Math.max(0,Math.min(.5,(frame.tick-cue.digitStartTick)*.05+((frame.presentationTimeMs??frame.timeMs)-frame.timeMs)/1000));
      const ease=dt===.5?0:2**(-20*dt);
      draw(poses.timer,labels.timer.replace('<n1>',String(cue.seconds)).replace('<n2>',String(cue.tenths)),'#ffffff',(cue.seconds===0?1.18:1.38)+ease,timerStyle);
    }
    this.diagnostics.gemCountdown={...cue,announcementFrame:frameNumber};
  }
  dispose(){++this.version;this.text.dispose();this.images.clear();this.loads.clear();}
}
