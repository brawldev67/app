/** Native glyph atlas stores both R coverage and premultiplied color cells.
 * Canvas ImageData needs straight RGBA; color cells bypass the mask filter and
 * text tint, matching the native color-font bit7 / zero-margin branch. */
export function nativeHealthSymbolGlyphCell(size,glyph,atlas) {
  const {width,height,bytes}=size.atlas,[x,y,w,h]=glyph.cell;
  if(!(atlas instanceof Uint8Array)||atlas.length!==width*height*4||bytes!==atlas.length
    ||![x,y,w,h].every(Number.isInteger)||x<0||y<0||w<=0||h<=0||x+w>width||y+h>height)
    throw Error('Native symbol glyph atlas cell differs');
  const color=glyph.colorMode==='premultiplied-rgba';
  if(!color&&glyph.colorMode!=='coverage-r')throw Error('Unknown native symbol pixel format');
  const rgba=new Uint8ClampedArray(w*h*4);
  for(let row=0;row<h;row++)for(let column=0;column<w;column++){
    const source=((y+row)*width+x+column)*4,target=(row*w+column)*4;
    if(color){
      const alpha=atlas[source+3];rgba[target+3]=alpha;
      if(alpha)for(let channel=0;channel<3;channel++)rgba[target+channel]=atlas[source+channel]*255/alpha;
    }else rgba[target]=atlas[source];
  }
  return {rgba,width:w,height:h,margins:color?[0,0,0,0]:[...size.filterMargins],precomposited:color};
}
