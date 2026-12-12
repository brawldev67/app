import * as THREE from '/assets/vendor/three/build/three.module.js';

// three.js (r186 Object3D.updateMatrixWorld) recomputes the world matrix of every node
// in the scene on each render, hidden or not. The battle scene keeps pooled effect
// groups (compiled area effects, recorded projectiles) hidden between uses: in a
// 3v3 match about 17,000 of 20,000 nodes were hidden and this walk alone took about
// 10 ms per frame on a desktop.
//
// A hidden node is never drawn, so its subtree can wait until it is shown again.
// When a skipped node's parent changed this pass, the node is marked so that the
// next visible pass recomputes it and its descendants (three.js passes the parent
// change down as `force`). Classes with their own updateMatrixWorld (SkinnedMesh,
// cameras) keep their own method for their subtree.
const baseUpdate = THREE.Object3D.prototype.updateMatrixWorld;

function updateVisible(node, force, root = false) {
  if (!root && node.updateMatrixWorld !== baseUpdate) {
    node.updateMatrixWorld(force);
    return;
  }
  if (node.matrixAutoUpdate) node.updateMatrix();
  if (node.matrixWorldNeedsUpdate || force) {
    if (node.matrixWorldAutoUpdate === true) {
      if (node.parent === null) node.matrixWorld.copy(node.matrix);
      else node.matrixWorld.multiplyMatrices(node.parent.matrixWorld, node.matrix);
    }
    node.matrixWorldNeedsUpdate = false;
    force = true;
    // A subtree root marked static (the terrain) passes the update down only when its
    // world matrix really changed. Inside it, nodes that move keep matrixAutoUpdate and
    // update themselves; frozen scenery keeps the world matrix it already has.
    if (node.userData.staticMatrixSubtree === true) {
      const cached = node.userData.cachedMatrixWorld;
      if (cached?.equals(node.matrixWorld)) force = false;
      else node.userData.cachedMatrixWorld = (cached ?? new THREE.Matrix4()).copy(node.matrixWorld);
    }
  }
  const children = node.children;
  for (let i = 0, count = children.length; i < count; i++) {
    const child = children[i];
    if (child.visible) updateVisible(child, force);
    else if (force) child.matrixWorldNeedsUpdate = true;
  }
}

/** Makes renderer.render() update world matrices of shown nodes only. */
export function updateShownMatricesOnly(scene) {
  scene.updateMatrixWorld = function (force) {
    updateVisible(this, force, true);
  };
  return scene;
}
