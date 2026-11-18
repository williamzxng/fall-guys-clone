import * as THREE from './vendor/three.module.js';

const capacity = 192;
const geometry = new THREE.SphereGeometry(1, 10, 8);
geometry.userData.shared = true;
const material = new THREE.MeshLambertMaterial({color: 0xffffff});
const transform = new THREE.Object3D();
const cream = new THREE.Color('#fff2b3'), white = new THREE.Color('#fffdf7');

// Keep the little takeoff clouds in one submission even when a crowd jumps together.
export function puffClouds(world) {
  const batch = new THREE.InstancedMesh(geometry, material, capacity);
  batch.count = 0;
  batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  batch.frustumCulled = false;
  world.add(batch);
  const live = [];

  function emit(bean, type, impact, jump, count) {
    const trail = type === 'trail';
    const room = capacity - live.length - (bean.id === 0 ? 0 : 24);
    for (let i = 0; i < Math.min(count, room); i++) {
      const angle = 2 * Math.PI * i / count + Math.random() * 0.4;
      const radius = jump ? 0.22 : 0.05;
      const speed = impact ? 3 : jump ? 1.8 : 0.8;
      const ttl = (trail ? 0.28 : jump ? 0.44 : 0.3) + Math.random() * 0.18;
      live.push({
        x: bean.x + Math.sin(angle) * radius, y: bean.y + 0.12, z: bean.z + Math.cos(angle) * radius,
        vx: Math.sin(angle) * speed - (bean.vx || 0) * 0.06, vz: Math.cos(angle) * speed - (bean.vz || 0) * 0.06,
        vy: impact ? 1.6 : trail ? 0.15 : 0.55, ttl, age: 0,
        size: type === 'step' ? 0.065 : trail ? 0.1 : 0.14 + Math.random() * 0.065,
        color: impact ? cream : white
      });
    }
  }

  function update(dt) {
    let count = 0;
    for (const puff of live) {
      puff.age += dt;
      if (puff.age >= puff.ttl) continue;
      puff.x += puff.vx * dt;
      puff.z += puff.vz * dt;
      puff.y += puff.vy * dt;
      puff.vy -= dt * 0.4;
      const age = puff.age / puff.ttl;
      const size = puff.size * Math.min(1, 0.6 + age * 4) * (1 - age ** 2);
      transform.position.set(puff.x, puff.y, puff.z);
      transform.scale.set(size * 1.1, size * 0.85, size);
      transform.updateMatrix();
      batch.setMatrixAt(count, transform.matrix);
      batch.setColorAt(count, puff.color);
      live[count++] = puff;
    }
    live.length = batch.count = count;
    if (count) {
      batch.instanceMatrix.needsUpdate = true;
      batch.instanceColor.needsUpdate = true;
    }
  }
  return {emit, update};
}
