import * as THREE from 'three';

export function buildStar(tree: THREE.Group, baseY: number, height: number) {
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
