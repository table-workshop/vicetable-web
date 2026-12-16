import * as THREE from 'three';

import { GOLDEN_ANGLE, TAU, mulberry32, treeRadius } from './math';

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

export function buildLights(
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
