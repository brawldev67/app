const f=Math.fround,dt=f(1/60);

// Stats model +18 is the received resultCode, player +85 the packet's enemy flag.
// 9dbd1c..5c selects the happy pair only when these integers are equal.
export function resultStartAnimation(resultCode,isEnemy){
  return Number.isInteger(resultCode)&&typeof isEnemy==='boolean'?(resultCode===Number(isEnemy)?38:40):null;
}

// scalePercent: the team result reads CharacterData+0x288 = HomeScreenScale (Astra 0476);
// without it the stats popup keeps EndScreenScale. yawDegrees: team result ally +10, enemy -10.
export function resultPortraitPlacement(model,{scalePercent=null,yawDegrees=0}={}){
  const percent=Number.isInteger(scalePercent)&&scalePercent>0?scalePercent:model?.endScalePercent;
  if(!Number.isInteger(percent))throw Error('Result EndScreenScale is unavailable');
  const offsets=model.pairedOffsetPercent??[0,0];
  if(!Array.isArray(offsets)||offsets.length!==2||!offsets.every(Number.isInteger))throw Error('Invalid paired result offsets');
  if(!Number.isFinite(yawDegrees))throw Error('Invalid result yaw');
  const scale=f(percent*f(.01));
  // e4e9e0..ea0c places the paired main actor on native X/Y; Y-up GLB Z is -native Y.
  return {scale:scale>0?scale:1,position:[f(offsets[0]*f(.01)),0,f(-offsets[1]*f(.01))],yawDegrees};
}

function timing(spec){
  const a=spec?.animation;if(!a)return null;
  if(a.staticPose)return {first:0,start:0,end:0,fps:0,speed:0,looping:false,fade:0};
  if(!Number.isInteger(a.keyframeCount)||a.keyframeCount<1||!Number.isFinite(a.frameRate)||a.frameRate<=0||
      !Number.isFinite(spec.speed)||spec.speed<=0)throw Error('Invalid result animation source timing');
  const first=a.firstFrame??0,last=first+a.keyframeCount-1;
  const clamp=x=>Math.max(first,Math.min(last,x));
  const start=clamp(spec.startFrame<0||spec.startFrame==null?first:spec.startFrame);
  const end=clamp(spec.endFrame<0||spec.endFrame==null?last:spec.endFrame);
  return {first,start,end,fps:f(a.frameRate),speed:f(spec.speed),looping:spec.looping===true,fade:f((spec.fadingTimeMs??0)*f(.001))};
}

function layer(meta){return meta?{...meta,frame:meta.start,weight:0,phaseWeight:0,age:0}:null;}
function step(state,delta){
  if(!state)return;
  state.age=f(state.age+delta);
  if(state.weight<1&&state.fade>0){state.phaseWeight=Math.min(1,f(f(1/state.fade)*delta+state.phaseWeight));state.weight=state.phaseWeight;}
  if(state.end<=state.start){state.frame=state.start;return;}
  const next=f(f(state.fps*state.speed)*delta+state.frame);
  if(!state.looping){state.frame=Math.min(state.end,next);return;}
  const span=state.end+1-state.start;
  // Native wrap is strictly greater than end+1. The final interval interpolates end to start.
  state.frame=next>state.end+1?f(next-span*Math.ceil((next-state.end-1)/span)):next;
}

// 86d0c8 compares the remaining time before advancing either layer. The zero
// duration passed for the queued layer switches weights immediately; that new
// layer then receives the complete update. A fixed reference cadence permits
// absolute seeks without borrowing history from the previously displayed result.
// The team result (BattleEndPopup state 1) first shows HappyEnter/SadEnter (42/43) for
// 0.5 s, then queues the result pair (Astra 0477). Every initial model's entry clip
// is its default idle layer here; entryTicks keeps that layer alone until then.
export class ResultPoseClock{
  constructor(firstId,head,loop,idle,{entryTicks=0}={}){
    this.firstId=firstId;this.headTime=timing(head);this.loopTime=timing(loop);this.idleTime=timing(idle);
    this.entryTicks=Number.isInteger(entryTicks)&&entryTicks>0&&this.idleTime?entryTicks:0;this.reset();
  }
  reset(){
    this.tick=0;this.switchedAt=null;this.head=layer(this.headTime);this.loop=layer(this.loopTime);this.idle=layer(this.idleTime);
    if(this.idle)this.idle.weight=1;
    this.entering=this.entryTicks>0&&Boolean(this.head);
    this.active=this.head&&!this.entering?this.firstId:1;
    if(this.head&&!this.entering)this.head.weight=this.head.fade>0?0:1;
    this.advance(0);
  }
  advance(delta){
    if(this.entering&&this.tick>=this.entryTicks){
      this.entering=false;this.active=this.firstId;this.head.weight=this.head.fade>0?0:1;
    }
    const h=this.head;
    if(this.active===this.firstId&&h&&h.weight>0){
      const remain=h.end>h.start&&h.fps>0?f(f(h.end+Number(h.looping)-h.frame)/f(h.fps*h.speed)):0;
      if(remain<=delta){
        this.active=this.loop?this.firstId+1:1;this.switchedAt=this.tick;
        if(this.loop){this.loop.weight=1;this.loop.frame=this.loop.start;this.loop.age=0;}
      }
    }
    step(this.idle,delta);
    if(this.active===this.firstId)step(this.head,delta);
    else if(this.active===this.firstId+1)step(this.loop,delta);
  }
  sample(seconds){
    if(!Number.isFinite(seconds)||seconds<0)throw Error('Finite result presentation time required');
    const target=Math.floor(seconds*60+1e-7);
    if(target<this.tick)this.reset();
    while(this.tick<target){this.tick++;this.advance(dt);}
    const state=this.active===this.firstId?this.head:this.active===this.firstId+1?this.loop:this.idle;
    const id=state?this.active:null;
    return {id,state,idle:this.idle,switchedAt:this.switchedAt,referenceTick:this.tick,
      faceSeconds:state?.age??0,startEffectActive:Boolean(this.head)};
  }
}

