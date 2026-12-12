import {sha256Hex} from './battle-digest.mjs';
import {multiplyScMatrix} from './battle-native-hud-state.mjs';
import {nativeGlyphFilter, nativeGlyphComposite} from './battle-native-text.mjs';
import {NATIVE_HEALTH_GLYPH_SOURCE, nativeHealthGlyphSizeKey, nativeHealthDigitDrawPlan,
  nativeHealthGlyphCellMask} from './battle-native-health-glyph-bank.mjs';
import {NATIVE_HEALTH_NAME_LABELS, nativeHealthNameDrawPlan} from './battle-native-health-name-layout.mjs';
import {nativeHealthTextOrigin} from './battle-native-health-text-origin.mjs';
import {nativeHealthSymbolGlyphCell} from './battle-native-health-symbol-text.mjs';
import {recordingNameKey,validateRecordingHealthNameBank,validateRecordingHealthNameLabel} from './battle-recording-health-names.mjs';

const BANK_SHA256 = '32e2f8b3f4399842277295eeadc5f7e6c91e471ec07ac7f2b63c166a808004e1';
const LAYOUT_SOURCE = 'local/battle-viewer/health-ui/native-layout.json';

/** Health-only adapter: HP20 and verified exact mixed/ASCII names, Stage1.
 * Other names retain the existing whole-string browser/fallback path. */
export class NativeHealthNumberText {
  constructor({assetBase = './native-health-glyphs/'} = {}) {
    this.base = new URL(assetBase, import.meta.url); this.cache = new Map(); this.rows = new Set();
    this.atlases = new Map(); this.nameRows = new Set(); this.symbolNames = new Map();
    this.recordingNames=new Map();this.recordingFallbacks=new Map();this.recordingAtlasKeys=new Set();this.recordingEpoch=0;
    this.nameDiagnostics = {status: 'idle', glyphSeed: 'native-libg-bank for verified labels; browser-TTF otherwise',
      eligibleLabels: [...NATIVE_HEALTH_NAME_LABELS], nativeBankUsed: 'verified-labels-only',
      fullNativeStringParity: false, fullNativeShaperExecuted: false,
      scope: 'two exact ASCII/LTR names, source top alignment, no GSUB or matching GPOS pairs', atlasesVerified: false};
    this.diagnostics = {status: 'idle', glyphSeed: 'native-libg-bank', perGlyphAtlas: true,
      nativeRasterParity: true, fullNativeStringParity: false, pixelFontSize: 20,
      lineBaseline: 18, stagePointSize: 1, scope: 'source HP20/top/first-line ASCII digits',
      layoutEvidence: 'source font tables plus actual native formatter/cache/quad kernels',
      manifestVerified: false, atlasVerified: false, cachedGlyphs: 0};
  }

  async load({layout, layoutSha256, fontSha256}) {
    if (this.disposed) return false;
    this.diagnostics.status = 'loading';
    try {
      const response = await fetch(new URL('bank.json', this.base));
      if (!response.ok) throw Error('Native HP bank HTTP ' + response.status);
      const bytes = await response.arrayBuffer();
      if (await sha256Hex(bytes) !== BANK_SHA256) throw Error('Native HP bank SHA256 differs');
      const bank = JSON.parse(new TextDecoder().decode(bytes));
      if (bank.format !== 'bsinfo-native-health-glyph-bank' || bank.version !== 1
          || bank.librarySha256 !== NATIVE_HEALTH_GLYPH_SOURCE.librarySha256
          || bank.fontSha256 !== NATIVE_HEALTH_GLYPH_SOURCE.fontSha256 || fontSha256 !== bank.fontSha256)
        throw Error('Native HP source font differs');
      if (layoutSha256 !== bank.sources[LAYOUT_SOURCE].sha256 || layout.nativeGlyphStagePointSize !== 1)
        throw Error('Native HP source layout differs');
      if (this.disposed) return false;
      const size = bank.sizes[nativeHealthGlyphSizeKey(20)];
      if (size.fontMetrics.ascent !== 18 || size.pixelFontSize !== 20) throw Error('Native HP baseline contract differs');
      const atlasResponse = await fetch(new URL(size.atlas.file, this.base));
      if (!atlasResponse.ok) throw Error('Native HP atlas HTTP ' + atlasResponse.status);
      const atlas = new Uint8Array(await atlasResponse.arrayBuffer());
      if (atlas.length !== size.atlas.bytes || await sha256Hex(atlas) !== size.atlas.sha256)
        throw Error('Native HP atlas SHA256 differs');
      if (this.disposed) return false;
      this.bank = bank; this.size = size; this.atlas = atlas;this.layoutSha256=layoutSha256;
      this.atlases.set(size.sizeKey, atlas);
      this.rows = new Set(Object.values(layout.variants).map(row => JSON.stringify(row.number)));
      Object.assign(this.diagnostics, {status: 'ready', manifestVerified: true, atlasVerified: true,
        manifestSha256: BANK_SHA256, atlasSha256: size.atlas.sha256, fontSha256: bank.fontSha256,
        layoutSha256, glyphCount: Object.keys(size.glyphs).length});
      await Promise.all([this.loadNameAtlases(layout), this.loadMixedName(), this.loadSymbolNames()]);
      return !this.disposed;
    } catch (error) {
      if (!this.disposed) Object.assign(this.diagnostics, {status: 'fallback', reason: error.message});
      if (!this.disposed) Object.assign(this.nameDiagnostics, {status: 'fallback', reason: error.message});
      return false;
    }
  }

  async loadNameAtlases(layout) {
    this.nameDiagnostics.status = 'loading';
    try {
      const verified = await Promise.all([14, 18].map(async fontSize => {
        const size = this.bank.sizes[nativeHealthGlyphSizeKey(fontSize)];
        const response = await fetch(new URL(size.atlas.file, this.base));
        if (!response.ok) throw Error('Native name atlas HTTP ' + response.status);
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (bytes.length !== size.atlas.bytes || await sha256Hex(bytes) !== size.atlas.sha256)
          throw Error('Native name atlas SHA256 differs');
        return [size.sizeKey, bytes];
      }));
      if (this.disposed) return false;
      for (const [key, bytes] of verified) this.atlases.set(key, bytes);
      this.nameRows = new Set(Object.values(layout.variants).map(row => JSON.stringify(row.name)));
      Object.assign(this.nameDiagnostics, {status: 'ready', atlasesVerified: true, sizes: [14, 18],
        baselines: {14: 13, 18: 17}, pixelSnapping: false});
      return true;
    } catch (error) {
      if (!this.disposed) Object.assign(this.nameDiagnostics, {status: 'fallback', reason: error.message});
      return false;
    }
  }

  async loadMixedName() {
    try {
      const base = new URL('./health-name-solah/', import.meta.url);
      const response = await fetch(new URL('manifest.json', base));
      if (!response.ok) throw Error('Mixed name manifest HTTP ' + response.status);
      const bytes = await response.arrayBuffer();
      if (await sha256Hex(bytes) !== 'b572991fbb11e0838232efdafc692c9cb64dff009240054e28e5a185839e4f27')
        throw Error('Mixed name manifest SHA256 differs');
      const source = JSON.parse(new TextDecoder().decode(bytes));
      const atlasResponse = await fetch(new URL(source.atlas.file, base));
      if (!atlasResponse.ok) throw Error('Mixed name atlas HTTP ' + atlasResponse.status);
      const atlas = new Uint8Array(await atlasResponse.arrayBuffer());
      if (atlas.length !== source.atlas.bytes || await sha256Hex(atlas) !== source.atlas.sha256)
        throw Error('Mixed name atlas SHA256 differs');
      if (this.disposed) return false;
      this.mixedName = source;
      this.mixedSize = {sizeKey: 'mixed-solah-14', pixelFontSize: 14, filterMargins: source.margins, atlas: source.atlas};
      this.atlases.set(this.mixedSize.sizeKey, atlas);
      this.nameDiagnostics.eligibleLabels = [...new Set([...this.nameDiagnostics.eligibleLabels, source.text])];
      this.nameDiagnostics.mixedNameStatus = 'ready';
      this.nameDiagnostics.scope = 'verified ASCII and exact mixed-font labels; other names use browser fallback';
      return true;
    } catch (error) {
      if (!this.disposed) Object.assign(this.nameDiagnostics, {mixedNameStatus: 'fallback', mixedNameReason: error.message});
      return false;
    }
  }

  async loadSymbolNames() {
    try {
      const base=new URL('./health-name-symbols/',import.meta.url),response=await fetch(new URL('manifest.json',base));
      if(!response.ok)throw Error('Native symbol name manifest HTTP '+response.status);
      const bytes=await response.arrayBuffer();
      if(await sha256Hex(bytes)!=='73bfc91fd539d6f58b7150dc0262db8bccd361f99a15838bb926e597c7f3e0ec')throw Error('Native symbol name manifest SHA256 differs');
      const bank=JSON.parse(new TextDecoder().decode(bytes));
      if(bank.format!=='bsinfo-native-health-symbol-names'||bank.sourceLibrarySha256!==NATIVE_HEALTH_GLYPH_SOURCE.librarySha256
        ||bank.primaryFontSha256!==NATIVE_HEALTH_GLYPH_SOURCE.fontSha256)throw Error('Native symbol name source differs');
      const loaded=await Promise.all(bank.labels.map(async source=>{
        const response=await fetch(new URL(source.atlas.file,base));if(!response.ok)throw Error('Native symbol atlas HTTP '+response.status);
        const atlas=new Uint8Array(await response.arrayBuffer());
        if(atlas.length!==source.atlas.bytes||await sha256Hex(atlas)!==source.atlas.sha256)throw Error('Native symbol atlas SHA256 differs');
        return {source,atlas,size:{sizeKey:'symbol-'+source.key+'-'+source.pixelFontSize,pixelFontSize:source.pixelFontSize,
          filterMargins:source.margins,atlas:source.atlas}};
      }));
      if(this.disposed)return false;
      for(const {source,atlas,size}of loaded){this.symbolNames.set(source.text,{source,size});this.atlases.set(size.sizeKey,atlas);}
      this.nameDiagnostics.eligibleLabels=[...new Set([...this.nameDiagnostics.eligibleLabels,...loaded.map(row=>row.source.text)])];
      Object.assign(this.nameDiagnostics,{symbolNameStatus:'ready',symbolNames:loaded.map(row=>row.source.text),
        colorPolicy:'native premultiplied RGBA; no text tint/outline on color glyphs',
        currentDeviceSystemFontUsed:loaded.some(row=>row.source.sourceContext?.currentDeviceSystemFontUsed===true),
        currentDeviceSystemFontLabels:loaded.filter(row=>row.source.sourceContext?.currentDeviceSystemFontUsed===true).map(row=>row.source.text),
        scope:'verified ASCII and exact mixed-font labels; other names use browser fallback'});
      return true;
    }catch(error){if(!this.disposed)Object.assign(this.nameDiagnostics,{symbolNameStatus:'fallback',symbolNameReason:error.message});return false;}
  }

  clearRecordingNames(reason='unbound') {
    ++this.recordingEpoch;
    for(const key of this.recordingAtlasKeys)this.atlases.delete(key);
    this.recordingAtlasKeys.clear();this.recordingNames.clear();this.recordingFallbacks.clear();
    this.nameDiagnostics.recordingBank={status:reason};
  }

  async prepareRecordingNames(timeline) {
    if(this.disposed)return false;
    this.clearRecordingNames('loading');const epoch=this.recordingEpoch;
    try{
      const configResponse=await fetch(new URL('/viewer-config.json',import.meta.url));
      if(!configResponse.ok)throw Error('Viewer name config HTTP '+configResponse.status);
      const config=await configResponse.json();
      if(this.disposed||epoch!==this.recordingEpoch)return false;
      if(!config.healthNamesAvailable||!config.healthNamesBase){this.nameDiagnostics.recordingBank={status:'not-configured'};return false;}
      const base=new URL(config.healthNamesBase,import.meta.url);
      if(base.origin!==new URL(import.meta.url).origin||!base.pathname.endsWith('/'))throw Error('Recording name base must be same-origin directory');
      const response=await fetch(new URL('manifest.json',base));if(!response.ok)throw Error('Recording name bank HTTP '+response.status);
      const bank=await response.json(),binding=await validateRecordingHealthNameBank(bank,timeline,
        {librarySha256:NATIVE_HEALTH_GLYPH_SOURCE.librarySha256,fontSha256:NATIVE_HEALTH_GLYPH_SOURCE.fontSha256,layoutSha256:this.layoutSha256});
      const fallbackRows=[];
      for(const row of bank.entries)for(const variant of row.sizes??[])if(variant.status!=='ready')
        fallbackRows.push({text:row.text,fontSize:variant.fontSize,reason:variant.reason??'unavailable'});
      const loaded=await Promise.all(bank.labels.map(async source=>{
        try{
          validateRecordingHealthNameLabel(source,bank.files);
          const response=await fetch(new URL(source.atlas.file,base));if(!response.ok)throw Error('atlas HTTP '+response.status);
          const atlas=new Uint8Array(await response.arrayBuffer());
          if(atlas.length!==source.atlas.bytes||await sha256Hex(atlas)!==source.atlas.sha256)throw Error('atlas SHA256 differs');
          const size={sizeKey:'recording-'+source.key,pixelFontSize:source.pixelFontSize,filterMargins:source.margins,atlas:source.atlas};
          return {source:{...source,recordingNameBank:{key:source.key,sourceSignature:bank.sourceSignature}},size,atlas};
        }catch(error){fallbackRows.push({text:source.text,fontSize:source.pixelFontSize,reason:error.message});return null;}
      }));
      if(this.disposed||epoch!==this.recordingEpoch)return false;
      for(const row of loaded.filter(Boolean)){
        this.recordingNames.set(recordingNameKey(row.source.text,row.source.pixelFontSize),{source:row.source,size:row.size});
        this.atlases.set(row.size.sizeKey,row.atlas);this.recordingAtlasKeys.add(row.size.sizeKey);
      }
      for(const row of fallbackRows)this.recordingFallbacks.set(recordingNameKey(row.text,row.fontSize),row.reason);
      this.nameDiagnostics.recordingBank={status:'ready',nativeLabels:this.recordingNames.size,fallbacks:fallbackRows,
        sourceSignature:bank.sourceSignature,binding,base:base.pathname,
        currentDeviceSelectionLabels:loaded.filter(row=>row?.source.sourceContext?.currentDeviceSelectionConditionsUsed).map(row=>row.source.text),
        scope:'exact roster names at generated source size; original device/full UI pixel parity not asserted'};
      return true;
    }catch(error){if(!this.disposed&&epoch===this.recordingEpoch)this.nameDiagnostics.recordingBank={status:'fallback',reason:error.message};return false;}
  }

  glyphCanvas(glyph, color, outlineColor, size = this.size) {
    const key = JSON.stringify([size.sizeKey, glyph.fontSha256??glyph.family, glyph.glyphIndex, glyph.colorMode, color, outlineColor]);
    if (this.cache.has(key)) return this.cache.get(key);
    const cell = size.atlas.encoding==='rgba-color-and-r-coverage'?nativeHealthSymbolGlyphCell(size,glyph,this.atlases.get(size.sizeKey))
      :nativeHealthGlyphCellMask(size, glyph, this.atlases.get(size.sizeKey));
    if(!cell.precomposited)nativeGlyphFilter(cell.rgba, cell.width, cell.height, cell.margins);
    const canvas = document.createElement('canvas'); canvas.width = cell.width; canvas.height = cell.height;
    const context = canvas.getContext('2d'), image = context.createImageData(cell.width, cell.height);
    image.data.set(cell.precomposited?cell.rgba:nativeGlyphComposite(cell.rgba, color, outlineColor)); context.putImageData(image, 0, 0);
    this.cache.set(key, canvas);
    // Names of 6-20 players in two team colours plus HP digits need several hundred cells; a
    // small cap evicted them every frame (re-rasterising each glyph per frame, ~25% of playback CPU).
    while (this.cache.size > 2048) this.cache.delete(this.cache.keys().next().value);
    this.diagnostics.cachedGlyphs = this.cache.size;
    return canvas;
  }

  draw(context, value, row, {fontSize, glyphStagePointSize, pixelSnapping, color = '#ffffff', outlineColor = '#000000'} = {}) {
    const fallback = reason => ({drawn: false, reason});
    if (this.disposed || this.diagnostics.status !== 'ready') return fallback(this.disposed ? 'disposed' : this.diagnostics.reason ?? this.diagnostics.status);
    if (fontSize !== 20 || glyphStagePointSize !== 1 || pixelSnapping !== true) return fallback('outside-HP20-Stage1-contract');
    if (!row?.field || row.field.id !== 25792 || row.field.size !== 20 || row.field.verticalAlign !== 0
        || row.field.multiline !== false || !this.rows.has(JSON.stringify(row))) return fallback('source-field-contract-differs');
    const sourceMatrix = row.matrices.reduce(multiplyScMatrix, [1, 0, 0, 1, 0, 0]);
    const plan = nativeHealthDigitDrawPlan(this.bank, value, {bounds: row.field.bounds, sourceMatrix,
      pixelSnapping, fontSize, glyphStagePointSize, lineBaseline: this.size.fontMetrics.ascent, align: row.field.align});
    if (!plan.available) return fallback(plan.reason);
    context.save();
    try {
      // Destinations contain bounds left/top, baseline and alignment already.
      // Apply this snapped matrix once; do not add the old center translation.
      context.transform(...plan.matrix);
      for (const cell of plan.cells) context.drawImage(this.glyphCanvas(cell.glyph, color, outlineColor), ...cell.source, ...cell.destination);
    } finally {context.restore();}
    return {drawn: true, glyphSeed: 'native-libg-bank', perGlyphAtlas: true, nativeRasterParity: true,
      fullNativeStringParity: false, horizontalKernelParity: true, baselineKernelParity: true,
      pixelFontSize: 20, sourceFontSize: fontSize, margins: [...this.size.filterMargins], sourceMatrix,
      referenceScale: 1, pixelSnapping, nativeOriginOffset: plan.nativeOrigin.offset,
      nativeDrawOrigin: plan.nativeOrigin.drawOrigin, lineBaseline: plan.lineBaseline, lineAdvance: plan.lineAdvance,
      glyphOrigins: plan.glyphs.map(glyph => glyph.originX), cellDestinations: plan.cells.map(cell => cell.destination),
      coordinateSpace: plan.coordinateSpace, sourceFieldId: row.field.id};
  }

  drawName(context, value, row, {fontSize, glyphStagePointSize, pixelSnapping, color, outlineColor = '#000000'} = {}) {
    const fallback = reason => ({drawn: false, reason});
    if (this.disposed || this.nameDiagnostics.status !== 'ready') return fallback(this.disposed ? 'disposed' : this.nameDiagnostics.reason ?? this.nameDiagnostics.status);
    if (!row?.field || ![25791, 25793, 25824].includes(row.field.id) || row.field.size !== fontSize
        || row.field.verticalAlign !== 0 || row.field.multiline !== false || !this.nameRows.has(JSON.stringify(row)))
      return fallback('source-name-field-contract-differs');
    if (String(value) === this.mixedName?.text&&fontSize===this.mixedName.pixelFontSize) return this.drawMixedName(context, row,
      {fontSize, glyphStagePointSize, pixelSnapping, color, outlineColor});
    const symbol=this.symbolNames.get(String(value));
    if(symbol&&fontSize===symbol.source.pixelFontSize)return this.drawMixedName(context,row,{fontSize,glyphStagePointSize,pixelSnapping,color,outlineColor,...symbol});
    if(!NATIVE_HEALTH_NAME_LABELS.includes(String(value))){
      const key=recordingNameKey(String(value),fontSize),recorded=this.recordingNames.get(key);
      if(recorded)return this.drawMixedName(context,row,{fontSize,glyphStagePointSize,pixelSnapping,color,outlineColor,...recorded});
      if(this.recordingFallbacks.has(key))return fallback('recording-name: '+this.recordingFallbacks.get(key));
    }
    const sourceMatrix = row.matrices.reduce(multiplyScMatrix, [1, 0, 0, 1, 0, 0]);
    const size = this.bank.sizes[nativeHealthGlyphSizeKey(fontSize)];
    const plan = nativeHealthNameDrawPlan(this.bank, value, {bounds: row.field.bounds, sourceMatrix, pixelSnapping,
      fontSize, glyphStagePointSize, lineBaseline: size?.fontMetrics.ascent, align: row.field.align});
    if (!plan.available) return fallback(plan.reason);
    context.save();
    try {
      context.transform(...plan.matrix);
      for (const cell of plan.cells) context.drawImage(this.glyphCanvas(cell.glyph, color, outlineColor, size), ...cell.source, ...cell.destination);
    } finally {context.restore();}
    return {drawn: true, glyphSeed: 'native-libg-bank', perGlyphAtlas: true, nativeRasterParity: true,
      fullNativeStringParity: false, fullNativeShaperExecuted: false, scope: plan.scope, direction: plan.direction,
      horizontalKernelParity: true, baselineKernelParity: true, pixelFontSize: fontSize, sourceFontSize: fontSize,
      margins: [...size.filterMargins], sourceMatrix, referenceScale: 1, pixelSnapping,
      nativeOriginOffset: plan.nativeOrigin.offset, nativeDrawOrigin: plan.nativeOrigin.drawOrigin,
      lineBaseline: plan.lineBaseline, lineAdvance: plan.lineAdvance, glyphOrigins: plan.glyphs.map(glyph => glyph.originX),
      cellDestinations: plan.cells.map(cell => cell.destination), coordinateSpace: plan.coordinateSpace, sourceFieldId: row.field.id};
  }

  drawMixedName(context, row, {fontSize, glyphStagePointSize, pixelSnapping, color, outlineColor,source=this.mixedName,size=this.mixedSize}) {
    if (![14,18].includes(fontSize) || fontSize!==source?.pixelFontSize || glyphStagePointSize !== 1 || pixelSnapping !== false)
      return {drawn: false, reason: 'outside-mixed-name-size-stage-contract'};
    const bounds = row.field.bounds;
    const matrix = row.matrices.reduce(multiplyScMatrix, [1, 0, 0, 1, 0, 0]);
    const origin = nativeHealthTextOrigin(matrix, bounds, {pixelSnapping: false});
    const shift = Math.ceil(Math.fround(Math.fround(bounds[2] - bounds[0] - source.lineAdvance) * .5));
    const cells = source.glyphs.map(glyph => {
      const x = Math.floor(Math.fround(glyph.shapedPosition[0] + shift));
      return {glyph, x, destination: [bounds[0] + x + glyph.bearing[0],
        bounds[1] + source.baseline + Math.trunc(glyph.shapedPosition[1]) + glyph.bearing[1], glyph.drawCrop[2], glyph.drawCrop[3]]};
    });
    context.save();
    try {
      context.transform(...origin.matrix);
      for (const cell of cells) context.drawImage(this.glyphCanvas(cell.glyph, color, outlineColor, size), ...cell.glyph.drawCrop, ...cell.destination);
    } finally {context.restore();}
    return {drawn: true, glyphSeed: source.recordingNameBank?'native-libg-recording-name-bank':'native-libg-mixed-font-bank', perGlyphAtlas: true, nativeRasterParity: true,
      fullNativeStringParity: false, fullNativeShaperExecuted: true, shapingInput: 'exact plain displayed label; native isolate wrapper not yet compared',
      fonts: source.fontFamilies??['Lilita One', 'Pusia Bold'], colorGlyphs:source.glyphs.filter(glyph=>glyph.colorMode==='premultiplied-rgba').length,
      fontSourceContext:source.sourceContext??{currentDeviceSystemFontUsed:false},
      recordingNameBank:source.recordingNameBank??null,
      glyphColorPolicy:'native color cells preserve their own RGBA; monochrome cells use the source fill/outline',
      pixelFontSize: fontSize, sourceFontSize: fontSize, margins: source.margins,
      sourceMatrix: matrix, referenceScale: 1, pixelSnapping: false, nativeOriginOffset: origin.offset,
      nativeDrawOrigin: origin.drawOrigin, lineBaseline: source.baseline, lineAdvance: source.lineAdvance,
      glyphOrigins: cells.map(cell => cell.x), cellDestinations: cells.map(cell => cell.destination), sourceFieldId: row.field.id};
  }

  dispose() {
    this.disposed = true; this.cache.clear(); this.rows.clear(); this.nameRows.clear(); this.atlases.clear(); this.bank = null; this.atlas = null;
    this.mixedName = null; this.mixedSize = null; this.symbolNames.clear();
    this.recordingEpoch++;this.recordingNames.clear();this.recordingFallbacks.clear();this.recordingAtlasKeys.clear();
    this.diagnostics.status = 'disposed'; this.diagnostics.cachedGlyphs = 0;
    this.nameDiagnostics.status = 'disposed';
  }
}
