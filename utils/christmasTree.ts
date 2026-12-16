import * as THREE from 'three';

/**
 * Christmas tree ported from the "松影平安夜" parlour scene (Three.js r172).
 * The tree is rebuilt from the original procedural geometry, materials and
 * point-light shader, then rendered into a small transparent canvas so it can
 * live on any page without loading the rest of that scene.
 */

export type TreeLightMode = 'warm' | 'wave' | 'vintage' | 'off';

export interface ChristmasTreeController {
  setMode: (mode: TreeLightMode) => void;
  burstStar: () => void;
  snapshot: () => string;
  dispose: () => void;
}

export interface ChristmasTreeOptions {
  /** Feeds `uPixelRatio`; capped at 2. */
  pixelRatio?: number;
  /** Override the tree needle texture (defaults to the bundled original sprite). */
  needleTextureUrl?: string;
}

interface Instance {
  matrix: THREE.Matrix4;
  color?: THREE.Color;
}

interface RibbonSample {
  center: THREE.Vector3;
  width: number;
  across: THREE.Vector3;
  front: THREE.Vector3;
}

const TAU = Math.PI * 2;
const BASE_Y = 0.54;
const TREE_HEIGHT = 3.44;
const GOLDEN_ANGLE = 2.39996;
const NEEDLE_URL = '/christmas/pine-needles.png';

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Original tree radius profile: a slightly irregular, organic fir silhouette. */
function treeRadius(value: number, angle: number) {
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
function lcg(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Mulberry32, used by the light cloud. */
function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pose(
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

function addInstances(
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

/* ------------------------------------------------------------------ */
/* Foliage                                                             */
/* ------------------------------------------------------------------ */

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

function buildFoliage(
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

/* ------------------------------------------------------------------ */
/* Ornaments                                                           */
/* ------------------------------------------------------------------ */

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

function buildOrnaments(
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

/* ------------------------------------------------------------------ */
/* Bead swags & velvet bows                                            */
/* ------------------------------------------------------------------ */

function buildBeads(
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

function buildBows(tree: THREE.Group, baseY: number, height: number) {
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

/* ------------------------------------------------------------------ */
/* ~1,300 luminous points                                              */
/* ------------------------------------------------------------------ */

function createLightMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIgnite: { value: 0 },
      uMode: { value: 0 },
      uStarburst: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uScreenHeight: { value: 1080 },
    },
    vertexShader: `
      attribute float aPhase;
      attribute float aSize;
      attribute float aHeightNorm;
      attribute vec3 aAltColor;
      varying float vPhase;
      varying float vBrightness;
      varying float vGlint;
      varying vec3 vColor;
      uniform float uTime;
      uniform float uIgnite;
      uniform float uMode;
      uniform float uStarburst;
      uniform float uScreenHeight;

      void main() {
        vPhase = aPhase;
        float reveal = smoothstep(aHeightNorm - .10, aHeightNorm + .035, uIgnite * 1.1)
                     * smoothstep(0., .035, uIgnite);
        float temper = fract(aPhase * 7.617);
        float pulse = .5 + .5 * sin(uTime * (.75 + .75 * temper) + aPhase);
        float brightness = .57 + .49 * temper + .15 * pulse;
        vGlint = step(.85, fract(aPhase * 3.703)) * pow(pulse, 3.8) + uStarburst * .55;
        vec3 warmGold = mix(vec3(1., .32, .058), vec3(1., .70, .31), temper);

        if (uMode > 0.5 && uMode < 1.5) {
          float wave = .5 + .5 * sin(aHeightNorm * 15. - uTime * 2.7 + .5 * sin(aPhase));
          brightness = .33 + .93 * wave * wave + .12 * pulse;
          vColor = mix(warmGold, vec3(1., .90, .66), wave);
        } else if (uMode >= 1.5 && uMode < 2.5) {
          vColor = mix(aAltColor, vec3(1., .73, .39), .045);
          brightness = .68 + .29 * pulse;
        } else {
          vColor = warmGold;
        }

        brightness += uStarburst * (.35 + .5 * pulse);
        vBrightness = brightness * reveal * 1.40;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uScreenHeight * .175 / max(1., -mvPosition.z), 3., 94.)
                     * (.82 + .18 * reveal + uStarburst * .14) * (1. + .87 * vGlint);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying float vPhase;
      varying float vBrightness;
      varying float vGlint;
      varying vec3 vColor;

      void main() {
        if (vBrightness < 0.01) discard;
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        float tilt = .64 * sin(vPhase * 4.);
        vec2 bulb = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt)) * uv * (1. + .87 * vGlint);
        float fil = exp(-dot(bulb * vec2(1.25, .81), bulb * vec2(1.25, .81)) * 164.);
        float glass = exp(-dot(bulb, bulb) * 68.);
        float aura = .205 * exp(-d * d * 16.) * (1. - smoothstep(.3, .5, d));
        vec2 spoke = mat2(.985, -.174, .174, .985) * uv;
        float rays = (exp(-abs(spoke.x) * 95. - abs(spoke.y) * 5.)
                     + exp(-abs(spoke.y) * 95. - abs(spoke.x) * 5.))
                     * vGlint * (1. - smoothstep(.37, .50, d));
        vec3 filament = mix(vColor, vec3(1., .89, .56), .32);
        vec3 light = filament * fil * 3.5 + vColor * (.82 * glass + aura + 1.45 * rays);
        gl_FragColor = vec4(light * vBrightness, 1.);
      }
    `,
  });
}

function buildLights(
  tree: THREE.Group,
  baseY: number,
  height: number,
) {
  const positions: number[] = [];
  const phases: number[] = [];
  const sizes: number[] = [];
  const heights: number[] = [];
  const altColors: number[] = [];
  const palette = [
    new THREE.Color(0xea5746),
    new THREE.Color(0xfbc162),
    new THREE.Color(0x76c693),
    new THREE.Color(0x7ca8d4),
    new THREE.Color(0xffdfa7),
  ];

  // 13 garlands twining down the tree; each bulb group is joined by a fine wire.
  const garlandRandom = mulberry32(18091224);
  const wirePoints: THREE.Vector3[] = [];
  for (let garland = 0; garland < 13; garland++) {
    const bulbs = Math.round(14 - 0.8 * garland);
    for (let slot = 0; slot < bulbs; slot++) {
      const level = 0.055 + garland * 0.066 + (garlandRandom() - 0.5) * 0.08;
      const startAngle =
        ((slot + garlandRandom() * 0.72) / bulbs) * TAU + garland * 2.4;
      const angleSpan = (garlandRandom() - 0.48) * 1.13;
      const levelSpan = (garlandRandom() - 0.48) * 0.158;
      const sag = 0.013 + garlandRandom() * 0.045;
      const phase = garlandRandom() * TAU;
      const radiusScale = 0.795 + garlandRandom() * 0.085;
      const count = 3 + Math.floor(garlandRandom() * 6);
      let previous: THREE.Vector3 | undefined;

      for (let n = 0; n < count; n++) {
        const travel = (n + 0.2 + 0.55 * garlandRandom()) / (count - 0.04);
        const angle =
          startAngle +
          angleSpan * travel +
          0.047 * Math.sin(travel * 5 + phase);
        const v = THREE.MathUtils.clamp(
          level +
            levelSpan * travel -
            sag * Math.sin(travel * Math.PI) +
            0.014 * (garlandRandom() - 0.5),
          0.052,
          0.977,
        );
        const scale = Math.min(
          1.059,
          radiusScale +
            0.224 * Math.sin(Math.PI * travel) +
            0.062 * Math.cos(travel * 4.7 + phase) +
            0.082 * (garlandRandom() - 0.5),
        );
        const reach = treeRadius(v, angle) * scale;
        const x = Math.cos(angle) * reach;
        const z = Math.sin(angle) * reach;
        const y = baseY + v * height;
        const point = new THREE.Vector3(x, y, z);
        if (previous) wirePoints.push(previous, point);
        previous = point;

        positions.push(x, y - 0.008 - garlandRandom() * 0.015, z);
        phases.push(garlandRandom() * TAU);
        sizes.push(
          0.59 +
            0.62 * garlandRandom() +
            0.26 * Math.pow(garlandRandom(), 3),
        );
        heights.push(v);
        const color = palette[(n + garland + slot) % palette.length]!;
        altColors.push(color.r, color.g, color.b);
      }
    }
  }

  tree.add(
    new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(wirePoints),
      new THREE.LineBasicMaterial({ color: 0x393a2d }),
    ),
  );

  // 286 scattered fairy lights.
  for (let i = 0; i < 286; i++) {
    const v = 0.075 + 0.865 * (1 - Math.sqrt(garlandRandom()));
    const angle = -0.66 + 4.47 * ((i * 0.61803399 + garlandRandom() * 0.07) % 1);
    const reach = treeRadius(v, angle) * (0.971 + 0.078 * garlandRandom());
    positions.push(Math.cos(angle) * reach, baseY + v * height, Math.sin(angle) * reach);
    phases.push(garlandRandom() * TAU);
    sizes.push(
      0.69 +
        0.51 * garlandRandom() +
        0.22 * Math.pow(garlandRandom(), 3),
    );
    heights.push(v);
    const color = palette[i % palette.length]!;
    altColors.push(color.r, color.g, color.b);
  }

  // 860 drifting micro-sparkles give the canopy its warm Christmas bokeh.
  const dustRandom = mulberry32(12241908);
  for (let i = 0; i < 860; i++) {
    const v = 0.035 + 0.945 * (1 - Math.sqrt(dustRandom()));
    const angle = i * GOLDEN_ANGLE + dustRandom() * 0.71;
    const reach = treeRadius(v, angle) * (0.91 + 0.2 * dustRandom());
    positions.push(Math.cos(angle) * reach, baseY + v * height, Math.sin(angle) * reach);
    heights.push(v);
    phases.push(dustRandom() * TAU);
    sizes.push(
      0.27 +
        0.24 * dustRandom() +
        0.14 * Math.pow(dustRandom(), 3),
    );
    const color = palette[i % palette.length]!;
    altColors.push(color.r, color.g, color.b);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  geometry.setAttribute(
    'aHeightNorm',
    new THREE.Float32BufferAttribute(heights, 1),
  );
  geometry.setAttribute(
    'aAltColor',
    new THREE.Float32BufferAttribute(altColors, 3),
  );

  const material = createLightMaterial();
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  const viewport = new THREE.Vector4();
  points.onBeforeRender = (renderer) => {
    renderer.getCurrentViewport(viewport);
    const screenHeight = material.uniforms.uScreenHeight as { value: number };
    screenHeight.value = viewport.w;
  };
  tree.add(points);
  return { material, points };
}

/* ------------------------------------------------------------------ */
/* Tree-top star                                                       */
/* ------------------------------------------------------------------ */

function buildStar(tree: THREE.Group, baseY: number, height: number) {
  const starGroup = new THREE.Group();
  starGroup.position.set(0, baseY + height + 0.14, 0);
  tree.add(starGroup);

  const gold = new THREE.MeshStandardMaterial({
    color: 0xd0a258,
    metalness: 0.78,
    roughness: 0.27,
  });

  const outer = new THREE.Shape();
  outer.moveTo(0, 0.025);
  outer.quadraticCurveTo(-0.047, 0.08, -0.029, 0.114);
  outer.lineTo(0, 0.251);
  outer.lineTo(0.029, 0.114);
  outer.quadraticCurveTo(0.047, 0.08, 0, 0.025);

  const cutout = new THREE.Path();
  cutout.moveTo(0, 0.057);
  cutout.quadraticCurveTo(0.027, 0.088, 0.017, 0.113);
  cutout.lineTo(0, 0.19);
  cutout.lineTo(-0.017, 0.113);
  cutout.quadraticCurveTo(-0.027, 0.088, 0, 0.057);
  outer.holes.push(cutout);

  const starGeometry = new THREE.ExtrudeGeometry(outer, {
    depth: 0.014,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelThickness: 0.0026,
    bevelSize: 0.0024,
    curveSegments: 8,
  });
  const rays = new THREE.InstancedMesh(starGeometry, gold, 8);
  const transform = new THREE.Object3D();
  for (let i = 0; i < 8; i++) {
    transform.rotation.z = (i * Math.PI) / 4;
    transform.scale.set(i % 2 ? 0.82 : 1, i % 2 ? 0.71 : 1, 1);
    transform.updateMatrix();
    rays.setMatrixAt(i, transform.matrix);
  }
  rays.instanceMatrix.needsUpdate = true;
  rays.computeBoundingSphere();
  starGroup.add(rays);

  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.053, 0.009, 8, 32),
    gold,
  );
  haloRing.position.z = 0.022;
  starGroup.add(haloRing);

  const coreMaterial = new THREE.MeshStandardMaterial({
    color: 0xffeab5,
    emissive: 0xffcb73,
    emissiveIntensity: 1.4,
    roughness: 0.16,
    metalness: 0.23,
    flatShading: true,
  });
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.059, 0),
    coreMaterial,
  );
  core.scale.z = 0.68;
  core.position.z = 0.024;
  starGroup.add(core);

  const starLight = new THREE.PointLight(0xffd278, 1.5, 5.2, 1.7);
  starLight.position.set(0, 0, 0.2);
  starGroup.add(starLight);

  return { starGroup, coreMaterial, starLight };
}

/* ------------------------------------------------------------------ */
/* Star-magic burst                                                    */
/* ------------------------------------------------------------------ */

function createBurst(scene: THREE.Scene) {
  const count = 95;
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const ages = new Float32Array(count);
  const lifetimes = new Float32Array(count);
  const alphas = new Float32Array(count);
  const sizes = new Float32Array(count);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xffe592) },
      uScreenHeight: { value: 1080 },
    },
    vertexShader: `
      attribute float aAlpha;
      attribute float aSize;
      varying float vAlpha;
      uniform float uScreenHeight;
      void main() {
        vAlpha = aAlpha;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uScreenHeight * 2.2 / max(1., -mvPosition.z), 3.0, 48.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      uniform vec3 uColor;
      void main() {
        if (vAlpha < 0.01) discard;
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        vec2 spoke = mat2(.985, -.174, .174, .985) * uv;
        float core = exp(-dot(uv, uv) * 42.);
        float rays = (exp(-abs(spoke.x) * 46. - abs(spoke.y) * 6.)
                     + exp(-abs(spoke.y) * 46. - abs(spoke.x) * 6.))
                     * (1. - smoothstep(.28, .50, d));
        float halo = exp(-d * d * 13.) * (1. - smoothstep(.30, .50, d)) * .36;
        float light = core * 1.25 + rays * .95 + halo;
        gl_FragColor = vec4(uColor * (0.86 + light * 0.6), clamp(light * vAlpha * 0.92, 0., 1.));
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  points.renderOrder = 5;
  scene.add(points);

  let active = false;

  function spawn(origin: THREE.Vector3) {
    for (let i = 0; i < count; i++) {
      const start = i * 3;
      // A loose golden halo that spills downward over the needles like stardust.
      // Keeping the spray beneath the star prevents particles clipping at the canvas top.
      const theta = Math.random() * TAU;
      const halo = 0.1 + Math.random() * 0.38;
      positions[start] = origin.x + Math.cos(theta) * halo * 0.95;
      positions[start + 1] = origin.y + Math.sin(theta) * halo * 0.68 - Math.random() * 0.08;
      positions[start + 2] = origin.z + Math.sin(theta * 1.7) * halo * 0.22;
      velocities[start] = Math.cos(theta) * (0.16 + Math.random() * 0.5) + (Math.random() - 0.5) * 0.34;
      velocities[start + 1] = 0.3 - Math.random() * 1.02;
      velocities[start + 2] = (Math.random() - 0.5) * 0.3;
      ages[i] = -Math.random() * 0.2;
      lifetimes[i] = 1.4 + Math.random() * 1.05;
      sizes[i] = 0.04 + Math.random() * 0.075;
      alphas[i] = 0;
    }
    geometry.attributes.position!.needsUpdate = true;
    geometry.attributes.aAlpha!.needsUpdate = true;
    geometry.attributes.aSize!.needsUpdate = true;
    points.visible = true;
    active = true;
  }

  function update(dt: number, elapsed: number) {
    if (!active) return;
    let alive = false;
    const drag = Math.max(0, 1 - 1.05 * dt);
    for (let i = 0; i < count; i++) {
      ages[i]! += dt;
      const age = ages[i]!;
      if (age < 0) {
        alphas[i] = 0;
        continue;
      }
      if (age >= lifetimes[i]!) {
        alphas[i] = 0;
        continue;
      }
      alive = true;
      const start = i * 3;
      positions[start]! += velocities[start]! * dt;
      positions[start + 1]! += velocities[start + 1]! * dt;
      positions[start + 2]! += velocities[start + 2]! * dt;
      velocities[start]! *= drag;
      velocities[start + 1] = velocities[start + 1]! * drag - 1.08 * dt;
      velocities[start + 2]! *= drag;
      const life = age / lifetimes[i]!;
      const fade = Math.sin(Math.min(1, life) * Math.PI);
      const twinkle = 0.68 + 0.32 * Math.sin(elapsed * 11 + i * 2.73);
      alphas[i] = fade * twinkle;
    }
    geometry.attributes.position!.needsUpdate = true;
    geometry.attributes.aAlpha!.needsUpdate = true;
    if (!alive) {
      active = false;
      points.visible = false;
    }
  }

  function reset() {
    active = false;
    points.visible = false;
    alphas.fill(0);
    geometry.attributes.aAlpha!.needsUpdate = true;
  }

  return { spawn, update, reset, material };
}

/* ------------------------------------------------------------------ */
/* A small candle-lit room baked to a PMREM environment                */
/* ------------------------------------------------------------------ */

function makeEnvironment(renderer: THREE.WebGLRenderer) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0d1a17);
  const plane = new THREE.PlaneGeometry(1, 1);
  const materials: THREE.Material[] = [];

  function panel(
    color: number,
    intensity: number,
    x: number,
    y: number,
    z: number,
    rotationY: number,
    width: number,
    height: number,
  ) {
    const material = new THREE.MeshBasicMaterial({ color });
    material.color.multiplyScalar(intensity);
    materials.push(material);
    const mesh = new THREE.Mesh(plane, material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotationY;
    mesh.scale.set(width, height, 1);
    envScene.add(mesh);
  }

  // Fireplace / warm room key, golden practicals, evening window and
  // deep green bounce. These are what the glass baubles reflect.
  panel(0xffd2a0, 3.1, 3.2, 2.4, 2.8, -0.7, 4.4, 4.6);
  panel(0xff9d43, 5.2, 0.3, 1.4, 3.8, 0, 1.9, 2.8);
  panel(0x6ed0ff, 1.8, -4.2, 2.8, -1.2, Math.PI / 2.3, 4.4, 5.4);
  panel(0x1f654b, 0.9, -3.6, 1.4, 3.0, Math.PI / 3.2, 4.0, 4.2);
  panel(0xff9dc8, 0.55, 2.8, 4.2, -3.0, -1.1, 2.8, 2.8);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshBasicMaterial({ color: 0x21130e }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.8;
  envScene.add(floor);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(envScene, 0.035, 0.1, 50).texture;
  pmrem.dispose();
  plane.dispose();
  floor.geometry.dispose();
  (floor.material as THREE.Material).dispose();
  materials.forEach((material) => material.dispose());
  return texture;
}

/* ------------------------------------------------------------------ */
/* Public controller                                                   */
/* ------------------------------------------------------------------ */

export async function createChristmasTree(
  canvas: HTMLCanvasElement,
  options: ChristmasTreeOptions = {},
): Promise<ChristmasTreeController> {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(27, 0.75, 0.1, 60);
  camera.position.set(-1.91, 2.38, 10.67);
  camera.lookAt(-1.91, 2.2, -0.73);

  const environment = makeEnvironment(renderer);
  scene.environment = environment;
  scene.environmentIntensity = 0.48;

  // Soft room fill, warm key, cool window rim and a touch of fireplace bounce.
  const hemi = new THREE.HemisphereLight(0xffeedd, 0x12201b, 0.62);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffd7a0, 1.5);
  key.position.set(3.1, 5.7, 5.4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x78cfe8, 0.8);
  rim.position.set(-4.6, 3.6, -3.2);
  scene.add(rim);
  const hearth = new THREE.DirectionalLight(0xff9c6c, 0.38);
  hearth.position.set(2.4, 1.4, 4.0);
  scene.add(hearth);

  const treeGlow = new THREE.PointLight(0xffbe55, 1.69, 8.8, 1.7);
  treeGlow.position.set(-1.75, 2.15, 0.55);
  scene.add(treeGlow);

  const textureLoader = new THREE.TextureLoader();
  const needleTexture = await textureLoader.loadAsync(
    options.needleTextureUrl ?? NEEDLE_URL,
  );
  needleTexture.colorSpace = THREE.SRGBColorSpace;
  needleTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  needleTexture.needsUpdate = true;

  const treeGroup = new THREE.Group();
  treeGroup.position.set(-1.91, 0, -0.73);
  treeGroup.rotation.y = -0.19;
  treeGroup.scale.setScalar(1.04);
  scene.add(treeGroup);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.17, 1.4, 14),
    new THREE.MeshStandardMaterial({ color: 0x4c2d1b, roughness: 0.88 }),
  );
  trunk.position.y = 0.7;
  treeGroup.add(trunk);

  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 1.48, 0.06, 32),
    new THREE.MeshStandardMaterial({ color: 0x72191e, roughness: 0.92 }),
  );
  skirt.position.y = 0.035;
  treeGroup.add(skirt);

  // exact R5() order from the source: foliage → baubles → bead swags → bows
  const treeRandom = lcg(122519);
  buildFoliage(treeGroup, BASE_Y, TREE_HEIGHT, treeRandom, needleTexture);
  buildOrnaments(treeGroup, BASE_Y, TREE_HEIGHT, treeRandom);
  buildBeads(treeGroup, BASE_Y, TREE_HEIGHT, treeRandom);
  buildBows(treeGroup, BASE_Y, TREE_HEIGHT);

  const lights = buildLights(treeGroup, BASE_Y, TREE_HEIGHT);
  const star = buildStar(treeGroup, BASE_Y, TREE_HEIGHT);
  scene.updateMatrixWorld(true);
  const starWorld = star.starGroup.getWorldPosition(new THREE.Vector3());
  const burst = createBurst(scene);

  type ModeIndex = 0 | 1 | 2;
  let modeIndex: ModeIndex = 0;
  let targetIgnite = 1;
  let ignite = 0;
  let starburst = 0;
  let elapsed = 0;
  let raf = 0;
  let disposed = false;
  let visible = !document.hidden;
  let pixelRatio = Math.min(options.pixelRatio ?? window.devicePixelRatio ?? 1, 2);
  let lastFrame = 0;
  let active = false;

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motionQuery.matches;

  function setSize() {
    const width = Math.max(1, canvas.clientWidth || Math.round(canvas.getBoundingClientRect().width));
    const height = Math.max(1, canvas.clientHeight || Math.round(canvas.getBoundingClientRect().height));
    pixelRatio = Math.min(options.pixelRatio ?? window.devicePixelRatio ?? 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    (burst.material.uniforms.uScreenHeight as { value: number }).value = height * pixelRatio * 4.27;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const lightMat = lights.material.uniforms.uPixelRatio as { value: number };
    lightMat.value = pixelRatio;
  }

  function draw(time: number) {
    const uniforms = lights.material.uniforms;
    (uniforms.uTime as { value: number }).value = time;
    (uniforms.uIgnite as { value: number }).value = ignite;
    (uniforms.uMode as { value: number }).value = modeIndex;
    (uniforms.uStarburst as { value: number }).value = starburst;
    treeGlow.intensity =
      ignite * (1.69 + Math.sin(time * 2.4) * 0.085 + starburst * 1.25);
    star.coreMaterial.emissiveIntensity =
      ignite * (1.4 + Math.sin(time * 3.8) * 0.25 + starburst * 1.4);
    star.starLight.intensity = ignite * (1.45 + starburst * 1.5);
    star.starGroup.rotation.y = Math.sin(time * 0.85) * 0.18;
    renderer.render(scene, camera);
  }

  function renderStatic() {
    if (disposed) return;
    elapsed = 2.6;
    starburst = 0;
    draw(elapsed);
  }

  function tick(now: number) {
    raf = 0;
    if (disposed || !visible || reduced || !active) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;
    elapsed += dt;
    ignite += (targetIgnite - ignite) * Math.min(1, dt * 2.4);
    starburst = Math.max(0, starburst - dt * 0.85);
    burst.update(dt, elapsed);
    draw(elapsed);
    raf = requestAnimationFrame(tick);
  }

  function ensureLoop() {
    if (disposed || reduced || !visible) return;
    active = true;
    if (!raf) {
      lastFrame = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  function syncStatic(nextIgnite?: number) {
    if (nextIgnite !== undefined) ignite = nextIgnite;
    elapsed = 2.6;
    starburst = 0;
    draw(elapsed);
  }

  function setMode(next: TreeLightMode) {
    if (disposed) return;
    if (next === 'off') {
      targetIgnite = 0;
      starburst = 0;
      if (reduced) {
        syncStatic(0);
      } else {
        ensureLoop();
      }
      return;
    }
    const nextIndex: ModeIndex = next === 'wave' ? 1 : next === 'vintage' ? 2 : 0;
    const wasOff = targetIgnite === 0 || ignite < 0.2;
    const changed = modeIndex !== nextIndex;
    modeIndex = nextIndex;
    targetIgnite = 1;
    if (wasOff) starburst = Math.max(starburst, 1);
    else if (changed) starburst = Math.max(starburst, 0.55);
    if (reduced) {
      syncStatic(1);
    } else {
      ensureLoop();
    }
  }

  function burstStar() {
    if (disposed) return;
    starburst = Math.max(starburst, 1.35);
    if (reduced) {
      draw(elapsed);
      starburst = 0;
      return;
    }
    burst.spawn(starWorld);
    ensureLoop();
  }

  function onVisibility() {
    visible = !document.hidden;
    if (visible && !reduced) {
      lastFrame = performance.now();
      ensureLoop();
    }
  }

  function onMotionChange(event: MediaQueryListEvent) {
    reduced = event.matches;
    if (reduced) {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      active = false;
      burst.reset();
      ignite = targetIgnite;
      syncStatic();
    } else {
      ensureLoop();
    }
  }

  function onContextLost(event: Event) {
    event.preventDefault();
    active = false;
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('webglcontextlost', onContextLost);
  motionQuery.addEventListener('change', onMotionChange);

  const resizeObserver = new ResizeObserver(() => {
    setSize();
    if (reduced || !raf) {
      // Keep the first static frame in sync without restarting the loop.
      if (reduced) draw(elapsed);
    }
  });
  resizeObserver.observe(canvas);
  setSize();

  if (reduced) {
    ignite = 1;
    syncStatic();
  } else {
    ensureLoop();
  }

  return {
    setMode,
    burstStar,
    snapshot: () => {
      if (disposed) return '';
      if (reduced) draw(elapsed);
      else renderer.render(scene, camera);
      return canvas.toDataURL('image/png');
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      active = false;
      if (raf) cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      motionQuery.removeEventListener('change', onMotionChange);
      burst.reset();
      lights.points.onBeforeRender = () => {};
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material?.dispose();
      });
      needleTexture.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
