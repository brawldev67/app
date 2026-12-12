// Ordinary hero primary death FX. Full caller/update state remains explicit.
// The body rule was verified on six Ball heroes (16000019, 16000004, 16000106, 16000039,
// 16000000, 16000011). Every ordinary hero now hides its primary body on the first packet with
// health <= 0 (the dead object stays in packets for about 6 more ticks); the libg check that no
// hero keeps its body is asked in mailbox 0431.
export function nativeBallHeroDeathBody({brawlerId,health}){
  if(!Number.isInteger(brawlerId)||!Number.isInteger(health))throw Error('Recorded actor ID and health required');
  return {supported:true,hidePrimaryBody:health<=0};
}
export function nativeCharacterDeathFx(x){
  if(x?.characterType!==0||x?.flag346!==false||x?.ownTeam!==1||x?.ownPlayerIndex!==-1)throw Error('Current Ball spectator/ordinary hero scope required');
  if(!x||!Number.isInteger(x.health)||!Number.isInteger(x.uniqueProperty)||![x.flag380,x.alreadyHandled,x.allowDeathOverride,x.hasKillerSkin,x.parentVisible].every(v=>typeof v==='boolean')||
      ![x.characterDeathEffect,x.skinDeathEffect,x.killerKillEffect].every(v=>typeof v==='string')||![x.killerTeam,x.playerIndex,x.teamIndex,x.angle].every(Number.isInteger)||
      !Array.isArray(x.position)||x.position.length!==3||!x.position.every(Number.isInteger))throw Error('Explicit scoped native hero death inputs required');
  const enteredDeathRoutine=!x.alreadyHandled&&x.health<=0&&(!x.flag380||x.uniqueProperty===2);
  let source=null,enemy=x.teamIndex!==1;
  if(enteredDeathRoutine){
    if(x.allowDeathOverride&&x.hasKillerSkin&&x.killerTeam>=0&&x.killerKillEffect){source=x.killerKillEffect;enemy=x.killerTeam!==1;}
    else source=x.skinDeathEffect||x.characterDeathEffect;
  }
  const emitted=Boolean(source&&x.parentVisible),factoryRequests=emitted?[{effectName:source,logicPosition:[...x.position],enemy,ownPlayer:false,
    parentIsCharacterView:true,forceFollowParent:false,initialAngleDegrees:x.angle}]:[];
  return {enteredDeathRoutine,factoryRequests,loopSetterInputs:emitted?[false]:[],rootFlag15After:emitted?false:null,
    rootParentCheck17After:emitted?false:null,deathLatchAfter:x.alreadyHandled||enteredDeathRoutine};
}
