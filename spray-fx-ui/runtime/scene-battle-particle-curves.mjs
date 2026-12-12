// Current70.757 ParameterFloat/Vector3 math. Scalar samples are verified by
// scene-audit-particle-curves-v70.py. Vector cubic uses current6ff618/6fb174;
// its color quantization is verified by scene-audit-particle-render-v70.py.
// _b0 edit nodes use the native packed10-bit time/high22-bit float tangent.
const f=Math.fround;
const finite=value=>{if(!Number.isFinite(value))throw Error('Invalid native FX curve value');return f(value);};
const polynomial=(a,b,c,d,t)=>f(f(f(a*t+b)*t+c)*t+d);
const editCache=new WeakMap(),packedView=new DataView(new ArrayBuffer(4));
export function nativeFxPackedTangent(x,y,duration){
  x=finite(x);y=finite(y);duration=finite(duration);
  // 6afe6c..c4: X clamp1/16..15/16 and truncation to10bits. Y stores a
  // tangentY times max(segment duration,.01), with the float's low10bits lost.
  const fraction=Math.trunc(Math.max(.0625,Math.min(.9375,x))*1024)/1024;
  packedView.setFloat32(0,f(Math.max(f(.01),duration)*y),true);
  packedView.setUint32(0,(packedView.getUint32(0,true)&0xfffffc00)>>>0,true);
  return [fraction,packedView.getFloat32(0,true)];
}
function editNodes(value){
  if(editCache.has(value))return editCache.get(value);
  const raw=value._b0;
  if(Object.keys(value).length!==1||!Array.isArray(raw)||raw.length<7||raw.length%7||raw.length>7*4096)
    throw Error('Malformed native FX edit-node curve');
  const nodes=[];
  for(let i=0;i<raw.length;i+=7){
    const [time,y,inX,inY,outX,outY,type]=raw.slice(i,i+7).map(finite);
    if(type!==0)throw Error('Unsupported native FX edit-node type');
    if(nodes.length&&time<=nodes.at(-1).time)throw Error('Unordered native FX edit-node times');
    nodes.push({time,y,inX,inY,outX,outY});
  }
  editCache.set(value,nodes);return nodes;
}
function editValue(value,progress){
  const nodes=editNodes(value);
  if(progress<=nodes[0].time)return nodes[0].y;if(progress>=nodes.at(-1).time)return nodes.at(-1).y;
  const end=nodes.findIndex(n=>n.time>=progress),a=nodes[end-1],b=nodes[end],duration=f(b.time-a.time);
  const [outX,outY]=nativeFxPackedTangent(a.outX,a.outY,duration),[inX,inY]=nativeFxPackedTangent(b.inX,b.inY,duration);
  const ax=f(3*outX+3*inX-2),bx=f(3-3*inX-6*outX),cx=f(3*outX),u=f(f(progress-a.time)/duration);
  let t=u;
  // Packed-node evaluator6affa4..6b0124: seven Newton steps, early exit
  // after steps3..6 with1/1024 tolerance, no substituted linear segment.
  for(let i=0;i<7;i++){
    const error=polynomial(ax,bx,cx,-u,t),derivative=f(f(3*ax*t+2*bx)*t+cx);
    t=f(t-f(error/derivative));
    if(i>=2&&i<6&&Math.abs(error)<=1/1024)break;
  }
  const p1=f(a.y+outY),p2=f(b.y-inY),one=f(1-t),t2=f(t*t),one2=f(one*one);
  const mixed=f(f(one*t2*p2)+f(one2*t*p1));
  return f(f(one2*one*a.y)+f(t2*t*b.y)+f(3*mixed));
}

export function nativeFxBezierTime(x1,x2,progress){
  x1=finite(x1);x2=finite(x2);progress=finite(progress);
  if(progress<=0)return 0;if(progress>=1)return 1;
  const a=f(1+3*x1-3*x2),b=f(3*x2-6*x1),c=f(3*x1);
  let t=progress;
  // Native6afbd4 uses Newton with an explicit flat-derivative bisection
  // fallback. Values are float32; 1e-4 is its supplied inverse-X tolerance.
  for(let i=0;i<8;i++){
    const error=polynomial(a,b,c,-progress,t);
    if(Math.abs(error)<1e-4)return t;
    const slope=f(f(3*a*t+2*b)*t+c);
    if(Math.abs(slope)<1e-6)break;
    t=f(t-f(error/slope));
  }
  let low=0,high=1;t=progress;
  for(let i=0;i<32;i++){
    const x=polynomial(a,b,c,0,t);
    if(Math.abs(x-progress)<1e-4)return t;
    if(x<progress)low=t;else high=t;
    t=f(f(low+high)*.5);
  }
  return t;
}

export function nativeFxScalar(value,progress){
  progress=finite(progress);
  if(typeof value==='number')return finite(value);
  if(!Array.isArray(value)){
    if(value&&typeof value==='object'&&'_b0' in value)return editValue(value,progress);
    throw Error('Unsupported native FX scalar form');
  }
  if(value.length===2){const [from,to]=value.map(finite);return f((to-from)*progress+from);}
  if(value.length!==6||value.some(v=>typeof v!=='number'))throw Error('Unsupported native FX scalar form');
  const [x1,y1,x2,y2,from,to]=value.map(finite),t=nativeFxBezierTime(x1,x2,progress),range=f(to-from);
  const p1=f(range*y1+from),p2=f(range*y2+from);
  return polynomial(f(to-from+3*p1-3*p2),f(3*from-6*p1+3*p2),f(3*p1-3*from),from,t);
}

export function nativeFxVector3(value,progress){
  if(!Array.isArray(value))throw Error('Native FX vector edit-node curve needs decoder');
  if(value.length===3&&value.every(v=>typeof v==='number'))return value.map(finite);
  const vector=v=>Array.isArray(v)&&v.length===3&&v.every(x=>typeof x==='number');
  if(value.length===2&&value.every(vector))return value[0].map((from,i)=>nativeFxScalar([from,value[1][i]],progress));
  if(value.length===6&&value.slice(0,4).every(v=>typeof v==='number')&&value.slice(4).every(vector)){
    const [x1,y1,x2,y2]=value.slice(0,4).map(finite),from=value[4].map(finite),to=value[5].map(finite);
    if(from.every((v,i)=>v===to[i]))return from;
    const t=nativeFxBezierTime(x1,x2,progress);
    // Vector constructor uses weighted endpoints, unlike the scalar
    // constructor's range*y+from. Preserve intermediate binary32 rounding;
    // it can change the native final RGB byte at an integer boundary.
    return from.map((v,i)=>{
      const w=to[i],p1=f(w*y1+f(v*f(1-y1))),p2=f(w*y2+f(v*f(1-y2)));
      const a=f(-3*p2+f(f(w-v)+f(3*p1))),b=f(3*p2+f(f(3*v)+f(-6*p1))),c=f(f(3*p1)-f(3*v));
      return polynomial(a,b,c,v,t);
    });
  }
  throw Error('Unsupported native FX vector form');
}
