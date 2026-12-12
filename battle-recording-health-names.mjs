import {sha256Hex} from './battle-digest.mjs';

const asciiJson=value=>JSON.stringify(value).replace(/[\u007f-\uffff]/g,char=>'\\u'+char.charCodeAt(0).toString(16).padStart(4,'0'));
const sorted=value=>Array.isArray(value)?value.map(sorted):value&&typeof value==='object'
  ?Object.fromEntries(Object.keys(value).sort().map(key=>[key,sorted(value[key])])):value;
export const recordingNameKey=(text,fontSize)=>JSON.stringify([text,fontSize]);

export async function recordingHealthNamesBinding(timeline) {
  if(timeline?.format!=='bsinfo-normalized-battle'||timeline.version!==1||!Array.isArray(timeline.roster))
    throw Error('Recording name bank requires normalized timeline version1');
  const rows=timeline.roster.map(row=>[row.playerIndex,row.brawlerId??null,row.skinId??null,row.name??null]).sort((a,b)=>a[0]-b[0]);
  if(rows.some(row=>!Number.isInteger(row[0])||row[0]<0)||new Set(rows.map(row=>row[0])).size!==rows.length)
    throw Error('Recording name roster identity differs');
  return {mapId:timeline.mapId,decodedFramesSha256:timeline.source?.sourceFiles?.find(row=>row.role==='decoded')?.sha256??null,
    recordingSha256:timeline.source?.recordingSha256??timeline.source?.playerNames?.recordingSha256??null,
    rosterNamesSha256:await sha256Hex(new TextEncoder().encode(asciiJson(rows)))};
}

export async function validateRecordingHealthNameBank(bank,timeline,{librarySha256,fontSha256,layoutSha256}) {
  if(bank?.format!=='bsinfo-recording-health-names'||bank.version!==1||!Array.isArray(bank.labels)||!Array.isArray(bank.entries)
    ||!bank.files||typeof bank.files!=='object')throw Error('Recording name bank format differs');
  if(bank.sources?.librarySha256!==librarySha256||bank.sources.primaryFontSha256!==fontSha256||bank.sources.layoutSha256!==layoutSha256
    ||bank.sources.clientConfigSha256!=='9180371ce5c76752622d42330dc46923b57ef8f80f62e02c3115f78ea2c65afa')
    throw Error('Recording name font/config/layout source differs');
  if(await sha256Hex(new TextEncoder().encode(asciiJson(sorted(bank.sources))))!==bank.sourceSignature)
    throw Error('Recording name source signature differs');
  const actual=await recordingHealthNamesBinding(timeline);
  if(Object.entries(actual).some(([key,value])=>bank.recordingBinding?.[key]!==value))throw Error('Recording name timeline binding differs');
  const names=new Set(timeline.roster.map(row=>row.name));
  if(bank.labels.some(label=>!names.has(label.text)))throw Error('Recording name is not in this roster');
  return actual;
}

export function validateRecordingHealthNameLabel(source,files) {
  const fail=()=>{throw Error('Recording name label/atlas contract differs');};
  if(typeof source.text!=='string'||!source.text||!/^[a-f0-9]{64}$/.test(source.key)
    ||![14,18].includes(source.pixelFontSize)||source.stagePointSize!==1||source.direction!=='LTR'||source.nativeNTITextAndHarfBuzzExecuted!==true
    ||!Number.isInteger(source.baseline)||!Number.isFinite(source.lineAdvance)||source.lineAdvance<0||source.lineAdvance>148
    ||!Array.isArray(source.glyphs)||!source.glyphs.length||source.glyphs.length>128)fail();
  const atlas=source.atlas,entry=files[atlas?.file],channels=atlas?.encoding==='coverage-r'?1:atlas?.encoding==='rgba-color-and-r-coverage'?4:0;
  if(!channels||!/^name-[a-f0-9]{64}\.(?:r8|rgba)$/.test(atlas.file)||!entry
    ||![atlas.width,atlas.height].every(Number.isInteger)||atlas.width<1||atlas.width>512||atlas.height<1||atlas.height>128
    ||atlas.bytes!==atlas.width*atlas.height*channels||entry.bytes!==atlas.bytes||entry.sha256!==atlas.sha256
    ||!Array.isArray(source.margins)||JSON.stringify(source.margins)!==JSON.stringify(source.pixelFontSize===14?[1,1,2,1]:[1,1,3,1]))fail();
  for(const glyph of source.glyphs){
    const cell=glyph.cell,crop=glyph.drawCrop;
    if(!Number.isInteger(glyph.glyphIndex)||glyph.glyphIndex<=0||!['coverage-r','premultiplied-rgba'].includes(glyph.colorMode)
      ||glyph.colorMode==='premultiplied-rgba'&&channels!==4
      ||!Array.isArray(cell)||cell.length!==4||!cell.every(Number.isInteger)||cell[0]<0||cell[1]<0||cell[2]<1||cell[3]<1
      ||cell[0]+cell[2]>atlas.width||cell[1]+cell[3]>atlas.height
      ||!Array.isArray(crop)||crop.length!==4||!crop.every(Number.isInteger)||crop.some(value=>value<0)||crop[0]+crop[2]>cell[2]||crop[1]+crop[3]>cell[3]
      ||!Array.isArray(glyph.bearing)||glyph.bearing.length!==2||!glyph.bearing.every(Number.isFinite)
      ||!Array.isArray(glyph.shapedPosition)||glyph.shapedPosition.length!==2||!glyph.shapedPosition.every(Number.isFinite))fail();
  }
  return true;
}
