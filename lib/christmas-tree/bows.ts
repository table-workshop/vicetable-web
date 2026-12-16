import * as THREE from 'three';

import { type Instance, GOLDEN_ANGLE, TAU, addInstances, pose, treeRadius } from './math';

interface RibbonSample {
  center: THREE.Vector3;
  width: number;
  across: THREE.Vector3;
  front: THREE.Vector3;
}

export function buildBows(tree: THREE.Group, baseY: number, height: number) {
  const positions: number[] = [];
  const indices: number[] = [];
  const edgeFlags: number[] = [];
  const scratch = new THREE.Vector3();
  const rowPositions = [-1, -0.91, 0, 0.91, 1];

  function addRibbon(
    matrix: THREE.Matrix4,
    sample: (progress: number) => RibbonSample,
    segments: number,
  ) {
    const start = positions.length / 3;
    for (let segment = 0; segment <= segments; segment++) {
      const progress = segment / segments;
      const { center, width, across, front } = sample(progress);
      for (const row of rowPositions) {
        scratch
          .copy(center)
          .addScaledVector(across, row * width)
          .addScaledVector(front, (1 - row * row) * width * 0.19);
        scratch.applyMatrix4(matrix);
        positions.push(scratch.x, scratch.y, scratch.z);
      }
      if (segment !== segments) {
        for (let row = 0; row < 4; row++) {
          const a = start + segment * 5 + row;
          indices.push(a, a + 1, a + 5, a + 1, a + 6, a + 5);
          edgeFlags.push(row === 0 || row === 3 ? 1 : 0);
        }
      }
    }
  }

  const knots: Instance[] = [];
  for (let p = 0; p < 13; p++) {
    const level = 0.1 + (0.76 * p) / 13;
    const angle = 0.78 + p * GOLDEN_ANGLE;
    const reach = treeRadius(level, angle) * 0.97;
    const scale = (0.81 + 0.15 * Math.sin(p * 5.4)) * (1 - 0.2 * level);
    const base = pose(
      reach * Math.cos(angle),
      baseY + height * level,
      reach * Math.sin(angle),
      scale,
      scale,
      scale,
      Math.PI / 2 - angle,
      0.11,
      0.13 * Math.sin(p * 9.1),
    );

    knots.push({
      matrix: base.clone().multiply(new THREE.Matrix4().makeScale(0.04, 0.032, 0.029)),
    });

    for (const side of [-1, 1]) {
      const squeeze = 1 + 0.12 * Math.sin(p + side);

      // Loops: two ribbon folds bent into a bow lobe.
      addRibbon(
        base,
        (progress) => {
          const lift = Math.sin(Math.PI * progress);
          const curl = 0.38 * Math.cos(progress * Math.PI * 2);
          return {
            center: new THREE.Vector3(
              side * (0.019 + 0.135 * lift) * squeeze,
              0.038 * lift + 0.044 * Math.sin(progress * TAU),
              0.042 * lift +
                0.033 * (1 - Math.cos(progress * TAU)) +
                0.018 * Math.sin(progress * TAU),
            ),
            width: 0.018 + lift * 0.021,
            across: new THREE.Vector3(0, Math.cos(curl), Math.sin(curl)),
            front: new THREE.Vector3(0, 0, 1),
          };
        },
        20,
      );

      // Tails: two velvet strips falling away from the knot.
      addRibbon(
        base,
        (progress) => {
          const bend =
            side *
            (0.22 + 1.17 * progress + 0.7 * Math.sin(progress * TAU + p));
          return {
            center: new THREE.Vector3(
              side *
                (0.014 +
                  0.096 * progress +
                  0.031 * Math.sin(progress * TAU)),
              0.005 - progress * (side > 0 ? 0.255 : 0.189),
              0.022 +
                0.029 * Math.sin(progress * TAU + 0.4) +
                0.015 * progress,
            ),
            width: 0.022 + 0.009 * Math.sin(progress * Math.PI),
            across: new THREE.Vector3(Math.cos(bend), 0, Math.sin(bend)),
            front: new THREE.Vector3(0, 0, 1),
          };
        },
        18,
      );
    }
  }

  // The outer ribbon edges catch the light as satin trim (second material slot).
  const clothIndices: number[] = [];
  const trimIndices: number[] = [];
  for (let face = 0; face < edgeFlags.length; face++) {
    const target = edgeFlags[face] ? trimIndices : clothIndices;
    const offset = face * 6;
    target.push(
      indices[offset]!,
      indices[offset + 1]!,
      indices[offset + 2]!,
      indices[offset + 3]!,
      indices[offset + 4]!,
      indices[offset + 5]!,
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setIndex([...clothIndices, ...trimIndices]);
  geometry.addGroup(0, clothIndices.length, 0);
  geometry.addGroup(clothIndices.length, trimIndices.length, 1);
  geometry.computeVertexNormals();

  const velvet = new THREE.MeshPhysicalMaterial({
    color: 0x9c1726,
    roughness: 0.74,
    sheen: 0.65,
    sheenColor: 0xe45d5b,
    sheenRoughness: 0.66,
    side: THREE.DoubleSide,
  });
  const satinTrim = new THREE.MeshStandardMaterial({
    color: 0xd4a156,
    metalness: 0.58,
    roughness: 0.38,
    side: THREE.DoubleSide,
  });
  tree.add(new THREE.Mesh(geometry, [velvet, satinTrim]));
  addInstances(tree, new THREE.SphereGeometry(1, 12, 8), velvet, knots);
}
