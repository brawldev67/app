import {hasTwoTeamGemHUD} from './battle-six-mode-hud-state.mjs';

export const GEM_COUNTDOWN_EVENT='bsinfo:gem-countdown';
export const GEM_COUNTDOWN_TICK_EVENT='bsinfo:gem-countdown-tick';

// 8fdbb0..8fdc14 reads the received end tick, subtracts the logic tick, and
// removes the native 100ms display offset before splitting seconds and tenths.
export function gemCountdownSnapshot(scene,frame,teams,previous=null){
  const deadline=frame.hudState?.mode?.field_12b;
  if(!hasTwoTeamGemHUD(scene.gameMode)||!Number.isSafeInteger(deadline)||deadline<0)return null;
  const active=deadline>0,endTick=active?deadline:null;
  const [first,second]=[0,1].map(team=>teams.find(row=>row.teamIndex===team)?.score);
  const leadingTeamIndex=active&&Number.isInteger(first)&&Number.isInteger(second)&&first!==second?(first>second?0:1):null;
  const ms=Math.max(0,(deadline-frame.tick)*50-100),tenths=Math.floor(ms/100)%10;
  const seconds=Math.floor(ms/1000)+Number(tenths>0);
  const same=active&&previous?.endTick===endTick&&previous.leadingTeamIndex===leadingTeamIndex;
  return {active,endTick,leadingTeamIndex,generation:frame.generation,tick:frame.tick,
    viewTeamIndex:[0,1].includes(scene.observerContext?.loadingOwnPlayerTeam)?scene.observerContext.loadingOwnPlayerTeam:null,
    startTick:active?(same?previous.startTick:frame.tick):null,seconds:active?seconds:null,tenths:active?tenths:null,
    digitStartTick:active&&same&&previous.seconds===seconds?previous.digitStartTick:frame.tick};
}

export class GemCountdownNotifications {
  constructor(target=globalThis.window){this.target=target;this.reset();this.onSeek=e=>{if(e.target?.id==='surface-seek'||e.target?.id==='seek')this.forceSync=true;};target?.addEventListener('input',this.onSeek,true);}
  reset(){this.previous=null;this.forceSync=true;}
  dispose(){this.target?.removeEventListener('input',this.onSeek,true);this.reset();}
  present(current){
    if(!current){this.reset();return;}
    const prev=this.previous;
    let phase=null;
    if(!prev||this.forceSync||current.generation!==prev.generation||current.tick<prev.tick)phase='sync';
    else if(current.active&&(!prev.active||current.endTick!==prev.endTick||current.leadingTeamIndex!==prev.leadingTeamIndex))phase='start';
    else if(prev.active&&!current.active)phase=current.tick>=prev.endTick?'end':'cancel';
    this.forceSync=false;this.previous=current;
    if(!this.target)return;
    const {active,leadingTeamIndex,viewTeamIndex,endTick,generation,tick}=current;
    const detail={active,leadingTeamIndex,previousLeadingTeamIndex:prev?.leadingTeamIndex??null,viewTeamIndex,endTick,generation,tick};
    if(phase)this.target.dispatchEvent(new CustomEvent(GEM_COUNTDOWN_EVENT,{detail:{phase,...detail}}));
    else if(active&&prev?.active&&current.seconds===prev.seconds-1&&current.seconds<=16){
      const ms=(endTick-tick)*50;
      if(ms>=1100&&ms<=16099)this.target.dispatchEvent(new CustomEvent(GEM_COUNTDOWN_TICK_EVENT,{detail:{...detail,seconds:current.seconds,soundIndex:Math.min(15,Math.trunc((ms-100)/1000))}}));
    }
  }
}
