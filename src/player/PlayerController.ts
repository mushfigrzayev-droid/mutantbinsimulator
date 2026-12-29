import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { InputState } from '../core/InputManager';
import type { EventBus } from '../core/EventBus';
import type { AudioManager } from '../core/AudioManager';
import { DumpsterCharacter } from './DumpsterCharacter';
import { Inventory } from './Inventory';
import { PlayerStats } from './PlayerStats';

export const PLAYER_TUNING = {
  normalSpeed: 7.5,
  boostSpeed: 13.8,
  jumpVelocity: 7.4, // ~1.35m height under -19.62 gravity
  baseMass: 42,
  selfRightCooldown: 2.0,
};

export class PlayerController {
  public body!: RAPIER.RigidBody;
  public mainCollider!: RAPIER.Collider;
  public readonly character: DumpsterCharacter;
  public readonly inventory = new Inventory();
  public readonly stats = new PlayerStats();

  private physics: PhysicsWorld;
  private events: EventBus;
  private audio: AudioManager;

  // Render interpolation state
  private prevPos = new THREE.Vector3(0, 0.85, 8);
  private currPos = new THREE.Vector3(0, 0.85, 8);
  private prevQuat = new THREE.Quaternion();
  private currQuat = new THREE.Quaternion();

  // Gameplay state
  public isGrounded = false;
  public isTipped = false;
  public isDisguised = false;
  public currentSpeed = 0;
  public distanceTraveled = 0;
  public airTime = 0;
  public weatherFrictionMult = 1.0;
  public windForce = new THREE.Vector3();

  private jumpsRemaining = 1;
  private lastGroundSpeed = 0;
  private impactCooldown = 0;
  private yawHeading = 0;
  private lastAppliedWeight = -1;

  constructor(physics: PhysicsWorld, events: EventBus, audio: AudioManager) {
    this.physics = physics;
    this.events = events;
    this.audio = audio;
    this.character = new DumpsterCharacter();
  }

  spawn(pos: [number, number, number]): void {
    const R = this.physics.rapier;
    const rbDesc = R.RigidBodyDesc.dynamic()
      .setTranslation(pos[0], pos[1], pos[2])
      .setLinearDamping(0.55)
      .setAngularDamping(2.6)
      .setCcdEnabled(true);

    this.body = this.physics.world.createRigidBody(rbDesc);

    // Simplified compound colliders (never using high-poly visual mesh!)
    // 1. Main lower weighted tub box (low center of mass for fun stability)
    const tubDesc = R.ColliderDesc.cuboid(0.58, 0.44, 0.44)
      .setTranslation(0, 0.0, 0)
      .setMass(PLAYER_TUNING.baseMass * 0.75)
      .setFriction(0.35)
      .setRestitution(0.15);
    this.mainCollider = this.physics.world.createCollider(tubDesc, this.body);

    // 2. Four smooth caster sphere footpads at bottom so climbing slopes/curbs/ramps feels buttery!
    const wheelOffsets: Array<[number, number, number]> = [
      [-0.44, -0.45, -0.32],
      [0.44, -0.45, -0.32],
      [-0.44, -0.45, 0.32],
      [0.44, -0.45, 0.32],
    ];
    for (const [wx, wy, wz] of wheelOffsets) {
      const wheelCol = R.ColliderDesc.ball(0.13)
        .setTranslation(wx, wy, wz)
        .setMass(PLAYER_TUNING.baseMass * 0.0625)
        .setFriction(0.18)
        .setRestitution(0.08);
      this.physics.world.createCollider(wheelCol, this.body);
    }

    this.prevPos.set(pos[0], pos[1], pos[2]);
    this.currPos.set(pos[0], pos[1], pos[2]);
    this.prevQuat.identity();
    this.currQuat.identity();
    this.character.group.position.copy(this.currPos);
    this.character.group.quaternion.copy(this.currQuat);
    this.syncMassWithInventory();
  }

  teleportSafe(pos: [number, number, number]): void {
    this.body.setTranslation({ x: pos[0], y: pos[1], z: pos[2] }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    this.prevPos.set(pos[0], pos[1], pos[2]);
    this.currPos.set(pos[0], pos[1], pos[2]);
    this.prevQuat.identity();
    this.currQuat.identity();
    this.isDisguised = false;
  }

  getPosition(out = new THREE.Vector3()): THREE.Vector3 {
    const t = this.body.translation();
    return out.set(t.x, t.y, t.z);
  }

  getForwardVector(out = new THREE.Vector3()): THREE.Vector3 {
    const r = this.body.rotation();
    const q = new THREE.Quaternion(r.x, r.y, r.z, r.w);
    return out.set(0, 0, -1).applyQuaternion(q).setY(0).normalize();
  }

  syncMassWithInventory(): void {
    this.inventory.setMaxCapacity(this.stats.getCapacityKg());
    const weight = this.inventory.getCurrentWeight();
    if (Math.abs(weight - this.lastAppliedWeight) < 0.05) return;
    this.lastAppliedWeight = weight;
    const totalMass = PLAYER_TUNING.baseMass + weight * 0.7;
    this.mainCollider.setMass(totalMass * 0.78);
  }

  fixedUpdate(fixedDt: number, input: InputState, cameraYaw: number): void {
    this.prevPos.copy(this.currPos);
    this.prevQuat.copy(this.currQuat);
    this.syncMassWithInventory();

    const t = this.body.translation();
    const r = this.body.rotation();
    const lv = this.body.linvel();
    const q = new THREE.Quaternion(r.x, r.y, r.z, r.w);

    // Out-of-bounds / fall recovery safety
    if (t.y < -6) {
      this.teleportSafe([0, 1.5, 8]);
      return;
    }

    // 1. Ground raycast check (multi-point for reliable slope & ramp detection)
    const upVec = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    this.isTipped = upVec.y < 0.58;

    const rayHit = this.physics.castRay(
      { x: t.x, y: t.y - 0.15, z: t.z },
      { x: 0, y: -1, z: 0 },
      0.66,
      this.body
    );
    const wasGrounded = this.isGrounded;
    this.isGrounded = rayHit !== null && !this.isTipped;

    if (this.isGrounded) {
      if (!wasGrounded && this.airTime > 0.35) {
        const impactStrength = Math.min(1, Math.abs(lv.y) / 14);
        this.audio.playMetalImpact(impactStrength);
        this.character.impulseLid(impactStrength * 6.5);
        this.events.emit('player:impact', { speed: Math.abs(lv.y), position: [t.x, t.y, t.z] });
      }
      this.airTime = 0;
      this.jumpsRemaining = this.stats.getUpgradeLevel('double_jump') > 0 ? 2 : 1;
    } else {
      this.airTime += fixedDt;
    }

    // 2. Toggle Disguise [C]
    if (input.disguisePressed) {
      this.isDisguised = !this.isDisguised;
      this.character.setLidClosed(this.isDisguised);
      this.audio.playLid(!this.isDisguised);
      this.events.emit('player:disguise', { active: this.isDisguised });
    }

    // 3. Lid toggle [F]
    if (input.lidPressed && !this.isDisguised) {
      const opened = this.character.toggleLid();
      this.audio.playLid(opened);
    }

    // 4. Self-Right [R]
    if (input.selfRightPressed && this.stats.isReady('self_right')) {
      const gyroLvl = this.stats.getUpgradeLevel('gyro_stability');
      const cd = Math.max(0.8, PLAYER_TUNING.selfRightCooldown - gyroLvl * 0.45);
      this.stats.startCooldown('self_right', cd);
      this.body.setTranslation({ x: t.x, y: t.y + 0.55, z: t.z }, true);
      const upright = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.yawHeading);
      this.body.setRotation({ x: upright.x, y: upright.y, z: upright.z, w: upright.w }, true);
      this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      this.body.applyImpulse({ x: 0, y: 120, z: 0 }, true);
      this.character.impulseLid(6.5);
      this.audio.playMetalImpact(0.5);
    }

    // 5. Weight-dependent handling parameters
    // Empty dumpster: faster, nimbler, bouncier, tips a bit more eagerly!
    // Full dumpster: slightly slower top speed, heavier ramming, much more stable!
    const weightRatio = this.inventory.getWeightRatio(); // 0..1
    const speedUpgrade = 1 + this.stats.getUpgradeLevel('turbo_wheels') * 0.15;
    const steerUpgrade = 1 + this.stats.getUpgradeLevel('improved_steering') * 0.20;
    const turboBuff = this.stats.hasBuff('turbo_mode') ? 1.45 : 1.0;
    const giantBuff = this.stats.hasBuff('giant_form') ? 1.15 : 1.0;

    const isBoosting =
      !this.isDisguised &&
      input.boostHeld &&
      (Math.abs(input.moveX) > 0.05 || Math.abs(input.moveY) > 0.05) &&
      this.stats.useEnergy(24 * fixedDt);

    const baseTop = (isBoosting ? PLAYER_TUNING.boostSpeed : PLAYER_TUNING.normalSpeed) * speedUpgrade * turboBuff * giantBuff;
    const maxSpeed = baseTop * (1.06 - weightRatio * 0.22);

    this.stats.tick(fixedDt, isBoosting);
    this.character.setCamo(this.stats.hasBuff('invisibility'));

    // 6. Camera-relative directional movement via physics forces!
    const moveMag = Math.hypot(input.moveX, input.moveY);
    const camForward = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    const camRight = new THREE.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
    const desiredDir = new THREE.Vector3()
      .addScaledVector(camForward, input.moveY)
      .addScaledVector(camRight, input.moveX);

    if (desiredDir.lengthSq() > 0.001) desiredDir.normalize();

    const mass = this.body.mass();
    const horizVel = new THREE.Vector3(lv.x, 0, lv.z);
    const horizSpeed = horizVel.length();
    this.currentSpeed = horizSpeed;
    this.distanceTraveled += horizSpeed * fixedDt;

    if (this.isDisguised) {
      // Smoothly brake to a halt so civilians think we're a stationary bin
      this.body.setLinvel({ x: lv.x * 0.82, y: lv.y, z: lv.z * 0.82 }, true);
    } else if (!this.isTipped) {
      const accelStrength = (this.isGrounded ? 18.5 : 6.2) * this.weatherFrictionMult;
      if (input.brakeHeld && this.isGrounded) {
        const driftFactor = this.stats.getUpgradeLevel('drift_master') > 0 ? 0.94 : 0.84;
        this.body.setLinvel({ x: lv.x * driftFactor, y: lv.y, z: lv.z * driftFactor }, true);
        if (horizSpeed > 4.5) this.character.impulseLid(2.5 * fixedDt);
      } else if (moveMag > 0.04) {
        const targetVel = desiredDir.clone().multiplyScalar(maxSpeed * Math.min(1, moveMag));
        const dvx = targetVel.x - lv.x;
        const dvz = targetVel.z - lv.z;
        this.body.applyImpulse(
          {
            x: dvx * mass * Math.min(1, accelStrength * fixedDt),
            y: 0,
            z: dvz * mass * Math.min(1, accelStrength * fixedDt),
          },
          true
        );

        // Smoothly steer dumpster yaw toward movement direction
        const targetYaw = Math.atan2(-desiredDir.x, -desiredDir.z);
        const curForward = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
        const curYaw = Math.atan2(-curForward.x, -curForward.z);
        let diff = targetYaw - curYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yawHeading = curYaw;
        const turnTorque = diff * 18 * steerUpgrade * (1.05 - weightRatio * 0.15);
        this.body.applyTorqueImpulse({ x: 0, y: turnTorque * mass * fixedDt, z: 0 }, true);
      } else if (this.isGrounded) {
        // Gentle coasting rolling resistance
        const drag = Math.pow(0.06, fixedDt * this.weatherFrictionMult);
        this.body.setLinvel({ x: lv.x * (0.9 + 0.1 * drag), y: lv.y, z: lv.z * (0.9 + 0.1 * drag) }, true);
      }

      // Gameplay-friendly upright spring stabilization (allows funny leans & tipping on wild hits, but stays controllable!)
      const gyroBonus = 1 + this.stats.getUpgradeLevel('gyro_stability') * 0.45 + weightRatio * 0.35;
      const worldUp = new THREE.Vector3(0, 1, 0);
      const tiltAxis = new THREE.Vector3().crossVectors(upVec, worldUp);
      const tiltAngle = tiltAxis.length();
      if (tiltAngle > 0.005 && tiltAngle < 0.72) {
        tiltAxis.normalize();
        const rightingStrength = (this.isGrounded ? 16 : 9) * gyroBonus;
        this.body.applyTorqueImpulse(
          {
            x: tiltAxis.x * tiltAngle * rightingStrength * mass * fixedDt,
            y: 0,
            z: tiltAxis.z * tiltAngle * rightingStrength * mass * fixedDt,
          },
          true
        );
      }
    }

    // 7. Wind force (weather interaction!)
    if (this.windForce.lengthSq() > 0.001 && !this.isDisguised) {
      const windResist = 1 - weightRatio * 0.55;
      this.body.applyImpulse(
        {
          x: this.windForce.x * windResist * mass * fixedDt,
          y: 0,
          z: this.windForce.z * windResist * mass * fixedDt,
        },
        true
      );
    }

    // 8. Aerial Propulsion buff (Balloon + Fire Extinguisher recipe)
    if (this.stats.hasBuff('aerial_propulsion') && input.jumpHeld && !this.isDisguised) {
      this.body.applyImpulse({ x: 0, y: 24 * mass * fixedDt, z: 0 }, true);
    }

    // 9. Jumping (with Double Jump upgrade + Balloon low-grav feel)
    if (input.jumpPressed && !this.isDisguised && this.jumpsRemaining > 0) {
      const isDouble = !this.isGrounded;
      if (!isDouble || this.stats.useEnergy(12)) {
        this.jumpsRemaining--;
        const jumpVel = PLAYER_TUNING.jumpVelocity * (1.06 - weightRatio * 0.14);
        this.body.setLinvel({ x: lv.x, y: jumpVel, z: lv.z }, true);
        this.character.impulseLid(7.5);
        this.audio.playJump(isDouble);
        this.events.emit('player:jump', { isDouble });
      }
    }

    // 10. Sudden impact detection (speed drop -> metallic clang + possible item spill!)
    this.impactCooldown = Math.max(0, this.impactCooldown - fixedDt);
    const speedDrop = this.lastGroundSpeed - horizSpeed;
    if (speedDrop > 5.8 && this.impactCooldown <= 0) {
      this.impactCooldown = 0.45;
      this.audio.playMetalImpact(Math.min(1, speedDrop / 12));
      this.character.impulseLid(6.0);
      this.events.emit('player:impact', { speed: speedDrop, position: [t.x, t.y, t.z] });
    }
    this.lastGroundSpeed = horizSpeed;

    // 11. Smell Cloud [X]
    if (input.smellPressed && !this.isDisguised && this.stats.isReady('smell')) {
      if (this.stats.useEnergy(16)) {
        const lvl = this.stats.getUpgradeLevel('smell_cloud');
        this.stats.startCooldown('smell', Math.max(4, 8 - lvl * 1.2));
        this.character.triggerChomp();
        this.audio.playEject();
        this.events.emit('player:smell', {
          position: [t.x, t.y + 0.4, t.z],
          radius: 7 + lvl * 2.5,
        });
      }
    }

    // 12. Special Mutation Ability [G]
    if (input.abilityPressed && !this.isDisguised && this.stats.isReady('special')) {
      if (this.stats.getUpgradeLevel('giant_form') > 0 && this.stats.useEnergy(35)) {
        this.stats.startCooldown('special', 24);
        this.stats.addBuff('giant_form', 12);
        this.events.emit('player:ability', { abilityId: 'giant_form' });
      } else if (this.stats.getUpgradeLevel('temp_invisibility') > 0 && this.stats.useEnergy(25)) {
        this.stats.startCooldown('special', 14);
        this.stats.addBuff('invisibility', 8);
        this.events.emit('player:ability', { abilityId: 'invisibility' });
      } else if (this.stats.useEnergy(18)) {
        // Default electromagnetic vacuum pulse available right away (scales with upgrades!)
        this.stats.startCooldown('special', 9);
        this.stats.addBuff('electromagnetic_pull', 6 + this.stats.getUpgradeLevel('magnetic_attraction') * 3);
        this.events.emit('player:ability', { abilityId: 'magnetic_pull' });
      }
    }

    // Update current physics transform for interpolation
    const nt = this.body.translation();
    const nr = this.body.rotation();
    this.currPos.set(nt.x, nt.y, nt.z);
    this.currQuat.set(nr.x, nr.y, nr.z, nr.w);
  }

  renderUpdate(alpha: number, frameDt: number, steerInput: number, rainIntensity: number): void {
    // Interpolate rigid body transform smoothly between fixed physics steps
    this.character.group.position.lerpVectors(this.prevPos, this.currPos, alpha);
    this.character.group.quaternion.slerpQuaternions(this.prevQuat, this.currQuat, alpha);

    const lv = this.body.linvel();
    const fwd = this.getForwardVector();
    const signedSpeed = lv.x * fwd.x + lv.z * fwd.z;

    this.character.updateVisuals(
      frameDt,
      signedSpeed,
      steerInput,
      lv.y,
      this.isDisguised,
      this.stats.hasBuff('giant_form'),
      this.stats.getUpgradeLevel('increased_capacity')
    );

    this.audio.updateRolling(this.currentSpeed, this.isGrounded && !this.isDisguised, rainIntensity);
  }
}
