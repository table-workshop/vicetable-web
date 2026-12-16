import * as THREE from 'three';

import { TAU } from './math';

export function createBurst(scene: THREE.Scene) {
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
