const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
let hintNumber = 0;

// The stats screen is drawn to a canvas. Place keyboard and touch controls
// over the six pin images using the same SC matrices that drew them.
export class BattleBanPopover {
  constructor(surface, base, language, zIndex) {
    this.surface = surface;
    this.base = base;
    this.language = language;
    this.zIndex = zIndex;
    this.controls = new Map();
    this.events = new AbortController();
    surface.ownerDocument.addEventListener('pointerdown', event => {
      if (this.active && !this.active.button.contains(event.target) && !this.popup?.contains(event.target)) this.dismiss();
    }, {capture:true, signal:this.events.signal});
  }

  load() {
    this.ready ??= fetch(new URL('banned-popover.json', this.base)).then(response => {
      if (!response.ok) throw Error('BAN popover HTTP ' + response.status);
      return response.json();
    }).then(data => {
      if (data.format !== 'bsinfo-ranked-ban-popover' || !data.players || !data[this.language] ||
          !data.background?.children?.bubble?.icon || !data.background.children.wick?.icon) return;
      this.data = data;
    }).catch(() => {});
  }

  button(path, id) {
    if (this.controls.has(path)) return this.controls.get(path);
    const name = this.data.players[id]?.[this.language];
    if (!name) return null;
    const label = this.data[this.language].replace('<HERO>', () => name);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'battle-ban-control';
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-expanded', 'false');
    Object.assign(button.style, {position:'absolute', zIndex:String(this.zIndex), background:'transparent', border:'0',
      margin:'0', padding:'0', minWidth:'0', minHeight:'0', borderRadius:'3px', outlineOffset:'1px', pointerEvents:'auto', cursor:'pointer', touchAction:'manipulation'});
    const entry = {button, label, id, bounds:null};
    button.addEventListener('click', event => {event.stopPropagation(); this.open(entry);}, {signal:this.events.signal});
    this.surface.append(button);
    this.controls.set(path, entry);
    return entry;
  }

  update(commands, ids, originX, originY, scale) {
    if (!ids || !Object.keys(ids).length) return;
    if (!this.data) {this.load(); return;}
    this.scale = scale;
    const visible = new Set();
    for (const {node, path, m} of commands) {
      if (node.kind !== 'image' || !own(ids, path)) continue;
      const entry = this.button(path, ids[path]);
      if (!entry) continue;
      const [left,top,right,bottom] = node.bounds;
      const px = [m[0]*left+m[2]*top,m[0]*right+m[2]*top,m[0]*right+m[2]*bottom,m[0]*left+m[2]*bottom];
      const py = [m[1]*left+m[3]*top,m[1]*right+m[3]*top,m[1]*right+m[3]*bottom,m[1]*left+m[3]*bottom];
      const x = originX + (m[4]+Math.min(...px))*scale, y = originY + (m[5]+Math.min(...py))*scale;
      const width = (Math.max(...px)-Math.min(...px))*scale, height = (Math.max(...py)-Math.min(...py))*scale;
      if (!(width>0 && height>0)) continue;
      visible.add(entry);
      const bounds = [x,y,width,height];
      if (!entry.bounds || bounds.some((v,i) => v!==entry.bounds[i])) {
        entry.bounds = bounds;
        Object.assign(entry.button.style, {left:x+'px', top:y+'px', width:width+'px', height:height+'px'});
        if (this.active === entry) this.position();
      }
      entry.button.hidden = false;
    }
    for (const entry of this.controls.values()) if (!visible.has(entry)) {
      entry.button.hidden = true;
      if (this.active === entry) this.dismiss();
    }
  }

  open(entry) {
    if (!entry.bounds || !this.data) return;
    if (this.active === entry) {this.dismiss();return;}
    this.dismiss();
    const popup = document.createElement('div');
    popup.className = 'battle-ban-popover';
    popup.id = 'ban-hint-' + (++hintNumber);
    popup.setAttribute('role','tooltip');
    const bubble = document.createElement('div'), wick = document.createElement('img'), text = document.createElement('span');
    text.textContent = entry.label;
    bubble.append(text);popup.append(bubble,wick);
    const source=this.data.background.children;
    Object.assign(popup.style,{position:'absolute', width:'0', height:'0', zIndex:String(this.zIndex+1), pointerEvents:'none'});
    Object.assign(bubble.style,{position:'absolute', boxSizing:'content-box', borderStyle:'solid', borderColor:'transparent',
      pointerEvents:'auto',borderImageSource:'url("'+new URL(source.bubble.icon,this.base).href+'")', borderImageRepeat:'stretch'});
    let pointer=null;
    bubble.addEventListener('pointerdown',event=>{pointer=event.pointerId;bubble.setPointerCapture?.(pointer);});
    bubble.addEventListener('pointerup',event=>{if(event.pointerId===pointer)this.dismiss();});
    wick.src=new URL(source.wick.icon,this.base).href;wick.alt='';
    wick.style.position='absolute';
    this.surface.append(popup);
    this.popup = popup;
    this.bubble = bubble;
    this.wick = wick;
    this.label = text;
    this.active = entry;
    entry.button.setAttribute('aria-expanded','true');
    entry.button.setAttribute('aria-describedby',popup.id);
    this.position();
  }

  position() {
    const [x,y,w] = this.active.bounds, scale = this.scale, field = this.data.textField;
    const {bubble,wick} = this.data.background.children;
    const [l,t,r,b]=bubble.localBounds, [gx,gy,gr,gb]=bubble.grid;
    const left=gx-l,top=gy-t,right=r-gr,bottom=b-gb;
    const sx=bubble.pixels[0]/(r-l),sy=bubble.pixels[1]/(b-t);
    this.bubble.style.borderWidth=[top,right,bottom,left].map(v=>v*scale+'px').join(' ');
    this.bubble.style.borderImageSlice=[top*sy,right*sx,bottom*sy,left*sx].join(' ')+' fill';
    Object.assign(this.label.style,{display:'block',minWidth:(field.rootBounds[2]-field.rootBounds[0])*scale+'px',
      fontFamily:'BSInfoEndLilita, BSInfoEndFallback, sans-serif',
      fontSize:field.size*scale+'px',color:field.colorCss,whiteSpace:'nowrap',lineHeight:(field.rootBounds[3]-field.rootBounds[1])*scale+'px'});
    const center=x+w/2, width=this.bubble.offsetWidth, height=this.bubble.offsetHeight;
    const popupLeft=Math.max(-left*scale,Math.min(this.surface.clientWidth-width+right*scale,center-width/2));
    this.popup.style.left=center+'px';this.popup.style.top=y+'px';
    this.bubble.style.left=(popupLeft-center)+'px';
    this.bubble.style.top=(-height)+'px';
    const [wl,wt,wr,wb]=wick.localBounds;
    Object.assign(this.wick.style,{left:wl*scale+'px',top:(1.5+wt)*scale+'px',
      width:(wr-wl)*scale+'px',height:(wb-wt)*scale+'px'});
  }

  dismiss() {
    if (!this.active) return false;
    this.active.button.setAttribute('aria-expanded','false');
    this.active.button.removeAttribute('aria-describedby');
    this.active = null;
    this.popup.remove();this.popup=null;this.label=null;this.bubble=null;this.wick=null;
    return true;
  }

  reset() {
    this.dismiss();
    for(const entry of this.controls.values())entry.button.remove();
    this.controls.clear();
  }
  dispose() {this.reset();this.events.abort();}
}
