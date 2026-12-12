import {BattleProjectiles} from './battle-projectiles.mjs';
import {versionFxLibrary} from './battle-fx-library.mjs';
import {withFxLibrary,prepareLiveFxKeys,liveWithin} from './battle-fx-library-bank.mjs';

// The two 70.820.1 CharacterData rows with no initial skin and a direct SC body.
// 87096c selects FileName and the team export; 870a74 creates its black outline.
const sources=new Map([
  [16000124,{name:'ExplodingBarrel',file:'sc/level.sc',blue:'tnt_box',red:'tnt_box',percent:95}],
  [16000382,{name:'AssaultShotgunBombBuddy',file:'sc/effects_brawler_griff.sc',blue:'griff_def_buddy_gadget1_projectile',red:'griff_def_buddy_gadget1_projectile_red',percent:100}],
]);
const f=Math.fround;
function teamVariant(object,source,context){
  if(context?.teamPolicy!=='native-non-br'||!Number.isInteger(context.viewTeam)||!Number.isInteger(object.teamIndex))
    return source.blue===source.red?{name:source.blue,blue:null}:null;
  const override=context.playerTeamOverrides?.[object.playerIndex];
  const blue=(Number.isInteger(override)&&override!==-1?override:object.teamIndex)===context.viewTeam;
  return {name:blue?source.blue:source.red,blue};
}

export class BattleLiveCharacterSprites{
  constructor(renderer,scene){
    this.renderer=renderer;this.scene=scene;this.enabled=scene.assetVersion==='70.820.1';
    this.keys=new Set();this.previous=new Map();this.sprites=null;
    this.diagnostics={objects:{},loaded:[],missingInputs:0};renderer.diagnostics.characterSprites=this.diagnostics;
  }
  async append(frames){
    if(!this.enabled)return;
    const keys=new Set();
    for(const frame of frames){
      const next=new Map(),visuals=[];
      if(frame.complete!==false)for(const object of frame.objects){
        const source=sources.get(object.resourceId);
        if(!source||object.kind!=='character'||object.renderState?.characterType!==4||object.skinOverride?.id!=null)continue;
        const variant=teamVariant(object,source,frame.projectileContext);
        if(!variant||!Number.isFinite(object.position?.z)){this.diagnostics.missingInputs++;continue;}
        const prior=this.previous.get(object.objectId);
        const start=prior?.id===object.resourceId&&prior.tick===frame.tick-1?prior.start:frame.timeMs;
        next.set(object.objectId,{id:object.resourceId,tick:frame.tick,start});
        const key=source.file+'#'+variant.name;keys.add(key);
        const scale=f(f(source.percent)*f(.01)),outline=f(scale*f(1.06));
        const base={objectId:object.objectId,resourceId:object.resourceId,spriteKey:key,blue:variant.blue,nativeLayer:4,
          nativeLifeState:0,hideFaster:false,hideTimeMs:0,isBeam:false,referenceDeathTimerSeconds:0,
          referenceAgeSeconds:Math.max(0,frame.timeMs-start)/1000,
          characterHidden:object.statusEffectState?.invisibilityLevel===3||object.statusEffectState?.hideCharacterVisuals===true};
        visuals.push({...base,part:'outline',shadowEntityId:'character-outline-'+object.objectId,localScale:outline,localMatrix:[outline,0,0,outline,0,0]},
          {...base,part:'body',localScale:scale,localMatrix:[scale,0,0,scale,0,0]});
      }
      if(visuals.length)frame.characterSpriteVisuals=visuals;
      this.previous=next;
    }
    if(!keys.size)return;
    if(!this.sprites){
      const library=versionFxLibrary(this.scene.assetVersion);
      this.sprites=new BattleProjectiles(this.renderer.scene,{assetVersion:this.scene.assetVersion,exports:{},files:{}});
      this.sprites.bank.base=library.baseURL;this.sprites.bank=withFxLibrary(this.sprites.bank,library);this.sprites.ready=true;
      this.diagnostics.library=this.sprites.bank.diagnostics;
    }
    await liveWithin(prepareLiveFxKeys(this.sprites.bank,keys,this.keys),this.renderer.liveRealtime);
  }
  setFrame(frame,context){
    if(!this.sprites)return;
    const visuals=(frame?.characterSpriteVisuals??[]).filter(plan=>this.keys.has(plan.spriteKey));
    this.sprites.setFrame(frame&&{...frame,projectileVisuals:visuals,projectileShadows:[]},context);
    this.diagnostics.loaded=[...this.keys];this.diagnostics.objects={};
    for(const plan of visuals){
      const e=this.sprites.entities.get(plan.shadowEntityId??plan.objectId);if(!e)continue;
      e.anchor.visible=!plan.characterHidden;
      if(plan.part==='outline'){
        // 870ab8..870ac4 clears RGB mul/add. 850bc8 locates this second packet
        // one logic unit behind/in front in Y according to the global map flip.
        e.sprite.root.traverse(mesh=>{if(!mesh.isMesh||!mesh.visible)return;
          const u=mesh.material.uniforms;u.colorMul.value.x=0;u.colorMul.value.y=0;u.colorMul.value.z=0;u.colorAdd.value.set(0,0,0);});
        e.anchor.position.z+=(context.cameraFlip?1:-1)*(context.direction==='row-down'?1:-1)/context.map.unitsPerTile;
      }else{
        this.diagnostics.objects[plan.objectId]={source:sources.get(plan.resourceId).name,spriteKey:plan.spriteKey,
          resourceId:plan.resourceId,blue:plan.blue,scale:plan.localScale,visible:e.anchor.visible,nativeLayer:plan.nativeLayer};
      }
    }
  }
  body(objectId){return this.sprites?.entities.get(objectId);}
  dispose(){this.sprites?.dispose();this.sprites=null;this.keys.clear();this.previous.clear();}
}
