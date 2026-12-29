import * as THREE from 'three';

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  life: number;
  size: number;
  color: THREE.Color;
  gravity: number;
}

export class ParticleSystem {
  private readonly maxParticles = 240;
  private particles: Particle[] = [];
  private instanced: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();

  constructor(scene: THREE.Scene) {
    const geo = new THREE.DodecahedronGeometry(0.16, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    this.instanced = new THREE.InstancedMesh(geo, mat, this.maxParticles);
    this.instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.instanced.frustumCulled = false;

    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        age: 0,
        life: 1,
        size: 1,
        color: new THREE.Color(0xc5ff3d),
        gravity: -8,
      });
      this.dummy.position.set(0, -100, 0);
      this.dummy.scale.setScalar(0.0001);
      this.dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this.dummy.matrix);
      this.instanced.setColorAt(i, new THREE.Color(0xc5ff3d));
    }
    scene.add(this.instanced);
  }

  emitBurst(
    origin: THREE.Vector3 | [number, number, number],
    count: number,
    colorHex: number,
    speed = 4.5,
    size = 1.0,
    life = 0.75,
    gravity = -9.5
  ): void {
    const ox = Array.isArray(origin) ? origin[0] : origin.x;
    const oy = Array.isArray(origin) ? origin[1] : origin.y;
    const oz = Array.isArray(origin) ? origin[2] : origin.z;
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.pos.set(ox + (Math.random() - 0.5) * 0.35, oy + (Math.random() - 0.5) * 0.25, oz + (Math.random() - 0.5) * 0.35);
      const a = Math.random() * Math.PI * 2;
      const up = 0.3 + Math.random() * 0.9;
      const sp = speed * (0.4 + Math.random() * 0.8);
      p.vel.set(Math.cos(a) * sp, up * sp, Math.sin(a) * sp);
      p.age = 0;
      p.life = life * (0.7 + Math.random() * 0.5);
      p.size = size * (0.65 + Math.random() * 0.7);
      p.color.setHex(colorHex);
      p.gravity = gravity;
      spawned++;
      if (spawned >= count) break;
    }
  }

  emitSmellCloud(origin: [number, number, number], radius: number): void {
    this.emitBurst(origin, 28, 0xc5ff3d, radius * 0.55, 2.2, 2.2, 0.8);
    this.emitBurst(origin, 14, 0xad65ff, radius * 0.35, 1.8, 2.0, 1.1);
  }

  update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.dummy.position.set(0, -100, 0);
        this.dummy.scale.setScalar(0.0001);
        this.dummy.updateMatrix();
        this.instanced.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      const t = 1 - p.age / p.life;
      this.dummy.position.copy(p.pos);
      this.dummy.scale.setScalar(Math.max(0.01, p.size * t));
      this.dummy.rotation.x += dt * 3;
      this.dummy.rotation.y += dt * 2;
      this.dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this.dummy.matrix);
      this.instanced.setColorAt(i, p.color);
    }
    if (dirty) {
      this.instanced.instanceMatrix.needsUpdate = true;
      if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    }
  }
}
