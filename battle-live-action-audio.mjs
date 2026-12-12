// Sounds of default-skin hero actions, triggered from the received character state.
// skills.csv names the effects (AttackEffect, UseEffect, EndEffect); battle-live-action-sounds.mjs lists their sounds.
// The attack moment is the native immediate-effect gate (CharacterView: actor state 2/3 with field_d0 < 1, latched
// until field_d0 >= 1). A skill's use/end are the rise and fall of SkillClient+10 (its active time).
import TABLE from './battle-live-action-sounds.mjs';
import {characterFxRenderState} from './battle-character-fx-state.mjs';

// These primary selectors use skills.csv OverchargedVersion before reading OverchargedAttackEffect.
// 8-Bit (ArcadeWeapon 20000072 -> ArcadeWeaponOvercharged 20000073) has the same shape: the base row and the
// default SkinConf leave OverchargedAttackEffect empty and only the version names arcade_def_oc_atk.
const overchargedPrimaryVersions = {16000027: 20000073, 16000063: 20000191, 16000073: 20000224};

function skillId(skill, index, hero) {
  if (Number.isInteger(skill?.skillDataId)) return skill.skillDataId;
  const known = (skill?.skillDataCandidates ?? []).find(id => id === hero[0] || id === hero[1] || TABLE.skills[id]);
  return known ?? (index < 2 ? hero[index] : null);
}

// The hero's own entries already include its default SkinConf overrides.
const soundsOf = (hero, id) => id === hero[0] ? hero[2] : id === hero[1] ? hero[3] : TABLE.skills[id];

export class LiveActionAudio {
  constructor(generation) {
    this.generation = generation;
    this.lives = new Map();
    this.cues = new Map();
    this.lastTick = null;
    this.diagnostics = {attack: 0, use: 0, end: 0, duplicates: 0, heroesWithoutTable: 0};
  }

  add(frame, object, kind, sounds, slot) {
    for (const [index, [soundName, delayMs, effectName, componentIndex]] of (sounds ?? []).entries()) {
      const id = `action:${this.generation}:${object.objectId}:${frame.tick}:${kind}:${slot}:${index}`;
      if (this.cues.has(id)) continue;
      this.cues.set(id, {id, timeMs: frame.timeMs + delayMs, soundName, position: {...object.position}, global: false, action: true,
        objectId: object.objectId, tick: frame.tick, slot, effectName, componentIndex});
      this.diagnostics[kind]++;
    }
  }

  append(frames, {minimumTimeMs = -Infinity} = {}) {
    for (const frame of frames) {
      if (this.lastTick !== null && frame.tick <= this.lastTick) continue;
      if (frame.complete === false || (this.lastTick !== null && frame.tick !== this.lastTick + 1)) this.lives.clear();
      this.lastTick = frame.tick;
      if (frame.complete === false) continue;
      const current = new Map();
      for (const object of frame.objects ?? []) {
        if (object.kind !== 'character' || object.renderState?.characterType !== 0) continue;
        const hero = TABLE.heroes[object.resourceId], skills = object.renderState.skills ?? object.characterFx?.state?.skills;
        if (!hero) { this.diagnostics.heroesWithoutTable++; continue; }
        if (!Array.isArray(skills)) continue;
        const life = this.lives.get(object.objectId) ?? {latch: undefined, active: null};
        current.set(object.objectId, life);
        this.step(frame, object, hero, skills, life);
      }
      this.lives = current;
    }
    for (const [id, cue] of this.cues) if (cue.timeMs < minimumTimeMs - 300) this.cues.delete(id);
  }

  step(frame, object, hero, skills, life) {
    const raw = characterFxRenderState(object) ?? object.renderState, status = object.statusEffectState ?? {};
    const overcharged = (object.renderState.flag_346 ?? raw.flag_346) === true;
    const pick = (spec, name) => (overcharged && spec?.['overcharged' + name[0].toUpperCase() + name.slice(1)]) || spec?.[name];
    const active = skills.map(skill => Boolean(skill && skill.field_10 > 0));
    if (life.active) {
      skills.forEach((skill, index) => {
        if (!skill || active[index] === life.active[index]) return;
        const spec = soundsOf(hero, skillId(skill, index, hero));
        if (active[index]) this.add(frame, object, 'use', pick(spec, 'use'), index);
        else this.add(frame, object, 'end', pick(spec, 'end'), index);
      });
    }
    life.active = active;
    if (!Number.isInteger(raw.field_a8) || !Number.isInteger(raw.field_d0)) return;
    if (life.latch === undefined) {
      if (raw.field_d0 >= 1) life.latch = false;
      return;
    }
    const frozen = status.stasis === true && status.stasisUpdateAnimation !== true;
    if (frozen) return;
    const fire = object.health > 0 && (raw.field_a8 === 2 || raw.field_a8 === 3) && raw.field_d0 < 1 && !life.latch;
    life.latch = raw.field_d0 >= 1 ? false : life.latch || fire;
    if (!fire) return;
    const index = active.indexOf(true), slot = index < 0 ? 0 : index;
    const id = index < 0 ? hero[0] : skillId(skills[index], index, hero);
    let spec = soundsOf(hero, id);
    const version = overchargedPrimaryVersions[object.resourceId];
    if (version && index === 0 && overcharged && skills[0].flag_26 === true) {
      const candidates = skills[0].skillDataCandidates ?? [skills[0].skillDataId];
      if (candidates.length && candidates.every(candidate => candidate === hero[0] || candidate === version)) {
        spec = TABLE.skills[version];
      }
    }
    this.add(frame, object, 'attack', pick(spec, 'attack'), slot);
  }

  /** Both the skill and its visual effect can report the same emitter on the same trigger. */
  mergeInto(cues) {
    const triggers = new Map();
    function alreadyRepresented(objectId, tick, cue, effectName, componentIndex, slot) {
      if (objectId == null || !Number.isInteger(tick)) return false;
      const key = `${objectId}:${tick}:${cue.soundName}`;
      const entries = triggers.get(key) ?? [];
      for (const entry of entries) {
        if (slot != null && entry.slot != null && slot !== entry.slot) continue;
        if (effectName && entry.effectName && Number.isInteger(componentIndex) && Number.isInteger(entry.componentIndex)) {
          if (effectName === entry.effectName && componentIndex === entry.componentIndex) return true;
        } else if (cue.timeMs === entry.timeMs) {
          // Older cached sound tables carry just the sound name and delay.
          return true;
        }
      }
      entries.push({effectName, componentIndex, slot, timeMs: cue.timeMs});
      triggers.set(key, entries);
      return false;
    }
    for (const cue of cues.values()) {
      const event = cue.event;
      if (event) alreadyRepresented(event.objectId, event.firstTick, cue, event.sourceEffectName ?? event.effectName, cue.componentIndex);
    }
    let duplicates = 0;
    for (const cue of this.cues.values()) {
      if (alreadyRepresented(cue.objectId, cue.tick, cue, cue.effectName, cue.componentIndex, cue.slot)) duplicates++;
      else cues.set(cue.id, cue);
    }
    this.diagnostics.duplicates = duplicates;
  }
}
