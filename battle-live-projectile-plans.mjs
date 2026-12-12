import {remappedProjectileHeading} from './battle-remapped-projectile-heading.mjs';
import {hasSourceEmptyProjectileBody,projectileSpawnAreaWithoutBody,selectNativeProjectileSprite} from './battle-fx-selection.mjs';
import {groupedProjectileFrame,nativeProjectileVisibility} from './battle-fx-timeline.mjs';
import {nativeProjectileSizePercent,nativeProjectileLocalMatrix,nativeNormalProjectileAngle} from './battle-fx-transform.mjs';
import {referenceEffectSeed} from './battle-compiled-timeline.mjs';
import {groundShadowPlan,projectileGroundGlowPlan} from './battle-ground-shadows.mjs';
import {projectileModelAngle} from './battle-projectile-snapshot-angle.mjs';
import {menderBeamPlan} from './battle-mender-beam.mjs';
import {liveProjectileResource} from './battle-fx-library.mjs';
const f = Math.fround;
const sourceBinding=resource=>({id:resource.resourceId,classId:1,
  sourceTable:resource.sourceTable??'csv_logic/projectiles_skin.csv',skin:resource.skinSourceFields,
  modelOnly:resource.nativeMetadata?.branches?.modelOnlyProjectile===true,
  directProjectileClip:resource.nativeMetadata?.branches?.directProjectileClip===true});

export class LiveProjectilePlans {
  constructor(manifest) {
    this.manifest = manifest;this.history = new Map(); this.headingSamples = new Map();
    this.resources = {};
    for(const row of Object.values(manifest.resources))if(row.kind==='projectile')this.bind(row);
    this.diagnostics = {observations: 0, supported: 0, unsupported: {}, originalPhaseRecovered: false,
      phase: 'source clip clock from first observed packet', zFrames: 'adjacent received-position delta reference'};
  }
  bind(resource){
    this.resources[resource.resourceId]=sourceBinding(resource);
  }
  append(frame, nextFrame) {
    const present = new Set(), visuals = [], shadows = [], fallbacks = [], keys = new Set(), context = frame.projectileOwnerContext ?? frame.projectileContext;
    for (const object of frame.objects ?? []) {
      if (object.kind !== 'projectile') continue;
      present.add(object.objectId);this.diagnostics.observations++;
      const resource = liveProjectileResource(this.manifest,frame,object), local = resource?.nativeLocal;
      const state = {...object.fxState?.decoded, ...object.fxState?.wire};
      const unsupported = reason => {this.diagnostics.unsupported[reason] = (this.diagnostics.unsupported[reason] ?? 0) + 1;
        fallbacks.push({objectId: object.objectId, reason});};
      if (!local || !resource.nativeLocalTransformVerified || local.isBeam) {unsupported('exact-native-resource-unavailable');continue;}
      // Following areas and area-only shots draw their area from its own object.
      if (resource.nativeMetadata?.branches?.followedAreaLogic || projectileSpawnAreaWithoutBody(resource) || hasSourceEmptyProjectileBody(resource)) continue;
      const sources=frame.projectileAppearance?{[object.resourceId]:sourceBinding(resource)}:this.resources;
      const selected = selectNativeProjectileSprite(object, sources,
        {...context, playerTeamOverride: context?.playerTeamOverrides?.[object.playerIndex]});
      if (!selected.supported || (!selected.modelOnly && !this.manifest.exports[selected.spriteKey])) {unsupported(selected.reason ?? 'source-export-unavailable');continue;}
      if (![state.field_1f8,state.field_1e8,object.fxState?.sizeTraitPercent].every(Number.isInteger)
        || state.field_1e8 < 0 || state.field_1e8 > 5 || ![true,false].includes(state.hasFields_220)) {unsupported('native-wire-state-unavailable');continue;}
      const wireStart = state.hasFields_220 ? state.field_220 : 0, wireEnd = state.hasFields_220 ? state.field_224 : 0;
      const sampledHeading=local.rendering!==3 && !Number.isInteger(state.field_214)
        ? remappedProjectileHeading(this.headingSamples,resource,object,state,frame,nextFrame) : null;
      const heading=state.field_214??sampledHeading;
      if (![wireStart,wireEnd].every(Number.isInteger) || local.rendering !== 3 && !Number.isInteger(heading)) {unsupported('native-scale-or-angle-unavailable');continue;}
      const prior = this.history.get(object.objectId), previous = prior?.resourceId === object.resourceId && frame.complete !== false ? prior : null;
      const delta = previous ? Math.max(0,frame.timeMs-previous.timeMs)/1000 : 0, age = f((previous?.age ?? 0)+f(delta));
      const visibility = nativeProjectileVisibility({wireLifeState:state.field_1e8,hideFaster:local.hideFaster,isBeam:local.isBeam,
        hideTimeMs:local.hideTimeMs,ageSeconds:age,deathTimerSeconds:previous?.timer??0,deltaSeconds:delta});
      const size = nativeProjectileSizePercent({logicScaleStart:local.logicScaleStart,logicScaleEnd:local.logicScaleEnd,
        progress:state.field_1f8,wireStart,wireEnd,traitPercent:object.fxState.sizeTraitPercent});
      const angle = local.rendering === 3 ? 0 : nativeNormalProjectileAngle(heading,this.manifest.normalViewAngles);
      const transform = nativeProjectileLocalMatrix({skinScalePercent:local.scalePercent,modifiedSizePercent:size,
        rendering:local.rendering,nativeViewAngleDegrees:angle});
      const spec = this.manifest.exports[selected.spriteKey];let forced, referenceRootFrame, rootFrameBasis, model, randomPlayback,groupSeed;
      const worldModel = selected.scw && resource.nativeMetadata?.branches?.worldProjectileModel;
      const angleBinding=worldModel&&resource.nativeMetadata?.branches?.snapshotModelAngle;
      const modelAngle=angleBinding?projectileModelAngle(angleBinding,object,frame,previous):null;
      let planar = 0, dz = 0;
      if ((worldModel || local.rendering === 2) && previous?.position && object.position) {
        const a = previous.position, b = object.position;
        planar = Math.hypot(b.x-a.x,b.y-a.y); dz = b.z-a.z;
      }
      if (spec) {
        if (local.animateByDistance) {
          forced = Math.max(0,Math.min(spec.frames-1,Math.trunc(f(f(state.field_1f8)*f(.001))*spec.frames)));rootFrameBasis='native-distance-progress';
        } else if (local.rendering === 1) {
          forced = Math.max(0,Math.min(spec.frames-1,Math.trunc(angle*spec.frames/360)));rootFrameBasis='native-view-angle';
        }
        else if (local.rendering === 2) {
          const continuous = previous?.generation===frame.generation && previous.spriteKey===selected.spriteKey
            && previous.tick===frame.tick-1 && previous.complete && frame.complete!==false;
          referenceRootFrame = continuous ? previous.referenceRootFrame : undefined;
          // 863260 selects a stopped root only for random mode 2. The original RNG
          // and view velocity are client-local; keep an observed lifetime's choice.
          if (referenceRootFrame===undefined && local.randomStartFrameMode===2) {
            referenceRootFrame=referenceEffectSeed(`projectile:${frame.generation}:${object.objectId}:${frame.tick}`,0,0)%spec.frames;
          }
          if (continuous && state.field_1e8===0 && planar*planar>3 && Number.isFinite(dz)) {
            // 863f3c..863fc8 calls atan2f(-planar,-vz) and truncates degrees before scaling.
            const radians=f(Math.atan2(-Math.max(.01,planar),-dz));
            const degrees=Math.trunc(f(radians*57.2957763671875+180));
            referenceRootFrame=Math.max(0,Math.min(spec.frames-1,Math.trunc(degrees*spec.frames/180)));
          }
          rootFrameBasis='adjacent-position-z-frame';
        } else if (resource.nativeMetadata?.branches?.wireChargeRootFrame) {
          // 8641d4..86421c: Mosquito samples its root from projectile+20c.
          if (!Number.isInteger(state.field_20c)) {unsupported('native-charge-root-frame-unavailable');continue;}
          forced = Math.max(0,Math.min(spec.frames-1,Math.trunc(Math.imul(state.field_20c,spec.frames)/100)));
          rootFrameBasis = 'native-wire-charge';
        } else if (resource.nativeMetadata?.branches?.randomStoppedRootFrame ||
          local.randomStartFrameMode===2 && !local.specialVisualState && [0,3,4].includes(local.rendering)) {
          // 863260..863278 chooses one authored root and stops it. The client RNG
          // is local, so use one repeatable reference selection per observed lifetime.
          // The constructor's gotoAndStop (8631f0..863218) does not depend on Rendering; only Use360Frames (1)
          // and UseZFrames (2) pick their root again each update (handled above). The metadata flag covered just
          // Rendering 0 with a classified branch, so Emz's Acid Spray gadget (DoNotRotateClip) and Larry's thrown
          // projectile played their rotation frames at 60 fps and spun (user 2026-12-03).
          referenceRootFrame = previous?.spriteKey===selected.spriteKey ? previous.referenceRootFrame : undefined;
          referenceRootFrame ??= referenceEffectSeed(`projectile:${frame.generation}:${object.objectId}:${frame.tick}`,0,0)%spec.frames;
          rootFrameBasis = 'reference-random-stopped-frame';
        }
        if (local.specialVisualState && spec.frames===1 && resource.nativeMetadata?.branches?.singleFrameTeamOverlay) {
          forced=0;
          rootFrameBasis='single-authored-root';
        } else if (local.specialVisualState) {
          const mode=local.randomStartFrameMode;
          // 0xf67160 reads tag 1dd only when the wire skin has SpecialVisualState.
          // A default-skin visual for such a skin keeps the constructor/reset value of projectile+200: zero.
          const initialState=state.field_200===undefined&&Number.isInteger(resource.visualResourceId)
            &&resource.visualResourceId!==object.resourceId;
          const visualState=initialState?0:state.field_200;
          const flatGroup=Number.isInteger(spec.frames)&&spec.frames>=4&&spec.frames<=32767&&
            !local.animateByDistance&&[0,4].includes(local.rendering);
          if (!Number.isInteger(visualState) || visualState<0 || visualState>3 || mode>4 || mode>=3&&!flatGroup) {
            unsupported('native-special-projectile-frame-unavailable');continue;
          }
          if(mode>=3){
            const same=previous?.spriteKey===selected.spriteKey&&previous.tick===frame.tick-1&&previous.complete;
            groupSeed=(same?previous.groupSeed:null)??referenceEffectSeed(`projectile:${frame.generation}:${object.objectId}:${frame.tick}`,0,0);
            forced=groupedProjectileFrame(mode,spec.frames,visualState,groupSeed,same?previous.forced:0);
            rootFrameBasis='wire-state-and-reference-variant';
          }else{
            forced=[1,2].includes(visualState)?visualState:0;
            rootFrameBasis=initialState?'native-projectile-initial-state':'native-special-visual-state';
          }
          if(forced>=spec.frames){unsupported('native-special-projectile-frame-outside-clip');continue;}
        }
        if ((local.rendering===0||local.rendering===4)&&local.randomStartFrameMode===1&&forced===undefined&&referenceRootFrame===undefined) {
          // 8631b0..8631d0 calls gotoAndPlay(random % rootFrames, -1, false).
          // The client RNG is not transmitted. Choose once per continuous, source-bound lifetime.
          randomPlayback=previous?.spriteKey===selected.spriteKey&&previous.tick===frame.tick-1&&previous.complete
            ?previous.randomPlayback:null;
          randomPlayback??={frame:referenceEffectSeed(`projectile:${frame.generation}:${object.objectId}:${frame.tick}`,0,0)%spec.frames,
            timeMs:frame.timeMs};
          rootFrameBasis='reference-random-start-playing';
        }
      }
      if (worldModel && (!angleBinding || modelAngle)) {
        // 864fc8..865104 updates the SCW independently of the 2D clip's rendering enum.
        model={source:selected.scw,scale:f(Math.imul(local.scalePercent,size)*f(.03)),yaw:90-(modelAngle?.displayDegrees??heading),
          ...(modelAngle?{snapshotAngle:modelAngle}:{}),
          pitch:f(f(Math.atan2(-Math.max(.01,planar),-dz))*f(180/Math.PI)+90)};
      }
      const beam=resource.nativeMetadata?.branches?.menderTargetedBeam
        ?menderBeamPlan(resource,object,frame,context,visibility.hidden,previous):null;
      this.history.set(object.objectId,{resourceId:object.resourceId,timeMs:frame.timeMs,age,timer:visibility.deathTimerSeconds,
        position:object.position,spriteKey:selected.spriteKey,referenceRootFrame,...(modelAngle?{modelAngle}:{}),
        ...(beam?{beam}:{}),
        ...(randomPlayback?{randomPlayback}:{}),...(groupSeed!==undefined?{groupSeed,forced}:{}),
        generation:frame.generation,tick:frame.tick,complete:frame.complete!==false});
      visuals.push({objectId:object.objectId,resourceId:object.resourceId,spriteKey:selected.spriteKey,blue:selected.blue,
        ...(beam?.key?{menderBeam:{...beam,source:resource.nativeMetadata.branches.menderTargetedBeam}}:{}),
        ...(sampledHeading!==null?{sampledHeading}:{}),
        ...(selected.modelOnly?{modelOnly:true}:{}),
        ...(model?{projectileModel:model}:selected.scw?{unrenderedScw:selected.scw}:{}),
        localMatrix:transform.matrix,localScale:transform.scale,rendering:local.rendering,normalViewAngle:angle,nativeLayer:local.layer,nativeLifeState:state.field_1e8,
        hideFaster:local.hideFaster,hideTimeMs:local.hideTimeMs,isBeam:local.isBeam,referenceAgeSeconds:age,
        referenceDeathTimerSeconds:visibility.deathTimerSeconds,randomStartFrameMode:local.randomStartFrameMode,
        ...(randomPlayback?{referenceStartFrame:randomPlayback.frame,referencePlaybackAgeSeconds:f((frame.timeMs-randomPlayback.timeMs)/1000)}:{}),
        ...(forced === undefined ? {} : {nativeForcedRootFrame:forced}),...(referenceRootFrame===undefined?{}:{referenceRootFrame}),
        ...(rootFrameBasis?{rootFrameBasis}:{})});
      if (selected.spriteKey) keys.add(selected.spriteKey);
      this.diagnostics.supported++;
      const {FileName:shadowFile,ShadowExportName:shadowExport}=resource.skinSourceFields??{};
      if (shadowFile && shadowExport) {
        const shadowKey=`${shadowFile}#${shadowExport}`;
        shadows.push(groundShadowPlan(object.objectId,object.resourceId,shadowKey,{body:visuals.at(-1),heightScaled:true}));keys.add(shadowKey);
      } else if (resource.nativeMetadata?.branches?.projectileGroundGlow) {
        // 862ea0..862fcc only enters the glow branch when the shadow name is empty.
        const glow=resource.nativeMetadata.branches.projectileGroundGlow;
        const key=selected.blue?glow.blue:glow.red;
        if(key){shadows.push(projectileGroundGlowPlan(visuals.at(-1),key,glow.layer));keys.add(key);}
      }
    }
    if (frame.complete !== false) for (const id of this.history.keys()) if (!present.has(id)) this.history.delete(id);
    if (frame.complete !== false) for (const id of this.headingSamples.keys()) if (!present.has(id)) this.headingSamples.delete(id);
    frame.projectileVisuals = visuals;frame.projectileShadows = shadows;frame.projectileFallbacks = fallbacks;
    return keys;
  }
}

