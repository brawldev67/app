import * as THREE from '/assets/vendor/three/build/three.module.js';
import {mapPosition} from './battle-timeline.mjs';

/** The same decoded terrain, seen from above. Native minimap artwork/layout
 * belongs to the HUD; this projection is an explicit viewer presentation. */
export class BattleMinimapScene {
  constructor(owner) {
    this.owner=owner;this.canvas=document.createElement('canvas');this.target=null;this.cached=null;
    this.diagnostics={status:'unprepared',source:'current original terrain models',
      nativeProjectionRecovered:false,actorsIncluded:false,mainCameraChanged:false};
  }
  capture({size=384,observerFlip,allowReferenceMap=false}={}) {
    const owner=this.owner,{map,terrain,renderer,scene}=owner;
    const prepared=terrain?.diagnostics.status==='ready'&&terrain.group.visible;
    const group=prepared?terrain.group:allowReferenceMap?owner.mapGroup:null;
    if(!map||!group?.visible)throw Error('Displayed terrain is not ready for the minimap');
    const flip=observerFlip??owner.cameraFlip;
    size=Math.round(Math.max(128,Math.min(1024,Number(size)||384)));
    const largest=Math.max(map.width,map.height),width=Math.max(1,Math.round(size*map.width/largest)),
      height=Math.max(1,Math.round(size*map.height/largest));
    const tileState=owner.frame?.tileStateIndex??[...(owner.openTiles??[])].join(',');
    const key=JSON.stringify([terrain?.generation,map.id,map.width,map.height,owner.mapYDirection,flip,tileState,width,height]);
    if(this.cached?.key===key&&this.cached.group===group)return this.cached.result;
    if(!this.target||this.target.width!==width||this.target.height!==height){
      this.target?.dispose();
      this.target=new THREE.WebGLRenderTarget(width,height,{depthBuffer:true,stencilBuffer:true,
        minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});
    }
    const camera=new THREE.OrthographicCamera(-map.width/2,map.width/2,map.height/2,-map.height/2,.01,largest*8+100);
    camera.position.set(0,largest*4+40,0);camera.up.set(0,0,flip?1:-1);camera.lookAt(0,0,0);
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    const target=renderer.getRenderTarget(),viewport=renderer.getViewport(new THREE.Vector4()),
      scissor=renderer.getScissor(new THREE.Vector4()),scissorTest=renderer.getScissorTest(),autoClear=renderer.autoClear,
      children=scene.children.map(child=>[child,child.visible]),gl=renderer.getContext(),depthRange=gl.getParameter(gl.DEPTH_RANGE);
    const pixels=new Uint8Array(width*height*4);
    // Terrain shadow projection and the environment share the viewing side. Rebuild both on a cache miss.
    const switchView=prepared&&observerFlip!==undefined&&flip!==owner.cameraFlip;
    try {
      if(switchView)owner.renderTerrainForView(flip);
      for(const [child] of children)if(child!==group&&!child.isLight)child.visible=false;
      renderer.setRenderTarget(this.target);renderer.setViewport(0,0,width,height);renderer.setScissorTest(false);renderer.autoClear=true;
      renderer.render(scene,camera);renderer.readRenderTargetPixels(this.target,0,0,width,height,pixels);
    } finally {
      for(const [child,visible] of children)child.visible=visible;
      renderer.setRenderTarget(target);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);
      renderer.autoClear=autoClear;
      if(switchView)owner.renderTerrainForView(owner.cameraFlip);
      gl.depthRange(depthRange[0],depthRange[1]);
    }
    this.canvas.width=width;this.canvas.height=height;
    const context=this.canvas.getContext('2d'),image=context.createImageData(width,height),stride=width*4;
    for(let y=0;y<height;y++)image.data.set(pixels.subarray((height-1-y)*stride,(height-y)*stride),y*stride);
    context.putImageData(image,0,0);
    const direction=owner.mapYDirection,mapSnapshot={...map};
    const project=position=>{
      const point=mapPosition({position},mapSnapshot,direction);if(!point)return null;
      const p=new THREE.Vector3(point.x-map.width/2,0,point.y-map.height/2).project(camera);
      return {x:(p.x+1)/2,y:(1-p.y)/2};
    };
    const result={canvas:this.canvas,project,width,height};this.cached={key,group,result};
    Object.assign(this.diagnostics,{status:'ready',mapId:map.id,width,height,tileState,cameraFlip:flip,
      source:prepared?'prepared terrain':'displayed reference map tiles',orientation:observerFlip===undefined?'viewer':'observer',
      projection:'top-down displayed terrain and full-image actor coordinates',nativeProjectionRecovered:false});
    return result;
  }
  dispose(){this.target?.dispose();this.target=null;this.cached=null;this.diagnostics.status='disposed';}
}
