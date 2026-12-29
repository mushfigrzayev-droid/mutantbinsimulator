import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { computeNextSuspicion, getSuspicionTier } from './SuspicionSystem';

export type NPCType =
  | 'civilian'
  | 'elderly'
  | 'courier'
  | 'blogger'
  | 'child'
  | 'police'
  | 'sanitation'
  | 'scientist'
  | 'restaurant'
  | 'performer'
  | 'cat'
  | 'dog';

export type NPCState =
  | 'idle'
  | 'walking'
  | 'observing'
  | 'suspicious'
  | 'investigating'
  | 'recording'
  | 'fleeing'
  | 'chasing'
  | 'distracted'
  | 'companion';

export interface CharacterLimbs {
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  tail?: THREE.Object3D;
  head?: THREE.Object3D;
}

export interface NPCAgent {
  id: string;
  type: NPCType;
  state: NPCState;
  mesh: THREE.Group;
  limbs: CharacterLimbs;
  indicator: THREE.Mesh;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
  walkPhase: number;
  suspicion: number;
  waypoints: Array<[number, number]>;
  wpIdx: number;
  stateTimer: number;
  depositCooldown: number;
  isCompanion: boolean;
  isPursuer: boolean;
}

const SIDEWALK_LOOP: Array<[number, number]> = [
  [-8.2, -14],
  [8.2, -14],
  [8.2, 14],
  [-8.2, 14],
];

const OUTER_LOOP: Array<[number, number]> = [
  [-32, -12],
  [32, -12],
  [32, 26],
  [-32, 26],
];

const NPC_PALETTES: Record<NPCType, { jacket: number; shirt: number; skin: number; hair: number; pants: number; shoes: number }> = {
  civilian: { jacket: 0x2d4f7c, shirt: 0xebeef2, skin: 0xe8bc96, hair: 0x2b1d14, pants: 0x262d38, shoes: 0x1b1c20 },
  elderly: { jacket: 0x6f5b4b, shirt: 0xd9cbb8, skin: 0xe6c3a4, hair: 0xd8dce0, pants: 0x3f3c39, shoes: 0x2a1f18 },
  courier: { jacket: 0xe86b1a, shirt: 0x1e242b, skin: 0xe3b18a, hair: 0x201814, pants: 0x202733, shoes: 0x14171c },
  blogger: { jacket: 0x7335a6, shirt: 0xf4f5f7, skin: 0xefc5a3, hair: 0x1e161c, pants: 0x1d1f26, shoes: 0xf2f4f7 },
  child: { jacket: 0x2a9dc4, shirt: 0xffe066, skin: 0xf0c7a5, hair: 0x422a18, pants: 0x354a6b, shoes: 0xd9383a },
  police: { jacket: 0x182b52, shirt: 0x89a8d0, skin: 0xe5b790, hair: 0x1f1916, pants: 0x101829, shoes: 0x111215 },
  sanitation: { jacket: 0x8cc61f, shirt: 0x2b3328, skin: 0xdfac85, hair: 0x2c221b, pants: 0x2e3b23, shoes: 0x1f1a15 },
  scientist: { jacket: 0xeef2f5, shirt: 0x2d5e7a, skin: 0xebc29e, hair: 0x524b47, pants: 0x2f3b4a, shoes: 0x1d2024 },
  restaurant: { jacket: 0x9e1b32, shirt: 0xf8f9fa, skin: 0xe4b692, hair: 0x1b1512, pants: 0x1f242c, shoes: 0x141518 },
  performer: { jacket: 0xc26e1d, shirt: 0xf5e8cf, skin: 0xe6b995, hair: 0x2e1c10, pants: 0x4a2a1a, shoes: 0x2b1d12 },
  cat: { jacket: 0xc87d38, shirt: 0xf0dcc4, skin: 0xc87d38, hair: 0x8f4f1c, pants: 0xc87d38, shoes: 0xf0dcc4 },
  dog: { jacket: 0x7a4e2a, shirt: 0xc49c74, skin: 0x7a4e2a, hair: 0x4f3018, pants: 0x7a4e2a, shoes: 0x3d2412 },
};

export interface NPCTickCallbacks {
  onDetection: (npc: NPCAgent, severity: number) => void;
  onCivilianDeposit: (npc: NPCAgent) => void;
  onPetBefriended: (animalType: 'cat' | 'dog') => void;
  onPlayerCaughtByPursuer: (npc: NPCAgent) => void;
  onDisguiseFooledNpc: (npc: NPCAgent) => void;
}

export class NPCManager {
  public agents: NPCAgent[] = [];
  private group = new THREE.Group();
  private physics: PhysicsWorld;
  private distractionPos: THREE.Vector3 | null = null;
  private distractionTimer = 0;
  private aiFrameCounter = 0;

  constructor(scene: THREE.Scene, physics: PhysicsWorld) {
    this.physics = physics;
    scene.add(this.group);
  }

  spawnInitialPopulation(): void {
    this.clear();
    const roster: Array<[NPCType, number, number, Array<[number, number]>]> = [
      ['civilian', 8.2, 2, SIDEWALK_LOOP],
      ['blogger', -8.2, 4, SIDEWALK_LOOP],
      ['elderly', 7.5, -10, SIDEWALK_LOOP],
      ['courier', 26, -12, OUTER_LOOP],
      ['child', -6, 26, [[-10, 26], [10, 26], [10, 38], [-10, 38]]],
      ['police', 18, 12, OUTER_LOOP],
      ['sanitation', -14, -12, OUTER_LOOP],
      ['scientist', -44, -42, [[-44, -42], [-52, -42], [-52, -32], [-44, -32]]],
      ['restaurant', -30, -18, [[-36, -18], [-26, -18], [-26, -24], [-36, -24]]],
      ['performer', 2, 26, [[2, 26], [4, 28], [-2, 28]]],
      ['cat', -6, 12, [[-8, 12], [-2, 16], [-12, 16]]],
      ['dog', 12, 18, [[10, 18], [16, 18], [14, 24]]],
    ];

    roster.forEach(([type, x, z, wps], i) => {
      this.spawnNPC(`npc_${type}_${i}`, type, x, z, wps, false);
    });
  }

  spawnPursuer(type: 'sanitation' | 'police' | 'scientist', spawnPos: THREE.Vector3): void {
    const activePursuers = this.agents.filter((a) => a.isPursuer).length;
    if (activePursuers >= 5) return;
    this.spawnNPC(`pursuer_${type}_${Date.now()}`, type, spawnPos.x, spawnPos.z, OUTER_LOOP, true);
  }

  clearPursuers(): void {
    for (let i = this.agents.length - 1; i >= 0; i--) {
      if (this.agents[i].isPursuer) {
        this.group.remove(this.agents[i].mesh);
        this.agents.splice(i, 1);
      }
    }
  }

  private spawnNPC(
    id: string,
    type: NPCType,
    x: number,
    z: number,
    waypoints: Array<[number, number]>,
    isPursuer: boolean
  ): void {
    const isAnimal = type === 'cat' || type === 'dog';
    const built = isAnimal ? this.buildRealisticAnimal(type) : this.buildRealisticHuman(type);
    built.root.position.set(x, 0, z);

    const ind = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    ind.position.y = isAnimal ? 0.95 : 2.18;
    ind.visible = false;
    built.root.add(ind);

    this.group.add(built.root);

    const speedMap: Partial<Record<NPCType, number>> = {
      elderly: 1.5,
      courier: 3.3,
      police: 3.9,
      sanitation: 3.0,
      scientist: 3.3,
      cat: 3.2,
      dog: 3.8,
      child: 2.9,
    };

    this.agents.push({
      id,
      type,
      state: isPursuer ? 'chasing' : 'walking',
      mesh: built.root,
      limbs: built.limbs,
      indicator: ind,
      pos: new THREE.Vector3(x, 0, z),
      yaw: 0,
      speed: speedMap[type] ?? 2.35,
      walkPhase: Math.random() * Math.PI * 2,
      suspicion: isPursuer ? 100 : 0,
      waypoints,
      wpIdx: 0,
      stateTimer: 0,
      depositCooldown: 0,
      isCompanion: false,
      isPursuer,
    });
  }

  /**
   * Articulated, realistically proportioned stylized human figure with
   * hip-pivoted legs + shoes, contoured torso + jacket lapels, shoulder-pivoted arms + hands,
   * neck, sculpted head + facial features + hair/hat, and distinct role gear.
   */
  private buildRealisticHuman(type: NPCType): { root: THREE.Group; limbs: CharacterLimbs } {
    const p = NPC_PALETTES[type];
    const root = new THREE.Group();
    const scale = type === 'child' ? 0.74 : type === 'elderly' ? 0.94 : 1.0;

    const mJacket = new THREE.MeshStandardMaterial({ color: p.jacket, roughness: 0.72 });
    const mShirt = new THREE.MeshStandardMaterial({ color: p.shirt, roughness: 0.68 });
    const mSkin = new THREE.MeshStandardMaterial({ color: p.skin, roughness: 0.58 });
    const mHair = new THREE.MeshStandardMaterial({ color: p.hair, roughness: 0.85 });
    const mPants = new THREE.MeshStandardMaterial({ color: p.pants, roughness: 0.80 });
    const mShoes = new THREE.MeshStandardMaterial({ color: p.shoes, roughness: 0.55 });
    const mDark = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.5 });

    // Pelvis / belt
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.22), mPants);
    pelvis.position.y = 0.84;
    pelvis.castShadow = true;
    root.add(pelvis);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.24), mDark);
    belt.position.y = 0.91;
    root.add(belt);

    // Articulated Legs (pivoted at hip y = 0.82)
    const makeLeg = (sx: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx, 0.82, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.28, 6, 10), mPants);
      thigh.position.y = -0.22;
      thigh.castShadow = true;
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.28, 6, 10), mPants);
      shin.position.y = -0.56;
      shin.castShadow = true;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.24), mShoes);
      shoe.position.set(0, -0.77, 0.045);
      shoe.castShadow = true;
      pivot.add(thigh, shin, shoe);
      root.add(pivot);
      return pivot;
    };
    const leftLeg = makeLeg(-0.105);
    const rightLeg = makeLeg(0.105);

    // Contoured Torso & Jacket
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.52, 0.23), mJacket);
    torso.position.y = 1.18;
    torso.castShadow = true;
    root.add(torso);

    // Inner shirt V-front & collar
    const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.245), mShirt);
    shirtFront.position.set(0, 1.24, 0.005);
    root.add(shirtFront);

    // High-vis vest stripes for sanitation workers
    if (type === 'sanitation') {
      const stripeMat = new THREE.MeshBasicMaterial({ color: 0xeef5d3 });
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.25), stripeMat);
      st.position.y = 1.08;
      root.add(st);
    }

    // Lab coat lower skirt for scientists
    if (type === 'scientist') {
      const coat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.25), mJacket);
      coat.position.y = 0.80;
      root.add(coat);
    }

    // Delivery thermal backpack for couriers
    if (type === 'courier') {
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.44, 0.28),
        new THREE.MeshStandardMaterial({ color: 0xff8a34, roughness: 0.45 })
      );
      pack.position.set(0, 1.22, -0.24);
      pack.castShadow = true;
      root.add(pack);
    }

    // Articulated Arms (pivoted at shoulder y = 1.38)
    const makeArm = (sx: number, holdPhone: boolean, holdCane: boolean) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx, 1.38, 0);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.22, 6, 8), mJacket);
      upper.position.y = -0.16;
      upper.castShadow = true;
      const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.050, 0.20, 6, 8), mJacket);
      lower.position.y = -0.40;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), mSkin);
      hand.position.y = -0.55;
      pivot.add(upper, lower, hand);

      if (holdPhone) {
        const phone = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.14, 0.02),
          new THREE.MeshBasicMaterial({ color: 0x42d9ff })
        );
        phone.position.set(0, -0.54, 0.08);
        pivot.add(phone);
      }
      if (holdCane) {
        const cane = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.016, 0.88, 8),
          new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.7 })
        );
        cane.position.set(0, -0.92, 0.08);
        pivot.add(cane);
      }
      root.add(pivot);
      return pivot;
    };
    const leftArm = makeArm(-0.26, false, false);
    const rightArm = makeArm(0.26, type === 'blogger', type === 'elderly');

    // Neck & Sculpted Head
    const headGroup = new THREE.Group();
    headGroup.position.y = 1.48;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.10, 10), mSkin);
    neck.position.y = 0.02;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), mSkin);
    head.scale.set(0.92, 1.08, 0.96);
    head.position.y = 0.16;
    head.castShadow = true;

    // Facial features (eyes, eyebrows, nose) facing +Z
    for (const ex of [-0.048, 0.048]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), mDark);
      eye.position.set(ex, 0.175, 0.128);
      headGroup.add(eye);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.01, 0.01), mHair);
      brow.position.set(ex, 0.205, 0.13);
      headGroup.add(brow);
    }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.045, 6), mSkin);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.15, 0.148);
    headGroup.add(neck, head, nose);

    // Hair cap & role headgear
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.152, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), mHair);
    hair.position.set(0, 0.18, -0.01);
    headGroup.add(hair);

    if (type === 'police') {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.09, 12), new THREE.MeshStandardMaterial({ color: 0x0f1a33 }));
      cap.position.y = 0.30;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.12), mDark);
      visor.position.set(0, 0.265, 0.12);
      headGroup.add(cap, visor);
    } else if (type === 'restaurant') {
      const toque = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.20, 12), new THREE.MeshStandardMaterial({ color: 0xfafafa }));
      toque.position.y = 0.36;
      headGroup.add(toque);
    } else if (type === 'sanitation' || type === 'courier') {
      const helmet = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshStandardMaterial({ color: type === 'sanitation' ? 0xc5ff3d : 0xff8a34, roughness: 0.35 })
      );
      helmet.position.y = 0.21;
      headGroup.add(helmet);
    }

    root.add(headGroup);
    root.scale.setScalar(scale);

    return {
      root,
      limbs: { leftLeg, rightLeg, leftArm, rightArm, head: headGroup },
    };
  }

  private buildRealisticAnimal(type: 'cat' | 'dog'): { root: THREE.Group; limbs: CharacterLimbs } {
    const p = NPC_PALETTES[type];
    const root = new THREE.Group();
    const s = type === 'cat' ? 0.78 : 1.08;
    const mFur = new THREE.MeshStandardMaterial({ color: p.jacket, roughness: 0.85 });
    const mBelly = new THREE.MeshStandardMaterial({ color: p.shirt, roughness: 0.85 });
    const mNose = new THREE.MeshStandardMaterial({ color: 0x1a1414, roughness: 0.4 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.13 * s, 0.34 * s, 6, 10), mFur);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.32 * s;
    body.castShadow = true;
    root.add(body);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.11 * s, 8, 8), mBelly);
    chest.position.set(0, 0.28 * s, 0.16 * s);
    root.add(chest);

    const head = new THREE.Group();
    head.position.set(0, 0.44 * s, 0.28 * s);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.115 * s, 10, 10), mFur);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.07 * s, 0.11 * s), mBelly);
    snout.position.set(0, -0.02 * s, 0.10 * s);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022 * s, 6, 6), mNose);
    nose.position.set(0, 0.0, 0.155 * s);
    head.add(skull, snout, nose);

    for (const ex of [-0.065, 0.065]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.036 * s, 0.09 * s, 6), mFur);
      ear.position.set(ex * s, 0.11 * s, 0);
      head.add(ear);
    }
    root.add(head);

    if (type === 'dog') {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.10 * s, 0.02 * s, 6, 12), new THREE.MeshStandardMaterial({ color: 0xff405c }));
      collar.position.set(0, 0.38 * s, 0.20 * s);
      root.add(collar);
    }

    const tail = new THREE.Group();
    tail.position.set(0, 0.36 * s, -0.24 * s);
    const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.026 * s, 0.24 * s, 4, 8), mFur);
    tailMesh.position.set(0, 0.11 * s, -0.08 * s);
    tailMesh.rotation.x = -0.6;
    tail.add(tailMesh);
    root.add(tail);

    const makePawLeg = (lx: number, lz: number) => {
      const piv = new THREE.Group();
      piv.position.set(lx * s, 0.26 * s, lz * s);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.036 * s, 0.18 * s, 4, 8), mFur);
      leg.position.y = -0.12 * s;
      piv.add(leg);
      root.add(piv);
      return piv;
    };
    const fl = makePawLeg(-0.085, 0.16);
    const fr = makePawLeg(0.085, 0.16);
    const rl = makePawLeg(-0.085, -0.16);
    const rr = makePawLeg(0.085, -0.16);

    return {
      root,
      limbs: { leftLeg: rl, rightLeg: rr, leftArm: fl, rightArm: fr, tail, head },
    };
  }

  triggerSmellFlee(origin: THREE.Vector3, radius: number): void {
    for (const a of this.agents) {
      if (a.type === 'cat' || a.type === 'dog') continue;
      if (a.pos.distanceTo(origin) <= radius) {
        a.state = 'fleeing';
        a.stateTimer = 7.5;
        a.suspicion = Math.max(0, a.suspicion - 35);
      }
    }
  }

  triggerDistraction(pos: THREE.Vector3, duration: number): void {
    this.distractionPos = pos.clone();
    this.distractionTimer = duration;
  }

  update(
    dt: number,
    timeSec: number,
    playerPos: THREE.Vector3,
    playerSpeed: number,
    isDisguised: boolean,
    isInvisible: boolean,
    isAirborne: boolean,
    playerHasFood: boolean,
    lightingFactor: number,
    weatherVisFactor: number,
    wantedLevel: number,
    playerBody: RAPIER.RigidBody,
    callbacks: NPCTickCallbacks
  ): { spottedByLaw: boolean; maxSuspicion: number } {
    this.aiFrameCounter++;
    if (this.distractionTimer > 0) {
      this.distractionTimer -= dt;
      if (this.distractionTimer <= 0) this.distractionPos = null;
    }

    let spottedByLaw = false;
    let maxSuspicion = 0;

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      a.depositCooldown = Math.max(0, a.depositCooldown - dt);
      const dist = a.pos.distanceTo(playerPos);
      const shouldCheckLos = dist < 24 || (this.aiFrameCounter + i) % 4 === 0;

      if (a.type === 'cat' || a.type === 'dog') {
        if (a.limbs.tail) {
          a.limbs.tail.rotation.z = Math.sin(timeSec * (a.isCompanion ? 10 : 4)) * 0.45;
        }
        if (!a.isCompanion && dist < 4.5 && playerHasFood) {
          a.isCompanion = true;
          a.state = 'companion';
          callbacks.onPetBefriended(a.type);
        }
        if (a.isCompanion) {
          if (dist > 2.6) {
            this.moveToward(a, playerPos.x, playerPos.z, a.speed * 1.15, dt);
          } else {
            this.settleLimbs(a, dt);
          }
          a.indicator.visible = true;
          (a.indicator.material as THREE.MeshBasicMaterial).color.setHex(0xc5ff3d);
          continue;
        }
        this.patrolWaypoints(a, dt);
        continue;
      }

      if (a.state === 'fleeing') {
        a.stateTimer -= dt;
        const away = a.pos.clone().sub(playerPos).setY(0).normalize();
        this.moveToward(a, a.pos.x + away.x * 8, a.pos.z + away.z * 8, a.speed * 1.65, dt);
        a.indicator.visible = true;
        (a.indicator.material as THREE.MeshBasicMaterial).color.setHex(0xc5ff3d);
        if (a.stateTimer <= 0) a.state = 'walking';
        continue;
      }

      if (this.distractionPos && a.pos.distanceTo(this.distractionPos) < 18 && !a.isPursuer) {
        a.state = 'distracted';
        a.suspicion = Math.max(0, a.suspicion - 20 * dt);
        this.moveToward(a, this.distractionPos.x, this.distractionPos.z, a.speed, dt);
        a.indicator.visible = true;
        (a.indicator.material as THREE.MeshBasicMaterial).color.setHex(0x42d9ff);
        continue;
      }

      let hasLos = false;
      let inFov = false;
      if (shouldCheckLos && dist < 24) {
        const toPlayer = new THREE.Vector3(playerPos.x - a.pos.x, 0, playerPos.z - a.pos.z).normalize();
        const forward = new THREE.Vector3(Math.sin(a.yaw), 0, Math.cos(a.yaw));
        inFov = forward.dot(toPlayer) > 0.15 || dist < 4.0;
        if (inFov) {
          const origin = { x: a.pos.x, y: 1.5, z: a.pos.z };
          const dirVec = new THREE.Vector3(
            playerPos.x - origin.x,
            playerPos.y + 0.3 - origin.y,
            playerPos.z - origin.z
          );
          const dLen = dirVec.length();
          dirVec.divideScalar(Math.max(0.01, dLen));
          const hit = this.physics.castRay(origin, { x: dirVec.x, y: dirVec.y, z: dirVec.z }, dLen - 0.6, playerBody);
          hasLos = hit === null;
        }
      }

      const prevTier = getSuspicionTier(a.suspicion);
      a.suspicion = computeNextSuspicion({
        distance: dist,
        maxRange: a.type === 'police' || a.type === 'scientist' ? 22 : 16,
        inFov,
        hasLineOfSight: hasLos,
        playerSpeed,
        isDisguised,
        isInvisible,
        isAirborne,
        lightingFactor,
        weatherVisFactor,
        currentSuspicion: a.suspicion,
        dt,
      });
      maxSuspicion = Math.max(maxSuspicion, a.suspicion);
      const tier = getSuspicionTier(a.suspicion);

      if (
        isDisguised &&
        tier === 'normal' &&
        dist < 5.5 &&
        a.depositCooldown <= 0 &&
        (a.type === 'civilian' || a.type === 'restaurant' || a.type === 'courier')
      ) {
        a.depositCooldown = 18;
        callbacks.onCivilianDeposit(a);
        callbacks.onDisguiseFooledNpc(a);
      }

      const isLaw = a.type === 'police' || a.type === 'sanitation' || a.type === 'scientist' || a.isPursuer;
      if (wantedLevel > 0 && isLaw && hasLos && !isInvisible && dist < 24) {
        spottedByLaw = true;
        a.state = 'chasing';
      } else if (tier === 'detected') {
        if (prevTier !== 'detected') {
          callbacks.onDetection(a, a.type === 'blogger' ? 40 : a.type === 'police' ? 55 : 32);
        }
        a.state = isLaw || a.type === 'elderly' ? 'chasing' : a.type === 'blogger' ? 'recording' : 'observing';
      } else if (tier === 'react') {
        a.state = a.type === 'blogger' ? 'recording' : 'suspicious';
      } else if (tier === 'investigate') {
        a.state = 'investigating';
      } else if (tier === 'look') {
        a.state = 'observing';
      } else {
        a.state = 'walking';
      }

      if (a.state === 'chasing') {
        this.moveToward(a, playerPos.x, playerPos.z, a.speed * 1.4, dt);
        if (dist < 1.85 && !isDisguised) {
          callbacks.onPlayerCaughtByPursuer(a);
        }
      } else if (a.state === 'investigating') {
        this.moveToward(a, playerPos.x, playerPos.z, a.speed * 0.9, dt);
      } else if (a.state === 'observing' || a.state === 'recording' || a.state === 'suspicious') {
        a.yaw = Math.atan2(playerPos.x - a.pos.x, playerPos.z - a.pos.z);
        a.mesh.rotation.y = a.yaw;
        this.settleLimbs(a, dt);
        if (a.type === 'blogger' && a.state === 'recording') {
          // Hold phone up filming!
          a.limbs.rightArm.rotation.x = -1.25;
        }
      } else {
        this.patrolWaypoints(a, dt);
      }

      if (a.suspicion >= 25 || a.state === 'chasing') {
        a.indicator.visible = true;
        const col =
          a.state === 'chasing' || a.suspicion >= 95
            ? 0xff405c
            : a.state === 'recording'
              ? 0xad65ff
              : 0xff8a34;
        (a.indicator.material as THREE.MeshBasicMaterial).color.setHex(col);
        a.indicator.rotation.y += dt * 4;
      } else {
        a.indicator.visible = false;
      }
    }

    return { spottedByLaw, maxSuspicion };
  }

  private patrolWaypoints(a: NPCAgent, dt: number): void {
    const [tx, tz] = a.waypoints[a.wpIdx % a.waypoints.length];
    const dist = Math.hypot(tx - a.pos.x, tz - a.pos.z);
    if (dist < 1.2) {
      a.wpIdx = (a.wpIdx + 1) % a.waypoints.length;
    } else {
      this.moveToward(a, tx, tz, a.speed, dt);
    }
  }

  private moveToward(a: NPCAgent, tx: number, tz: number, speed: number, dt: number): void {
    const dx = tx - a.pos.x;
    const dz = tz - a.pos.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return;
    a.pos.x = Math.max(-68, Math.min(68, a.pos.x + (dx / len) * speed * dt));
    a.pos.z = Math.max(-68, Math.min(68, a.pos.z + (dz / len) * speed * dt));
    a.yaw = Math.atan2(dx, dz);

    // Smooth articulated walking / running limb stride!
    a.walkPhase += speed * 3.1 * dt;
    const stride = Math.sin(a.walkPhase);
    const amp = Math.min(0.75, 0.25 + speed * 0.11);

    a.limbs.leftLeg.rotation.x = stride * amp;
    a.limbs.rightLeg.rotation.x = -stride * amp;
    a.limbs.leftArm.rotation.x = -stride * amp * 0.85;
    a.limbs.rightArm.rotation.x = a.type === 'blogger' ? -0.85 : stride * amp * 0.85;

    a.mesh.position.set(a.pos.x, Math.abs(stride) * 0.055, a.pos.z);
    a.mesh.rotation.y = a.yaw;
  }

  private settleLimbs(a: NPCAgent, dt: number): void {
    const k = Math.min(1, dt * 8);
    a.limbs.leftLeg.rotation.x *= 1 - k;
    a.limbs.rightLeg.rotation.x *= 1 - k;
    a.limbs.leftArm.rotation.x *= 1 - k;
    a.limbs.rightArm.rotation.x *= 1 - k;
    a.mesh.position.y *= 1 - k;
  }

  clear(): void {
    for (const a of this.agents) {
      this.group.remove(a.mesh);
    }
    this.agents = [];
  }
}
