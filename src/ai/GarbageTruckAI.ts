import * as THREE from 'three';
import type { AssetManager } from '../core/AssetManager';

export type TruckPhase = 'idle' | 'warning' | 'active';

const TRUCK_ROUTE: Array<[number, number]> = [
  [-48, -48],
  [0, -48],
  [0, 0],
  [48, 0],
  [48, 48],
  [0, 48],
  [0, 0],
  [-48, 0],
];

export class GarbageTruckAI {
  public phase: TruckPhase = 'idle';
  public warningSecondsLeft = 0;
  public pos = new THREE.Vector3(-48, 0, -48);
  public mesh: THREE.Object3D;

  private wpIdx = 0;
  private activeTimer = 0;
  private lastTriggeredDay = -1;
  private beaconLight: THREE.PointLight;
  private captureCooldown = 0;

  constructor(scene: THREE.Scene, assets: AssetManager) {
    const cloned = assets.cloneModel('/assets/models/vehicles/garbage_truck.glb');
    if (cloned) {
      this.mesh = cloned;
    } else {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 2.8, 6.8),
        new THREE.MeshStandardMaterial({ color: 0xf28705 })
      );
      box.position.y = 1.4;
      this.mesh = box;
    }
    this.mesh.visible = false;
    this.beaconLight = new THREE.PointLight(0xff8a34, 18, 16);
    this.beaconLight.position.set(0, 3.4, -2.2);
    this.mesh.add(this.beaconLight);
    scene.add(this.mesh);
  }

  triggerEarlyDispatch(warningSec = 10): void {
    if (this.phase !== 'idle') return;
    this.phase = 'warning';
    this.warningSecondsLeft = warningSec;
  }

  update(
    dt: number,
    timeSec: number,
    gameTimeMinutes: number,
    playerPos: THREE.Vector3,
    isDisguised: boolean,
    callbacks: {
      onWarningTick: (secs: number) => void;
      onCaptured: () => void;
      onPatrolFinished: () => void;
    }
  ): void {
    this.captureCooldown = Math.max(0, this.captureCooldown - dt);

    // Every morning at 06:00 -> 60 real seconds before 07:00 arrival!
    const dayNumber = Math.floor(gameTimeMinutes / 1440);
    const hour = (gameTimeMinutes % 1440) / 60;
    if (this.phase === 'idle' && hour >= 6.0 && hour < 6.5 && this.lastTriggeredDay !== dayNumber) {
      this.lastTriggeredDay = dayNumber;
      this.phase = 'warning';
      this.warningSecondsLeft = 60;
    }

    if (this.phase === 'warning') {
      this.warningSecondsLeft -= dt;
      callbacks.onWarningTick(Math.max(0, Math.ceil(this.warningSecondsLeft)));
      if (this.warningSecondsLeft <= 0) {
        this.phase = 'active';
        this.activeTimer = 75;
        this.wpIdx = 0;
        this.pos.set(TRUCK_ROUTE[0][0], 0, TRUCK_ROUTE[0][1]);
        this.mesh.position.copy(this.pos);
        this.mesh.visible = true;
      }
      return;
    }

    if (this.phase === 'active') {
      this.activeTimer -= dt;
      this.beaconLight.intensity = Math.sin(timeSec * 14) > 0 ? 22 : 4;

      // Steer along collection route (slight pull toward player if nearby!)
      const [tx, tz] = TRUCK_ROUTE[this.wpIdx];
      let targetX = tx;
      let targetZ = tz;
      const distPlayer = this.pos.distanceTo(playerPos);
      if (distPlayer < 16 && !isDisguised) {
        targetX = playerPos.x;
        targetZ = playerPos.z;
      }

      const dx = targetX - this.pos.x;
      const dz = targetZ - this.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.5 && distPlayer >= 16) {
        this.wpIdx = (this.wpIdx + 1) % TRUCK_ROUTE.length;
      } else if (dist > 0.1) {
        const speed = distPlayer < 16 && !isDisguised ? 7.8 : 6.4;
        this.pos.x += (dx / dist) * speed * dt;
        this.pos.z += (dz / dist) * speed * dt;
        this.mesh.position.copy(this.pos);
        // Model front faces -Z in glTF
        this.mesh.rotation.y = Math.atan2(-dx, -dz);
      }

      // Capture check!
      if (distPlayer < 3.4 && this.captureCooldown <= 0) {
        this.captureCooldown = 14;
        callbacks.onCaptured();
      }

      if (this.activeTimer <= 0) {
        this.phase = 'idle';
        this.mesh.visible = false;
        callbacks.onPatrolFinished();
      }
    }
  }
}
