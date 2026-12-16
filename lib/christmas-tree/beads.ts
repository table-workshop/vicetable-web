import * as THREE from 'three';

import { type Instance, addInstances, pose, treeRadius } from './math';

export function buildBeads(
  tree: THREE.Group,
  baseY: number,
  height: number,
  random: () => number,
) {
  const beads: Instance[] = [];
  const material = new THREE.MeshStandardMaterial({
    metalness: 0.55,
    roughness: 0.28,
    envMapIntensity: 1.25,
  });

  for (let i = 0; i < 19; i++) {
    const level = 0.12 + (0.72 * i) / 19 + (random() - 0.5) * 0.04;
    const angle = i * 2.39 - 1.1;
    const span = 0.7 + random() * 0.72;
    const arc = treeRadius(level, angle) * span;
    const steps = Math.max(5, Math.floor(arc / 0.035));
    const sag = 0.068 + random() * 0.054;
    for (let h = 0; h <= steps; h++) {
      const progress = h / steps;
      const theta = angle + span * progress;
      const v = level + 0.03 * progress;
      const radius =
        treeRadius(v, theta) *
        (0.94 + 0.057 * Math.sin(progress * Math.PI));
      const y =
        baseY + height * v - sag * 4 * progress * (1 - progress);
      const scale = (h % 4 === 0 ? 0.013 : 0.0085) * (1 - 0.28 * level);
      beads.push({
        matrix: pose(
          Math.cos(theta) * radius,
          y,
          Math.sin(theta) * radius,
          scale,
          scale,
          scale,
        ),
        color: new THREE.Color(h % 4 === 0 ? 0xe8d2ac : 0xcba05e),
      });
    }
  }

  addInstances(tree, new THREE.SphereGeometry(1, 8, 6), material, beads);
}
