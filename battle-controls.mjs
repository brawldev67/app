// Element fullscreen, with the WebKit prefix for older iPadOS Safari. iPhone Safari has neither and
// uses the in-page fallback, which the browser back gesture also closes.
const nativeFullscreenElement=()=>document.fullscreenElement??document.webkitFullscreenElement??null;
const nativeFullscreenEnabled=()=>Boolean(document.fullscreenEnabled||document.webkitFullscreenEnabled);
const enterNativeFullscreen=node=>node.requestFullscreen?node.requestFullscreen():node.webkitRequestFullscreen?.();
const exitNativeFullscreen=()=>document.exitFullscreen?document.exitFullscreen():document.webkitExitFullscreen?.();
// iPadOS Safari closes element fullscreen on any quick downward swipe (WebKit's WKFullScreenWindowController
// swipe recognizer, disabled only for projected video), and a page cannot cancel it (user report 2026-11-24).
// iPad and iPhone therefore use the in-page fullscreen; opened from the Home Screen it has no browser bars.
const touchWebKit=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1;
const standaloneApp=()=>globalThis.matchMedia?.('(display-mode: standalone)').matches===true||navigator.standalone===true;
const coarsePointer=()=>globalThis.matchMedia?.('(pointer: coarse)').matches===true;
// Phones and tablets turn to landscape in fullscreen (user request 2026-11-28). Android Chrome allows the lock
// only in element fullscreen; Safari has no lock, so iPad/iPhone keep the device orientation.
const lockLandscape=()=>{if(coarsePointer())globalThis.screen?.orientation?.lock?.('landscape').catch(()=>{});};
const unlockOrientation=()=>{try{globalThis.screen?.orientation?.unlock?.();}catch{}};
/** User navigation only. Recorded camera targets and packet data stay read-only. */
export class BattleViewControls {
  constructor({surface,renderer,cameraSelect,draw,onPlay,onSeek,onError,onStep,onTap=null}) {
    Object.assign(this,{surface,renderer,cameraSelect,onPlay,onSeek,onError,onStep,onTap});
    // Pointer and wheel events can arrive several times per display frame (120 Hz+ on
    // tablets). Each one used to redraw the whole battle on top of the playback loop.
    // Camera moves now redraw once on the next animation frame, skipped when the
    // playback loop has already drawn that frame (update() runs inside every draw).
    this.drawNow=draw;this.drawFrame=0;this.lastUpdate=-Infinity;
    this.draw=()=>{
      if(this.drawFrame)return;
      this.drawFrame=requestAnimationFrame(frameTime=>{this.drawFrame=0;if(this.lastUpdate<frameTime)this.drawNow();});
    };
    draw=this.draw;
    this.abort=new AbortController();this.pointers=new Map();this.fallback=false;
    // A Home Screen app has no browser back button, so its fullscreen keeps the exit button (live.html).
    document.documentElement.classList.toggle('standalone-app',standaloneApp());
    this.toolbar=surface.querySelector('.viewport-controls');
    this.closeButton=surface.querySelector('#fullscreen-close');
    this.spectating=surface.querySelector('#spectating-name');
    this.play=surface.querySelector('#surface-play');this.seek=surface.querySelector('#surface-seek');
    const listen=(node,type,fn,options={})=>node.addEventListener(type,fn,{...options,signal:this.abort.signal});
    for(const button of this.toolbar.querySelectorAll('button'))listen(button,'click',()=>{
      if(button.dataset.action==='fullscreen')this.toggleFullscreen();
      if(button.dataset.action==='reset'){cameraSelect.value='overview';renderer.resetCameraView();draw();}
      if(button.dataset.action==='zoom-in')this.zoomBy(1.15);
      if(button.dataset.action==='zoom-out')this.zoomBy(1/1.15);
    });
    this.zoomOutput=this.toolbar.querySelector('#camera-zoom');
    this.zoomInput=this.toolbar.querySelector('#camera-zoom-edit');
    if(this.zoomOutput&&this.zoomInput){
      listen(this.zoomOutput,'click',()=>{
        const view=renderer.getCameraView();
        this.zoomInput.min=String(Math.ceil(view.zoomMin*100));this.zoomInput.max=String(Math.floor(view.zoomMax*100));
        this.zoomInput.value=String(Math.round(view.requestedZoom*100));this.zoomOutput.hidden=true;this.zoomInput.hidden=false;
        this.zoomInput.focus({preventScroll:true});this.zoomInput.select();
      });
      const closeZoomEditor=apply=>{
        if(this.zoomInput.hidden)return;
        if(apply){
          const view=renderer.getCameraView(),min=Math.ceil(view.zoomMin*100),max=Math.floor(view.zoomMax*100);
          const requested=Number(this.zoomInput.value);
          if(Number.isFinite(requested)){renderer.enterFreeCamera();renderer.setCameraView({zoom:Math.max(min,Math.min(max,Math.round(requested)))/100});draw();}
        }
        this.zoomInput.hidden=true;this.zoomOutput.hidden=false;
      };
      listen(this.zoomInput,'keydown',event=>{
        if(event.key==='Enter'){event.preventDefault();closeZoomEditor(true);this.zoomOutput.focus({preventScroll:true});}
        else if(event.key==='Escape'){event.preventDefault();closeZoomEditor(false);this.zoomOutput.focus({preventScroll:true});}
      });
      listen(this.zoomInput,'blur',()=>closeZoomEditor(true));
    }
    if(this.closeButton)listen(this.closeButton,'click',()=>{if(this.fallback||nativeFullscreenElement()===this.surface)this.toggleFullscreen();});
    listen(this.play,'click',()=>onPlay());
    listen(this.seek,'input',()=>onSeek(Number(this.seek.value)));
    // Follow / player switch taps play the button sound (user request 2026-11-28).
    listen(surface.querySelector('#spectating-previous'),'click',()=>{this.onTap?.();this.cycle(-1);});
    listen(surface.querySelector('#spectating-next'),'click',()=>{this.onTap?.();this.cycle(1);});
    listen(this.spectating,'click',()=>{
      this.onTap?.();
      if(this.renderer.getCameraView().mode==='free'&&/^\d+$/.test(this.cameraSelect.value))this.cameraSelect.dispatchEvent(new Event('change'));
      else this.cycle(1);
    });
    listen(surface,'wheel',event=>{
      if(event.target.closest('button,input,select'))return;
      event.preventDefault();
      const factor=event.deltaMode===1?16:event.deltaMode===2?surface.clientHeight:1;
      if(event.ctrlKey||event.metaKey)this.zoomBy(Math.exp(-Math.max(-1000,Math.min(1000,event.deltaY*factor))*.002));
      else{renderer.enterFreeCamera();renderer.panCameraPixels(event.deltaX*factor,event.deltaY*factor);draw();}
    },{passive:false});
    listen(surface,'pointerdown',event=>{
      if(event.target!==(renderer.canvas??renderer.renderer.domElement)||event.button!==0)return;
      renderer.enterFreeCamera();draw();
      surface.focus({preventScroll:true});surface.setPointerCapture(event.pointerId);
      this.pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});surface.classList.add('dragging');
    });
    listen(surface,'pointermove',event=>{
      if(!this.pointers.has(event.pointerId))return;
      const before=[...this.pointers.values()];this.pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
      const after=[...this.pointers.values()];
      const center=points=>({x:points.reduce((n,p)=>n+p.x,0)/points.length,y:points.reduce((n,p)=>n+p.y,0)/points.length});
      const a=center(before),b=center(after);
      if(before.length===2){
        const distance=points=>Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y);
        const previous=distance(before);if(previous>4)this.zoomBy(distance(after)/previous,false);
      }
      renderer.panCameraPixels(a.x-b.x,a.y-b.y);draw();
    });
    const release=event=>{this.pointers.delete(event.pointerId);if(!this.pointers.size)surface.classList.remove('dragging');};
    for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(surface,type,release);
    listen(surface,'keydown',event=>{
      if(event.target.closest('input,select,button'))return;
      const pans={ArrowUp:[0,-80],ArrowDown:[0,80],ArrowLeft:[-80,0],ArrowRight:[80,0]};
      if(pans[event.key]){event.preventDefault();renderer.panCameraPixels(...pans[event.key]);draw();}
      else if((event.key===','||event.key==='.')&&this.onStep){event.preventDefault();this.onStep(event.key===','?-1:1);}
      else if(['+','=','-','0','f','F',' '].includes(event.key)){
        event.preventDefault();
        if(event.key==='+'||event.key==='=')this.zoomBy(1.15);
        else if(event.key==='-')this.zoomBy(1/1.15);
        else if(event.key==='0'){cameraSelect.value='overview';renderer.resetCameraView();draw();}
        else if(event.key===' ')onPlay();else this.toggleFullscreen();
      }
    });
    listen(document,'keydown',event=>{if(event.key==='Escape'&&this.fallback){this.setFallback(false);draw();}});
    listen(document,'fullscreenchange',()=>{this.updateFullscreen();draw();});
    listen(document,'webkitfullscreenchange',()=>{this.updateFullscreen();draw();});
    listen(window,'popstate',()=>{if(this.fallback){this.historyEntry=false;this.setFallback(false);draw();}});
    // iPad Safari closes element fullscreen on a downward swipe (user report 2026-11-22). The battle view
    // handles its own drags, so its touch moves are not passed on as page gestures while fullscreen.
    listen(surface,'touchmove',event=>{if(nativeFullscreenElement()===surface||this.fallback||event.touches.length>1)event.preventDefault();},{passive:false});
    // A pinch on the battle zooms the battle camera (within CAMERA_VIEW_ZOOM_LIMITS), never the page: iPad Safari
    // otherwise zoomed the whole tournament page around the embedded viewer (user report 12/03).
    for(const type of ['gesturestart','gesturechange','gestureend'])listen(surface,type,event=>event.preventDefault(),{passive:false});
    this.updateFullscreen();
  }
  zoomBy(factor,redraw=true){if(!(Number.isFinite(factor)&&factor>0))return;this.renderer.enterFreeCamera();this.renderer.setCameraView({zoom:this.renderer.getCameraView().zoom*factor});if(redraw)this.draw();}
  cycle(direction){
    const choices=[...this.cameraSelect.options].filter(option=>/^\d+$/.test(option.value));if(!choices.length)return;
    const current=choices.findIndex(option=>option.value===this.cameraSelect.value);
    const next=current<0?(direction>0?0:choices.length-1):(current+direction+choices.length)%choices.length;
    this.cameraSelect.value=choices[next].value;this.cameraSelect.dispatchEvent(new Event('change'));
  }
  setFallback(value){
    if(this.fallback===value)return;
    this.fallback=value;this.surface.classList.toggle('fullscreen-fallback',value);document.body.classList.toggle('battle-fullscreen',value);
    // The fallback leaves the browser bars visible, so it adds a history entry: back closes it.
    if(value&&!this.historyEntry){history.pushState({...history.state,battleFullscreen:true},'');this.historyEntry=true;}
    else if(!value&&this.historyEntry){this.historyEntry=false;if(history.state?.battleFullscreen)history.back();}
    this.updateFullscreen();
  }
  async toggleFullscreen(){
    try{
      if(this.fallback)this.setFallback(false);
      else if(nativeFullscreenElement()===this.surface)await exitNativeFullscreen();
      else if(nativeFullscreenEnabled()&&!touchWebKit()){
        try{await enterNativeFullscreen(this.surface);lockLandscape();}catch{this.setFallback(true);}
        if(nativeFullscreenElement()!==this.surface&&!this.fallback)await new Promise(resolve=>setTimeout(resolve,300));
        if(nativeFullscreenElement()!==this.surface&&!this.fallback)this.setFallback(true);
      }else this.setFallback(true);
      this.surface.focus({preventScroll:true});this.updateFullscreen();this.draw();
    }catch(error){this.onError?.('全画面表示を開始できませんでした。'+error.message);}
  }
  // Icon buttons: switch state attributes, never textContent (that would remove the icons).
  updateFullscreen(){const active=this.fallback||nativeFullscreenElement()===this.surface,button=this.toolbar.querySelector('[data-action="fullscreen"]'),label=active?'全画面を終了':'全画面';
    this.surface.classList.toggle('battle-fullscreen-active',active);
    if(!active&&this.orientationLocked!==false)unlockOrientation();this.orientationLocked=active;
    // The × replaces the toolbar's exit button on touch devices; desktop leaves with Esc.
    if(this.closeButton)this.closeButton.hidden=!(active&&(this.fallback||standaloneApp()||coarsePointer()||touchWebKit()));
    if(button.querySelector('svg')){button.setAttribute('aria-label',label);button.title=label;}else button.textContent=label;button.setAttribute('aria-pressed',String(active));
    this.placeToolbar(active);}
  // The zoom/fullscreen buttons sit in the page controls next to "バトルスタッツ" so they never cover the
  // battle view. In fullscreen (and when embedded) the page controls are not visible, so they go back inside.
  placeToolbar(fullscreen){
    this.toolbarHome??=this.toolbar.parentElement;
    const outside=document.querySelector('body>.controls'),embedded=document.documentElement.classList.contains('embed');
    const target=fullscreen||embedded||!outside?this.toolbarHome:outside;
    if(this.toolbar.parentElement===target)return;
    if(target===outside)outside.insertBefore(this.toolbar,outside.querySelector('#scene-title'));
    else this.toolbarHome.prepend(this.toolbar);
    this.toolbar.classList.toggle('page-controls',target===outside);
  }
  // Called every frame: only touch the DOM when a value actually changes.
  update({playing,timeMs,durationMs,ready=true}){
    this.lastUpdate=performance.now();
    const set=(node,key,value)=>{if(node[key]!==value)node[key]=value;};
    const setData=(node,key,value)=>{if(node.dataset[key]!==value)node.dataset[key]=value;};
    const playLabel=playing?'一時停止':'再生';
    if(this.play.querySelector('svg')){
      if(this.play.dataset.playing!==String(playing)){this.play.dataset.playing=String(playing);this.play.setAttribute('aria-label',playLabel);this.play.title=playLabel;}
    }else set(this.play,'textContent',playLabel);
    set(this.play,'disabled',!ready);
    set(this.seek,'max',String(Math.max(0,durationMs)));this.seek.value=String(timeMs);set(this.seek,'disabled',!ready);
    const view=this.renderer.getCameraView();
    const label=view.mode==='free'?'フリーカメラ':this.cameraSelect.selectedOptions[0]?.textContent??'マップ全体';
    setData(this.spectating,'label',label);if(!this.spectating.querySelector('canvas'))set(this.spectating,'textContent',label);
    setData(this.spectating,'cameraMode',view.mode);
    setData(this.spectating,'playerLabel',/^\d+$/.test(this.cameraSelect.value)?this.cameraSelect.selectedOptions[0]?.textContent??'':'');
    this.zoomOutput??=this.toolbar.querySelector('#camera-zoom');
    this.zoomOutButton??=this.toolbar.querySelector('[data-action="zoom-out"]');
    this.zoomInButton??=this.toolbar.querySelector('[data-action="zoom-in"]');
    set(this.zoomOutput,'textContent',Math.round(view.zoom*100)+'%');
    set(this.zoomOutButton,'disabled',view.zoom<=view.zoomMin+1e-5);
    set(this.zoomInButton,'disabled',view.zoom>=view.zoomMax-1e-5);
  }
  dispose(){if(this.drawFrame)cancelAnimationFrame(this.drawFrame);this.drawFrame=0;this.abort.abort();this.setFallback(false);this.placeToolbar(true);this.pointers.clear();}
}
