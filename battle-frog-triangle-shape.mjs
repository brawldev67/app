// Thunder Frog's TriangleAreaVisuals (components_logic Type 0x43, ClientOnly) on FrogWizardRecallTriangle
// and FrogWizardOverchargedUltiTriangle. Assets 70.820.1 / libg 70.757.1.
export const FROG_TRIANGLE_AREAS=Object.freeze({17001424:'FrogWizardRecallTriangle',17001430:'FrogWizardOverchargedUltiTriangle'});
const f=Math.fround;

// 0xf99638 -> 0x1102584 reads the TriangleShape; type 1 is three vertices relative to the area position.
// 0x11019d8 stores v0, then v1/v2 in winding order: P=(x1-x0)(y2-y0), Q=(x2-x0)(y1-y0); P<=Q swaps them.
// It rejects |coordinate|>0x4000 and collinear triangles.
export function frogTriangleRelative(object){
  const shape=object?.fxState?.wire?.shape,c=shape?.coordinates;
  if(shape?.type!==1||!Array.isArray(c)||c.length!==6||!c.every(v=>Number.isInteger(v)&&Math.abs(v)<=0x4000))return null;
  const v=[0,1,2].map(i=>[c[i*2],c[i*2+1]]);
  const P=(v[1][0]-v[0][0])*(v[2][1]-v[0][1]),Q=(v[2][0]-v[0][0])*(v[1][1]-v[0][1]);
  if(P===Q)return null;
  return P>Q?v:[v[0],v[2],v[1]];
}
export function frogTriangleVertices(object){
  const rel=frogTriangleRelative(object),p=object?.position;
  if(!rel||![p?.x,p?.y].every(Number.isInteger))return null;
  return rel.map(([x,y])=>[x+p.x,y+p.y]);
}

// 0x88bfc0 / 0x60c914: floor integer square roots (assumed from their callers).
const isqrt=square=>Math.floor(Math.sqrt(square));
const edge=(a,b)=>isqrt((b[0]-a[0])**2+(b[1]-a[1])**2);
const lowbias32=x=>{x>>>=0;x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;x=Math.imul(x,0x846ca68b);x^=x>>>16;return x>>>0;};

// 0x88c784 (init) and 0x88ccc4 (spawn): world points for frogs_def_atk_inner, spiralling from the area
// centre to the edges, at most 160, all spawned on the visual's first visible update.
export function frogTriangleInnerPoints(rel,position){
  if(!rel||![position?.x,position?.y].every(Number.isInteger))return [];
  const radius=isqrt(Math.max(...rel.map(([x,y])=>x*x+y*y)))+1;
  const per=Math.min(8,Math.max(1,Math.trunc(radius/350))),n=3*per,lengths=[0,1,2].map(k=>edge(rel[k],rel[(k+1)%3]));
  let spacing=400,sum=0;
  for(let i=0;i<n;i++)sum=f(sum+f(lengths[i%3]*f(f(f(f(i*f(.95))+f(.475))/n)+f(.05))));
  const spread=Math.trunc(f(sum/(160-n)));if(spread>=spacing)spacing=spread+1;
  const jitter=Math.min(Math.trunc(250*spacing/1000),175),points=[];
  for(let t=0,c=0;t<n&&c<160;c++){
    const s=f(f(f(f(1/n)*t)*f(.95))+f(.05)),a=Math.trunc(t)%3,b=(a+1)%3,frac=f(t-Math.trunc(t));
    const va=rel[a],vb=rel[b];
    let x=position.x+Math.trunc(f(f(va[0]+f((vb[0]-va[0])*frac))*s)),y=position.y+Math.trunc(f(f(va[1]+f((vb[1]-va[1])*frac))*s));
    if(jitter>=1){const m=2*jitter+1;x+=lowbias32(2*c)%m-jitter;y+=lowbias32(2*c+1)%m-jitter;}
    points.push({x,y,z:0});
    const span=f(s*lengths[a]);
    t=f(t+(span<=1?1:f(spacing/span)));
  }
  return points;
}

