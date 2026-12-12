import {NativeHudText} from './battle-native-text.mjs';
import {nativeStageViewport} from './battle-native-stage.mjs';

// 8fd6bc tests player+268 to resolve a tied score. 8fd6e0..8fd738
// uses an unsigned comparison against 16 remaining seconds for the third pose.
export function nativeCornerPose(own,opponent,specialStar,remainingSeconds,variation){
  if(variation===15)return 0;
  const leading=own>opponent || own===opponent&&specialStar===true;
  return leading&&Number.isInteger(remainingSeconds)&&remainingSeconds>=0&&remainingSeconds<16?2:Number(leading);
}

export class BattleCornerScoreHUD {
  constructor(base=new URL('./six-mode-hud/corner/',import.meta.url)){
    this.base=base;
    this.images=new Map();
    this.text=new NativeHudText({fontFamily:'BSInfoHealthLilita, BSInfoGameFallback, sans-serif',maxEntries:80});
    this.diagnostics={available:false,visible:false};
  }
  async prepare(scene,capacity){
    const generation=Symbol();this.generation=generation;this.scene=scene;this.capacity=capacity;
    this.states=new Map();this.last=null;this.mode=null;
    // 8fd058 reads the mode target (+0xe0), 8fd5b0 halves it for modifier 37, and 8fd5c4 formats
    // ordinary Bounty as '%i/%i' at size 28 (mailbox 0472-astra, private/bounty-score-color-0461).
    const target=scene.modeData?.field_e0;
    this.target=scene.gameMode===3&&Number.isInteger(target)&&target>0?(scene.eventModifiers?.includes(37)?target>>1:target):null;
    this.diagnostics={available:false,visible:false,variation:scene.gameMode,target:this.target};
    try{
      this.catalog??=fetch(new URL('manifest.json',this.base)).then(r=>{if(!r.ok)throw Error('Corner HUD manifest HTTP '+r.status);return r.json();}).catch(e=>{this.catalog=null;throw e;});
      const catalog=await this.catalog;if(this.generation!==generation||catalog.assetVersion!==scene.assetVersion)return;
      const mode=catalog.modes[scene.gameMode];if(!mode?.both)return;
      const keys=['blue','red'].flatMap(side=>scene.gameMode===3?[side+'-'+mode.icon,side+'-'+mode.icon+'-star']:[side+'-'+mode.icon]);
      if(!keys.every(key=>catalog.panels[key]))return;
      await Promise.all(keys.map(key=>{
        if(!this.images.has(key))this.images.set(key,new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Corner HUD atlas '+key));img.src=new URL(catalog.panels[key].file,this.base);}).catch(e=>{this.images.delete(key);throw e;}));
        return this.images.get(key);
      }));
      if(this.generation!==generation)return;
      this.readyImages=new Map(await Promise.all(keys.map(async key=>[key,await this.images.get(key)])));
      if(this.generation!==generation)return;
      this.panels=catalog.panels;this.anchors=catalog.anchors;this.mode=mode;this.diagnostics.available=true;
    }catch(e){if(this.generation===generation)this.diagnostics.error=e.message;}
  }
  append(frames,history){
    if(!this.mode)return;
    const roster=this.scene.roster,own=this.scene.observerContext?.loadingOwnPlayerTeam;
    if(![0,1].includes(own)||!roster?.length||!roster.every(p=>[0,1].includes(p.teamIndex)))return;
    for(const frame of frames){
      if(frame.generation!==this.scene.generation||!frame.complete){this.last=null;continue;}
      const updates=new Map((frame.hudState?.playerUpdates??[]).map(p=>[p.playerIndex,p]));
      const states=new Map((frame.hudState?.playerState??[]).map(p=>[p.playerIndex,p]));
      const scores=[0,0],players=[[],[]];let complete=true;
      for(const {playerIndex,teamIndex} of roster){
        const row=updates.get(playerIndex);
        const score=row?.hasField_192===false?0:row?.hasField_192===true?row.field_193:null;
        if(!Number.isInteger(score)||score<0){complete=false;break;}
        scores[teamIndex]+=score;players[teamIndex].push(states.get(playerIndex)?.flag_15c);
      }
      if(!complete||players.some(row=>!row.length)){this.last=null;continue;}
      const clock=history.clocks.get(frame.tick);
      const remaining=clock&&Number.isFinite(clock.targetSeconds)&&Number.isFinite(clock.elapsedSeconds)?Math.max(clock.targetSeconds-clock.elapsedSeconds,0):null;
      const previous=this.last?.tick===frame.tick-1?this.last:null;
      const teams=scores.map((score,index)=>{
        const star=players[index].some(value=>value===true)?true:players[index].every(value=>value===false)?false:null;
        const pose=nativeCornerPose(score,scores[1-index],star,remaining,this.scene.gameMode);
        const last=previous?.teams[index];
        return {score,star,pose,entered:last?.pose===pose?last.entered:frame.timeMs};
      });
      this.last={tick:frame.tick,own,teams,remaining};this.states.set(frame.tick,this.last);
      if(this.states.size>this.capacity)this.states.delete(this.states.keys().next().value);
    }
  }
  draw(ctx,frame,width,height,stage){
    this.diagnostics.visible=false;
    const state=this.states.get(frame?.tick);if(!state||frame.preview||!this.mode)return false;
    const ratio=Math.min(2,devicePixelRatio||1),scale=(stage??nativeStageViewport({width,height,pixelRatio:ratio})).cssScale;
    const time=frame.presentationTimeMs??frame.timeMs;const rows=[];
    for(const [side,teamIndex] of [['blue',state.own],['red',1-state.own]]){
      const team=state.teams[teamIndex],key=side+'-'+this.mode.icon+(team.star&&this.scene.gameMode===3?'-star':'');
      const p=this.panels[key],img=this.readyImages.get(key),clip=p.states[team.pose];const phase=clip.frames===1?0:Math.floor(Math.max(0,time-team.entered)*clip.fps/1000)%clip.frames;
      const index=clip.offset+phase,[l,t,r,b]=p.bounds,w=r-l,h=b-t,bx=(side==='blue'?0:width)+this.anchors[side][0]*scale,by=this.anchors[side][1]*scale;
      ctx.drawImage(img,(index%p.columns)*w*p.scale,Math.floor(index/p.columns)*h*p.scale,w*p.scale,h*p.scale,bx+l*scale,by+t*scale,w*scale,h*scale);
      const field=p.text[team.pose],[x0,y0,x1,y1]=field.bounds,value=this.target?`${team.score}/${this.target}`:String(team.score);
      let size=(this.target?28:field.size)*field.scale*scale;const metrics=this.text.raster(value,{fontSize:size,rasterScale:ratio,outline:field.outline});
      const available=(x1-x0)*scale;
      if(available>0&&metrics.textWidth/ratio>available)size*=available/(metrics.textWidth/ratio);
      // Centred in the authored field: the fitted "19/20" drawn from the field top sat too high (user report 2026-11-22).
      const middle=Number.isFinite(y1)&&y1>y0;
      this.text.draw(ctx,value,bx+(x0+x1)*scale/2,by+(middle?(y0+y1)/2:y0)*scale,{fontSize:size,rasterScale:ratio,outline:field.outline,color:field.color,middle});
      rows.push({teamIndex,side,score:team.score,star:team.star,pose:team.pose,pulseFrame:phase,icon:this.mode.icon,color:field.color});
    }
    Object.assign(this.diagnostics,{visible:true,tick:frame.tick,remaining:state.remaining,rows});return true;
  }
}
