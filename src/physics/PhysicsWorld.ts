import RAPIER from '@dimforge/rapier3d-compat';

export interface RaycastHitResult {
  distance: number;
  point: { x: number; y: number; z: number };
  colliderHandle: number;
}

export class PhysicsWorld {
  public world!: RAPIER.World;
  public rapier!: typeof RAPIER;
  private gravityY = -19.62; // Snappy arcade-realistic gravity for juicy jumps & landings
  private initialized = false;

  async init(): Promise<void> {
    if (!this.initialized) {
      await RAPIER.init();
      this.rapier = RAPIER;
      this.initialized = true;
    }
    this.resetWorld();
  }

  resetWorld(): void {
    if (this.world) {
      this.world.free();
    }
    this.world = new RAPIER.World({ x: 0, y: this.gravityY, z: 0 });
  }

  setGravityScale(scale: number): void {
    this.world.gravity = { x: 0, y: this.gravityY * scale, z: 0 };
  }

  step(fixedDt: number): void {
    this.world.timestep = fixedDt;
    this.world.step();
  }

  createStaticBox(
    hx: number,
    hy: number,
    hz: number,
    px: number,
    py: number,
    pz: number,
    rotEuler?: { x: number; y: number; z: number },
    friction = 0.85,
    restitution = 0.08
  ): RAPIER.Collider {
    const rbDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(px, py, pz);
    if (rotEuler) {
      // YXZ/XYZ simple quaternion from Euler (for ramps)
      const q = eulerToQuat(rotEuler.x, rotEuler.y, rotEuler.z);
      rbDesc.setRotation(q);
    }
    const rb = this.world.createRigidBody(rbDesc);
    const colDesc = RAPIER.ColliderDesc.cuboid(hx, hy, hz)
      .setFriction(friction)
      .setRestitution(restitution);
    return this.world.createCollider(colDesc, rb);
  }

  createDynamicBox(
    hx: number,
    hy: number,
    hz: number,
    px: number,
    py: number,
    pz: number,
    mass = 5,
    friction = 0.65,
    restitution = 0.25
  ): { body: RAPIER.RigidBody; collider: RAPIER.Collider } {
    const rbDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(px, py, pz)
      .setLinearDamping(0.35)
      .setAngularDamping(0.45);
    const body = this.world.createRigidBody(rbDesc);
    const colDesc = RAPIER.ColliderDesc.cuboid(hx, hy, hz)
      .setMass(mass)
      .setFriction(friction)
      .setRestitution(restitution);
    const collider = this.world.createCollider(colDesc, body);
    return { body, collider };
  }

  createDynamicSphere(
    radius: number,
    px: number,
    py: number,
    pz: number,
    mass = 2,
    friction = 0.5,
    restitution = 0.55
  ): { body: RAPIER.RigidBody; collider: RAPIER.Collider } {
    const rbDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(px, py, pz)
      .setLinearDamping(0.25)
      .setAngularDamping(0.3);
    const body = this.world.createRigidBody(rbDesc);
    const colDesc = RAPIER.ColliderDesc.ball(radius)
      .setMass(mass)
      .setFriction(friction)
      .setRestitution(restitution);
    const collider = this.world.createCollider(colDesc, body);
    return { body, collider };
  }

  castRay(
    origin: { x: number; y: number; z: number },
    dir: { x: number; y: number; z: number },
    maxToi: number,
    excludeBody?: RAPIER.RigidBody
  ): RaycastHitResult | null {
    const ray = new RAPIER.Ray(origin, dir);
    const hit = this.world.castRay(
      ray,
      maxToi,
      true,
      undefined,
      undefined,
      undefined,
      excludeBody
    );
    if (!hit) return null;
    const pt = ray.pointAt(hit.timeOfImpact);
    return {
      distance: hit.timeOfImpact,
      point: { x: pt.x, y: pt.y, z: pt.z },
      colliderHandle: hit.collider.handle,
    };
  }

  getActiveBodyCount(): number {
    let count = 0;
    this.world.forEachRigidBody((b) => {
      if (b.isDynamic() && !b.isSleeping()) count++;
    });
    return count;
  }

  removeBody(body: RAPIER.RigidBody): void {
    if (this.world.getRigidBody(body.handle)) {
      this.world.removeRigidBody(body);
    }
  }
}

function eulerToQuat(x: number, y: number, z: number): { x: number; y: number; z: number; w: number } {
  const c1 = Math.cos(x / 2);
  const c2 = Math.cos(y / 2);
  const c3 = Math.cos(z / 2);
  const s1 = Math.sin(x / 2);
  const s2 = Math.sin(y / 2);
  const s3 = Math.sin(z / 2);
  return {
    x: s1 * c2 * c3 + c1 * s2 * s3,
    y: c1 * s2 * c3 - s1 * c2 * s3,
    z: c1 * c2 * s3 + s1 * s2 * c3,
    w: c1 * c2 * c3 - s1 * s2 * s3,
  };
}
