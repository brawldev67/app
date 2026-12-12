// Pure current-70.757 AreaEffect kernels. No I/O, renderer, clock or RNG.
// Evidence: private/battle-fx-20261116/native/area-visual-native.json and
// selection-native.json. Only the manifest's verified Ball normal branch.
const f = Math.fround;

export function nativeAreaRootFrame(progress, frameCount) {
  if (!Number.isInteger(progress) || progress < 0 || progress > 1023 ||
      !Number.isInteger(frameCount) || frameCount < 1 || frameCount >= 32768)
    throw Error('Explicit decoded AreaEffect progress and source frame count required');
  return Math.min(frameCount - 1, Math.trunc(Math.imul(progress, frameCount) / 1000));
}

export function nativeAreaAlphaByte(baseField48) {
  if (!Number.isInteger(baseField48) || baseField48 < 0 || baseField48 > 15)
    throw Error('Explicit AreaEffect base.field_48 required');
  return Math.min(255, baseField48 * 51);
}

// 88850c uses the longest duration of the root and its direct clip children.
// 642b70 seeks the child from float32 time; an unrestricted clip wraps at its end.
export function nativeCaptureGaugeFrame(percent,timeline){
  if(!Number.isInteger(percent)||percent<0||percent>127||timeline?.frames!==100||timeline.fps!==60||
      timeline.rootFrames!==1||timeline.rootFps!==60||timeline.path!=='#0')
    throw Error('Verified capture gauge timeline and wire percentage required');
  const frameTime=f(1/timeline.fps),duration=f(timeline.frames*frameTime);
  const time=f(f(duration*f(.01))*percent);
  return Math.trunc(f(time/frameTime))%timeline.frames;
}

// A type 1 MovieClip plays its authored range once. The game initializes it at
// zero when the client view is created, independently of the area's wire progress.
// These 60 fps roots have one SC update per frame at the viewer's 60 Hz reference.
export function nativeAreaOnceRootFrame(ageSeconds, clock) {
  if (!Number.isFinite(ageSeconds) || ageSeconds < 0 || clock?.fps !== 60 ||
      !Number.isInteger(clock.frames) || clock.frames < 1) throw Error('Invalid area single-play clock');
  const phase = ageSeconds * clock.fps, nearest = Math.round(phase);
  // A float32 time may sit on the lower side of an exact 60 Hz update (e.g. 63/60).
  const frame = ageSeconds === f(nearest / clock.fps) ? nearest : Math.floor(phase);
  return Math.min(clock.frames - 1, frame);
}

export function nativeAreaRotationMatrix(degrees, scale) {
  const radians = f(f(degrees) * f(Math.PI / 180));
  const sine = f(f(Math.sin(radians)) * scale), cosine = f(f(Math.cos(radians)) * scale);
  return [cosine, sine, -sine, cosine, 0, 0];
}

export function nativeAreaDirectVisual(object, resource, manifest, referenceDegrees, ageSeconds = 0) {
  const native = resource?.nativeLocalCandidate;
  const gauge=native?.playbackType===4&&resource?.sourceName==='KingOfHillAreaGauge'&&
    (resource.visualResourceId??resource.resourceId)===17000302?native.captureGaugeTimeline:null;
  const singlePlay = native?.singlePlayWireRotation === true && native.playbackType === 1 && native.rotationType === 3;
  if (resource?.kind !== 'areaEffect' || !native?.directClipStateVerified ||
      !native.normalScaleBranchVerified || !native.wireScaleOverridesAbsentVerified ||
      (native.playbackType !== 0 && !gauge && !singlePlay) || (native.rotationType !== 0 && !singlePlay &&
      !(native.rotationType===2 && native.playbackType===0 && Number.isInteger(referenceDegrees) && referenceDegrees>=0 && referenceDegrees<360)) ||
      native.spectatorViewingType140 !== 1 || manifest?.recordingBinding?.teamPolicy !== 'native-non-br')
    throw Error('AreaEffect direct clip is outside the audited normal branch');
  if (!Number.isInteger(object?.teamIndex) || !Number.isInteger(manifest.recordingBinding.viewTeam))
    throw Error('Explicit object and spectator team required');
  const blue = object.teamIndex === manifest.recordingBinding.viewTeam;
  const spriteKey = resource.variants[blue ? 'blue' : 'red'];
  const source = manifest.exports[spriteKey];
  if (!source?.sourceGeometryAndTimelineVerified) throw Error('Missing original AreaEffect SC export');
  const wire = object.fxState?.wire;
  // Both values are preserved by compactFxState in build-battle-timeline.mjs.
  // Missing state is not filled with an assumed alpha, progress or radius.
  if (wire?.field_bc !== 0 || wire?.field_c0 !== 0)
    throw Error('AreaEffect scale override differs from the verified recording');
  if(gauge&&(source.frames!==gauge.rootFrames||source.fps!==gauge.rootFps||object.fxState.areaSizeBonusPercent!==0))
    throw Error('Capture gauge source or scale differs');
  const childFrame=gauge?nativeCaptureGaugeFrame(wire.field_b4,gauge):null;
  // f995fc..f9961c stores zero when tag 4a is false and the 9-bit tag 4b otherwise.
  if (singlePlay && (typeof wire.hasField_c4 !== 'boolean' || wire.hasField_c4 &&
      (!Number.isInteger(wire.field_c4) || wire.field_c4 < 0 || wire.field_c4 > 511)))
    throw Error('Area angle presence and source value are required');
  const wireAngle = singlePlay ? (wire.hasField_c4 ? wire.field_c4 : 0) : null;
  const clock = singlePlay ? {frames:source.frames, fps:source.fps} : null;
  const rootFrame = singlePlay ? nativeAreaOnceRootFrame(ageSeconds, clock)
    : gauge ? 0 : nativeAreaRootFrame(wire.field_b0, source.frames);
  const alphaByte = nativeAreaAlphaByte(object.fxState?.base?.field_48);
  const scale = f(f(native.sourceScalePercent) * f(.01));
  // 8875d0..887660 selects rand() % 360 at creation for RotationType 2.
  // The original viewer-local draw is absent from the stream.
  const matrix = singlePlay ? nativeAreaRotationMatrix(wireAngle, scale)
    : native.rotationType === 2 ? nativeAreaRotationMatrix(referenceDegrees, scale) : [scale,0,0,scale,0,0];
  return {
    objectId: object.objectId, resourceId: resource.resourceId, spriteKey, blue,
    nativeRootFrame: rootFrame, nativeAlphaByte: alphaByte,
    localMatrix: matrix, nativeLayer: native.layer,
    ...(singlePlay ? {singlePlayClock:clock, nativeWireAngle:wireAngle} : {}),
    nativeGroundBasis: true,
    ...(gauge?{nativeChildFrames:{[gauge.path]:childFrame},capturePercent:wire.field_b4}:{}),
    provenance: {
      nativeVersion: '70.757', directRootFrameAndAlphaVerified: true,
      localScaleVerified: true, nativePlacementVerified: false,
      ...(native.rotationType===2?{rotationBasis:'viewer-local random angle at creation',referenceDegrees}:{}),
      originalChildClockRecovered: Boolean(gauge),
      positionSource: 'decoded object.position',
      placement: 'caller must declare a ground/billboard reference or a separately audited native composition',
      alphaSource: 'object.fxState.base.field_48',
      rootFrameSource: singlePlay?'native single-play from client view creation':gauge?'one-frame capture gauge root':'object.fxState.wire.field_b0',
      ...(singlePlay?{rotationBasis:'9-bit area angle and current camera (c44cd4)'}:{}),
      ...(gauge?{childFrameSource:'7-bit object.fxState.wire.field_b4; native PlaybackType 4 recursive seek'}:{}),
    },
  };
}
