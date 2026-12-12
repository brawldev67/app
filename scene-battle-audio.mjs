// Pure current-native request predicates; no AudioContext, I/O or implicit clock.
export function nativeCompiledSoundAttempt(x){
  if(!x||![x.elapsedMs,x.delayMs].every(Number.isInteger)||x.elapsedMs<0||x.delayMs<0||
      !['started','audioEnabled','gamePresent','screenPresent','inView','playOutsideOfView','forceOutside','sourceResolved'].every(k=>typeof x[k]==='boolean'))
    throw Error('Explicit scoped Sound scheduler state required');
  const due=!x.started&&x.elapsedMs>=x.delayMs;
  const lookupRequested=due&&x.audioEnabled;
  return {startedAfter:x.started||due,lookupRequested,
    playRequested:lookupRequested&&x.sourceResolved&&(!x.gamePresent||!x.screenPresent||x.inView||x.playOutsideOfView||x.forceOutside)};
}

// fddd7c: false192 explicitly encodes native zero; absent indicator is unknown.
export function nativeBrawlBallScoreObservation(update){
  if(typeof update?.hasField_192!=='boolean')return null;
  if(!update.hasField_192)return 0;
  if(!Number.isInteger(update.field_193)||update.field_193<0||update.field_193>0x7fffffff)throw Error('Observed score193 required');
  return update.field_193;
}

// 908630..640 only queues a positive increase above the displayed baseline.
// Initial baseline establishment is separate (8f3f88..ff4), never a goal event.
export function nativeBrawlBallScoreIncrease(previousDisplayedScore,currentScore){
  if(![previousDisplayedScore,currentScore].every(Number.isInteger)||currentScore<0)throw Error('Explicit native score history required');
  const queueRequested=previousDisplayedScore>=0&&currentScore>previousDisplayedScore;
  return {queueRequested,delta:queueRequested?currentScore-previousDisplayedScore:0,
    displayedAfter:queueRequested?currentScore:previousDisplayedScore};
}
