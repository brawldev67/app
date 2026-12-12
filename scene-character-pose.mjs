// Pure current-v70 pose/basis kernels. No I/O, THREE, clocks or inferred pose state.
const f=Math.fround;
const finite=x=>Number.isFinite(x)&&Math.abs(x)<=1e7;
const vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(finite);
const mul=(a,b)=>f(a*b);
const add=(a,b)=>f(a+b);
const sub=(a,b)=>f(a-b);
const madd=(a,b,c)=>f(a*b+c);

// 6e4564 calls 8985b4 through the current renderer vtable. Pass its incoming
// matrix AFTER any explicitly supplied origin offset; this function is basis only.
// skinPaletteNonempty belongs to the geometry definition, not the idle/controller.
export function nativeCharacterSkinRootBasis({matrix3x4,skinPaletteNonempty,extraScale}){
  if(!vec(matrix3x4,12)||typeof skinPaletteNonempty!=='boolean'||!finite(extraScale))
    throw Error('Explicit root matrix, source skin palette flag and extraScale required');
  const raw=matrix3x4.map(f),s=f(extraScale);
  const m=skinPaletteNonempty?[...raw.slice(0,3),...raw.slice(6,9),...raw.slice(3,6).map(x=>-x),...raw.slice(9)]:raw.slice();
  for(let i=0;i<9;i++)m[i]=mul(m[i],s);
  return m;
}

// 683cc0 stores roots first, then each parent's children in original node order.
// The source node indices remain available for GLTF joints and viewer node maps.
export function nativeCharacterPoseLayout(nodes){
  if(!Array.isArray(nodes)||nodes.length>32767)throw Error('Bounded source node array required');
  const children=nodes.map(()=>[]),roots=[];
  nodes.forEach((n,i)=>{
    if(!n||!Number.isInteger(n.parent)||n.parent< -1||n.parent>=nodes.length||n.parent===i)
      throw Error('Explicit acyclic source parent indices required');
    if(n.parent<0)roots.push(i);else children[n.parent].push(i);
  });
  if(children.some(c=>c.length>255))throw Error('Native child count exceeds uint8 range');
  const order=roots.slice();for(let i=0;i<order.length;i++)order.push(...children[order[i]]);
  if(order.length!==nodes.length)throw Error('Source hierarchy contains a cycle');
  const inverse=Array(nodes.length);order.forEach((source,native)=>inverse[source]=native);
  return {nativeToSourceNodeIndex:order,sourceToNativeNodeIndex:inverse,rootCount:roots.length,
    parentIndices:order.map(i=>nodes[i].parent<0?-1:inverse[nodes[i].parent]),
    childCounts:order.map(i=>children[i].length),boneNames:order.map(i=>nodes[i].name??null)};
}

// 6e5138 uses original squared quaternion components for its diagonals, and
// normalized components for cross terms. Keep this measured operation order.
// This is intentionally not a generic GLTF quaternion normalization policy.
export function nativeCharacterLocalPoseMatrix({rotation,translation,scale,matrix}){
  if(matrix!==undefined||!vec(rotation,4)||!vec(translation,3)||!vec(scale,3))
    throw Error('Explicit local quaternion/translation/scale required; matrix-form nodes are unverified');
  let [x,y,z,w]=rotation.map(f);const [sx,sy,sz]=scale.map(f),xx=mul(x,x),yy=mul(y,y),zz=mul(z,z);
  const length=f(Math.sqrt(madd(w,w,add(add(yy,xx),zz))));
  let w2=2;
  if(length!==0){const r=f(1/length);x=mul(r,x);y=mul(r,y);z=mul(r,z);w2=mul(mul(w,-2),r);}
  const x2=add(x,x),y2=add(y,y),xx2=add(xx,xx),yy2=add(yy,yy),zz2=add(zz,zz);
  const xy=mul(x2,y),xz=mul(x2,z),yz=mul(z,y2),zw=mul(z,w2),xw=mul(x,w2),yw=mul(y,w2),oneX=sub(1,xx2);
  return [mul(sub(1,add(yy2,zz2)),sx),mul(sub(xy,zw),sx),mul(add(xz,yw),sx),
    mul(add(xy,zw),sy),mul(sub(oneX,zz2),sy),mul(sub(yz,xw),sy),
    mul(sub(xz,yw),sz),mul(add(yz,xw),sz),mul(sub(oneX,yy2),sz),...translation.map(f)];
}

function composePose(parent,local,translationFma=false){
  const out=Array(12);
  for(let c=0;c<3;c++)for(let r=0;r<3;r++)
    out[c*3+r]=madd(parent[6+r],local[c*3+2],madd(parent[3+r],local[c*3+1],mul(parent[r],local[c*3])));
  for(let r=0;r<3;r++)out[9+r]=add(madd(parent[6+r],local[11],translationFma?
    madd(parent[3+r],local[10],mul(parent[r],local[9])):add(mul(parent[r],local[9]),mul(parent[3+r],local[10]))),parent[9+r]);
  return out;
}

// Whole 6e5978 chooses mode1: bone matrices are model-space, even when the
// separately stored renderer root includes world translation / Rx(+90deg).
// Supply exact source TRS or an explicitly sampled animation pose in source order.
export function nativeCharacterWorldPose(nodes){
  const layout=nativeCharacterPoseLayout(nodes),world=[];
  for(let i=0;i<layout.nativeToSourceNodeIndex.length;i++){
    const local=nativeCharacterLocalPoseMatrix(nodes[layout.nativeToSourceNodeIndex[i]]),parent=layout.parentIndices[i];
    world.push(parent<0?local:composePose(world[parent],local));
  }
  return {...layout,boneMatrices3x4:world};
}

// 6e3654 applies the separate root once; 8a7904..8a79e4 then forms worldBone*IBM.
// palette.nodeIndex uses the native layout. This is the position palette before
// the optional normal palette and upload. It does not sample or choose animations.
export function nativeCharacterSkinPalette({rootMatrix3x4,boneMatrices3x4,palette}){
  if(!vec(rootMatrix3x4,12)||!Array.isArray(boneMatrices3x4)||!boneMatrices3x4.every(m=>vec(m,12))||!Array.isArray(palette))
    throw Error('Explicit post-callback root, model-space bone matrices and source palette required');
  const root=rootMatrix3x4.map(f),worldBoneMatrices3x4=boneMatrices3x4.map(m=>composePose(root,m.map(f)));
  const skinPaletteMatrices3x4=palette.map(p=>{
    if(!Number.isInteger(p.nodeIndex)||p.nodeIndex<0||p.nodeIndex>=worldBoneMatrices3x4.length||!vec(p.inverseBind3x4,12))
      throw Error('Palette joint index or inverse-bind matrix is outside the supplied source skeleton');
    return composePose(worldBoneMatrices3x4[p.nodeIndex],p.inverseBind3x4.map(f),true);
  });
  return {worldBoneMatrices3x4,skinPaletteMatrices3x4};
}

// Direct contract for scene-character-orientation.nativeApplyBoneOrientationRequests.
// Do not rotate every local bone by Rx(+90) or multiply root into these bone matrices.
export function nativeCharacterOrientationPoseInputs({matrix3x4,skinPaletteNonempty,extraScale,nodes,requests}){
  if(!Array.isArray(requests))throw Error('Explicit orientation requests required');
  const pose=nativeCharacterWorldPose(nodes);
  return {rootMatrix3x4:nativeCharacterSkinRootBasis({matrix3x4,skinPaletteNonempty,extraScale}),
    boneMatrices3x4:pose.boneMatrices3x4,boneNames:pose.boneNames,parentIndices:pose.parentIndices,requests};
}
