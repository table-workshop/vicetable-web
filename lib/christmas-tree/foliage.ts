import * as THREE from 'three';

import { type Instance, GOLDEN_ANGLE, TAU, addInstances, pose, treeRadius } from './math';

/** A lightly folded 4×8 plane that acts as one three-dimensional bough. */
function makeBranchGeometry() {
  const geometry = new THREE.PlaneGeometry(1, 1, 4, 8);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const along = position.getY(i) + 0.5;
    const fold = (1 - 4 * x * x) * 0.07 * Math.sin(along * Math.PI);
    const arch = -0.115 * Math.sin(along * Math.PI) + 0.065 * along ** 3;
    position.setXYZ(
      i,
      x + 0.055 * along ** 2,
      arch + fold - 0.085 * Math.abs(x) * along,
      along,
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function buildFoliage(
  tree: THREE.Group,
  baseY: number,
  height: number,
  random: () => number,
  needleTexture: THREE.Texture,
) {
  const branches: Instance[] = [];

  // 23 golden-angle tiers of boughs: a full central bough, four pairs of
  // side boughs and one tip bough per branch.
  for (let layer = 0; layer < 23; layer++) {
    const level = layer / 23;
    const count = Math.round(17 - 11 * level);
    const ringAngle = layer * GOLDEN_ANGLE;
    for (let branch = 0; branch < count; branch++) {
      const angle =
        ringAngle +
        (TAU * (branch + (random() - 0.5) * 0.7)) / count;
      const v = THREE.MathUtils.clamp(
        level +
          (random() - 0.5) * 0.055 +
          0.019 * Math.sin(angle * 2.4 + layer * 0.8),
        0,
        0.98,
      );
      const reach = treeRadius(v, angle) * (0.84 + 0.24 * random());
      const tilt = 0.19 + 0.46 * random() - 0.3 * v;
      const y = baseY + v * height + reach * 0.53 * Math.sin(tilt);
      const tint = new THREE.Color().setHSL(
        0.16 + random() * 0.12,
        0.07 + random() * 0.08,
        0.79 + random() * 0.19,
      );
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const yaw = Math.PI / 2 - angle;
      const rootOffset = 0.12 * reach;
      const branchLength = 0.88 * reach;

      branches.push({
        matrix: pose(
          -rootOffset * cosA,
          y,
          -rootOffset * sinA,
          0.095 + 0.42 * reach,
          reach,
          branchLength / Math.cos(tilt),
          yaw,
          tilt,
          (random() - 0.5) * 0.78,
        ),
        color: tint,
      });

      for (let pair = 0; pair < 4; pair++) {
        const along = 0.12 + pair * 0.205 + (random() - 0.5) * 0.06;
        for (const side of [-1, 1]) {
          const twigAngle = angle + side * (0.4 + random() * 0.91);
          const scale =
            (0.1 + 0.53 * reach) *
            (1 - along * 0.38) *
            (0.84 + 0.34 * random());
          const radial = rootOffset + along * branchLength;
          const twigY =
            y -
            reach * 0.098 * Math.sin(along * Math.PI) -
            Math.tan(tilt) * along * branchLength;
          const twigColor = tint
            .clone()
            .multiplyScalar(0.89 + 0.29 * random());
          const twigTilt =
            (pair % 2 === 0
              ? 0.58 + 0.68 * random()
              : -0.3 + 0.73 * random()) -
            0.14 * v;

          branches.push({
            matrix: pose(
              radial * cosA,
              twigY,
              radial * sinA,
              scale * (0.45 + 0.26 * random()),
              scale,
              scale,
              Math.PI / 2 - twigAngle,
              twigTilt,
              side * (0.25 + random() * 0.94),
            ),
            color: twigColor,
          });
        }
      }

      // A slightly raised tip bough finishes every tier.
      const tipAlong = 0.77 + random() * 0.12;
      const tipScale = 0.12 + 0.31 * reach;
      const tipY =
        y -
        branchLength * tipAlong * Math.tan(tilt) -
        0.063 * reach;
      branches.push({
        matrix: pose(
          (rootOffset + tipAlong * branchLength) * cosA,
          tipY,
          (rootOffset + tipAlong * branchLength) * sinA,
          tipScale * 0.61,
          tipScale,
          tipScale,
          yaw + random() * 0.56 - 0.28,
          0.73 + 0.51 * random() - 0.48 * v,
          (random() - 0.5) * 0.64,
        ),
        color: tint,
      });
    }
  }

  const branchMaterial = new THREE.MeshStandardMaterial({
    map: needleTexture,
    color: 0xa5d6c2,
    roughness: 0.87,
    side: THREE.DoubleSide,
    alphaTest: 0.22,
    metalness: 0,
  });
  addInstances(tree, makeBranchGeometry(), branchMaterial, branches);

  // Dark interior cone so gaps between boughs never expose the background.
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const radialSegments = 37;
  const heightSegments = 32;
  for (let yIndex = 0; yIndex <= heightSegments; yIndex++) {
    const v = yIndex / heightSegments;
    for (let rIndex = 0; rIndex < radialSegments; rIndex++) {
      const angle = (rIndex / radialSegments) * TAU;
      const radius =
        treeRadius(v, angle) *
        (0.3 +
          0.1 * random() +
          0.07 * Math.sin(yIndex * 2.29 + angle * 4));
      positions.push(
        Math.cos(angle) * radius,
        baseY + v * height + 0.036 * Math.sin(angle * 5 + yIndex),
        Math.sin(angle) * radius,
      );
      const color = new THREE.Color(0x243e29).multiplyScalar(
        0.67 + random() * 0.37,
      );
      colors.push(color.r, color.g, color.b);
      if (yIndex < heightSegments) {
        const a = yIndex * radialSegments + rIndex;
        const b = yIndex * radialSegments + ((rIndex + 1) % radialSegments);
        indices.push(
          a,
          a + radialSegments,
          b,
          b,
          a + radialSegments,
          b + radialSegments,
        );
      }
    }
  }
  const coreGeometry = new THREE.BufferGeometry();
  coreGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  coreGeometry.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(colors, 3),
  );
  coreGeometry.setIndex(indices);
  coreGeometry.computeVertexNormals();
  tree.add(
    new THREE.Mesh(
      coreGeometry,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 1,
        side: THREE.DoubleSide,
      }),
    ),
  );
}
