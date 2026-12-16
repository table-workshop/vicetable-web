import * as THREE from 'three';

/** Placement and shared procedural helpers for the tree geometry. */

export interface Instance {
  matrix: THREE.Matrix4;
  color?: THREE.Color;
}

export const TAU = Math.PI * 2;
export const BASE_Y = 0.54;
export const TREE_HEIGHT = 3.44;
export const GOLDEN_ANGLE = 2.39996;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Original tree radius profile: a slightly irregular, organic fir silhouette. */
export function treeRadius(value: number, angle: number) {
  const v = clamp01(value);
  const taper = 1 - Math.pow(v, 0.95);
  return (
    (0.035 + 1.32 * taper) *
    (1 +
      0.04 * Math.sin(angle * 3 + v * 6.1) +
      0.028 * Math.cos(angle * 5 - v * 12))
  );
}

/** Same LCG used for the foliage, ornaments and bows in the source scene. */
export function lcg(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Mulberry32, used by the light cloud. */
export function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pose(
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  rotY = 0,
  rotX = 0,
  rotZ = 0,
) {
  const euler = new THREE.Euler(rotX, rotY, rotZ, 'YXZ');
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(euler),
    new THREE.Vector3(sx, sy, sz),
  );
}

export function addInstances(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
  items: Instance[],
) {
  if (!items.length) return;
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  for (let i = 0; i < items.length; i++) {
    const item = items[i]!;
    mesh.setMatrixAt(i, item.matrix);
    if (item.color) mesh.setColorAt(i, item.color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  parent.add(mesh);
}
