// Live items: wire objects of kind "item" (Squeak's sticky bombs, Tick, Bo and Otis
// mines, Gray's portal, ...). Each item draws its items_skin SC export with the
// projectile SC billboard (own team ExportName, other team ExportNameEnemy) and
// starts its LoopingEffect once from a first-observation or received-visibility reference.
//
// The item constructor selects the initial clip frame. Type-specific actor updates
// can later override that clock. Type 32 uses the received initial contact flag.
import {battlePacketLayer} from './battle-world-pass-order.mjs';
import {BattleProjectiles} from './battle-projectiles.mjs';
import {BattleCompiledEffects} from './battle-compiled-effects.mjs';
import {buildCompiledAreaReference} from './battle-compiled-simulation.mjs';
import {referenceEffectSeed} from './battle-compiled-timeline.mjs';
import {versionFxLibrary, LiveFxLibraryBinding} from './battle-fx-library.mjs';
import {withFxLibrary, prepareLiveFxKeys, liveWithin} from './battle-fx-library-bank.mjs';
import ITEM_SKINS from './battle-item-skins.mjs';
import {isGaleWindWall,isGaleWindWallLoop,galeWindWallStart} from './battle-gale-windwall.mjs';
import {isInitialModelItemLoop,isInitialArcadeAmmoLoop,isInitialArcadeAmmoItem,initialArcadeAmmoLoopStart,initialArcadeAmmoBodyAlphaByte,bulletstormShellAlphaByte,bulletstormShellLoopContext,bulletstormShellLoopStart,isBulletstormShellLoop,initialItemLoopHasModel} from './battle-initial-item-poses.mjs';
import {pointItemBodyAlphaByte,pointItemLoopContext,pointItemLoopSource,initialPointLoopStart,isInitialPointItemLoop,pointItemGroundGlowPlan} from './battle-point-item-opacity.mjs';
import {stickyActivation} from './battle-squeak-item.mjs';
import {isDefaultGrayPortal, updateGrayPortal, releaseGrayPortal} from './battle-gray-portal.mjs';
import {groundShadowPlan} from './battle-ground-shadows.mjs';
import {appendBodylessItemGroundGlows} from './battle-bodyless-item-glows.mjs';
import {appendModelItemGroundGlows,initialGroundModelSource,modelItemSourceBinding,modelItemLoopContext,initialGroundModelLoopStart,isInitialGroundModelLoop} from './battle-model-item-glows.mjs';
import {appendScItemGroundGlows} from './battle-sc-item-glows.mjs';
import {appendInitialScItemAlphas} from './battle-sc-item-alpha.mjs';
import {appendConductorSignFx,isConductorSignWarning} from './battle-conductor-sign-fx.mjs';
import {mineItemSource,mineWireTimer,mineActiveEffectDue,advanceMineView,MINE_ACTIVE_EFFECTS} from './battle-mine-item.mjs';
import {LiveSprayFx,isSprayItem} from './battle-live-spray-fx.mjs';
import {LiveWallFx} from './battle-live-wall-fx.mjs';
import {LivePetrolFx} from './battle-live-petrol-fx.mjs';

const IDENTITY = [1, 0, 0, 1, 0, 0];
const BASIS = {
  table: 'csv_logic/items_skin.csv via tools/build-live-item-skins.py',
  defaultAppearance: 'skin rows drawn with the row whose Name equals their LogicItem (viewer rule, like default hero skins)',
  team: 'player team override, else item team, against the view team (projectile rule)',
  clip: '865ce8 resets the item clip. 865d14..865d6c selects random start (1) or random still (2). The reference uses first observation time and a repeatable random choice. Type-specific overrides require their own state.',
  transform: 'billboard at the item position, scale 100% (items_skin has no Scale column)',
  loopingEffect: 'first-observation reference, or an observed visibility gate for Gale/initial ArcadeAmmo; verified loops stop spawning on removal and retain particle tails (exact native start history and restart while alive unresolved)',
  stickyBomb: 'Type 32 starts LoopingEffect once at creation, removes its handle on release, and starts ActivateEffect if wire flag_d0 is set at creation.',
  portal: 'Gray type-49 portals use received item+b4 and the view +1f4 latch. The ordinary portal uses owner SkinConf; the overcharged portal uses explicit items_skin clips/effects.',
  placeholders: 'No placeholder box for Spray (cosmetic) or BoxOf* (items_skin has only a ground glow, no body).',
  shadow: 'ShadowExportName from the row FileName, at the item position on the ground (865ac4, 868788)',
  spawnEffect: '8689b4..868b14 plays SpawnEffect once, the first tick a visible item (+48 >= 1) has moved since the previous tick (868f44 stores the position every update). A missing +48 is treated as visible (provisional). Mode 12 (8687e4 fade path) and 3D-model items are not handled.',
  notDrawn: 'SpawnEffect of mode 12 and 3D-model items, other item ActivateEffect branches, GroundGlowExportName except exact initial Point, four bodyless BoxOf*, and five SC body source displays',
};

// 8689b4..868a1c: outside mode 12 the view plays SpawnEffect (868b00) once when the
// received position differs from the one stored on the previous update.
function spawnEffectContext(scene) {
  return scene?.assetVersion === '70.820.1' && Number.isInteger(scene.gameMode) && scene.gameMode !== 12;
}
// 8689b4 requires the visibility counter (fdadc8, +48) to be at least 1.
function spawnVisible(object) {
  const base = object.fxState?.base;
  if (base == null || !Object.hasOwn(base, 'field_48')) return true; // not received: provisional
  return Number.isInteger(base.field_48) && base.field_48 >= 1;
}
function itemMoved(last, position) {
  return Boolean(last && position) && ['x', 'y', 'z'].some(key => last[key] !== position[key]);
}

// Exact initial ArcadeAmmo source, including its independently one-shot land sound.
// A rejected particle generator must not suppress that known Sound.
function initialBuddySource(scene, event, selection, profile) {
  const skin = selection.skin, effect = profile.effects[event.effectName], sound = effect?.components?.[1];
  const reference = sound?.SoundEvent;
  return scene.assetVersion === '70.820.1' && scene.generation != null
    && event.eventKind === 'item-loop' && isInitialArcadeAmmoItem(event.resourceId, skin)
    && Number.isInteger(event.objectId) && Number.isInteger(event.firstTick) && Number.isFinite(event.startTimeMs)
    && ['arcade_def_buddy_sp_loop', 'arcade_def_buddy_sp_loop_red'].includes(event.effectName)
    && effect?.Loop === true && sound?.__class === 'Sound' && sound.IsStudioSound === true && sound.Delay === 0
    && reference?.Bank === 'fmodstudio/mobile/brawler_8bit.bank'
    && reference.SoundEvent?.name?.replace(/^\{|\}$/g, '').toLowerCase() === '88df3d7a-7da7-491b-ba73-f9b7d1fd10af'
    && Array.isArray(reference.Params) && reference.Params.length === 0;
}

/** A start clip plays once from the first observation, then the ready clip loops. */
function itemClipPhase(plan, extraSeconds, bank) {
  if (plan.portalReadyClip) {
    const spec = bank.shared?.manifest.exports[plan.spriteKey];
    if (!Number.isInteger(spec?.frames) || !(spec.fps > 0)) return plan;
    // 86b4d4..86b4e8 starts [0, frameCount-1] with looping disabled.
    return {...plan, nativeForcedRootFrame:Math.min(spec.frames-1, Math.max(0, Math.floor((plan.referenceAgeSeconds+extraSeconds)*spec.fps)))};
  }
  if (!plan.nextSpriteKey) return plan;
  const spec = bank.shared?.manifest.exports[plan.spriteKey];
  if (!Number.isInteger(spec?.frames) || !(spec.fps > 0)) return plan;
  const duration = Math.fround(spec.frames / spec.fps);
  if (Math.fround(plan.referenceAgeSeconds + extraSeconds) < duration) return plan;
  return {...plan, spriteKey: plan.nextSpriteKey, referenceAgeSeconds: Math.fround(plan.referenceAgeSeconds - duration),
    rootFrameBasis: 'reference-ready-clip-after-start-clip'};
}

// The projectile billboard reads frame.projectileVisuals; items use their own list.
class ItemSprites extends BattleProjectiles {
  setFrame(frame, context) {
    // Same presentation offset the billboard adds to each plan's age.
    const extra = Math.max(0, (frame?.presentationTimeMs ?? frame?.timeMs ?? 0) - (frame?.timeMs ?? 0)) / 1000;
    const visuals = (frame?.itemVisuals ?? []).map(plan => {
      const phased = itemClipPhase(plan, extra, this.bank), pulse = plan.mineFlash;
      if (!pulse) return phased;
      // The view keeps pulsing between received ticks with the countdown it last received.
      const state = advanceMineView(pulse, pulse, pulse.a4, pulse.timeMs + extra * 1000);
      return {...phased, nativeMineColour: {mul: state.mul, red: state.red}};
    });
    super.setFrame(frame && {...frame, projectileVisuals: visuals, projectileShadows: frame.itemShadows ?? []}, context);
  }
}

export class LiveItemPlans {
  constructor(scene, table, profile, manifest, {capacity = 24000, modelOwned = () => false} = {}) {
    Object.assign(this, {scene, table, profile, manifest, capacity, modelOwned});
    this.history = new Map(); this.loops = new Map(); this.running = new Map(); this.shadowStarts = new Map();
    this.frameTimes = new Map(); this.received = []; this.instances = []; this.audioEvents = [];
    // A default-appearance match draws every hero in its default skin, so a skin's
    // item (Sticky002Bomb) uses the default row of the same LogicItem (StickyBomb).
    this.defaultRows = new Map();
    if (scene?.defaultAppearance === true)
      for (const row of Object.values(table?.items ?? {})) if (row.logic && row.name === row.logic) this.defaultRows.set(row.logic, row);
    this.diagnostics = {observations: 0, sprites: 0, loopEvents: 0, activateEvents: 0, defaultAppearanceRemaps: 0, unsupported: {}, basis: BASIS};
    // Spray deploy/shine particles and Spray_Activate (battle-live-spray-fx.mjs); the body is BattleLiveSprays.
    this.sprays = new LiveSprayFx(this); this.diagnostics.sprays = this.sprays.diagnostics;
    // Damian's arena walls: SpawnEffect and Effects on speaker state changes (battle-live-wall-fx.mjs).
    this.walls = new LiveWallFx(this); this.diagnostics.walls = this.walls.diagnostics;
    // Amber's oil puddle: frame.petrolTiles replayed every 0.3 s (battle-live-petrol-fx.mjs).
    this.petrol = new LivePetrolFx(this); this.diagnostics.petrol = this.petrol.diagnostics;
  }
  get sourceEvents() { return [...this.instances.map(instance => instance.event), ...this.audioEvents]; }
  get sprayCues() { return this.sprays.cues; }
  closeAudioEvent(first, frame) {
    if (!first?.audioEvent || first.audioEvent.removalTimeMs !== null) return;
    first.audioEvent.removalTimeMs = frame.timeMs;
    first.audioEvent.parentRelease = {visibleAfterRelease: false};
  }
  skip(reason) {
    this.diagnostics.unsupported[reason] = (this.diagnostics.unsupported[reason] ?? 0) + 1;
    // Which resource each reason came from (audits): the item the per-frame loop is on, if any.
    const resourceId = this.currentResourceId;
    if (resourceId != null) {
      const byResource = (this.diagnostics.unsupportedByResource ??= {})[reason] ??= {};
      byResource[resourceId] = (byResource[resourceId] ?? 0) + 1;
    }
  }
  skinRow(resourceId) {
    const row = this.table?.items[resourceId];
    const base = row?.logic !== row?.name ? this.defaultRows.get(row?.logic) : null;
    return base ?? row;
  }
  /** The SC shadow of an item, also for items whose body is a 3D model or has no SC export. */
  shadowKey(resourceId) {
    const skin = this.skinRow(resourceId);
    return skin?.shadow && skin.file ? `${skin.file}#${skin.shadow}` : this.table?.shadowOnly?.[resourceId] ?? null;
  }
  /** The items_skin row and team side of an item, or a reason it cannot be drawn. */
  select(object, context, ownerContext) {
    const skin = this.skinRow(object.resourceId);
    if (!skin) return {reason: 'item-without-sc-visual'};
    if (skin !== this.table.items[object.resourceId]) this.diagnostics.defaultAppearanceRemaps++;
    if (skin.scw && !initialItemLoopHasModel(object.resourceId)) return {reason: 'item-scw-model-not-connected'};
    const groundModel=initialGroundModelSource(object.resourceId);
    if(groundModel&&!modelItemSourceBinding(groundModel,skin))return {reason:'initial-ground-model-source-conflict'};
    if (isDefaultGrayPortal(this.scene, object, skin) && Number.isInteger(ownerContext?.playerTeamOverrides?.[object.playerIndex]))
      context = ownerContext;
    if (context?.teamPolicy !== 'native-non-br' || !Number.isInteger(context.viewTeam) || !Number.isInteger(object.teamIndex))
      return {reason: 'item-team-context-unavailable'};
    const override = context.playerTeamOverrides?.[object.playerIndex];
    // A released item reports team -1 on its last tick (Gray's portals); keep the side it was drawn with.
    const kept = object.teamIndex === -1 ? this.history.get(object.objectId)?.team : undefined;
    const team = Number.isInteger(override) && override !== -1 ? override : kept ?? object.teamIndex;
    const blue = team === context.viewTeam;
    const exportName = blue ? skin.export : skin.exportEnemy || skin.export;
    const readyName = blue ? skin.readyExport : skin.readyExportEnemy || skin.readyExport;
    return {skin, blue, team, spriteKey: skin.file && exportName ? `${skin.file}#${exportName}` : null,
      nextSpriteKey: skin.file && readyName ? `${skin.file}#${readyName}` : null};
  }
  /** Effect names whose closures must be loaded before these frames can start their loops. */
  loopingEffects(frames) {
    const names = new Set();
    for (const frame of frames) for (const object of frame.objects ?? []) {
      if (object.kind !== 'item') continue;
      const skin = this.skinRow(object.resourceId);
      if (skin?.loopingEffect) names.add(skin.loopingEffect);
      if (skin?.spawnEffect && spawnEffectContext(this.scene)) names.add(skin.spawnEffect);
      if (isDefaultGrayPortal(this.scene, object, skin)) {
        if (skin.readyEffect) names.add(skin.readyEffect);
        if (skin.activeEffect) names.add(skin.activeEffect);
      }
      const activation = stickyActivation(skin, object.fxState?.wire?.flag_d0);
      if (activation) names.add(activation);
      const mine = mineItemSource(skin), timer = mine && mineWireTimer(object);
      if (timer && mineActiveEffectDue(mine, timer.a4)) for (const name of MINE_ACTIVE_EFFECTS) names.add(name);
    }
    for (const name of this.sprays.effectNames(frames)) names.add(name);
    for (const name of this.walls.effectNames(frames)) names.add(name);
    for (const name of this.petrol.effectNames(frames)) names.add(name);
    return names;
  }
  removeLoop(entry, frame, uncertain = false) {
    if (entry.event.removalTimeMs !== null) return;
    if (!uncertain && (isGaleWindWallLoop(entry.event) || isInitialModelItemLoop(entry.event) || isInitialArcadeAmmoLoop(entry.event) || isInitialPointItemLoop(entry.event) || isBulletstormShellLoop(entry.event))) {
      // 868494 ends playback for the item's handle. The active particles retain their
      // authored remaining lifetimes after the generators stop at this instant.
      entry.event.removalTimeMs = frame.timeMs;
      entry.event.stopEmittingTimeMs = frame.timeMs;
      if (!entry.instance.finished) entry.instance.advanceTo(frame.timeMs);
      return;
    }
    if (!uncertain && !entry.instance.finished) entry.instance.advanceTo(frame.timeMs);
    entry.event.removalTimeMs = frame.timeMs; entry.event.parentRelease = {visibleAfterRelease: false};
    entry.instance.finished = true; this.running.delete(entry.event.eventId);
  }
  startEffect(object, selection, first, name, kind) {
    const definition = this.profile.effects[name];
    if (!definition) return false;  // closure still loading: retried on the next frame
    const effectName = selection.blue ? name : definition['Enemy Version']?.name || name;
    const windWall = kind === 'item-loop' && isGaleWindWall(object.resourceId, selection.skin);
    const event = {eventId: `live-${kind}:${kind==='conductor-sign-warning'?JSON.stringify(first.generation):this.scene.generation}:${object.objectId}:${first.tick}`, eventKind: kind,
      objectId: object.objectId, resourceId: object.resourceId, effectName, blue: selection.blue,
      firstTick: first.tick, startTimeMs: first.timeMs, initialCatchupMs: 0, initialUpdateChunksMs: [],
      nativeInitialAngleDegrees: 0, initialParentAlpha: 1, initialParentScale: 1, defaultExtraScale: 1, bonusScale: 1,
      sourceSkinScaleApplied: false, forceFollowParent: false, effectiveLoop: windWall, removalTimeMs: null,
      ...(windWall ? {visibilitySource:first.visibilitySource} : {}),
      observations: [{tick: first.tick, timeMs: first.timeMs, position: {...first.position}}]};
    if(isInitialModelItemLoop(event))event.effectiveLoop=this.profile.effects[effectName]?.Loop===true;
    if(isInitialGroundModelLoop(event)){
      event.nativeLoopStartResolved=false;event.liveLifecycle='observed-model-item-until-removal';
      event.visibilitySource=first.visibilitySource;event.visibilityValue=first.visibilityValue;
      if(first.type2AppearanceReference){event.type2AppearanceReference=true;event.nativeAppearanceClockResolved=false;
        event.appearanceClockBasis=first.appearanceClockBasis;event.appearanceReferenceFirstTimeMs=first.appearanceReferenceFirstTimeMs;}
    }
    const initialBuddy = initialBuddySource(this.scene, event, selection, this.profile);
    if (initialBuddy) {
      // 851354 enables the loop. The received counter can delay its display start;
      // mode-12 view timing and the exact native handle history remain unresolved.
      event.effectiveLoop = true;
      event.liveLifecycle = 'observed-arcade-ammo-until-removal';
      event.nativeLoopStartResolved = false;
      event.visibilitySource = first.visibilitySource ?? 'first-observation display reference';
      if (Number.isInteger(first.visibilityValue)) event.visibilityValue = first.visibilityValue;
    }
    if(kind==='item-loop'&&effectName==='blob_fx'&&pointItemLoopSource(this.scene,object,selection.skin,definition)){
      event.effectiveLoop=true;event.liveLifecycle='observed-point-item-until-removal';
      event.nativeLoopStartResolved=false;event.nativeRngResolved=false;
      event.visibilitySource=first.visibilitySource??'first-observation display reference';
      if(Number.isInteger(first.visibilityValue))event.visibilityValue=first.visibilityValue;
    }
    if(kind==='item-loop'&&bulletstormShellLoopContext(this.scene,object,selection.skin)&&definition.Loop===true){
      event.effectiveLoop=true;event.liveLifecycle='observed-shell-until-removal';
      event.nativeLoopStartResolved=false;event.nativeRngResolved=false;
      event.visibilitySource=first.visibilitySource??'first-observation display reference';
      if(Number.isInteger(first.visibilityValue))event.visibilityValue=first.visibilityValue;
    }
    if(kind==='conductor-sign-warning'){
      event.effectiveLoop=definition.Loop===true;event.referenceStateField='field_b4';event.liveLifecycle='observed-conductor-sign-until-change';
      if(!isConductorSignWarning(event))return false;
    }
    try {
      const instance = buildCompiledAreaReference(event, this.profile, this.manifest, {environmentFlip: false, incremental: true});
      const entry = {event, instance};
      this.running.set(event.eventId, entry); this.instances.push(instance);
      if (kind === 'item-loop') {
        this.loops.set(object.objectId, entry); this.diagnostics.loopEvents++;
      } else if (kind === 'item-spawn') {
        first.spawn = entry; this.diagnostics.spawnEvents = (this.diagnostics.spawnEvents ?? 0) + 1;
      } else {
        first.activation = entry; this.diagnostics.activateEvents++;
      }
    } catch (error) {
      this.skip(error.message);
      if (initialBuddy) {
        event.audioOnly = true; event.visualUnsupportedReason = error.message;
        first.audioEvent = event; this.audioEvents.push(event);
      }
    }
    return true;
  }
  append(frame) {
    appendConductorSignFx(this,frame);
    this.frameTimes.set(frame.tick, frame.timeMs); this.received.push({tick: frame.tick, timeMs: frame.timeMs});
    if (frame.complete === false || this.lastTick != null && frame.tick !== this.lastTick + 1) {
      for (const entry of this.loops.values()) this.removeLoop(entry, frame, true);
      for (const first of this.history.values()) {
        this.closeAudioEvent(first, frame);
        if (first.activation) this.removeLoop(first.activation, frame, true);
        if (first.spawn) this.removeLoop(first.spawn, frame, true);
        releaseGrayPortal(this, first, frame, true);
      }
      this.loops.clear(); this.history.clear();
    }
    this.lastTick = frame.tick;
    this.petrol.append(frame);
    const visuals = [], shadows = [], present = new Set(), walls = new Set(), context = frame.projectileContext;
    appendBodylessItemGroundGlows(this,frame,shadows);
    appendModelItemGroundGlows(this,frame,shadows);
    if (frame.complete === false) {appendScItemGroundGlows(this,frame,visuals,shadows);frame.itemVisuals = []; frame.itemShadows = []; return;}
    for (const object of frame.objects ?? []) {
      if (object.kind !== 'item') continue;
      this.currentResourceId = object.resourceId;
      if (this.walls.observe(frame, object)) walls.add(object.objectId);
      const shadowKey = this.shadowKey(object.resourceId);
      if (shadowKey) {
        const seen = this.shadowStarts.get(object.objectId) ?? frame.timeMs;
        this.shadowStarts.set(object.objectId, seen);
        shadows.push(groundShadowPlan(object.objectId, object.resourceId, shadowKey, {ageSeconds: Math.fround((frame.timeMs - seen) / 1000)}));
      }
      if (this.modelOwned(object)) continue;
      present.add(object.objectId); this.diagnostics.observations++;
      if (isSprayItem(object)) {this.sprays.observe(frame, object); continue;}
      const prior = this.history.get(object.objectId);
      if (prior?.resourceId !== object.resourceId) this.closeAudioEvent(prior, frame);
      const selection = this.select(object, initialItemLoopHasModel(object.resourceId) ? frame.projectileOwnerContext ?? context : context,
        frame.projectileOwnerContext);
      const priorLoop = this.loops.get(object.objectId);
      const arcadeHistory = prior && Object.hasOwn(prior, 'arcadeGeneration');
      if ((isInitialArcadeAmmoLoop(priorLoop?.event) || arcadeHistory) &&
          (prior?.resourceId !== object.resourceId || selection.reason || arcadeHistory && prior.arcadeGeneration !== frame.generation)) {
        // Discard both active loops and pending start evidence when their binding is lost.
        if (priorLoop) this.removeLoop(priorLoop, frame, true);
        this.closeAudioEvent(prior, frame); this.loops.delete(object.objectId); this.history.delete(object.objectId);
      }
      const pointHistory = prior && Object.hasOwn(prior, 'pointGeneration');
      if ((isInitialPointItemLoop(priorLoop?.event) || pointHistory) &&
          (prior?.resourceId !== object.resourceId || selection.reason || pointHistory && prior.pointGeneration !== frame.generation ||
            !pointItemLoopContext(this.scene, object, selection.skin) || frame.preview === true || frame.complete !== true || frame.generation !== this.scene.generation)) {
        if (priorLoop) this.removeLoop(priorLoop, frame, true);
        this.closeAudioEvent(prior, frame); this.loops.delete(object.objectId); this.history.delete(object.objectId);
      }
      const shellHistory = prior && Object.hasOwn(prior, 'shellGeneration');
      if ((isBulletstormShellLoop(priorLoop?.event) || shellHistory) &&
          (prior?.resourceId !== object.resourceId || selection.reason || shellHistory && prior.shellGeneration !== frame.generation ||
            !bulletstormShellLoopContext(this.scene, object, selection.skin) || frame.preview === true || frame.complete !== true || frame.generation !== this.scene.generation)) {
        if (priorLoop) this.removeLoop(priorLoop, frame, true);
        this.closeAudioEvent(prior, frame); this.loops.delete(object.objectId); this.history.delete(object.objectId);
      }
      if(initialGroundModelSource(object.resourceId)){
        const known=modelItemLoopContext(this.scene,frame,object,selection.skin),model=frame.initialItemModelPlans?.find(row=>row.objectId===object.objectId);
        if(!known||prior?.modelReferenceGeneration!==undefined&&(prior.modelReferenceGeneration!==frame.generation
          ||prior.modelReferenceFirstTimeMs!==model?.firstTimeMs||!Object.is(prior.modelPlayerIndex,object.playerIndex)||!Object.is(prior.modelTeamIndex,object.teamIndex))){
          if(priorLoop)this.removeLoop(priorLoop,frame,true);
          this.closeAudioEvent(prior,frame);this.loops.delete(object.objectId);this.history.delete(object.objectId);
        }
        if(!known){this.skip('initial-ground-model-loop-context-unavailable');continue;}
      }
      if (selection.reason) {this.skip(selection.reason); continue;}
      let first = this.history.get(object.objectId);
      if (first?.resourceId !== object.resourceId) {
        const loop = this.loops.get(object.objectId);
        if (loop) {this.removeLoop(loop, frame); this.loops.delete(object.objectId);}
        if (first?.activation) first.activation.event.removalTimeMs = frame.timeMs;
        if (first?.spawn && first.spawn.event.removalTimeMs === null) first.spawn.event.removalTimeMs = frame.timeMs;
        first = {resourceId: object.resourceId, team: selection.team, tick: frame.tick, timeMs: frame.timeMs, position: {...object.position},
          loopStarted: false, activationName: stickyActivation(selection.skin, object.fxState?.wire?.flag_d0)};
        this.history.set(object.objectId, first);
      }
      const portal = isDefaultGrayPortal(this.scene, object, selection.skin) ? updateGrayPortal(this, object, selection, first, frame) : null;
      // battle-mine-item.mjs: received +a4 drives the body pulse (868d84) and mineactive (86942c).
      const mine = mineItemSource(selection.skin), mineTimer = mine ? mineWireTimer(object) : null;
      if (mineTimer) {
        first.mine = {...advanceMineView(first.mine, mine, first.mine?.a4 ?? mineTimer.a4, frame.timeMs), a4: mineTimer.a4};
        if (first.mine.mul !== 255 || first.mine.red !== 0) this.diagnostics.minePulseFrames = (this.diagnostics.minePulseFrames ?? 0) + 1;
      } else first.mine = null;
      if (selection.spriteKey) {
        const mode = selection.skin.randomStartFrame ?? 0;
        const shellAlphaByte = bulletstormShellAlphaByte(this.scene, object, selection.skin);
        const pointAlphaByte = pointItemBodyAlphaByte(this.scene, object, selection.skin);
        const nativeItemAlphaByte = initialArcadeAmmoBodyAlphaByte(this.scene, object, selection.skin) ?? shellAlphaByte ?? pointAlphaByte;
        const seed = mode ? referenceEffectSeed(`item:${frame.generation}:${object.objectId}:${first.tick}`, 0, 0) : 0;
        visuals.push({objectId: object.objectId, resourceId: object.resourceId, spriteKey: portal?.readyClip ? selection.nextSpriteKey : selection.spriteKey,
          ...(portal ? {portalWireState:portal.value, portalWireCounter:portal.counter, portalReadyClip:portal.readyClip} :
            selection.nextSpriteKey ? {nextSpriteKey: selection.nextSpriteKey} : {}), blue: selection.blue,
          ...(nativeItemAlphaByte === null ? {} : {nativeItemAlphaByte}),
          ...(first.mine ? {mineFlash: {...first.mine, type: mine.type, value2: mine.value2}} : {}),
          ...(shellAlphaByte === null ? {} : {nativeItemAlphaRule: 'bulletstorm-shell'}),
          ...(pointAlphaByte === null ? {} : {nativeItemAlphaRule: 'point-item'}),
          localMatrix: IDENTITY, localScale: 1, nativeLayer: battlePacketLayer(selection.skin.layer), nativeLifeState: 0,
          hideFaster: false, hideTimeMs: 0, isBeam: false, referenceDeathTimerSeconds: 0, randomStartFrameMode: mode,
          referenceAgeSeconds: Math.fround((frame.timeMs - (portal?.readyClip ? portal.readyTimeMs : first.timeMs)) / 1000), referenceSeed: seed,
          rootFrameBasis: portal?.readyClip ? 'received-portal-ready-entry-clip-range' : mode === 2 ? 'reference-random-stopped-frame' : mode === 1 ? 'reference-random-start-frame'
            : 'reference-loop-from-client-first-observation'});
        this.diagnostics.sprites++;
        const glow=pointItemGroundGlowPlan(this.scene,frame,object,selection.skin,visuals.at(-1));
        if(glow)shadows.push(glow);
      }
      if (!portal && selection.skin.loopingEffect && !first.loopStarted) {
        let start = first;
        if (isGaleWindWall(object.resourceId, selection.skin)) {
          first.windWallStart ??= galeWindWallStart(this.scene, frame, object, first);
          start = first.windWallStart;
        }
        if (this.scene.assetVersion === '70.820.1' && this.scene.generation != null &&
            isInitialArcadeAmmoItem(object.resourceId, selection.skin)) {
          start = initialArcadeAmmoLoopStart(frame, object, first);
        }
        if (pointItemLoopContext(this.scene, object, selection.skin)) start = initialPointLoopStart(this.scene, frame, object, first);
        // Received field_48 >= 1 gate (868b18), as for Point.
        if (bulletstormShellLoopContext(this.scene, object, selection.skin)) start = bulletstormShellLoopStart(this.scene, frame, object, first);
        if(initialGroundModelSource(object.resourceId))start=initialGroundModelLoopStart(this.scene,frame,object,selection.skin,first);
        if (start) {
          first.loopStarted = this.startEffect(object, selection, start, selection.skin.loopingEffect, 'item-loop');
          // Compilation may retain only the known Sound. Its removal handle belongs
          // to the original item history, whose body/SC clock stays unchanged.
          if (start !== first && start.audioEvent) first.audioEvent = start.audioEvent;
        }
      }
      if (first.activationName && !first.activationStarted)
        first.activationStarted = this.startEffect(object, selection, first, first.activationName, 'item-activate');
      if (mineTimer && !first.mineActiveStarted && mineActiveEffectDue(mine, mineTimer.a4)) {
        // startEffect selects mineactive_enemy (its Enemy Version) for the other team, like 850c90.
        const start = {tick: frame.tick, timeMs: frame.timeMs, position: {...object.position}};
        first.mineActiveStarted = this.startEffect(object, selection, start, MINE_ACTIVE_EFFECTS[0], 'item-mine-active');
        if (start.activation) {first.activation = start.activation; this.diagnostics.mineActiveEvents = (this.diagnostics.mineActiveEvents ?? 0) + 1;}
      }
      if (selection.skin.spawnEffect && !first.spawnStarted && spawnEffectContext(this.scene)
          && spawnVisible(object) && itemMoved(first.lastPosition, object.position)) {
        // The effect follows the item (Follow Parent) from this tick, e.g. a Gus soul flying to its collector.
        const start = {tick: frame.tick, timeMs: frame.timeMs, position: {...object.position}};
        first.spawnStarted = this.startEffect(object, selection, start, selection.skin.spawnEffect, 'item-spawn');
        if (start.spawn) first.spawn = start.spawn;
      }
      first.lastPosition = {...object.position};
      for (const entry of [this.loops.get(object.objectId), first.activation, first.spawn, first.portal?.ready?.activation, first.portal?.active?.activation]) {
        if (!entry || entry.instance.finished || entry.event.observations.at(-1).tick === frame.tick) continue;
        entry.event.observations.push({tick: frame.tick, timeMs: frame.timeMs, position: {...object.position}});
        if (entry.event.observations.length > 2) entry.event.observations.splice(0, entry.event.observations.length - 2);
      }
    }
    this.currentResourceId = null;
    for (const [id, entry] of this.loops) if (!present.has(id)) {this.removeLoop(entry, frame); this.loops.delete(id);}
    for (const [id, first] of this.history) if (!present.has(id)) {
      this.closeAudioEvent(first, frame);
      if (first.activation) first.activation.event.removalTimeMs = frame.timeMs;
      // The particles stay where the removed item was (no parent after release).
      if (first.spawn && first.spawn.event.removalTimeMs === null) first.spawn.event.removalTimeMs = frame.timeMs;
      releaseGrayPortal(this, first, frame);
      this.history.delete(id);
    }
    this.sprays.release(present, frame);
    this.walls.flush(walls);
    for (const [id, entry] of this.running) {
      entry.instance.advanceTo(frame.timeMs);
      if (entry.instance.finished) this.running.delete(id);
    }
    appendScItemGroundGlows(this,frame,visuals,shadows);
    appendInitialScItemAlphas(this,frame,visuals);
    const shown = new Set(shadows.map(plan => plan.objectId));
    for (const id of this.shadowStarts.keys()) if (!shown.has(id)) this.shadowStarts.delete(id);
    frame.itemVisuals = visuals; frame.itemShadows = shadows;
    if (this.received.length > this.capacity) {
      for (const row of this.received.splice(0, this.received.length - this.capacity)) this.frameTimes.delete(row.tick);
      const firstTimeMs = this.received[0].timeMs;
      this.instances = this.instances.filter(instance => !instance.finished || instance.event.startTimeMs + instance.durationMs >= firstTimeMs);
      this.audioEvents = this.audioEvents.filter(event => event.removalTimeMs === null || event.removalTimeMs >= firstTimeMs);
    }
  }
}

/** Resolves the root frame of a random-start item from its repeatable seed. */
function itemRootFrames(frame, sprites) {
  for (const plan of frame.itemVisuals ?? []) {
    if (!plan.randomStartFrameMode || plan.nativeForcedRootFrame !== undefined) continue;
    const spec = sprites.bank.shared?.manifest.exports[plan.spriteKey];
    if (!Number.isInteger(spec?.frames) || spec.frames < 1) continue;
    const start = plan.referenceSeed % spec.frames;
    if (plan.randomStartFrameMode === 2) plan.referenceRootFrame = start;
    else plan.nativeForcedRootFrame = (start + Math.floor(Math.fround(plan.referenceAgeSeconds * Math.fround(spec.fps)))) % spec.frames;
  }
}

function* itemSpriteKeys(visuals, shadows) {
  for (const plan of visuals) {
    if (plan.spriteKey) yield plan.spriteKey;
    if (plan.nextSpriteKey) yield plan.nextSpriteKey;
  }
  for (const plan of shadows) if (plan.spriteKey) yield plan.spriteKey;
}

function pendingItemSprite(row, ready) {
  for (const key of itemSpriteKeys(row.visuals, row.shadows)) if (!ready.has(key)) return true;
  return false;
}

export class BattleLiveItems {
  constructor(renderer, {capacity = 24000} = {}) {
    this.renderer = renderer; this.capacity = capacity;
    this.spriteKeys = new Set(); this.effectKeys = new Set();
  }
  async prepare(scene) {
    this.scene = scene;
    const table = ITEM_SKINS.assetVersion === scene.assetVersion ? ITEM_SKINS : null;
    this.library = versionFxLibrary(scene.assetVersion);
    this.manifest = {assetVersion: scene.assetVersion, exports: {}, files: {}, effectNameVariants: {}, resources: {}};
    this.profile = {effects: {}, emitters: {}};
    this.binding = new LiveFxLibraryBinding(this.library, this.manifest, {profile: this.profile, scene});
    const objects = this.renderer.manifest?.objects ?? {};
    this.plans = new LiveItemPlans(scene, table, this.profile, this.manifest, {capacity: this.capacity,
      modelOwned: object => objects[object.resourceId]?.kind === 'item'});
    this.sprites = new ItemSprites(this.renderer.scene, {assetVersion: scene.assetVersion, exports: {}, files: {}});
    this.sprites.bank.base = this.library.baseURL; this.sprites.bank = withFxLibrary(this.sprites.bank, this.library);
    this.sprites.ready = true;
    this.effects = new BattleCompiledEffects(this.renderer.scene, this.manifest, {enabled: true});
    this.effects.bank.base = this.library.baseURL; this.effects.bank = withFxLibrary(this.effects.bank, this.library);
    this.effects.ready = true;
    this.diagnostics = {status: table ? 'ready-live' : 'item-table-version-differs', tableVersion: ITEM_SKINS.assetVersion,
      plans: this.plans.diagnostics, sprites: this.sprites.diagnostics, loops: this.effects.diagnostics,
      fxLibrary: this.binding.diagnostics, spriteLibrary: this.sprites.bank.diagnostics};
    this.renderer.diagnostics.items = this.diagnostics;
  }
  loadEffect(name) {
    return this.binding.once('item-loop:' + name, async () => {
      const closure = await this.library.effectClosure([name]); this.binding.commit(closure);
      await prepareLiveFxKeys(this.effects.bank, Object.keys(closure.exports), this.effectKeys); return true;
    });
  }
  publishLiveItems(state, row) {
    const ready = state.sprites.bank.selected;
    row.itemVisuals.splice(0, row.itemVisuals.length, ...row.visuals.filter(plan => ready.has(plan.spriteKey)
      && (!plan.nextSpriteKey || ready.has(plan.nextSpriteKey))));
    row.itemShadows.splice(0, row.itemShadows.length, ...row.shadows.filter(plan => ready.has(plan.spriteKey)));
    itemRootFrames(row, state.sprites);
  }
  loadLiveItemSprites(state) {
    const current = () => !this.disposed && this.liveSpriteHandoff === state && this.scene === state.scene && this.sprites === state.sprites;
    if (!current()) return;
    const bank = state.sprites.bank, limit = Math.min(4, this.capacity), now = this.library.now();
    for (const row of state.rows.values()) {
      for (const key of itemSpriteKeys(row.visuals, row.shadows)) {
        if (state.loads.size >= limit) return;
        if (bank.selected.has(key) || state.loads.has(key) || (bank.failures.get(key)?.retryAt ?? -Infinity) > now) continue;
        state.loads.add(key);
        void bank.prepare(key).then(() => {
          if (!current()) return;
          delete bank.diagnostics.pending[key];
          for (const [sequence, waiting] of state.rows) {
            if (![...itemSpriteKeys(waiting.visuals, waiting.shadows)].includes(key)) continue;
            this.publishLiveItems(state, waiting);
            if (!pendingItemSprite(waiting, bank.selected)) state.rows.delete(sequence);
          }
        }).catch(error => {
          if (current()) bank.diagnostics.pending[key] = error.code ?? error.message;
        }).finally(() => {
          state.loads.delete(key);
          if (current()) this.loadLiveItemSprites(state);
        });
      }
    }
  }
  retainLiveItemPlans(frames) {
    if (this.liveSpriteHandoff?.sprites !== this.sprites || this.liveSpriteHandoff?.scene !== this.scene) {
      this.liveSpriteHandoff?.rows.clear();
      this.liveSpriteHandoff = {scene: this.scene, sprites: this.sprites, sequence: 0, rows: new Map(), loads: new Set()};
    }
    const state = this.liveSpriteHandoff;
    for (const frame of frames) {
      const visuals = frame.itemVisuals, shadows = frame.itemShadows;
      // displaySnapshot keeps these array references even if the asset wait expires.
      const row = {visuals, shadows, itemVisuals: frame.itemVisuals = [], itemShadows: frame.itemShadows = []};
      state.rows.delete(++state.sequence - this.capacity);
      this.publishLiveItems(state, row);
      if (this.capacity > 0 && pendingItemSprite(row, state.sprites.bank.selected)) state.rows.set(state.sequence, row);
    }
    this.loadLiveItemSprites(state);
  }
  async append(frames) {
    if (this.disposed) return;
    const realtime = this.renderer.liveRealtime, sprites = this.sprites, scene = this.scene;
    await liveWithin(Promise.all([...this.plans.loopingEffects(frames)].map(name => this.loadEffect(name))), realtime);
    if (this.disposed || this.sprites !== sprites || this.scene !== scene) return;
    for (const frame of frames) this.plans.append(frame);
    const tasks = [];
    if (realtime) this.retainLiveItemPlans(frames);
    else tasks.push(prepareLiveFxKeys(this.sprites.bank,
      new Set(frames.flatMap(frame => [...itemSpriteKeys(frame.itemVisuals, frame.itemShadows)])), this.spriteKeys));
    tasks.push(prepareLiveFxKeys(this.effects.bank, new Set(this.plans.instances.flatMap(instance => instance.spriteKeys)), this.effectKeys));
    await liveWithin(Promise.all(tasks), realtime);
    if (this.disposed || this.sprites !== sprites || this.scene !== scene) return;
    if (!realtime) for (const frame of frames) {
      frame.itemVisuals = frame.itemVisuals.filter(plan => this.spriteKeys.has(plan.spriteKey)
        && (!plan.nextSpriteKey || this.spriteKeys.has(plan.nextSpriteKey)));
      frame.itemShadows = frame.itemShadows.filter(plan => this.spriteKeys.has(plan.spriteKey));
      itemRootFrames(frame, this.sprites);
    }
    this.effects.instances = this.plans.instances.filter(instance => instance.spriteKeys.every(key => this.effectKeys.has(key)));
    this.effects.sourceEvents = this.plans.sourceEvents;
    this.effects.frameTimes = this.plans.frameTimes;
  }
  /** True when this frame's item is drawn here (the renderer then skips its placeholder). */
  drawsObject(objectId) {
    return Boolean(this.sprites?.entities.get(objectId) || this.plans?.loops.has(objectId));
  }
  /** 'cosmetic' or 'no-body' when an undrawn item must not get a placeholder box, else null. */
  placeholderPolicy(object) {
    if (isGaleWindWall(object.resourceId, this.plans?.skinRow(object.resourceId))) return 'no-body';
    return this.plans?.table?.placeholders?.[object.resourceId] ?? null;
  }
  setFrame(frame, context) {
    this.sprites?.setFrame(frame, context);
    this.effects?.setFrame(frame, context);
  }
  dispose() {
    this.disposed = true;
    this.liveSpriteHandoff?.rows.clear(); this.liveSpriteHandoff?.loads.clear();
    this.liveSpriteHandoff = null;
    this.sprites?.dispose(); this.effects?.dispose();
    this.plans?.loops.clear(); this.plans?.running.clear(); this.plans?.history.clear();
    this.plans?.audioEvents?.splice(0);
    this.plans?.bodylessGroundGlowState?.rows.clear();
    this.plans?.scGroundGlowState?.rows.clear();
    this.spriteKeys.clear(); this.effectKeys.clear();
  }
}
