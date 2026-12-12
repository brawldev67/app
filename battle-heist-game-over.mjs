import {RoundEndClock, ROUND_END_MS, hasStandardMatchOver, receivedRoundEndClock} from './battle-round-end-clock.mjs';

export const HEIST_GAME_OVER_MS=ROUND_END_MS;
export function heistResultClock(scene,frames,result){
  return scene?.gameMode===2?receivedRoundEndClock(scene,frames,result):null;
}

export class StandardMatchOverHUD extends RoundEndClock {
  receive(frames,result){return hasStandardMatchOver(this.scene?.gameMode)&&super.receive(frames,result);}
  draw(host,frame,cursor,scoreNotice=null,overtime=false){
    const cue=this.at(frame,cursor);this.diagnostics.visible=false;
    if(!cue)return;
    if(scoreNotice||overtime){
      // An active score queue owns the same native timer text at 8ffb14..8ffb5c.
      // Ball's observed overtime announcement also retains its own text field.
      Object.assign(this.diagnostics,{visible:!overtime,source:overtime?'TID_OVERTIME':scoreNotice.textKey,
        text:overtime?null:scoreNotice.text.replaceAll('\\n','\n'),atMs:cursor,ageMs:cursor-cue.onsetMs});
      return;
    }
    const stage=host.diagnostics.stage,ctx=host.ctx;if(!stage||!ctx)return;
    // 8fdf44..74 selects ingame_countdown/countdown_timer_container/timer_container/timer.
    // 8ffad0..8ffb10 selects TID_GAME_OVER from mode+11c, then 8fe0a4 stops clip 24421 on frame 109.
    // Use the native child pivot; setScale preserves its parent translation.
    const scale=stage.cssScale,childScale=1.18,fontSize=50*childScale*scale;
    const x=host.surface.clientWidth/2+(-1.4+(-412.1+412)*childScale)*scale;
    const y=(-5+74.15+148.3+(-35.55-2)*childScale)*scale;
    const japanese=(document.documentElement.lang||navigator.language).toLowerCase().startsWith('ja');
    const value=japanese?'バトル終了':'Match over';const ratio=Math.min(2,devicePixelRatio||1);
    ctx.save();host.text.draw(ctx,value,x,y,{fontSize,rasterScale:ratio,color:'#ffffff',fillAlpha:177/255,outline:true,outlineColor:'#000000',outlineAlpha:153/255});ctx.restore();
    Object.assign(this.diagnostics,{visible:true,text:value,source:'TID_GAME_OVER',clip:24421,rootFrame:109,field:23820,
      atMs:cursor,ageMs:cursor-cue.onsetMs,anchor:[x,y],fontSize});
  }
}

export class HeistGameOverHUD extends StandardMatchOverHUD {
  receive(frames,result){return this.scene?.gameMode===2&&super.receive(frames,result);}
}
