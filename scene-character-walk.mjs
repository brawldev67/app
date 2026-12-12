const f=Math.fround;
function finiteList(value,size){return Array.isArray(value)&&value.length===size&&value.every(Number.isFinite);}
export function nativeCharacterWalkBaseScale(characterScalePercent){
  if(!Number.isInteger(characterScalePercent)||characterScalePercent<0||characterScalePercent>1000)throw Error('Source character Scale percent required');
  return f(f(34.4)*f(f(characterScalePercent)*f(.01)));
}
export function nativeCharacterWalkVelocityStep(x){
  if(!finiteList(x?.previousPosition,3)||!finiteList(x.previousSamples,4)||!finiteList(x.logicPosition,3)||!x.logicPosition.every(Number.isInteger)||
      !Number.isFinite(x.deltaSeconds)||x.deltaSeconds<=0||x.deltaSeconds>1)throw Error('Explicit finite walk history, integer position and positive render delta required');
  const current=x.logicPosition.map(f),old=x.previousPosition[0]<0?current:x.previousPosition.map(f),inverse=f(1/f(x.deltaSeconds));
  const vx=f(f(current[0]-old[0])*inverse),vy=f(f(current[1]-old[1])*inverse),horizontalSpeed=f(Math.sqrt(f(vy*vy+f(vx*vx))));
  return {speedSamples:[...x.previousSamples.slice(1).map(f),horizontalSpeed],horizontalSpeed,verticalSpeed:f(f(current[2]-old[2])*inverse),positionAfter:current};
}
export function nativeCharacterWalkLayerUpdate(layer,x,source){
  const uniqueBySkin={29000227:3,29000848:0,29000026:87,29000207:45,29001379:72,29001380:72,29001466:33,29001302:13};
  if(!layer||!Number.isFinite(layer.weight)||!Number.isFinite(layer.frame)||!Number.isFinite(layer.speed)||!Number.isInteger(layer.startFrame)||
      !finiteList(x?.speedSamples,4)||x.speedSamples.some(v=>v<0)||![x.model244,x.currentScale1f0,x.baseScale1f4].every(Number.isFinite)||
      ![x.actorSpeed248,x.actorState,x.uniqueProperty,x.chargeUpType,x.chargeUpCounter358].every(Number.isInteger)||
      ![x.model1e1,x.flag27e].every(v=>typeof v==='boolean')||!(x.componentType3Value===null||Number.isInteger(x.componentType3Value))||
      !source?.csv||source.role!=='walk'||uniqueBySkin[source.skinId]!==x.uniqueProperty)throw Error('Explicit scoped walk source, model history and consumer inputs required');
  const output={...layer},setWeight=value=>Object.assign(output,{weight:value,fadeTo:value,fadeFrom:value,fadeProgress:1,fadeRate:1});
  if(!x.model1e1||f(x.model244)>=f(.3)){setWeight(0);return output;}
  if(f(layer.weight)===0)output.frame=f(layer.startFrame);
  const samples=x.speedSamples.map(f),mean=f(f(f(samples[0]+samples[1])+f(samples[2]+samples[3]))*f(.25));
  const weight=x.flag27e?((x.actorState&~2)===0?0:1):Math.min(1,f(mean/Math.max(f(x.actorSpeed248),1)));
  setWeight(weight);
  let speed=f(x.currentScale1f0)>0?f(f(f(x.baseScale1f4)*f(.01))/f(x.currentScale1f0)):f(.01);
  if(x.actorSpeed248>=1&&mean>f(x.actorSpeed248))speed=f(f(speed*mean)/f(x.actorSpeed248));
  if(x.chargeUpType===1&&x.chargeUpCounter358>0)speed=f(speed*f(1.2));
  if(x.componentType3Value!==null)speed=f(speed*f(Math.trunc(x.componentType3Value/100)+1));
  const percent=Number(source.csv.Speed||0);if(!Number.isInteger(percent))throw Error('Integer source CSV Walk.Speed required');
  output.speed=f(speed*f(percent===0?100:percent));return output;
}
