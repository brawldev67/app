// Current70.757 orientation kernels. Input/render history is explicit; this
// module does not assign unknown animation-blend or idle-look state from wire.
const f=Math.fround;
const finite=x=>Number.isFinite(x)&&Math.abs(x)<=1e7;
const bools=xs=>xs.every(x=>typeof x==='boolean');
export const nativeModelAngleSlots=['modelAngle1e4','upperAngle1e8','headAngle1ec'];
export function nativeNewCharacterOrientationState(){
  return {actorMoveAttackAngles:[90,90],view:{move:0,attack:0,held:0,heldTarget:0,snapMove:true,snapAttack:true},model:[0,-1,0]};
}
export function nativeCharacterOrientationObservation(object,profile){
  const source=profile?.scope?.find(x=>x.resourceId===object?.resourceId&&x.skinId===object?.skinOverride?.id);
  if(!source||object?.raw?.characterType!==source.characterType)throw Error('Observed Character/Skin/type is outside the verified orientation scope');
  const wire={},unknownWireInputs=[];
  for(const k of ['moveAngle','attackAngle']){
    if(Number.isInteger(object[k]))wire[k]=object[k];else unknownWireInputs.push(k);
  }
  if(typeof object.raw.flag_240==='boolean')wire.charging=object.raw.flag_240;else unknownWireInputs.push('charging');
  return {source,wire,unknownWireInputs};
}
export function nativeWrapAngle360(value){
  if(!finite(value))throw Error('Bounded finite angle required');let x=f(value);
  while(x<0)x=f(x+360);while(x>360)x=f(x-360);return x;
}
export function nativeWrapAngleDelta(value){
  if(!finite(value))throw Error('Bounded finite angle difference required');let x=f(value);
  while(x< -180)x=f(x+360);while(x>180)x=f(x-360);return x;
}
export function nativeAttackFacing(source){
  const values={'':0,Normal:0,Movement:1,FullAttackDirection:2,MovementAutoAttackOnly:3};
  if(!Object.hasOwn(values,source))throw Error('Unverified AttackFacing source');return values[source];
}
export function nativeLimitedAngleStep(current,target,maxStep){
  if(!finite(current)||!Number.isInteger(target)||!finite(maxStep)||maxStep<0)throw Error('Explicit angle interpolation inputs required');
  current=f(current);maxStep=f(maxStep);
  const distance=Math.abs(nativeWrapAngleDelta(f(f(target)-current))),step=f(Math.min(distance,maxStep));
  const plus=f(current+step),minus=f(current-step);
  let result=target<=current?(f(target+180)>=current?minus:plus):(f(target-180)<=current?plus:minus);
  if(result<0)result=f(result+360);else if(result>360)result=f(result-360);return result;
}
export function nativeCharacterViewAngleStep(x){
  if(x.characterType!==undefined&&![0,4].includes(x.characterType))throw Error('View type is outside the verified ordinary branch');
  const {speed,deltaSeconds,charging,activeAttackFacing,snapMove,snapAttack,moveAngle,attackAngle,previous}=x;
  if(!Number.isInteger(speed)||speed<0||!finite(deltaSeconds)||deltaSeconds<0||![moveAngle,attackAngle,x.heldTarget].every(Number.isInteger)||
    !bools([charging,snapMove,snapAttack])||!previous||![previous.move,previous.attack,previous.held].every(finite))throw Error('Complete native view angle inputs required');
  if(![moveAngle,attackAngle].every(v=>v>=0&&v<360))throw Error('Recorded integer wire angle required');
  const movement=(moveAngle+90)%360,facing=activeAttackFacing===null?0:nativeAttackFacing(activeAttackFacing);
  const attack=facing===1?movement:(attackAngle+90)%360,heldTarget=facing===1?movement:x.heldTarget;
  const step=f(f(deltaSeconds)*(speed===0?1000:2500));
  return {move:snapMove||charging?f(movement):nativeLimitedAngleStep(previous.move,movement,step),
    attack:snapAttack||charging?f(attack):nativeLimitedAngleStep(previous.attack,attack,step),
    held:snapAttack||charging?f(heldTarget):nativeLimitedAngleStep(previous.held,heldTarget,step),heldTarget,snapMove:false,snapAttack:false};
}
export function nativeCharacterModelTargets({viewMove,viewAttack,viewHeld,animationAimBlend}){
  if(![viewMove,viewAttack].every(finite)||animationAimBlend===undefined)throw Error('View angles and explicit aim-blend context required');
  const bodyTarget=nativeWrapAngle360(f(180-Math.trunc(f(viewMove))));let upperTarget=nativeWrapAngle360(f(180-Math.trunc(f(viewAttack))));
  let referenceAnimationIndex=0,referenceClipId=0;
  if(animationAimBlend!==null){
    const b=animationAimBlend;
    if(!b||![b.referenceAnimationIndex,b.currentClipId,b.referenceClipId].every(v=>Number.isInteger(v)&&v>=0)||typeof b.clipAvailable!=='boolean'||!finite(b.weight)||!finite(viewHeld))
      throw Error('Explicit native clip-index/phase/weight and held view angle required');
    referenceAnimationIndex=b.referenceAnimationIndex;referenceClipId=b.referenceClipId;
    if(referenceAnimationIndex!==0){
      const current=b.currentClipId%1000;
      if(current!==1&&current!==2&&current!==b.referenceClipId%1000){referenceAnimationIndex=0;referenceClipId=0;}
      else if(b.clipAvailable&&f(b.weight)>0){
        const heldTarget=nativeWrapAngle360(f(180-Math.trunc(f(viewHeld)))),difference=nativeWrapAngleDelta(f(heldTarget-upperTarget));
        upperTarget=nativeWrapAngle360(f(difference*f(b.weight)+upperTarget));
      }
    }
  }
  return {bodyTarget,upperTarget,referenceAnimationIndex,referenceClipId};
}
export function nativeCharacterModelAngleStep(x){
  if(x.characterType!==undefined&&![0,4].includes(x.characterType)||x.uniqueProperty===13)throw Error('Model type/property needs a separate native branch');
  const {speed,previous,viewMove,viewAttack,charging,activeAttackFacing,renderAttackFlag,gamePresent,idleHeadTarget,animationAimBlend}=x;
  if(!Number.isInteger(speed)||speed<0||!Array.isArray(previous)||previous.length!==3||!previous.every(finite)||
    ![viewMove,viewAttack,idleHeadTarget].every(finite)||!bools([charging,renderAttackFlag,gamePresent]))throw Error('Explicit native model inputs required');
  const old=previous.map(f),{bodyTarget,upperTarget}=nativeCharacterModelTargets(x);
  if(old[1]<0)return [bodyTarget,upperTarget,upperTarget];
  if(!gamePresent)return old;
  const full=activeAttackFacing!==null&&nativeAttackFacing(activeAttackFacing)===2,force=charging||full;
  const upper=force?upperTarget:nativeWrapAngle360(f(old[1]+nativeWrapAngleDelta(f(upperTarget-old[1]))*.5));
  let body=speed===0?old[0]:nativeWrapAngle360(f(old[0]+nativeWrapAngleDelta(f(bodyTarget-old[0]))*.25));
  const headTarget=renderAttackFlag?upperTarget:f(idleHeadTarget),alpha=f(.29999998211860657);
  let head=nativeWrapAngle360(f(old[2]+nativeWrapAngleDelta(f(headTarget-old[2]))*alpha));
  const headDifference=nativeWrapAngleDelta(f(head-upper));
  if(Math.abs(headDifference)>45)head=f(upper+(headDifference< -45?-45:45));
  if(speed!==0){
    if(force)body=upper;
    else{const difference=nativeWrapAngleDelta(f(body-upper));if(Math.abs(difference)>90)body=f(upper+(difference< -90?-90:90));}
  }
  return [body,upper,head];
}
export function nativeCharacterBoneRequests({angles,shouldEncodePetStatus,disableHeadRotation}){
  if(!Array.isArray(angles)||angles.length!==3||!angles.every(finite)||!bools([shouldEncodePetStatus,disableHeadRotation]))throw Error('Verified model/bone source flags required');
  const [body,upper,head]=angles.map(f),requests=[{aliases:shouldEncodePetStatus?['spine_upper_s']:['ChestBone','chest_s','chest_hc','chest_s_hc'],
    angleDegrees:nativeWrapAngleDelta(f(upper-body))}];
  if(!disableHeadRotation)requests.push({aliases:['HeadBone','head_s','head_hc','head_s_hc'],angleDegrees:nativeWrapAngleDelta(f(head-upper))});
  return requests;
}
export function nativeTurretBoneRequest({rootForwardXY,viewAttack}){
  if(!Array.isArray(rootForwardXY)||rootForwardXY.length!==2||!rootForwardXY.every(finite)||!finite(viewAttack))throw Error('Explicit native renderer forward XY and view attack angle required');
  const [x,y]=rootForwardXY.map(f),atan=f(Math.atan2(y,x)),coefficient=f(-57.2957763671875);
  const degrees=f(f(atan*coefficient+180)+f(-Math.trunc(f(viewAttack))));
  return {aliases:['turret_bone','turret_hull','turret_bone_s'],angleDegrees:nativeWrapAngleDelta(degrees)};
}
export function nativeOrientationQuaternion(angleDegrees){
  if(!finite(angleDegrees))throw Error('Finite native angle required');
  const half=f(f(angleDegrees)*f(.008726646192371845)),sin=f(Math.sin(half)),cos=f(Math.cos(half));
  return [f(0*sin),f(0*sin),sin,cos];
}

// Column-major 3x3 product and matrix-vector product (b read from offset o); same float32 rounding order
// as before, written as plain loops because they run for every bone of every turned character each frame.
function mul3(a,b){
  const out=new Array(9);
  for(let column=0;column<9;column+=3)for(let row=0;row<3;row++)
    out[column+row]=f(a[row+6]*b[column+2]+f(a[row+3]*b[column+1]+f(a[row]*b[column])));
  return out;
}
function vec3(a,b,o=0){
  return [f(a[6]*b[o+2]+f(a[3]*b[o+1]+f(a[0]*b[o]))),f(a[7]*b[o+2]+f(a[4]*b[o+1]+f(a[1]*b[o]))),f(a[8]*b[o+2]+f(a[5]*b[o+1]+f(a[2]*b[o])))];
}
// within[i] = 1 when bone i is the bone or one of its descendants (memoized walk up the parents).
function subtreeOf(boneIndex,parentIndices){
  const n=parentIndices.length,within=new Int8Array(n),path=[];
  within[boneIndex]=1;
  for(let index=0;index<n;index++){
    if(within[index])continue;
    let ancestor=index,count=0;path.length=0;
    while(ancestor!==-1&&within[ancestor]===0){if(++count>n)throw Error('Cyclic native skeleton hierarchy');path.push(ancestor);ancestor=parentIndices[ancestor];}
    const value=ancestor===-1?-1:within[ancestor];
    for(const node of path)within[node]=value;
  }
  return within;
}
function inverse3(a){
  const [a00,a10,a20,a01,a11,a21,a02,a12,a22]=a;
  const c00=f(a11*a22-f(a12*a21)),c01=f(a12*a20-f(a10*a22)),c02=f(a10*a21-f(a11*a20));
  const determinant=f(a02*c02+f(a01*c01+f(a00*c00)));
  if(determinant===0)return null;
  const inv=f(1/determinant);
  return [c00,c01,c02,f(a02*a21-f(a01*a22)),f(a00*a22-f(a02*a20)),f(a01*a20-f(a00*a21)),
    f(a01*a12-f(a02*a11)),f(a02*a10-f(a00*a12)),f(a00*a11-f(a01*a10))].map(x=>f(x*inv));
}
function quaternion3(q){
  const [x,y,z,w]=q,xx=f(x*x),yy=f(y*y),zz=f(z*z),xy=f(x*y),xz=f(x*z),yz=f(y*z),wx=f(w*x),wy=f(w*y),wz=f(w*z);
  return [f(1-f(2*f(yy+zz))),f(2*f(xy+wz)),f(2*f(xz-wy)),
    f(2*f(xy-wz)),f(1-f(2*f(xx+zz))),f(2*f(yz+wx)),
    f(2*f(xz+wy)),f(2*f(yz-wx)),f(1-f(2*f(xx+yy)))];
}
// c0ec2c requests have flag18=true. Consumer897c34 applies a world-axis
// rotation in the model's root basis, about the requested bone pivot, to the
// bone and every descendant AFTER world-pose construction. This is not a
// direct local bone.quaternion postmultiply.
export function nativeApplyBoneOrientationRequests({rootMatrix3x4,boneMatrices3x4,boneNames,parentIndices,requests}){
  const matrix=m=>Array.isArray(m)&&m.length===12&&m.every(finite);
  if(!matrix(rootMatrix3x4)||!Array.isArray(boneMatrices3x4)||!boneMatrices3x4.every(matrix)||
    !Array.isArray(boneNames)||!boneNames.every(n=>typeof n==='string')||!Array.isArray(parentIndices)||
    boneNames.length!==boneMatrices3x4.length||parentIndices.length!==boneNames.length||
    !parentIndices.every(p=>Number.isInteger(p)&&p>=-1&&p<boneNames.length)||!Array.isArray(requests))throw Error('Complete native pose hierarchy and matrices required');
  const bones=boneMatrices3x4.map(m=>m.map(f)),root=rootMatrix3x4.slice(0,9).map(f),inverse=inverse3(root),records=[];
  for(const request of requests){
    if(!finite(request.angleDegrees)||!Array.isArray(request.aliases)||!request.aliases.every(n=>typeof n==='string'))throw Error('Verified bone rotation request required');
    if(f(request.angleDegrees)===0)continue;
    const quaternion=nativeOrientationQuaternion(request.angleDegrees);
    for(const alias of request.aliases){const index=boneNames.indexOf(alias);if(index>=0)records.push({boneIndex:index,quaternion:[...quaternion],scale:1,worldSpace:true});}
  }
  if(inverse)for(const record of records){
    const rotation=mul3(mul3(inverse,quaternion3(record.quaternion)),root),pivot=bones[record.boneIndex].slice(9),ap=vec3(rotation,pivot),offset=pivot.map((v,i)=>f(v-ap[i]));
    const within=subtreeOf(record.boneIndex,parentIndices);
    for(let index=0;index<bones.length;index++){
      if(within[index]!==1)continue;
      const mat=bones[index],moved=vec3(rotation,mat,9),out=mul3(rotation,mat);
      out.push(f(moved[0]+offset[0]),f(moved[1]+offset[1]),f(moved[2]+offset[2]));
      bones[index]=out;
    }
  }
  return {boneMatrices3x4:bones,records,requestQueueCleared:true,skippedSingularRoot:inverse===null};
}

export function nativeIntegerVectorAngle(x,y,atanTable128){
  if(![x,y].every(v=>Number.isInteger(v)&&Math.abs(v)<0x1000000)||!Array.isArray(atanTable128)||atanTable128.length!==129)
    throw Error('Scoped integer vector and native 129-byte atan table required');
  if(x===0&&y===0)return 0;
  const ax=Math.abs(x),ay=Math.abs(y),lookup=(small,large)=>atanTable128[Math.trunc((small<<7)/large)];
  if(x>0&&y>=0)return y<x?lookup(y,x):90-lookup(x,y);
  if(x<=0&&y>0)return ax<y?90+lookup(ax,y):180-lookup(y,ax);
  if(x<0&&y<=0)return ay<ax?180+lookup(ay,ax):270-lookup(ax,ay);
  const value=ax<ay?270+lookup(ax,ay):360-lookup(ay,ax);return value===360?0:value;
}
export function nativeIdleLookTarget({position,teamIndex,initialAimDegrees,candidates},atanTable128){
  if(!Array.isArray(position)||position.length!==2||!position.every(Number.isInteger)||!Number.isInteger(teamIndex)||!finite(initialAimDegrees)||!Array.isArray(candidates))
    throw Error('Explicit native source position/team/angle and object order required');
  const original=f(initialAimDegrees);let angle=original,selectedIndex=null,best=9000000;
  for(let i=0;i<candidates.length;i++){
    const c=candidates[i];if(!Number.isInteger(c?.classId))throw Error('Native candidate class required');
    if(c.classId!==0)break;
    if(!Number.isInteger(c.health)||!Number.isInteger(c.teamIndex)||!Number.isInteger(c.invisibilityLevel)||
      !bools([c.flag264,c.hideCharacterVisuals,c.chargeHidden,c.tileFlag44])||!Array.isArray(c.position)||c.position.length!==2||!c.position.every(Number.isInteger))
      throw Error('Candidate visibility and literal native tile44 must be explicitly resolved');
    if(c.health<=0||c.flag264||c.invisibilityLevel===3||c.hideCharacterVisuals||c.chargeHidden||c.teamIndex===-1||c.teamIndex===teamIndex||c.tileFlag44)continue;
    const dx=(c.position[0]-position[0])|0,dy=(c.position[1]-position[1])|0,distance=(Math.imul(dx,dx)+Math.imul(dy,dy))|0;
    if(distance>=best)continue;
    const candidate=nativeWrapAngle360(f(90-nativeIntegerVectorAngle(dx,dy,atanTable128)));
    if(Math.abs(nativeWrapAngleDelta(f(candidate-original)))<100){angle=candidate;selectedIndex=i;best=distance;}
  }
  return {angleDegrees:angle,selectedIndex};
}
