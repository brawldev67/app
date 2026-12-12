// Character3D creates this SceneCharacter for Meg's mech. Its own per-ID
// animation resources use the phase and weight of the matching mech layers.
export const megPilotPair = '16000209:29000405';
export const megMechSource = {brawlerId:16000207,skinId:29000361};

export function megPilotFor(parent,manifest) {
  if(parent?.brawlerId!==megMechSource.brawlerId || parent.skinId!==megMechSource.skinId ||
      parent.sourceName!=='MechaDudeBigDefault' || manifest?.assetVersion!=='70.820.1')return null;
  const pilot=manifest.npcModels?.[megPilotPair];
  if(pilot?.resourceId!==16000209 || pilot.skinId!==29000405 ||
      pilot.sourceName!==parent.sourceName+'Addon' || pilot.characterTypeSource!=='Minion_FollowOwner' ||
      pilot.geo?.source!=='sc3d/meg_geo.glb')return null;
  return pilot;
}

// c0eb70..c0ebd0 copies the parent frame; the daughter resource can have no
// timeline at all (BeaPushback). Its sole authored pose is then frame zero.
export function megPilotFrame(spec,sourceFrame) {
  if(!spec || !Number.isFinite(sourceFrame))return null;
  const a=spec.animation;
  if(a?.staticPose)return {frame:0,seconds:0,looped:false};
  if(!Number.isFinite(a?.firstFrame)||!Number.isFinite(a.lastFrame)||!(a.frameRate>0))return null;
  const frame=Math.min(a.lastFrame,Math.max(a.firstFrame,sourceFrame));
  return {frame,seconds:(frame-a.firstFrame)/a.frameRate,looped:Boolean(spec.looping)};
}

export function mirrorMegPilot(pilot,layers,base,samplePose,applyLayeredPose,copyPose) {
  function sample(source) {
    if(!source || !pilot.clips.has(source.role))return null;
    const at=megPilotFrame(pilot.spec.clips[source.role],source.sample.frame);
    return at?samplePose(pilot,source.role,0,null,at):null;
  }
  const basePose=sample(base),selected=[];
  for(const layer of layers) {
    const pose=sample(layer.pose);
    if(pose)selected.push({pose,weight:layer.weight});
  }
  if(!basePose && !selected.length)return;
  if(basePose && !selected.length)copyPose(pilot.root,pilot.clips.get(basePose.role).root,pilot);
  else applyLayeredPose(pilot,selected,basePose);
  pilot.pose={base:basePose?{role:basePose.role,frame:basePose.sample.frame}:null,
    layers:selected.map(({pose,weight})=>({role:pose.role,frame:pose.sample.frame,weight}))};
}

// c0e89c..c0eb04 applies the parent's head-minus-upper to the pilot's head,
// then sets the pilot root from the parent matrix and upper-minus-body yaw.
export function megPilotAngles(angles,direction) {
  if(!Array.isArray(angles)||angles.length!==3||!angles.every(Number.isFinite)||
      !['row-down','row-up'].includes(direction))return null;
  const wrap=x=>{const n=x%360;return n>180?n-360:n< -180?n+360:n;};
  const yaw=wrap(angles[1]-angles[0]),head=wrap(angles[2]-angles[1]);
  return {yaw,head,localYRadians:yaw*Math.PI/180*(direction==='row-down'?1:-1)};
}
