import {BattleCompiledEffects,applyCompiledFxDepth} from './battle-compiled-effects.mjs';
import {withFxLibrary,prepareLiveFxKeys} from './battle-fx-library-bank.mjs';
import {menderBeamMatrices} from './battle-mender-beam.mjs';
import {particleWorldMatrixToViewer} from './battle-particle-placement.mjs';
import {compiledPacketGroupOrder,applyCompiledPacketDepthRange} from './battle-world-pass-order.mjs';

// Glowbert's links to the characters it heals or damages (deploy 140, user 2026-12-03).
//
// Logic component Brawler_Mender (type 14, vtable 0x14320e8, decoder 0x101663c) carries three slots:
// +0x30/+0x31/+0x38, +0x40/+0x41/+0x48, +0x50/+0x51/+0x58 = linked, full strength, character (0xfdf954:
// the character whose instance id modulo 1,000,000 is the wire value). tools/build-battle-timeline.mjs keeps
// them as renderState.menderLinks = [[instance, strong] | null] x3.
//
// Client visual (vtable 0x13ca5b0, update 0x8902d0 -> 0x890474 / 0x890748 / 0x890a20, one per slot):
// a slot whose character changes spawns a targeted beam from Glowbert to that character (0x851614 +
// 0x850364; slot 0 components_client Effects[0] beam_heal, slots 1 and 2 Effects[1] beam_damage) and sets
// the beam's alpha every update (vfunc +0xa8):
//   strong -> 1 and the slot clock (+0x40/+0x44/+0x48) restarts;
//   otherwise IntValues [50, 5, 300]: period p = 0.3 s, half h = 0.15 s, e(t) = 0.5 (1 - cos(pi t / h))
//   (0xe3ea98); slot 0: t <= h ? e(t) : 1 - e(t - h); slots 1/2: t <= h ? 1 - e(t) : e(t - h);
//   alpha = 0.05 + f (0.5 - 0.05); the slot clock advances by the frame time.
// Not drawn here: Effects[2] beam_light on Glowbert and Effects[3]/[4] (atk_heal, damage_hit) on the target.

// Built by tools/prepare-targeted-beam-source.py (glowbert_{def,002}_atk_beam_{heal,damage}).
const SOURCE_URL='/live-area-fx/glowbert-link-beams.json';
export const MENDER_CHARACTER=16000101;
// skin_confs Components: MenderGold -> Brawler_Mender_Gold (the default effects), Mender199Gem ->
// Brawler_Mender_April (glowbert_002_*); the default and silver skins use the character's Brawler_Mender.
const SKIN_SOURCE={29001513:'002'};
const f=Math.fround;

export function menderLinkAlpha(slot,strong,seconds){
  if(strong)return 1;
  const period=.3,half=.15,t=((seconds%period)+period)%period;
  const ease=x=>.5*(1-Math.cos(Math.PI*x/half));
  const rising=t<=half?ease(t):1-ease(t-half);
  const value=slot===0?rising:1-rising;
  return .05+value*(.5-.05);
}

export function menderLinksOf(object){
  const links=object?.renderState?.menderLinks;
  if(object?.kind!=='character'||object.resourceId!==MENDER_CHARACTER||!Array.isArray(links)||links.length!==3)return null;
  return links;
}

export class MenderLinkDisplay extends BattleCompiledEffects{
  constructor(renderer,manifest,library){
    super(renderer.scene,manifest);this.renderer=renderer;this.bank=withFxLibrary(this.bank,library);
    this.keys=new Set();this.source=null;this.bones=new WeakMap();this.slots=new Map();this.lastTime=null;
    this.diagnostics.objects={};this.diagnostics.skipped={};
  }
  async prepare(){
    if(!this.loading)this.loading=(async()=>{
      const response=await fetch(SOURCE_URL);
      if(!response.ok)throw Error('Glowbert link source HTTP '+response.status);
      const source=await response.json();
      if(source.format!=='bsinfo-glowbert-link-beams')throw Error('Unexpected Glowbert link source');
      const keys=[];
      for(const skin of ['def','002'])for(const kind of ['heal','damage']){
        const paint=source[skin][kind];
        if(paint.layer!==5||paint.bone!=='beam_fx_s'||!Array.isArray(paint.scale))throw Error('Unexpected Glowbert link source');
        keys.push(paint.blue.key,paint.red.key);
      }
      await prepareLiveFxKeys(this.bank,keys,this.keys);
      this.source=source;
    })();
    return this.loading;
  }
  setFrame(frame,context){
    const r=this.renderer,map=r.map,sign=r.mapYDirection==='row-up'?1:-1,active=new Set();
    this.diagnostics.objects={};
    if(!this.source||frame?.complete!==true||frame.preview){this.releaseExcept(active);return;}
    const now=frame.presentationTimeMs??frame.timeMs;
    // The slot clocks run with the frames; a seek backwards or a long gap starts them again.
    if(this.lastTime===null||now<this.lastTime||now-this.lastTime>500)this.slots.clear();
    const dt=this.lastTime===null||now<this.lastTime?0:Math.min(500,now-this.lastTime)/1000;this.lastTime=now;
    const owners=(frame.objects??[]).filter(o=>menderLinksOf(o));
    const seen=new Set();
    for(const owner of owners){
      const links=menderLinksOf(owner),actor=r.actors.get(owner.playerIndex);
      if(!actor?.active||!actor.group.visible||!(owner.health>0)){this.diagnostics.skipped[owner.objectId]='owner-hidden';continue;}
      const override=context?.playerTeamOverrides?.[owner.playerIndex],team=override===-1?owner.teamIndex:override;
      if(!Number.isInteger(team)||!Number.isInteger(context?.viewTeam)){this.diagnostics.skipped[owner.objectId]='team-unavailable';continue;}
      const blue=team===context.viewTeam,skin=SKIN_SOURCE[actor.spec?.skinId]??'def';
      if(!this.bones.has(actor))this.bones.set(actor,actor.root.getObjectByName('beam_fx_s')??null);
      const bone=this.bones.get(actor);if(!bone){this.diagnostics.skipped[owner.objectId]='bone-unavailable';continue;}
      for(const [slot,link] of links.entries()){
        if(!Array.isArray(link))continue;
        const [instance,strong]=link,target=(frame.objects??[]).find(o=>o.kind==='character'&&o.objectId===1000000+instance);
        if(!target?.position)continue;
        const id=`${owner.objectId}:${slot}`;seen.add(id);
        const prior=this.slots.get(id);
        // The clock is only restarted by a strong update; a new character keeps it (0x890474 else branch).
        const clock=strong?0:(prior?.clock??0)+(prior?dt:0);
        const start=prior?.target===target.objectId?prior.start:now;
        this.slots.set(id,{target:target.objectId,clock,start});
        const paint=this.source[skin][slot===0?'heal':'damage'],team_=paint[blue?'blue':'red'];
        if(!this.keys.has(team_.key))continue;
        bone.updateWorldMatrix(true,false);
        // 84eadc..84ece0 composes the source bone with the character root (as battle-mender-display.mjs).
        const b=bone.matrixWorld.elements,origin=[f(b[12]+map.width/2),f(map.height/2-sign*b[14]),f(b[13]/f(.6))];
        const relative=actor.group.matrixWorld.clone().invert().multiply(bone.matrixWorld).elements;
        const lengths=[0,4,8].map(i=>f(Math.hypot(relative[i],relative[i+1],relative[i+2])));
        const boneScale=f(Math.cbrt(f(f(lengths[0]*lengths[1])*lengths[2])));
        const p=target.position,targetPoint=[f(f(p.x)*f(1/300)),f(f(p.y)*f(1/300)),f(f((p.z??0)+paint.targetOffsetZ)*f(1/300))];
        const age=Math.max(0,(now-start)/1000),index=Math.floor(age*paint.fps+1e-7);
        const width=team_.widths[index%team_.widths.length];
        const matrices=menderBeamMatrices(origin,targetPoint,width,paint.scale,boneScale);if(!matrices)continue;
        const alpha=menderLinkAlpha(slot,strong===1||strong===true,clock);
        const entity=this.acquire(id,team_.key);active.add(id);
        entity.anchor.matrix.fromArray(particleWorldMatrixToViewer(matrices.world,map,r.mapYDirection));
        entity.anchor.matrixWorldNeedsUpdate=true;entity.anchor.visible=true;
        const [sx,,,sy]=matrices.local;entity.sprite.root.matrixAutoUpdate=false;entity.sprite.root.matrix.makeScale(sx,sy,1);entity.sprite.root.matrixWorldNeedsUpdate=true;
        entity.sprite.root.renderOrder=compiledPacketGroupOrder(paint.layer,active.size-1,owners.length*3);
        const sampled=entity.sprite.sampleReference(age,{frames:{'':index%team_.rootFrames},tints:{'':[1,1,1,alpha,0,0,0]}});
        entity.sprite.root.traverse(node=>{if(node.isMesh){applyCompiledFxDepth(node.material,paint.layer);applyCompiledPacketDepthRange(node,paint.layer);node.material.polygonOffset=false;}});
        this.diagnostics.objects[id]={owner:owner.objectId,target:target.objectId,slot,strong:Boolean(strong),alpha,key:team_.key,origin,target3:targetPoint,width,draws:sampled.draws};
      }
    }
    for(const id of this.slots.keys())if(!seen.has(id))this.slots.delete(id);
    this.releaseExcept(active);
  }
}
