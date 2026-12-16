import * as THREE from 'three';

import { type Instance, TAU, addInstances, pose, treeRadius } from './math';

function ornamentProfiles(): [number, number][][] {
  const teardrop: [number, number][] = Array.from(
    { length: 23 },
    (_, i) => {
      const angle = (i / 22) * Math.PI;
      return [0.77 * Math.sin(angle) + 0.001, -0.78 * Math.cos(angle)];
    },
  );

  return [
    [
      [0.001, -1],
      [0.13, -0.81],
      [0.27, -0.65],
      [0.46, -0.38],
      [0.56, -0.13],
      [0.59, 0.09],
      [0.55, 0.29],
      [0.45, 0.49],
      [0.28, 0.67],
      [0.11, 0.8],
      [0.1, 0.9],
      [0.001, 0.91],
    ],
    [
      [0.001, -1],
      [0.08, -0.82],
      [0.15, -0.76],
      [0.13, -0.64],
      [0.24, -0.52],
      [0.3, -0.44],
      [0.21, -0.37],
      [0.19, -0.29],
      [0.38, -0.13],
      [0.5, 0.07],
      [0.49, 0.25],
      [0.42, 0.37],
      [0.26, 0.5],
      [0.15, 0.61],
      [0.18, 0.68],
      [0.11, 0.75],
      [0.1, 0.84],
      [0.001, 0.85],
    ],
    teardrop,
    [
      [0.001, -1],
      [0.09, -0.85],
      [0.22, -0.61],
      [0.33, -0.41],
      [0.42, -0.18],
      [0.46, 0.03],
      [0.41, 0.26],
      [0.32, 0.45],
      [0.17, 0.66],
      [0.1, 0.8],
      [0.001, 0.84],
    ],
  ];
}

/** Lathe profile with a soft radial ripple so glass baubles are never sterile. */
function latheProfile(
  points: [number, number][],
  frequency: number,
  amplitude: number,
  phase: number,
) {
  const geometry = new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    60,
  );
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const angle = Math.atan2(x, z);
    const ripple = 1 + amplitude * Math.cos(frequency * angle + phase * y);
    position.setXYZ(i, x * ripple, y, z * ripple);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function buildOrnaments(
  tree: THREE.Group,
  baseY: number,
  height: number,
  random: () => number,
) {
  const profiles = ornamentProfiles();
  const shapeInstances: Instance[][] = profiles.map(() => []);
  const caps: Instance[] = [];
  const rings: Instance[] = [];
  const strings: Instance[] = [];

  const lacquer = new THREE.MeshPhysicalMaterial({
    metalness: 0.72,
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.095,
    envMapIntensity: 1.45,
  });
  const fittings = new THREE.MeshStandardMaterial({
    color: 0xd4ac64,
    metalness: 0.78,
    roughness: 0.27,
  });
  const thread = new THREE.MeshStandardMaterial({
    color: 0x96734a,
    metalness: 0.5,
    roughness: 0.42,
  });
  const palette = [
    0xb51d26, 0x9d1922, 0xdfaf61, 0xf0d6a0, 0xddccb6, 0xb36230, 0xa92426,
  ];
  const count = 76;

  for (let h = 0; h < count; h++) {
    const level =
      0.055 +
      0.863 * Math.pow((h + 0.4) / count, 1.13) +
      (random() - 0.5) * 0.046;
    const angle =
      h * 2.399963 +
      0.65 +
      0.39 * Math.sin(h * 0.43) +
      (random() - 0.5) * 0.95;
    const reach = treeRadius(level, angle) * (0.88 + 0.15 * random());
    const x = Math.cos(angle) * reach;
    const z = Math.sin(angle) * reach;
    const y = baseY + height * level;
    const kind = h % 7 === 0 ? 1 : h % 5 === 0 ? 3 : h % 3 === 0 ? 2 : 0;
    const size =
      (0.094 + random() * 0.051) *
      (1 - 0.22 * level) *
      (kind === 1 ? 1.21 : 1);
    const spin = random() * TAU;
    const color = palette[Math.floor(random() * palette.length)]!;
    const profile = profiles[kind]!;

    shapeInstances[kind]!.push({
      matrix: pose(x, y, z, size, size, size, spin),
      color: new THREE.Color(color),
    });

    const bottomY = y + size * profile[profile.length - 1]![1];
    caps.push({
      matrix: pose(x, bottomY + 0.007, z, size * 0.18, 0.02, size * 0.18, spin),
    });
    rings.push({
      matrix: pose(x, bottomY + 0.025, z, 0.013, 0.016, 0.013, spin),
    });
    const stringLength = 0.033 + random() * 0.065;
    strings.push({
      matrix: pose(
        x,
        bottomY + 0.043 + stringLength / 2,
        z,
        0.0017,
        stringLength,
        0.0017,
      ),
    });
  }

  const frequencies = [10, 12, 14, 11];
  const amplitudes = [0.053, 0.027, 0.032, 0.078];
  for (let kind = 0; kind < profiles.length; kind++) {
    const geometry = latheProfile(
      profiles[kind]!,
      frequencies[kind]!,
      amplitudes[kind]!,
      kind === 3 ? 3.4 : 0.17,
    );
    addInstances(tree, geometry, lacquer, shapeInstances[kind]!);
  }
  addInstances(
    tree,
    new THREE.CylinderGeometry(0.82, 1.05, 1, 12),
    fittings,
    caps,
  );
  addInstances(tree, new THREE.TorusGeometry(1, 0.14, 5, 12), fittings, rings);
  addInstances(
    tree,
    new THREE.CylinderGeometry(1, 1, 1, 4),
    thread,
    strings,
  );
}
