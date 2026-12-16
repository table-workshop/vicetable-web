import * as THREE from 'three';

export function makeEnvironment(renderer: THREE.WebGLRenderer) {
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
