// Current native pin command and lifecycle; all UI/config/clock inputs explicit.
const f=Math.fround,int=Number.isInteger;
export function nativePinWireState(previous,x){
  if(!previous||![previous.slot,previous.eventTick].every(int)||typeof previous.flag280!=='boolean'||
      ![x?.present,x?.flag15e,x?.flag15f,x?.flag163,previous.flag224,previous.flag22c].every(v=>typeof v==='boolean')||
      (x.present&&(!int(x.slot)||x.slot< -31||x.slot>31||!int(x.eventTick)||x.eventTick<0||x.eventTick>16383)))throw Error('Explicit native pin wire/state required');
  const slot=x.present?x.slot:-1,tick=x.present?x.eventTick:-1;
  return slot===30||slot===31?{...previous,flag280:slot===30,flag100:x.flag163}:
    {...previous,slot,eventTick:tick,flag224:x.flag15e,flag22c:x.flag15f,flag100:x.flag163};
}
export function nativePinBubbleStep(x){
  const p=x?.previous,player=x?.player;
  if(!p||!player||![p.requestTick,p.slot,p.anchorTick,player.slot,player.eventTick,x.currentTick,x.visibleSeconds,x.layoutMode].every(int)||
      ![p.anchorValid,p.bubbleVisible,player.fieldA8,x.suppressed].every(v=>typeof v==='boolean')||
      !Number.isFinite(p.scaleProgress)||!Number.isFinite(x.deltaSeconds)||x.deltaSeconds<0||
      !Array.isArray(x.clips)||!x.clips.every(c=>c===null||c&&int(c.frameCount)&&c.frameCount>=0&&Number.isFinite(c.framePeriod)&&c.framePeriod>0)||
      ![p.anchorPositionLogic,p.anchorOffset,x.projectedAnchor].every(a=>Array.isArray(a)&&a.every(Number.isFinite))||
      !(x.anchor===null||typeof x.anchor?.valid==='boolean'))throw Error('Explicit native pin lifecycle/clip/UI inputs required');
  const state={...p,anchorPositionLogic:[...p.anchorPositionLogic],anchorOffset:[...p.anchorOffset]};
  if(player.eventTick>=0){state.requestTick=player.eventTick;state.slot=player.slot;}
  if(x.anchor!==null){
    state.anchorValid=x.anchor.valid;
    if(x.anchor.valid){
      if(!Array.isArray(x.anchor.positionLogic)||x.anchor.positionLogic.length!==3||!x.anchor.positionLogic.every(int)||!Array.isArray(x.anchor.offset)||x.anchor.offset.length!==2||!x.anchor.offset.every(Number.isFinite))throw Error('Explicit native successful anchor required');
      state.anchorPositionLogic=[...x.anchor.positionLogic];state.anchorOffset=x.anchor.offset.map(f);state.anchorTick=x.currentTick;
    }
  }
  const clip=x.clips[state.slot-1];let durationTicks=x.visibleSeconds*20;
  if(clip)durationTicks=Math.max(durationTicks,Math.trunc(f(f(f(clip.framePeriod)*20)*clip.frameCount)));
  const remainingTicks=state.requestTick-x.currentTick+durationTicks;
  let available=state.anchorValid;
  if(x.anchor===null&&state.anchorValid)available=!player.fieldA8&&state.anchorTick>=0&&state.requestTick-state.anchorTick<21;
  state.bubbleVisible=state.requestTick>=0&&remainingTicks>0&&available&&!x.suppressed;
  const actions=[];
  for(let i=0;i<x.clips.length;i++){
    if(x.clips[i]===null)continue;
    const slot=i+1;actions.push({call:'0xcc19a8',slot,visible:slot===state.slot},{call:'0xcc191c',slot,deltaSeconds:f(x.deltaSeconds)});
    if(!p.bubbleVisible&&slot===state.slot&&state.bubbleVisible)actions.push({call:'0xcc149c',slot,initialSeconds:0,flag1:1,flag2:1});
  }
  const size=f(x.layoutMode===3?1.19:.85),screenPosition=state.bubbleVisible?x.projectedAnchor.map((v,i)=>f(f(f(v)+state.anchorOffset[i])+(x.layoutMode===3?(i===0?40:-60):0))):null;
  let scale;
  if(remainingTicks<2){state.scaleProgress=f(f(x.deltaSeconds)*f(-7.692308)+f(state.scaleProgress));scale=f(f(state.scaleProgress*state.scaleProgress)*size);}
  else {state.scaleProgress=1;scale=size;}
  return {state,scale,screenPosition,actions};
}
