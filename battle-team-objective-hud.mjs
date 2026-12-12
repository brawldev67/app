import {deriveSixModeHudState, hasTwoBaseHealthHUD} from './battle-six-mode-hud-state.mjs';

const TAU=2*Math.PI;

export class TeamObjectiveHUD {
  reset(){
    this.states=new Map();this.previous=null;this.lanes=new Map();
  }
  append(scene,frames,history){
    const filling=scene.gameMode===17 || scene.gameMode===51;
    if(!filling && !hasTwoBaseHealthHUD(scene.gameMode))return;
    for(const frame of frames){
      if(frame.generation!==scene.generation||!Number.isFinite(frame.timeMs)||!Number.isInteger(frame.tick))continue;
      const state=deriveSixModeHudState(scene,frame),values=state.teams.map(team=>team.percent);
      if(frame.complete===false||values.length!==2||!values.every(Number.isInteger)){this.previous=null;continue;}
      const last=this.previous?.tick===frame.tick-1?this.previous:null;
      const clock=history.clocks.get(frame.tick),remaining=Number.isFinite(clock?.targetSeconds)&&Number.isFinite(clock?.elapsedSeconds)
        ? Math.max(0,clock.targetSeconds-clock.elapsedSeconds):null;
      const times=values.map((value,side)=>{
        const prior=last?.times[side]??null;
        const phase=prior===null?-Infinity:Math.PI-12*(frame.timeMs-prior)/1000;
        // 8fc2dc..8fc42c. An increasing progress bar repeats the pulse while
        // leading at 75% or in the final 29 seconds. A safe reacts to damage.
        const trigger=filling
          ? value>values[1-side] && phase < -TAU && (value>=75 || remaining!==null && remaining<=29)
          : last && value!==last.values[side] && phase<0;
        return trigger?frame.timeMs:prior;
      });
      this.previous={tick:frame.tick,values,times};this.states.set(frame.tick,this.previous);
      if(this.states.size>history.capacity)this.states.delete(this.states.keys().next().value);
    }
  }
  sample(frame,team){
    const start=this.states.get(frame.tick)?.times[team];
    if(start==null)return {scale:1,white:0};
    const t=(frame.presentationTimeMs??frame.timeMs)-start;
    const phase=Math.PI-12*t/1000;
    const wave=t>=0&&phase>0?Math.sin(phase):0;
    return {scale:1+.03*wave,white:Math.trunc(255*Math.min(1,Math.max(0,.7*wave)))};
  }
  paint(ctx,image,panel,place,white){
    const [sx,sy,width,height]=panel.sheet.rectangle;
    // One cached canvas per sheet rectangle. The blue and red panels share a sheet;
    // a single shared buffer re-read the pixels (a GPU readback) on every paint.
    // The pixels are rebuilt only when the white pulse value changes.
    const key=panel.sheet.file+':'+sx+':'+sy;
    let current=this.lanes.get(key);
    if(!current){
      const canvas=document.createElement('canvas');
      canvas.width=width;canvas.height=height;
      const buffer=canvas.getContext('2d',{willReadFrequently:true});
      buffer.drawImage(image,sx,sy,width,height,0,0,width,height);
      current={canvas,buffer,source:buffer.getImageData(0,0,width,height),output:buffer.createImageData(width,height),white:null};
      this.lanes.set(key,current);
    }
    const {canvas,buffer,source,output}=current;
    if(current.white!==white){
      for(let i=0;i<source.data.length;i+=4){
        output.data[i]=source.data[i]+white;
        output.data[i+1]=source.data[i+1]+white;
        output.data[i+2]=source.data[i+2]+white;
        output.data[i+3]=source.data[i+3];
      }
      buffer.putImageData(output,0,0);current.white=white;
    }
    const [l,t,r,b]=panel.bounds;
    ctx.drawImage(canvas,place.originX+l*place.scale,place.originY+t*place.scale,(r-l)*place.scale,(b-t)*place.scale);
  }
}
