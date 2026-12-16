import * as THREE from 'three';

import type { ChristmasTreeController, TreeLightMode } from './contract';

import { BASE_Y, TREE_HEIGHT, lcg } from './math';

import { buildFoliage } from './foliage';

import { buildOrnaments } from './ornaments';

import { buildBeads } from './beads';

import { buildBows } from './bows';

import { buildLights } from './lights';

import { buildStar } from './star';

import { createBurst } from './starburst';

import { makeEnvironment } from './environment';

const NEEDLE_URL = '/christmas/pine-needles.png';

export async function createChristmasTree(
  canvas: HTMLCanvasElement,
): Promise<ChristmasTreeController> {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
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
    NEEDLE_URL,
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
  const pixelRatio = Math.min(window.devicePixelRatio, 2);
  let lastFrame = 0;
  let active = false;

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motionQuery.matches;

  function setSize() {
    const width = Math.max(1, canvas.clientWidth || Math.round(canvas.getBoundingClientRect().width));
    const height = Math.max(1, canvas.clientHeight || Math.round(canvas.getBoundingClientRect().height));
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    (burst.material.uniforms.uScreenHeight as { value: number }).value = height * pixelRatio * 4.27;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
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
