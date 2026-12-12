// Current85cec0 duration and85d1ec non-targeted MovieClip effect clock.
// This is distinct from AreaEffect direct-root wire progress and from a
// particle's normalized lifetime. Child SC timing remains its own input.
const f=Math.fround;
const integer=(x,name,min=0)=>{if(!Number.isSafeInteger(x)||x<min||x>0x7fffffff)throw Error('Invalid native clip '+name);return x;};
export class NativeBattleDirectClipClock {
  constructor({frames,fps,loop,durationMilliseconds=null,fadeMilliseconds=0,alpha=1}){
    integer(frames,'frames',1);integer(fps,'fps',1);
    if(frames>32767||fps>127||typeof loop!=='boolean'||!Number.isFinite(alpha)||alpha<0||alpha>1)throw Error('Explicit original SC clip metadata required');
    this.frames=frames;this.frameTime=f(1/fps);this.loop=loop;
    this.duration=durationMilliseconds===null?Math.trunc(f(f(frames*1000)*this.frameTime)):integer(durationMilliseconds,'duration',1);
    this.fade=integer(fadeMilliseconds,'fade');this.baseAlpha=f(alpha);
    if(this.duration<1||this.duration+this.fade>0x7fffffff)throw Error('Invalid native SC clip duration');
    this.elapsedMilliseconds=0;this.frame=0;this.finished=false;this.alpha=this.baseAlpha;
  }
  update(milliseconds){
    integer(milliseconds,'delta');const elapsed=this.elapsedMilliseconds;
    if(elapsed+milliseconds>0x7fffffff)throw Error('Native clip elapsed overflow');
    if(!this.loop&&elapsed>=this.duration+this.fade){this.finished=true;return this.state();}
    let fade=1;
    if(this.frames>=2){
      if(elapsed<this.duration){if(elapsed*this.frames>0x7fffffff)throw Error('Native clip numerator overflow');this.frame=Math.trunc(elapsed*this.frames/this.duration);}
      else{this.frame=this.frames-1;fade=f(f(this.duration-elapsed+this.fade)/f(this.fade));}
    }
    this.elapsedMilliseconds=elapsed+milliseconds;
    if(this.loop)this.elapsedMilliseconds%=this.duration;
    this.alpha=f(this.baseAlpha*fade);return this.state();
  }
  state(){return {frame:this.frame,elapsedMilliseconds:this.elapsedMilliseconds,finished:this.finished,alpha:this.alpha};}
}
