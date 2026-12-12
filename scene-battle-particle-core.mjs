// Current 70.757 particle core, pure and renderer-independent.
// Explicit reference seed and context are required. Original recording RNG,
// scene placement and device update cadence are not recoverable from this API.
import {nativeFxScalar as scalar,nativeFxVector3 as vector} from './scene-battle-particle-curves.mjs';
import {addParticleCurlNoise} from './battle-particle-curl-noise.mjs';
const f=Math.fround,dt=f(1/60),mask64=(1n<<64n)-1n,pcgMultiplier=6364136223846793005n;
const classes=new Set(['SpawnRate','SpawnBurst','SpawnLocation','SpawnPlanar','SpawnCone','SpawnVelocityComponent','TangentVelocity','Deceleration','Drag','CurlNoise','Ground','SimpleGround']);
const point=value=>{if(!Array.isArray(value)||value.length!==3||!value.every(Number.isFinite))throw Error('Explicit finite XYZ required');return value.map(f);};
const add=(a,b)=>f(a+b),mul=(a,b)=>f(a*b);
export const nativeParticleStep=dt;

// Actual current1389830/1389858. Physics now uses stateful PCG, unlike the
// earlier69-series Squirrel3 core. Renderer jitter is a separate subsystem.
export class NativeParticlePcg {
  constructor(seed,stream=42){
    if(!Number.isInteger(seed)||seed<0||seed>0x7fffffff||!Number.isInteger(stream)||stream<0)
      throw Error('Explicit current native 31-bit reference seed required');
    this.increment=(BigInt(stream)<<1n)|1n;
    this.state=((BigInt(seed)+this.increment)*pcgMultiplier+this.increment)&mask64;
  }
  uint32(){
    const old=this.state;this.state=(old*pcgMultiplier+this.increment)&mask64;
    const x=Number(((old>>45n)^(old>>27n))&0xffffffffn)>>>0,shift=Number(old>>59n);
    return ((x>>>shift)|(x<<((-shift)&31)))>>>0;
  }
  next(){return f(this.uint32()/4294967296);}
  signed(){return f(f(this.uint32()/2147483648)-1);}
  snapshot(){return [String(this.state),String(this.increment)];}
}

class SpawnRate {
  constructor(component,random){this.component=component;this.random=random;this.restart();}
  restart(){const c=this.component;this.duration=Math.max(0,f(c.duration+c.durationJitter*this.random.next()));this.accumulator=0;this.offset=0;}
  count(local,multiplier){
    const c=this.component;let active=dt;
    if(c.infinite){if(local<0)return 0;}
    else{active=f(Math.min(f(this.duration-local),dt)-Math.max(f(-local),0));if(active<=0)return 0;}
    const rate=mul(scalar(c.spawnRate,0),multiplier);this.accumulator=add(this.accumulator,active);
    if(rate===0)return 0;if(rate<0)throw Error('Negative spawn rate outside audited source');
    const interval=f(1/rate),jitter=scalar(c.spawnRateJitter,0);let count=0;
    while(this.accumulator>f(-this.offset)){
      if(count>=10000)throw Error('Unbounded native spawn count');
      this.accumulator=f(f(this.accumulator-interval)-this.offset);
      this.offset=mul(mul(interval,this.random.next()),jitter);count++;
    }
    return count;
  }
}

function decelerate(previous,current,deceleration){
  const delta=current.map((x,i)=>f(x-previous[i])),weighted=delta.map((x,i)=>mul(x,deceleration[i]));
  const length2=f(weighted[2]*weighted[2]+f(f(weighted[0]*weighted[0])+f(weighted[1]*weighted[1])));
  if(length2>f(1e-10)){const inverse=f(1/Math.sqrt(length2));for(let i=0;i<3;i++)weighted[i]=mul(weighted[i],inverse);}
  const dt2=mul(dt,dt);
  for(let i=0;i<3;i++){
    let next=f(delta[i]-mul(deceleration[i],dt2)*weighted[i]);
    if((delta[i]<0)!==(next<0))next=0;
    previous[i]=f(current[i]-next);
  }
}

// 70af78 adds drag to a per-particle force accumulator. It measures the
// reverse displacement in one simulation step, before Verlet integration.
function addDragForce(force,previous,current,coefficient){
  const dx=f(previous[0]-current[0]),dy=f(previous[1]-current[1]),dz=f(previous[2]-current[2]);
  const length=f(Math.sqrt(f(dz*dz+add(mul(dx,dx),mul(dy,dy)))));
  const strength=mul(mul(.5,coefficient),length);
  force[0]=f(force[0]+dx*strength);
  force[1]=f(force[1]+dy*strength);
  force[2]=f(force[2]+dz*strength);
}

function ground(previous,current,c,t){
  if(current[2]>=0)return;
  const bounce=scalar(c.bounciness,t),friction=scalar(c.friction,t),keep=f(1-friction);
  current[2]=f(-bounce*current[2]);previous[2]=f(-bounce*previous[2]);
  for(let i=0;i<2;i++)previous[i]=f(f(previous[i]*keep)+current[i]*friction);
}

function spawnLocation(p,c,t,random){
  if(c.spawnShape===0)return;
  if(![1,2].includes(c.spawnShape))throw Error('Unsupported current spawn shape');
  const angle=mul(random.next(),f(2*Math.PI)),cos=f(Math.cos(angle)),sin=f(Math.sin(angle));
  let direction=[cos,sin,0];
  if(c.spawnShape===2){const second=mul(random.next(),f(2*Math.PI)),s=f(Math.sin(second)),v=f(Math.cos(second));direction=[mul(cos,v),mul(sin,v),s];}
  const min=scalar(c.spawnMinSize,t),max=scalar(c.spawnMaxSize,t),radius=f(f(max-min)*random.next()+min);
  for(let i=0;i<3;i++){const d=mul(direction[i],radius);p.current[i]=add(p.current[i],d);p.previous[i]=add(p.previous[i],d);}
}

function spawnVelocity(p,c,t,random){
  const velocity=vector(c.velocity,t),jitter=vector(c.velocityJitter,t);
  for(let i=0;i<3;i++){
    const sample=f(random.next()-.5),negative=f(-velocity[i]+f(-.5*jitter[i])*sample);
    p.previous[i]=f(negative*dt+p.previous[i]);
  }
}

function spawnPlanar(p,c,t,random,index,capacity){
  const sample=k=>scalar(c[k],t),minAngle=sample('minAngle'),range=f(sample('maxAngle')-minAngle);
  let offset;
  if(c.randomAngle)offset=mul(range,random.next());
  else{let steps=Math.trunc(range)|0;if((steps>>>0)<=1)steps=1;offset=Math.trunc(Math.imul(index,steps)/capacity)%steps;}
  // Native order: XY speed, Z speed, radius, three independent PCG advances.
  const xyRandom=random.next(),zRandom=random.next(),radiusRandom=random.next();
  const minXY=sample('minSpeedXY'),minZ=sample('minSpeedZ'),minRadius=sample('spawnMinSize');
  const speedXY=f(f(sample('maxSpeedXY')-minXY)*xyRandom+minXY),negativeZ=f(f(minZ-sample('maxSpeedZ'))*zRandom-minZ);
  const radius=f(f(sample('spawnMaxSize')-minRadius)*radiusRandom+minRadius);
  const radians=mul(f(minAngle+offset),f(Math.PI/180)),direction=[f(Math.cos(radians)),f(Math.sin(radians))],step=mul(dt,speedXY);
  for(let i=0;i<2;i++){p.current[i]=f(p.current[i]+direction[i]*radius);p.previous[i]=f(p.current[i]-direction[i]*step);}
  p.previous[2]=f(p.current[2]+dt*negativeZ);p.planarAngleRadians=radians;
}

function spawnCone(p,c,t,random){
  const normalize=v=>{const length2=f(f(v[0]*v[0]+f(v[1]*v[1]))+f(v[2]*v[2]));
    return length2>f(1e-10)?v.map(x=>mul(x,f(1/Math.sqrt(length2)))):v;};
  const direction=normalize(vector(c.direction,t)),[x,y,z]=direction;
  const nearX=f(f(f(1-x)*f(1-x)+f(y*y))+f(z*z))<f(.001),tangent=normalize(nearX?[f(-z),0,x]:[0,z,f(-y)]);
  const [tx,ty,tz]=tangent,cross=[f(y*tz-f(z*ty)),f(z*tx-f(x*tz)),f(x*ty-f(y*tx))];
  const velocity=scalar(c.velocity,t),jitter=scalar(c.velocityJitter,t),speed=f(velocity+jitter*random.signed());
  const halfAngle=mul(scalar(c.directionJitterAngle,t),f(.00872664712369442)),minimumCosine=f(Math.cos(halfAngle));
  const azimuth=mul(random.next(),f(2*Math.PI)),polar=random.next();
  // Current70.757 advances all THREE random draws; no earlier-version peek.
  const cosine=f(minimumCosine+f(1-minimumCosine)*polar),sine=f(Math.sqrt(f(1-cosine*cosine)));
  const tangentWeight=mul(sine,f(Math.cos(azimuth))),crossWeight=mul(sine,f(Math.sin(azimuth))),step=mul(dt,speed);
  for(let i=0;i<3;i++){const along=f(cosine*direction[i]+tangentWeight*tangent[i]),negative=f(crossWeight*cross[i]-along);p.previous[i]=f(p.previous[i]+step*negative);}
}

// 70bfe0 (TangentVelocity vtable +0x28, called at birth by 709f94 in component
// order): the unit XY tangent (y,-x) of the local birth position, times
// velocity + .25*jitter*signed, is taken from previous once. There is no dt.
export function tangentVelocity(p,c,t,random){
  const speed=scalar(c.velocity,t),jitter=mul(scalar(c.velocityJitter,t),.25);
  const x=p.current[0],y=p.current[1],length2=f(x*x+mul(y,y));
  let tx=y,ty=f(-x),tz=0;
  if(length2>f(1e-10)){const inverse=f(1/f(Math.sqrt(length2)));tx=mul(tx,inverse);ty=mul(ty,inverse);}
  const along=f(jitter*random.signed()+speed);
  p.previous[0]=f(p.previous[0]-tx*along);p.previous[1]=f(p.previous[1]-ty*along);p.previous[2]=f(p.previous[2]-along*tz);
}

export class NativeBattleParticleCore {
  constructor(data,{seed,onBorn=()=>{},onRemoved=()=>{},onStep=()=>{},effectiveLoop=data?.emitter?.emitterLoop}={}){
    const e=data?.emitter;
    if(!e||!Array.isArray(e.components)||!Number.isInteger(e.maxParticleCount)||e.maxParticleCount<1||e.maxParticleCount>500||
      !Number.isFinite(e.mass)||e.mass<=0||!Number.isFinite(e.emitterDelay))throw Error('Unsupported current source emitter');
    if(typeof effectiveLoop!=='boolean')throw Error('Explicit effective emitter loop required');
    for(const c of e.components)if(!classes.has(c.__class))throw Error('Unverified current particle component: '+c.__class);
    this.data=data;this.emitter=e;this.random=new NativeParticlePcg(seed);this.onBorn=onBorn;this.onRemoved=onRemoved;this.onStep=onStep;
    this.particles=[];this.elapsed=0;this.remainder=0;this.totalElapsed=0;this.steps=0;this.cycles=0;this.birthIndex=0;
    this.effectiveLoop=effectiveLoop;this.forcedDuration=-1;
    this.motionComponents=e.components.filter(c=>c.__class==='Deceleration'||c.__class==='Drag'||c.__class==='CurlNoise');
    this.generators=e.components.filter(c=>['SpawnRate','SpawnBurst'].includes(c.__class)).map(c=>({component:c,rate:c.__class==='SpawnRate'?new SpawnRate(c,this.random):null}));
    this.retention=data.render.trailEnabled?data.render.trailDuration:0;
  }
  duration(){return Math.max(0,...this.generators.map(g=>g.rate?g.rate.duration:f(Math.max(0,...(g.component.bursts??[]).map(b=>b.t))+dt)));}
  progress({forcedDuration=this.forcedDuration,spawningEnabled=true}={}){
    if(!spawningEnabled)return 1;
    const e=this.emitter,time=this.elapsed;
    if(this.generators.some(g=>g.rate&&g.component.infinite))return forcedDuration>=0&&time>=f(e.emitterDelay+forcedDuration)?1:0;
    if(time<e.emitterDelay)return 0;
    const d=this.duration(),duration=forcedDuration<0?d:Math.min(forcedDuration,d),local=f(time-e.emitterDelay);
    return duration===0||local>duration?1:Math.max(0,Math.min(1,f(local/duration)));
  }
  advance(delta,sampleContext){
    if(!Number.isFinite(delta)||delta<0||typeof sampleContext!=='function')throw Error('Explicit current particle update and context required');
    this.remainder=f(this.remainder+Math.min(f(delta),2));let count=0;
    while(this.remainder>0){this.remainder=f(this.remainder-dt);this.step(sampleContext(this.totalElapsed,this.elapsed));this.totalElapsed=add(this.totalElapsed,dt);this.steps++;count++;}
    return count;
  }
  step({rateMultiplier,transformPoint,spawningEnabled=true,forcedDuration=this.forcedDuration}={}){
    if(!Number.isFinite(rateMultiplier)||rateMultiplier<0||typeof transformPoint!=='function'||!Number.isFinite(forcedDuration)||typeof spawningEnabled!=='boolean')
      throw Error('Explicit multiplier, birth transform and spawn context required');
    const e=this.emitter,progress=this.progress({forcedDuration,spawningEnabled});
    for(let i=0;i<this.particles.length;){const p=this.particles[i];p.age=add(p.age,dt);
      if(f(p.age-this.retention)>p.lifetime){this.onRemoved(p,i);this.particles.splice(i,1);}else i++;}
    if(spawningEnabled&&(forcedDuration<0||f(this.elapsed+e.emitterDelay)<=forcedDuration)&&this.particles.length<e.maxParticleCount){
      const local=f(this.elapsed-e.emitterDelay);let births=0;
      for(const g of this.generators){if(g.rate)births+=g.rate.count(local,rateMultiplier);
        else for(const b of g.component.bursts??[])if(local<=b.t&&f(local+dt)>b.t)births+=b.c;}
      births=Math.min(births,e.maxParticleCount-this.particles.length);
      if(!Number.isInteger(births)||births<0)throw Error('Invalid current particle count');
      for(let i=0;i<births;i++)this.spawn(progress,transformPoint);
    }
    const gravity=vector(e.gravity,progress),factor=f(mul(dt,dt)/e.mass);
    for(const p of this.particles){
      let force=null;
      for(const c of this.motionComponents){
        if(c.__class==='Deceleration')decelerate(p.previous,p.current,vector(c.deceleration,progress));
        else{
          force??=[0,0,0];
          if(c.__class==='CurlNoise')addParticleCurlNoise(force,p.current,scalar(c.frequency,progress),scalar(c.strength,progress));
          else addDragForce(force,p.previous,p.current,scalar(c.dragCoeffecient,progress));
        }
      }
      if(e.followEmitter){const target=point(transformPoint([e.spawnPointOffset.x,e.spawnPointOffset.y,e.spawnPointOffset.z]));
        if(target.some((x,i)=>x!==p.current[i])){p.previous=[...p.current];p.current=target;}}
      else for(let i=0;i<3;i++){
        const old=p.current[i],next=f(f(f(old+old)-p.previous[i])+mul(mul(gravity[i],e.mass),factor));
        p.current[i]=force?f(next+force[i]*factor):next;
        p.previous[i]=old;
      }
      for(const c of e.components){
        if(c.__class==='Ground')ground(p.previous,p.current,c,progress);
        // 70b2bc..70b2e0 writes only current Z (+8) when the particle is below zero.
        else if(c.__class==='SimpleGround'&&p.current[2]<0)p.current[2]=0;
      }
    }
    this.onStep(this.particles,dt);
    this.elapsed=add(this.elapsed,dt);
    if(this.effectiveLoop&&(!spawningEnabled||this.progress({forcedDuration,spawningEnabled})>=1)){
      // Current709550 restarts clocks/generators/birth index, retaining PCG state.
      this.elapsed=0;this.birthIndex=0;this.cycles++;for(const g of this.generators)g.rate?.restart();
    }
  }
  stopEmitting(){
    //850238 calls leaf stop833410 (forcedDuration=.001), then propagates
    //loopfalse through8336e0. Existing particles and PCG state survive.
    this.forcedDuration=f(.001);this.effectiveLoop=false;
  }
  spawn(progress,transformPoint){
    const e=this.emitter,o=e.spawnPointOffset,origin=point([o.x,o.y,o.z]);
    const lifetime=f(scalar(e.lifetime,progress)+scalar(e.lifetimeJitter,progress)*this.random.signed());
    const p={index:this.birthIndex,current:[...origin],previous:[...origin],age:0,lifetime,planarAngleRadians:null};
    for(const c of e.components)if(c.__class==='SpawnLocation')spawnLocation(p,c,progress,this.random);
    for(const c of e.components)switch(c.__class){
      case'SpawnPlanar':p.current=[...origin];p.previous=[...origin];spawnPlanar(p,c,progress,this.random,this.birthIndex,e.maxParticleCount);break;
      case'SpawnCone':spawnCone(p,c,progress,this.random);break;
      case'SpawnVelocityComponent':spawnVelocity(p,c,progress,this.random);break;
      case'TangentVelocity':tangentVelocity(p,c,progress,this.random);break;
    }
    p.current=point(transformPoint(p.current));p.previous=point(transformPoint(p.previous));
    const anchor=point(transformPoint([0,0,0]));let directionAngle=0;
    if(p.planarAngleRadians!==null){
      const direction=point(transformPoint([1,0,0]));
      directionAngle=f(Math.atan2(f(direction[1]-anchor[1]),f(direction[0]-anchor[0])));
    }
    // All eight current source component +30 slots return float0. The
    // Planar's presence selects direction initialization, but current +30
    // returns0 before that unit direction is transformed. Do not substitute
    // the sampled planar launch angle for this native retained-angle value.
    this.particles.push(p);this.onBorn(p,progress,{initialAngle:0,directionAngle,anchor});this.birthIndex++;return p;
  }
  snapshot(){return {elapsed:this.elapsed,remainder:this.remainder,randomState:this.random.snapshot(),birthIndex:this.birthIndex,generatorDuration:this.duration(),particles:this.particles};}
}
