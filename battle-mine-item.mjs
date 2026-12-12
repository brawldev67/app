// Mine-type item views, native 70.757 / asset 70.820.1.
// The ItemData Type parser (f51ed0..f526c0) gives Mine 6, ClusterMine 25, SlowMine 33, HuggerMine 41 and
// OverchargedMine 62; the item view masks exactly these types (0x4000020202000040 at 8686fc).
// fea74c receives +a0 (arming) and +a4 (trigger countdown) as six-bit values times 50 ms.
//
// 868d84..868ea0, every view update while +a4 >= 1 (ClusterMine only while +a4 <= 700):
//   n = ItemData Value2 (+104, f529d0), period = (a4 + trunc(3n/10)) / (trunc(18n/10) + n) seconds
//   (ClusterMine uses 700 instead of a4). view+1e4 accumulates the frame delta; reaching the period
//   restarts the pulse at 1 and clears the accumulator, otherwise the pulse is view+1e8.
//   view+1e8 = max(0, pulse - 5 * delta). While 0.1 < 1.2 * pulse <= 1 the body colour is
//   multiplier 0 and red add trunc(306 * pulse); otherwise multiplier 255 and add 0.
//   The view constructor (8658a0..8658a8) starts both at 0 and the effect handle +1e0 at -1.
// 868ea4 -> 86942c..869c70: the first such update without an effect handle plays 'mineactive'
//   (own team, 850c90) or 'mineactive_enemy' and keeps its handle; ClusterMine is excluded.
const f=Math.fround;

// items_logic.csv rows of these types (Name -> Type, Value2). Skin rows reach them through LogicItem.
export const MINE_ITEM_LOGIC=Object.freeze({
  Mine:{type:6,value2:1150},ClusterMine:{type:25,value2:2000},ElectroTrap:{type:33,value2:1},
  KickerDudeMine:{type:25,value2:2000},KickerDudeMineOC:{type:25,value2:2000},SilencerHuggerMine:{type:41,value2:1},
  ClusterOverchargedMine:{type:25,value2:2000},ControllerArchetypeMine:{type:6,value2:20},OverchargedMine:{type:62,value2:1150},
});
export const MINE_ACTIVE_EFFECTS=['mineactive','mineactive_enemy'];
const timer=value=>Number.isInteger(value)&&value>=0&&value<=3150&&value%50===0;

export function mineItemSource(skin){
  return Object.hasOwn(MINE_ITEM_LOGIC,skin?.logic??'')?MINE_ITEM_LOGIC[skin.logic]:null;
}
/** The received +a0/+a4 pair, or null when this frame did not carry it (old saves). */
export function mineWireTimer(object){
  const wire=object?.fxState?.wire;
  return wire&&timer(wire.field_a0)&&timer(wire.field_a4)?{a0:wire.field_a0,a4:wire.field_a4}:null;
}
function pulseActive(source,a4){
  return a4>=1&&!(source.type===25&&a4>700);
}
/** 869444: mineactive is started for every mine type except ClusterMine. */
export function mineActiveEffectDue(source,a4){
  return Boolean(source)&&source.type!==25&&pulseActive(source,a4);
}
function step(state,source,a4,dt){
  if(!pulseActive(source,a4))return state;
  const n=source.value2,a=Math.trunc(3*n/10),b=Math.trunc(18*n/10);
  const period=f(f((source.type===25?700:a4)+a)/f(b+n));
  let acc=f(state.acc+dt),pulse;
  if(acc>=period){pulse=1;acc=0;}else pulse=state.level;
  let level=f(pulse-5*dt);if(level<0)level=0;
  const k=f(pulse*f(1.2));
  const flash=k>f(.1)&&k<=1;
  return {...state,acc,level,mul:flash?0:255,red:flash?Math.trunc(f(pulse*306)):0};
}
/**
 * Advances the view pulse to timeMs in render updates of at most 1/60 s. The interval uses the
 * countdown the view held during it (`a4`); the original render cadence is not received.
 */
export function advanceMineView(state,source,a4,timeMs){
  let next=state??{acc:0,level:0,mul:255,red:0,timeMs};
  let remaining=Math.min(1,Math.max(0,(timeMs-next.timeMs)/1000));
  while(remaining>1e-9){const dt=f(Math.min(1/60,remaining));next=step(next,source,a4,dt);remaining-=1/60;}
  return {...next,timeMs};
}
/** The body tint with the pulse colour written over the multipliers and red add. */
export function mineBodyTint(colour,base){
  if(!colour||colour.mul===255&&colour.red===0)return base;
  const t=base??[1,1,1,1,0,0,0],m=colour.mul/255;
  return [m,m,m,t[3],colour.red/255,t[5],t[6]];
}
