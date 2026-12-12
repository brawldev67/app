import {NativeHudText} from './battle-native-text.mjs';
import {nativeTextRasterScale} from './battle-native-text-raster.mjs';
import {multiplyScMatrix} from './battle-native-hud-state.mjs';
import {sha256Hex} from './battle-digest.mjs';

const clockRemaining=state=>state&&Number.isInteger(state.targetSeconds)&&Number.isInteger(state.elapsedSeconds)
  ?Math.max(state.targetSeconds-state.elapsedSeconds,0):null;

/** 8fcc10..8fcc38: the end-of-match pulse starts on the update where the remaining whole seconds N
 * (max(target - elapsed, 0), not the display text) is <= 30 and one less than on the previous update.
 * Returns {remaining, startTick} for the pulse the clock at `tick` belongs to, or null. */
export function nativeClockPulseStart(states,tick,{scanTicks=60}={}){
  const remaining=clockRemaining(states?.get(tick));
  if(remaining===null||remaining>30)return null;
  let startTick=tick,previous=null;
  for(let step=1;step<=scanTicks;step++){
    const state=states.get(tick-step);
    if(!state)continue;
    const value=clockRemaining(state);
    if(value!==remaining){previous=value;break;}
    startTick=tick-step;
  }
  return previous===remaining+1?{remaining,startTick}:null;
}

/** Colour and scale of a running pulse `ageSeconds` after it started (native timer T = 1 - age).
 * 8fcc90..8fcd34: while 0.5 < T <= 1, I = trunc(150 sin(2 pi T - pi)) tints countdown_text: N > 10 yellow
 * (mul B = 255 - I, add R/G = I), N <= 10 red (mul G/B = 255 - I, add R = I).
 * 8fcd94..8fce44: countdown_cont scale = 1 + A * easeInExpo(1 - 2 min(age, .5)) (e3eb64: 2^(10u - 10), 0 at u = 0),
 * A = 1.2 below 11 s, else 0.7. The other pulse (+7c9) and the notice guards (+c38, +79c/+7a0, +c28) are not modelled. */
export function nativeClockPulse(remaining,ageSeconds){
  const age=Math.max(0,ageSeconds),timer=1-age;
  let intensity=0;
  if(timer>.5&&timer<=1)intensity=Math.max(0,Math.trunc(Math.fround(Math.sin(Math.fround(timer*Math.fround(2*Math.PI)-Math.fround(Math.PI)))*150)));
  const red=remaining<=10,inverse=255-intensity;
  const mul=red?[255,inverse,inverse]:[255,255,inverse],add=red?[intensity,0,0]:[intensity,intensity,0];
  const u=1-2*Math.min(age,.5);
  const scale=1+(u===0?0:2**(10*u-10))*(remaining<11?1.2:.7);
  return {intensity,mul,add,scale};
}

const hexByte=value=>Math.max(0,Math.min(255,Math.round(value))).toString(16).padStart(2,'0');
// SC colour transform of a white fill / black outline (TextField +9..+f: RGBA multiply, RGB add).
const transformedColor=(rgb,{mul,add})=>'#'+rgb.map((value,index)=>hexByte(value*mul[index]/255+add[index])).join('');

export class BattleClockUI {
  constructor({base='/clock-ui/'}={}){
    this.base=base;this.text=new NativeHudText({fontFamily:'BSInfoHealthLilita, BSInfoGameFallback, sans-serif',maxEntries:80});this.bound=false;
    this.diagnostics={status:'loading',visible:false,clockBasis:'source-frame-tick',originalRuntimeOverridesRecovered:false,originalRenderCadenceRecovered:false};
    this.ready=this.load().catch(error=>{this.diagnostics.status='error';this.diagnostics.error=error.message;return false;});
  }
  async bytes(file){const response=await fetch(this.base+file);if(!response.ok)throw Error('Clock asset HTTP '+response.status);const bytes=await response.arrayBuffer(),entry=this.manifest.files[file];
    if(!entry||bytes.byteLength!==entry.bytes||await sha256Hex(bytes)!==entry.sha256)throw Error('Clock asset hash differs');return bytes;}
  async load(){
    const r=await fetch(this.base+'manifest.json');if(!r.ok)throw Error('Clock manifest HTTP '+r.status);this.manifest=await r.json();
    if(this.manifest.format!=='bsinfo-native-clock-artwork')throw Error('Unknown clock artwork');
    const[source,sidecar,art]=await Promise.all(['source.json','ball-clock.json',this.manifest.background.file].map(file=>this.bytes(file)));
    this.source=JSON.parse(new TextDecoder().decode(source));this.sidecar=JSON.parse(new TextDecoder().decode(sidecar));
    if(this.sidecar.sourceSha256!==this.manifest.files['source.json'].sha256||this.sidecar.framesSha256!==this.source.inputs.frames.sha256)throw Error('Clock source binding differs');
    this.states=new Map(this.sidecar.frames.map(frame=>[frame.tick,frame]));const url=URL.createObjectURL(new Blob([art],{type:'image/png'}));this.background=new Image();
    try{this.background.src=url;await this.background.decode();}finally{URL.revokeObjectURL(url);}
    Object.assign(this.diagnostics,{status:'ready',runtimeProfile:this.sidecar.runtimeProfile,sourceFrames:this.states.size});return true;
  }
  prepareTimeline(timeline){
    this.bound=this.diagnostics.status==='ready'&&timeline?.source?.sourceFiles?.find(row=>row.role==='decoded')?.sha256===this.sidecar.framesSha256;
    this.diagnostics.binding=this.bound?'source-bound':'unmatched-recording';
  }
  render(context,{tick,timeMs,width,stage,preview=false}){
    this.diagnostics.visible=false;
    if(!this.bound||preview)return;
    const state=this.states.get(tick);if(!state||typeof state.text!=='string'){this.diagnostics.reason='unknown-source-clock';return;}
    const start=nativeClockPulseStart(this.states,tick);
    // Live frames carry their own presentation clock (timeMs is not tick*50), so the pulse age is measured
    // from the start tick's own timeMs when the state has one; the offline sidecar keeps tick*50.
    const startMs=start?this.states.get(start.startTick)?.timeMs:undefined;
    const ageMs=!start?0:Number.isFinite(timeMs)&&Number.isFinite(startMs)?timeMs-startMs
      :(Number.isFinite(timeMs)?timeMs:tick*50)-start.startTick*50;
    // The native timer starts on the update that shows the new second. When playback moves straight from the
    // previous second to this one, the pop starts at the first render of the new digits, so a late frame clock
    // cannot swallow it; after a seek the received age is kept.
    if(start&&this.pulseKey!==start.startTick){
      const continuous=this.lastRemaining===start.remaining+1&&Number.isFinite(timeMs);
      this.pulseKey=start.startTick;this.pulseOriginMs=continuous?timeMs:null;
    }
    const shownAgeMs=start&&Number.isFinite(this.pulseOriginMs)&&Number.isFinite(timeMs)?Math.max(0,timeMs-this.pulseOriginMs):ageMs;
    this.lastRemaining=clockRemaining(state);
    const pulse=start?nativeClockPulse(start.remaining,shownAgeMs/1000):null;
    const parent=[stage.cssScale,0,0,stage.cssScale,width/2,0];
    const [a,b,c,d,tx,ty]=this.source.parentChain[0].matrix,scale=pulse?.scale??1;
    let matrix=multiplyScMatrix(parent,[a*scale,b*scale,c*scale,d*scale,tx,ty]);
    const [left,top,right,bottom]=this.manifest.background.bounds;
    context.save();context.transform(...matrix);context.drawImage(this.background,left,top,right-left,bottom-top);context.restore();
    for(const entry of this.source.parentChain.slice(1))matrix=multiplyScMatrix(matrix,entry.matrix);
    const field=this.source.textField,bounds=field.bounds;
    // The game shows the digits centred in the pill. Drawing from the field's top edge put them in
    // the upper half, so centre the measured digit box on the background centre (in text space).
    const textMatrix=this.source.parentChain.slice(1).reduce((value,entry)=>multiplyScMatrix(value,entry.matrix),[1,0,0,1,0,0]);
    const backgroundCenterY=(top+bottom)/2-textMatrix[5];
    const glyph=this.glyphBox(state.text,field.size);
    const textTop=Number.isFinite(glyph.center)?backgroundCenterY-glyph.center:bounds[1];
    context.save();context.transform(...matrix);this.text.draw(context,state.text,(bounds[0]+bounds[2])/2,textTop,{
      fontSize:field.size,rasterScale:nativeTextRasterScale(stage.pointSize),outline:field.outline,
      color:pulse?.intensity?transformedColor([255,255,255],pulse):'#ffffff',
      outlineColor:pulse?.intensity?transformedColor([0,0,0],pulse):'#000000'});context.restore();
    this.diagnostics.verticalPlacement='digit box centred on background (viewer fit; source field is top-aligned)';
    Object.assign(this.diagnostics,{visible:true,tick,text:state.text,displaySeconds:state.displaySeconds,phase:state.phase,freezeTick174:state.freezeTick174,freezeApplied:state.freezeApplied,
      pulse:pulse?{remaining:start.remaining,startTick:start.startTick,intensity:pulse.intensity,scale:pulse.scale}:null});
  }
  // Centre of the drawn glyphs below the 'top' text baseline, in font-size units.
  glyphBox(text,fontSize){
    this.measureContext??=document.createElement('canvas').getContext('2d');
    const context=this.measureContext;context.font=`${fontSize}px ${this.text.fontFamily}`;context.textBaseline='top';
    const metrics=context.measureText(text);
    return {center:(metrics.actualBoundingBoxDescent-metrics.actualBoundingBoxAscent)/2};
  }
  dispose(){this.text.dispose();}
}
