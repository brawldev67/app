import * as THREE from '/assets/vendor/three/build/three.module.js';
import {mapPosition} from './battle-timeline.mjs';
import {nativeStageViewport} from './battle-native-stage.mjs';

// Signed-byte arctangent table at 0x2363fc, indexed with the integer ratio used by 0x60cc30.
const nativeAngles=Uint8Array.from('000001010202030304040405050606070708080809090a0a0b0b0b0c0c0d0d0e0e0e0f0f10101111111212131313141415151516161617171818181919191a1a1b1b1b1c1c1c1d1d1d1e1e1e1f1f1f20202021212122222223232323242424252525252626262727272728282828292929292a2a2a2a2b2b2b2b2c2c2c2c2d2d2d'.match(/../g),v=>parseInt(v,16));
function directionAngle(dx,dy){
  const x=Math.abs(dx),y=Math.abs(dy);if(!x&&!y)return 0;
  const a=x>y?nativeAngles[Math.trunc(128*y/x)]:90-nativeAngles[Math.trunc(128*x/y)];
  return dx<0?(dy<0?180+a:180-a):dy<0?(360-a)%360:a;
}

// 110ae30 finds the closest crossing of a line segment with the four screen edges.
function crossing(from,to,width,height,inset){
  const dx=to.x-from.x,dy=to.y-from.y,points=[];
  const check=(t,x,y)=>{if(t>=0&&t<=1&&x>=inset&&x<=width-inset&&y>=inset&&y<=height-inset){const fraction=Math.trunc(t*1000);points.push({t,x:from.x+Math.trunc(dx*fraction/1000),y:from.y+Math.trunc(dy*fraction/1000)});}};
  if(dx)for(const x of [inset,width-inset]){const t=(x-from.x)/dx;check(t,x,from.y+t*dy);}
  if(dy)for(const y of [inset,height-inset]){const t=(y-from.y)/dy;check(t,from.x+t*dx,y);}
  return points.sort((a,b)=>a.t-b.t)[0];
}

function screenPoint(object,renderer,width,height){
  const p=mapPosition(object,renderer.map,renderer.mapYDirection);if(!p)return null;
  const n=new THREE.Vector3(p.x-renderer.map.width/2,0,p.y-renderer.map.height/2).project(renderer.camera);
  return {x:Math.trunc((n.x+1)*width/2),y:Math.trunc((1-n.y)*height/2)};
}

// CombatHUD::updateOffscreenIndicator. The screen-space arrow rotates around a stationary ball icon.
export class BattleBallIndicator{
  constructor(renderer,scene){
    this.renderer=renderer;this.scene=scene;this.state={visible:false};this.alpha=0;
    this.root=document.createElement('div');this.root.setAttribute('aria-hidden','true');
    Object.assign(this.root.style,{position:'absolute',left:'0',top:'0',width:'0',height:'0',pointerEvents:'none',zIndex:'3',display:'none'});
    this.arrow=this.image(92);this.ball=this.image(52);
    renderer.renderer.domElement.parentElement?.appendChild(this.root);
  }
  image(size){const node=document.createElement('img');node.alt='';node.draggable=false;
    Object.assign(node.style,{position:'absolute',width:size+'px',height:size+'px',maxWidth:'none',left:-size/2+'px',top:-size/2+'px'});
    this.root.appendChild(node);return node;}
  setFrame(frame){
    const r=this.renderer,[width,height]=r.viewportSize,time=frame?.presentationTimeMs??frame?.timeMs;
    if(!Number.isFinite(time)||frame?.preview||!width||!height){this.alpha=0;this.root.style.display='none';return;}
    const elapsed=this.time==null||time<this.time?1:(time-this.time)/1000;this.time=time;
    let shown=false;
    const origin=r.cameraFocusObject,ball=frame.objects?.find(o=>o.carryableType==='LaserBall'||o.carryableType==='ChargePuck'||[16000128,16000238,16000383].includes(o.resourceId));
    if(origin?.kind==='character'&&Number.isInteger(r.focusPlayerIndex)&&ball&&Number.isInteger(ball.ballState?.field_304)){
      const stage=nativeStageViewport({width,height}),w=stage.logicalWidth,h=stage.logicalHeight;
      const from=screenPoint(origin,r,w,h),to=screenPoint(ball,r,w,h);
      const pos=from&&to&&crossing(from,to,w,h,10)&&crossing(from,to,w,h,60);
      if(pos){
        const mode=this.scene.gameMode,theme=this.scene.map?.theme??this.scene.map?.locationTheme;
        const clip=[45,53,57,79].includes(mode)?'hockey_puck_indicator':mode===76&&theme==='BallAdidas'?'ball_soccer_indicator':'ball_indicator';
        const state=ball.ballState.field_304,color=state===0?'neutral':state===r.viewTeamIndex+1?'blue':'red';
        const rotation=directionAngle(to.x-from.x,to.y-from.y)+90;
        const key=clip+'-'+color;
        if(key!==this.key){this.key=key;this.arrow.src=new URL('./ball-ui/ball-arrow-'+color+'.png',import.meta.url).href;
          this.ball.src=new URL('./ball-ui/'+key+'.png',import.meta.url).href;}
        this.root.style.transform=`translate(${pos.x*stage.cssScale}px,${pos.y*stage.cssScale}px) scale(${stage.cssScale})`;
        this.arrow.style.transform=`rotate(${rotation}deg)`;
        Object.assign(this.state,{clip,color,rotation,position:[pos.x,pos.y],objectId:ball.objectId});shown=true;
      }
    }
    this.alpha=shown?1:Math.max(0,this.alpha-elapsed*1.5);
    this.state.visible=this.alpha>0;this.root.style.opacity=String(this.alpha);this.root.style.display=this.state.visible?'block':'none';
  }
  dispose(){this.root.remove();}
}
