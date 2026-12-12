import {BattleAreaEffects} from './battle-area-effects.mjs';
import {BattleCompiledEffects} from './battle-compiled-effects.mjs';
import {LiveAreaPlans} from './battle-live-area-plans.mjs';
import {withFxLibrary,prepareLiveFxKeys} from './battle-fx-library-bank.mjs';

// After the last received frame, an arcing projectile still in the air lands and spawns its areas, as the game
// would (Tara's overcharged super at the end of a match; user report 2026-11-28). Nothing is received after the
// end, so the areas are made here from the source rows and run through the ordinary live area planner.
//
// Rows (70.820.1): projectiles_skin -> LogicProjectile with Indirect=true -> SpawnAreaEffectObject/2, each the
// area_effects_skin row named like its logic row (the default look) with logic TimeMs and, for DelayedDamage,
// CustomValue. Each entry: [[areaSkinId, timeMs, delayedDamageMs]...], [projectile skin index...].
// Measured on ea134e57 (Tara's plain super, tick 2246): both areas appear on the landing tick at the landing point,
// wire field_b0 = floor(age * 1000 / TimeMs), flag_d1 on the last tick (age = TimeMs), flag_a8 from
// age >= CustomValue (explosion only). Landing tick and point come from the same extrapolation as the drawn
// projectile (battle-presentation.mjs extrapolateProjectilesAfterEnd) and are provisional.
const ROWS=[[[[17000002,700,0]],[55,57,59,61,63,65,67,69,71,77,78,79,80,81,83,85]],[[[17000003,700,0]],[87,1538]],[[[17000031,4500,0]],[113,116,120,123,126,129,132,135,138,141]],[[[17000059,1900,0]],[257,259,261,263,265,267,269,271,273,275]],[[[17000060,3900,0]],[258,260,262,264,266,268,270,272,274,276]],[[[17000116,700,0]],[277,279,280,282,284,286,288,290,292,294,296,298,300,302]],[[[17000117,700,0]],[278,281,283,285,287,289,291,293,295,297,299,301]],[[[17000702,700,0]],[303,1496]],[[[17000703,700,0],[17000704,700,0]],[304,1495]],[[[17000452,4000,0]],[350]],[[[17001403,6000,0]],[351]],[[[17000077,700,0]],[374,377,379,381,383,385,387,389,391]],[[[17000176,700,0],[17000175,1400,700]],[432,434,436,438,440,442,444,446]],[[[17000183,700,0],[17000257,3900,0]],[461,467,477,481,485,489,493,497]],[[[17000184,700,0],[17000185,3900,0]],[463]],[[[17000215,700,0]],[546,549,552,555,558,561,564,568,571]],[[[17000216,700,0]],[547,550,553,556,559,562,565,569,572]],[[[17000250,6900,0]],[623]],[[[17000254,700,0]],[627,961,962]],[[[17000239,9000,0]],[695,697,699,701,703,705,707]],[[[17000373,700,0],[17000374,6900,0]],[723]],[[[17000118,700,0]],[725,728,731,734,737,740,743]],[[[17000120,700,0]],[745,747,749,751,753,755,2180]],[[[17000277,2000,0]],[759]],[[[17001273,5000,0]],[781]],[[[17001274,5000,0]],[782]],[[[17000316,500,0]],[795,799,802,803,806,809,812,815]],[[[17000318,500,0]],[796]],[[[17000379,4500,0]],[865]],[[[17000380,500,0]],[882,885,887,889,891,893]],[[[17000381,500,0]],[883]],[[[17000420,10000,0]],[899,905,907,909,911,913,915]],[[[17000521,700,0],[17000522,100,0]],[900,901]],[[[17000428,500,0]],[918,922,924,926,928,930]],[[[17000429,500,0],[17000430,500,0]],[919]],[[[17000437,800,0]],[945,948,950,952,954,956,958]],[[[17000438,800,0]],[946]],[[[17000471,700,0]],[993,996,999,1002,1005,1008,1011,1014,1017]],[[[17000473,700,0]],[1019,1025,1029,1033,1037,1041]],[[[17000474,700,0]],[1021,1027,1031,1035,1039,1043]],[[[17000475,700,0]],[1023]],[[[17001280,700,0]],[1075]],[[[17000540,700,0]],[1194]],[[[17000551,700,0]],[1232,1235,1237,1239,1241,1243,1245,1247,1249]],[[[17000552,700,0]],[1233]],[[[17000591,700,0]],[1342,1360,1365,1370,1375,1380]],[[[17000620,100,0]],[1410,1413,1415,1417]],[[[17000656,4500,0]],[1459]],[[[17000679,10000,0],[17000682,100,0]],[1488]],[[[17000710,600,0]],[1498,1502,1505,1508,1813]],[[[17000718,700,0]],[1511,1512,1513,1514,1515]],[[[17000724,700,0]],[1516]],[[[17000735,9000,0],[17000758,100,0]],[1536]],[[[17000274,100,0],[17000275,100,0]],[1539]],[[[17000760,300,0]],[1554,1557,1560,1563,1566]],[[[17000765,3900,0]],[1572]],[[[17000773,0,0]],[1574,1576,1578,1580,1582,2174]],[[[17000795,500,0]],[1594]],[[[17000829,1500,0]],[1616,1617,1618,1619]],[[[17000835,1000,0],[17000833,1500,0]],[1620,1621]],[[[17000825,700,0]],[1622]],[[[17000828,700,0],[17000827,1400,700]],[1625]],[[[17000845,500,0]],[1637]],[[[17000850,1900,0]],[1638,1646,1653]],[[[17000851,1900,0]],[1639,1647,1654]],[[[17000852,1900,0],[17000855,100,0]],[1640,1648,1655]],[[[17000854,1900,0],[17000855,100,0]],[1643,1649,1656]],[[[17000864,700,0]],[1661]],[[[17000866,10000,0]],[1663,1667,1670,1981,1984]],[[[17000867,10000,0],[17000868,10000,0]],[1664,1985]],[[[17000871,500,0],[17000872,700,0]],[1665,1668,1671]],[[[17000887,700,0]],[1684]],[[[17000890,250,0]],[1685]],[[[17000119,700,0]],[1686]],[[[17000596,700,0],[17000598,300,0]],[1688]],[[[17000901,700,0]],[1693,1702,1708]],[[[17000902,700,0]],[1694,1703,1709]],[[[17000903,700,0],[17000907,700,0]],[1695,1704,1710]],[[[17000904,700,0]],[1696]],[[[17000905,700,0]],[1697]],[[[17000906,700,0],[17000907,700,0]],[1698]],[[[17000892,7000,0]],[1713,1719,1723]],[[[17000894,7000,0]],[1714]],[[[17000947,5000,0],[17000948,5000,0]],[1736,1739]],[[[17000950,5000,0],[17000948,5000,0]],[1737]],[[[17000993,500,0]],[1759]],[[[17001008,300,0]],[1760]],[[[17001008,300,0],[17001007,5000,0]],[1761]],[[[17001009,300,0],[17001007,5000,0]],[1762]],[[[17001058,300,0]],[1765]],[[[17001058,300,0],[17001059,300,0]],[1766]],[[[17000996,500,0]],[1767]],[[[17000997,750,0]],[1781,1786]],[[[17001052,4500,0]],[1792]],[[[17001034,700,0],[17001035,700,0]],[1795]],[[[17001039,800,0],[17001035,700,0]],[1799]],[[[17001023,4000,0],[17001024,4000,0]],[1805]],[[[17001025,2000,0],[17001031,700,0]],[1806]],[[[17001054,700,0],[17001062,1000,0]],[1815]],[[[17001089,800,0]],[1822,1830,1836]],[[[17001090,800,0]],[1823]],[[[17001107,700,0]],[1841]],[[[17001118,2500,0]],[1843]],[[[17001110,500,0],[17001111,2100,2000]],[1845]],[[[17001140,2000,0]],[1853]],[[[17001116,1800,0]],[1854]],[[[17001130,1300,0]],[1856]],[[[17001133,1500,0]],[1858]],[[[17001163,600,0]],[1874]],[[[17001164,300000,0]],[1875]],[[[17001151,700,0]],[1887]],[[[17001155,700,0]],[1899]],[[[17001156,700,0]],[1900]],[[[17001224,100,0]],[1920,1921,1924]],[[[17001198,1500,0]],[1927]],[[[17001200,700,0]],[1931]],[[[17001205,700,0]],[1932]],[[[17001201,700,0]],[1934]],[[[17001202,700,0]],[1937]],[[[17001220,100,0]],[1948]],[[[17001216,100,0],[17001217,700,0]],[1949]],[[[17001211,3900,0]],[1953]],[[[17001212,3900,0]],[1954]],[[[17001242,3000,0]],[1965]],[[[17001250,6000,0]],[1986]],[[[17001251,6000,0]],[1987]],[[[17001255,4500,0]],[1989]],[[[17001259,1900,0]],[1996]],[[[17001258,1900,0]],[1997]],[[[17001257,1900,0]],[1998]],[[[17001262,1900,0]],[1999]],[[[17001261,1900,0]],[2000]],[[[17001260,1900,0]],[2001]],[[[17001265,1900,0],[17001268,100,0]],[2002]],[[[17001264,1900,0],[17001267,100,0]],[2003]],[[[17001263,1900,0],[17001266,100,0]],[2004]],[[[17001310,2000,0]],[2019]],[[[17001307,2000,0]],[2024]],[[[17001272,500,0]],[2028]],[[[17001317,100,0]],[2033]],[[[17001381,1900,0],[17001382,100,0]],[2045]],[[[17001337,700,0],[17001336,1400,700]],[2048,2049]],[[[17001353,4500,0]],[2058]],[[[17001357,100,0]],[2061]],[[[17001358,1500,0]],[2062]],[[[17001375,500,0]],[2129]],[[[17001400,1900,0],[17001401,100,0]],[2135]],[[[17001396,150,0]],[2142]],[[[17001397,6000,0]],[2143]],[[[17001423,700,0]],[2153,2154]],[[[17001447,300,0]],[2163]],[[[17001450,4000,0],[17001453,4000,0]],[2167]],[[[17001451,4000,0],[17001455,4000,0]],[2168]],[[[17001441,0,0]],[2175]],[[[17001434,0,0]],[2176]],[[[17001435,0,0]],[2177]],[[[17001437,0,0]],[2178]],[[[17000121,700,0]],[2182]],[[[17000122,700,0]],[2183,2184,2185]],[[[17000123,700,0]],[2187]],[[[17001458,700,0]],[2188,2189,2190]],[[[17001233,700,0]],[2192]]];
export const LANDING_AREAS=new Map(ROWS.flatMap(([areas,ids])=>ids.map(id=>[6000000+id,areas])));
const OBJECT_BASE=3990000,TAIL_MS=3000,MAX_FLIGHT_MS=1500;

/** Arcing projectiles of the last frame that land within MAX_FLIGHT_MS: [{object, tick, timeMs, position}]. */
export function afterEndLandings(frame,previous,beforePrevious){
  if(!frame||!previous||frame.complete===false||previous.complete===false||previous.tick!==frame.tick-1)return [];
  const span=frame.timeMs-previous.timeMs;if(!(span>0&&span<=150))return [];
  const older=beforePrevious&&beforePrevious.complete!==false&&beforePrevious.tick===previous.tick-1
    &&previous.timeMs-beforePrevious.timeMs===span?new Map((beforePrevious.objects??[]).map(o=>[o.objectId,o])):null;
  const before=new Map((previous.objects??[]).map(o=>[o.objectId,o])),out=[];
  for(const object of frame.objects??[]){
    if(object.kind!=='projectile'||!LANDING_AREAS.has(object.resourceId))continue;
    const p=before.get(object.objectId),c=older?.get(object.objectId),a=object.position,b=p?.position,cz=c?.position?.z;
    if(p?.resourceId!==object.resourceId||![a?.x,a?.y,a?.z,b?.x,b?.y,b?.z].every(Number.isFinite)||!(a.z>0))continue;
    const vx=(a.x-b.x)/span,vy=(a.y-b.y)/span;
    const az=Number.isFinite(cz)&&c.resourceId===object.resourceId?(a.z-2*b.z+cz)/(span*span):0,vz=(a.z-b.z)/span+az*span/2;
    for(let k=1;k*span<=MAX_FLIGHT_MS;k++){
      const t=k*span;if(a.z+vz*t+az*t*t/2>0)continue;
      out.push({object,tick:frame.tick+k,timeMs:frame.timeMs+t,position:{x:Math.round(a.x+vx*t),y:Math.round(a.y+vy*t),z:0}});break;
    }
  }
  return out;
}

export class BattleAfterEndLandings{
  constructor(renderer,areaEffects){
    this.renderer=renderer;this.source=areaEffects;this.key=null;this.frames=[];this.ready=false;
    this.diagnostics={status:'idle',landings:0,frames:0};renderer.diagnostics.afterEndLandings=this.diagnostics;
  }
  /** Plans the landings of the last received frame once; later calls with the same frame do nothing. */
  observe(frame,previous,beforePrevious){
    const key=`${frame?.generation}:${frame?.tick}`;if(key===this.key)return;
    this.key=key;this.ready=false;this.frames=[];this.release();
    const source=this.source;if(!source?.plans||!source.manifest)return;
    const landings=afterEndLandings(frame,previous,beforePrevious);
    this.diagnostics.landings=landings.length;this.diagnostics.status=landings.length?'loading':'none';
    if(!landings.length)return;
    const span=frame.timeMs-previous.timeMs,areas=[];
    landings.forEach((landing,i)=>LANDING_AREAS.get(landing.object.resourceId).forEach(([resourceId,timeMs,delayedMs],j)=>
      areas.push({objectId:OBJECT_BASE+i*4+j,resourceId,timeMs,delayedMs,landing})));
    const lastTick=Math.max(...areas.map(area=>area.landing.tick+Math.ceil(area.timeMs/span)))+Math.ceil(TAIL_MS/span);
    const frames=[];
    for(let tick=frame.tick+1;tick<=lastTick;tick++){
      const timeMs=frame.timeMs+(tick-frame.tick)*span,objects=[];
      for(const area of areas){
        const age=(tick-area.landing.tick)*span,o=area.landing.object;
        if(age<0||age>area.timeMs)continue;
        objects.push({objectId:area.objectId,classId:2,kind:'areaEffect',resourceId:area.resourceId,playerIndex:o.playerIndex,teamIndex:o.teamIndex,
          position:{...area.landing.position},fxState:{wire:{field_b0:Math.floor(age*1000/area.timeMs),hasField_b8:false,field_bc:0,field_c0:0,encodedField_cc:2,
            flag_d0:false,flag_d1:age>=area.timeMs,...(area.delayedMs?{flag_a8:age>=area.delayedMs}:{})},decoded:{},base:{field_44:0,field_48:o.playerIndex},areaSizeBonusPercent:0}});
      }
      frames.push({tick,timeMs,generation:frame.generation,complete:true,objects,projectileContext:frame.projectileContext,
        ...(frame.projectileOwnerContext?{projectileOwnerContext:frame.projectileOwnerContext}:{}),afterEndLanding:true});
    }
    const task=this.task=(async()=>{
      await source.libraryBinding.resources(frames,'areaEffect',{direct:true,compiled:true});
      if(this.task!==task||source.disposed)return;
      this.adapters();
      const plans=new LiveAreaPlans(source.plans.scene,source.manifest,source.profile,{capacity:frames.length+8});
      for(const f of frames)plans.append(f);
      const direct=new Set(frames.flatMap(f=>(f.areaVisuals??[]).map(plan=>plan.spriteKey)));
      const compiled=new Set(plans.instances.flatMap(instance=>instance.spriteKeys));
      await Promise.all([prepareLiveFxKeys(this.direct.bank,direct,this.keys.direct),prepareLiveFxKeys(this.compiled.bank,compiled,this.keys.compiled)]);
      if(this.task!==task)return;
      for(const f of frames)f.areaVisuals=(f.areaVisuals??[]).filter(plan=>this.keys.direct.has(plan.spriteKey));
      this.compiled.instances=plans.instances.filter(instance=>[...instance.spriteKeys].every(spriteKey=>this.keys.compiled.has(spriteKey)));
      this.compiled.frameTimes=plans.frameTimes;this.frames=frames;this.ready=true;
      Object.assign(this.diagnostics,{status:'ready',frames:frames.length,events:plans.diagnostics.events,unsupported:plans.diagnostics.unsupported});
    })().catch(error=>{if(this.task===task){this.diagnostics.status='error';this.diagnostics.error=error.message;}});
  }
  adapters(){
    if(this.direct)return;
    const source=this.source;this.keys={direct:new Set(),compiled:new Set()};
    this.direct=new BattleAreaEffects(this.renderer.scene,source.manifest);this.direct.bank.base='/live-area-fx/';this.direct.ready=true;
    this.compiled=new BattleCompiledEffects(this.renderer.scene,source.manifest,{enabled:true});this.compiled.bank.base='/live-area-fx/';this.compiled.ready=true;
    for(const adapter of [this.direct,this.compiled])adapter.bank=withFxLibrary(adapter.bank,source.library);
  }
  release(){
    if(!this.direct)return;
    this.direct.releaseExcept(new Set());this.compiled.releaseExcept(new Set());
  }
  /** Draws the synthetic area frame at the display time; only while the last received frame is shown after the end. */
  setFrame(frame,context){
    if(!this.direct)return;
    const time=frame?.presentationTimeMs,show=this.ready&&`${frame?.generation}:${frame?.tick}`===this.key&&Number.isFinite(time);
    let current=null;
    if(show)for(const f of this.frames){if(f.timeMs>time)break;current=f;}
    if(!current){this.release();return;}
    const display={...current,presentationTimeMs:time};
    this.direct.setFrame(display,context);this.compiled.setFrame(display,context);
  }
  dispose(){this.task=null;this.direct?.dispose?.();this.compiled?.dispose?.();this.frames=[];}
}
