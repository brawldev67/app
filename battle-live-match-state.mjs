// Only a decoded result can enable the stats screen. A closed stream, replay
// availability or a final vision frame is not a substitute for BattleEnd data.
export function receivedBattleResult(value){
  for(const result of [value,value?.data,value?.result,value?.data?.result]){
    if(result?.statsDecoded===true&&Array.isArray(result.players)&&result.players.length>0&&result.players.length<=100
      &&result.players.every(player=>player&&typeof player==='object'&&!Array.isArray(player)))return result;
  }
  return null;
}
