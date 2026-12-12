// Current70.757 ParameterFloat/Vector3 math. Scalar samples are verified by
// scene-audit-particle-curves-v70.py. Vector cubic uses current6ff618/6fb174;
// its color quantization is verified by scene-audit-particle-render-v70.py.
// _b0 edit nodes use the native packed10-bit time/high22-bit float tangent.
// Curve values are constant source data: each curve object is checked once and its
// progress-independent terms are kept (same binary32 steps, same errors as before).
const f=Math.fround;
const finite=value=>{if(!Number.isFinite(value))throw Error('Invalid native FX curve value');return f(value);};
const polynomial=(a,b,c,d,t)=>f(f(f(a*t+b)*t+c)*t+d);
const editCache=new WeakMap(),packedView=new DataView(new ArrayBuffer(4));
const scalarForms=new WeakMap(),vectorForms=new WeakMap();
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
  nodes.segments=[];
  editCache.set(value,nodes);return nodes;
}
// Segment a->b (b = nodes[end]): packed tangents and the cubic's X coefficients.
function editSegment(nodes,end){
  let segment=nodes.segments[end];if(segment)return segment;
  const a=nodes[end-1],b=nodes[end],duration=f(b.time-a.time);
  const [outX,outY]=nativeFxPackedTangent(a.outX,a.outY,duration),[inX,inY]=nativeFxPackedTangent(b.inX,b.inY,duration);
  segment={a,b,duration,ax:f(3*outX+3*inX-2),bx:f(3-3*inX-6*outX),cx:f(3*outX),p1:f(a.y+outY),p2:f(b.y-inY)};
  nodes.segments[end]=segment;return segment;
}
function editValue(value,progress){
  const nodes=editNodes(value);
  if(progress<=nodes[0].time)return nodes[0].y;if(progress>=nodes.at(-1).time)return nodes.at(-1).y;
  let end=1;while(nodes[end].time<progress)end++;
  const {a,b,duration,ax,bx,cx,p1,p2}=editSegment(nodes,end),u=f(f(progress-a.time)/duration);
  let t=u;
  // Packed-node evaluator6affa4..6b0124: seven Newton steps, early exit
  // after steps3..6 with1/1024 tolerance, no substituted linear segment.
  for(let i=0;i<7;i++){
    const error=polynomial(ax,bx,cx,-u,t),derivative=f(f(3*ax*t+2*bx)*t+cx);
    t=f(t-f(error/derivative));
    if(i>=2&&i<6&&Math.abs(error)<=1/1024)break;
  }
  const one=f(1-t),t2=f(t*t),one2=f(one*one);
  const mixed=f(f(one*t2*p2)+f(one2*t*p1));
  return f(f(one2*one*a.y)+f(t2*t*b.y)+f(3*mixed));
}

// a,b,c of the inverse-X cubic for control X values x1,x2 (already binary32).
const bezierCoefficients=(x1,x2)=>[f(1+3*x1-3*x2),f(3*x2-6*x1),f(3*x1)];
function bezierTime(a,b,c,progress){
  if(progress<=0)return 0;if(progress>=1)return 1;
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
export function nativeFxBezierTime(x1,x2,progress){
  x1=finite(x1);x2=finite(x2);progress=finite(progress);
  return bezierTime(...bezierCoefficients(x1,x2),progress);
}

function scalarForm(value){
  let form=scalarForms.get(value);if(form)return form;
  if(!Array.isArray(value)){
    if(!(value&&typeof value==='object'&&'_b0' in value))throw Error('Unsupported native FX scalar form');
    editNodes(value);form={kind:'edit',value};
  }else if(value.length===2){
    const [from,to]=value.map(finite);form={kind:'linear',from,to};
  }else{
    if(value.length!==6||value.some(v=>typeof v!=='number'))throw Error('Unsupported native FX scalar form');
    const [x1,y1,x2,y2,from,to]=value.map(finite),range=f(to-from);
    const p1=f(range*y1+from),p2=f(range*y2+from);
    form={kind:'bezier',time:bezierCoefficients(x1,x2),from,a:f(to-from+3*p1-3*p2),b:f(3*from-6*p1+3*p2),c:f(3*p1-3*from)};
  }
  scalarForms.set(value,form);return form;
}
export function nativeFxScalar(value,progress){
  progress=finite(progress);
  if(typeof value==='number')return finite(value);
  const form=scalarForm(value);
  if(form.kind==='linear')return f((form.to-form.from)*progress+form.from);
  if(form.kind==='bezier'){const [a,b,c]=form.time;return polynomial(form.a,form.b,form.c,form.from,bezierTime(a,b,c,progress));}
  return editValue(form.value,progress);
}

function vectorForm(value){
  let form=vectorForms.get(value);if(form)return form;
  if(!Array.isArray(value))throw Error('Native FX vector edit-node curve needs decoder');
  const vector=v=>Array.isArray(v)&&v.length===3&&v.every(x=>typeof x==='number');
  if(value.length===3&&value.every(v=>typeof v==='number'))form={kind:'constant',value:value.map(finite)};
  else if(value.length===2&&value.every(vector))form={kind:'linear',from:value[0].map(finite),to:value[1].map(finite)};
  else if(value.length===6&&value.slice(0,4).every(v=>typeof v==='number')&&value.slice(4).every(vector)){
    const [x1,y1,x2,y2]=value.slice(0,4).map(finite),from=value[4].map(finite),to=value[5].map(finite);
    if(from.every((v,i)=>v===to[i]))form={kind:'constant',value:from};
    else form={kind:'bezier',time:bezierCoefficients(x1,x2),terms:from.map((v,i)=>{
      // Vector constructor uses weighted endpoints, unlike the scalar
      // constructor's range*y+from. Preserve intermediate binary32 rounding;
      // it can change the native final RGB byte at an integer boundary.
      const w=to[i],p1=f(w*y1+f(v*f(1-y1))),p2=f(w*y2+f(v*f(1-y2)));
      return [f(-3*p2+f(f(w-v)+f(3*p1))),f(3*p2+f(f(3*v)+f(-6*p1))),f(f(3*p1)-f(3*v)),v];
    })};
  }else throw Error('Unsupported native FX vector form');
  vectorForms.set(value,form);return form;
}
// Every call returns a new array (callers may keep or change it).
export function nativeFxVector3(value,progress){
  const form=vectorForm(value);
  if(form.kind==='constant')return [form.value[0],form.value[1],form.value[2]];
  progress=finite(progress);
  if(form.kind==='linear'){const {from,to}=form;return [f((to[0]-from[0])*progress+from[0]),f((to[1]-from[1])*progress+from[1]),f((to[2]-from[2])*progress+from[2])];}
  const [a,b,c]=form.time,t=bezierTime(a,b,c,progress),[x,y,z]=form.terms;
  return [polynomial(x[0],x[1],x[2],x[3],t),polynomial(y[0],y[1],y[2],y[3],t),polynomial(z[0],z[1],z[2],z[3],t)];
}
