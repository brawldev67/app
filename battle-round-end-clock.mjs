// CombatHUD starts at one second (8ee0d8) and ends at four (8fbb30 / 8fbbb8).
// The special duration in 997174 applies only to variation 85.
export const ROUND_END_MS=3000;
// Longest receipt lag after the last received pose that is still treated as match time (viewer choice).
const MAX_RECEIPT_GAP_MS=1000;
const knockoutModes=new Set([20,35,43,50]);
const standardEndModes=new Set([0,2,3,5,17]);
export const isKnockoutMode=mode=>knockoutModes.has(mode);
export const hasStandardMatchOver=mode=>standardEndModes.has(mode);
export const hasTimedRoundEnd=mode=>hasStandardMatchOver(mode)||isKnockoutMode(mode);

function matchingResult(scene,result){
  return hasTimedRoundEnd(scene?.gameMode)&&result?.messageId===23456&&
    result.gameModeVariation===scene.gameMode&&result.generation===scene.generation&&
    Number.isSafeInteger(result.resultCode)&&result.resultCode!==-1&&
    !(Number.isInteger(scene.roundNumber)&&Number.isInteger(result.roundNumber)&&scene.roundNumber!==result.roundNumber);
}

function epoch(value){
  if(typeof value!=='string')return null;
  const milliseconds=Date.parse(value);
  return Number.isFinite(milliseconds)?milliseconds:null;
}

/** Project the transport receipt into this generation's retimed frame clock.
 * Only the ordered 23456 event or an already drained round may call this. */
export function receivedRoundEndClock(scene,frames,result){
  if(!matchingResult(scene,result))return null;
  const when=epoch(result.receivedAt);if(when===null)return null;
  let before=null,after=null;
  for(const frame of frames){
    if(frame?.generation!==scene.generation||!Number.isFinite(frame.timeMs))continue;
    const at=epoch(frame.source?.receivedAt);if(at===null)continue;
    if(at<=when){if(!before||frame.timeMs>=before.timeMs)before={at,timeMs:frame.timeMs,tick:frame.tick};}
    else if(!after||frame.timeMs<after.timeMs)after={at,timeMs:frame.timeMs,tick:frame.tick};
  }
  if(!before&&!after)return null;
  let onset;
  if(before&&after&&after.at>before.at)onset=before.timeMs+(when-before.at)/(after.at-before.at)*(after.timeMs-before.timeMs);
  // A partial save misses the frames between its last pose and the result receipt. That gap is not
  // match time to replay (save #2V2PL9U8L 11/25: playback stood still for minutes after tick 399).
  else if(before)onset=before.timeMs+Math.min(when-before.at,MAX_RECEIPT_GAP_MS);
  else onset=after.timeMs; // first available pose was already received after the result
  return {generation:scene.generation,roundNumber:result.roundNumber??null,receivedAt:result.receivedAt,resultCode:result.resultCode,
    sourceAnchor:before??after,onsetMs:onset,endMs:onset+ROUND_END_MS};
}

export class RoundEndClock {
  constructor(scene){
    this.scene=scene;this.cue=null;this.awaitingLivePopup=false;
    this.diagnostics={cue:null,visible:false};
  }
  receive(frames,result){
    if(!matchingResult(this.scene,result))return false;
    if(this.cue&&this.cue.receivedAt===result.receivedAt&&this.cue.resultCode===result.resultCode)return true;
    const cue=receivedRoundEndClock(this.scene,frames,result);
    if(!cue)return false;
    this.cue=cue;this.diagnostics.cue=cue;return true;
  }
  limit(lastTime){return this.cue?Math.max(lastTime,this.cue.endMs):lastTime;}
  at(frame,cursor){
    const cue=this.cue;
    return cue&&!frame?.preview&&frame?.generation===cue.generation&&Number.isFinite(cursor)&&
      cursor>=cue.onsetMs&&cursor<=cue.endMs?cue:null;
  }
}
