import * as THREE from 'three';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type RAPIER from '@dimforge/rapier3d-compat';

export class ThirdPersonCamera {
  public yaw = 0;
  public pitch = 0.28;
  public distance = 4.6;
  public minDistance = 2.6;
  public maxDistance = 8.5;
  public baseHeight = 2.15;
  public baseFov = 65;

  private currentPos = new THREE.Vector3(0, 3.2, 13);
  private currentLook = new THREE.Vector3(0, 1.2, 8);
  private currentDistance = 4.6;
  private shakeIntensity = 0;

  public sensitivity = 1.0;
  public reducedMotion = false;

  addShake(amount: number): void {
    if (this.reducedMotion) return;
    this.shakeIntensity = Math.min(0.45, this.shakeIntensity + amount);
  }

  update(
    dt: number,
    camera: THREE.PerspectiveCamera,
    targetWorldPos: THREE.Vector3,
    playerSpeed: number,
    lookDX: number,
    lookDY: number,
    wheelDelta: number,
    physics: PhysicsWorld,
    playerBody: RAPIER.RigidBody
  ): void {
    const sens = 0.0028 * this.sensitivity;
    this.yaw -= lookDX * sens;
    this.pitch = Math.max(-0.22, Math.min(1.15, this.pitch + lookDY * sens));

    if (wheelDelta !== 0) {
      this.distance = Math.max(
        this.minDistance,
        Math.min(this.maxDistance, this.distance + Math.sign(wheelDelta) * 0.45)
      );
    }

    // Horizon-stable anchor above player (ignores dumpster tipping/rolling!)
    const pivot = new THREE.Vector3(
      targetWorldPos.x,
      targetWorldPos.y + this.baseHeight * 0.62,
      targetWorldPos.z
    );

    const horizDist = Math.cos(this.pitch) * this.distance;
    const vertOffset = Math.sin(this.pitch) * this.distance + this.baseHeight * 0.35;
    const idealOffset = new THREE.Vector3(
      Math.sin(this.yaw) * horizDist,
      vertOffset,
      Math.cos(this.yaw) * horizDist
    );

    // Camera-wall collision raycast prevention!
    const rayDir = idealOffset.clone().normalize();
    const maxDist = idealOffset.length();
    const hit = physics.castRay(
      { x: pivot.x, y: pivot.y, z: pivot.z },
      { x: rayDir.x, y: rayDir.y, z: rayDir.z },
      maxDist,
      playerBody
    );

    const safeDist = hit ? Math.max(1.15, hit.distance - 0.35) : maxDist;
    const recoverRate = hit ? 22 : 7.5;
    this.currentDistance += (safeDist - this.currentDistance) * Math.min(1, dt * recoverRate);

    const desiredPos = pivot.clone().addScaledVector(rayDir, this.currentDistance);
    desiredPos.y = Math.max(0.45, desiredPos.y);

    // Smooth spring follow
    const posLerp = Math.min(1, dt * (this.reducedMotion ? 16 : 11));
    this.currentPos.lerp(desiredPos, posLerp);
    this.currentLook.lerp(pivot, Math.min(1, dt * 15));

    // Impact shake
    const shakeVec = new THREE.Vector3();
    if (this.shakeIntensity > 0.002) {
      shakeVec.set(
        (Math.random() - 0.5) * this.shakeIntensity,
        (Math.random() - 0.5) * this.shakeIntensity,
        (Math.random() - 0.5) * this.shakeIntensity
      );
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.6);
    }

    camera.position.copy(this.currentPos).add(shakeVec);
    camera.up.set(0, 1, 0);
    camera.lookAt(this.currentLook);

    // Dynamic velocity-based FOV punch
    const targetFov = this.reducedMotion
      ? this.baseFov
      : this.baseFov + Math.min(14, Math.max(0, playerSpeed - 4) * 1.15);
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
    }
  }
}
