import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { ITEMS, type ItemDefinition } from '../data/items';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

export interface WorldItem {
  uid: string;
  itemId: string;
  def: ItemDefinition;
  mesh: THREE.Mesh;
  body: RAPIER.RigidBody;
  zoneTag?: string;
}

export class ItemSystem {
  public items: WorldItem[] = [];
  private group = new THREE.Group();
  private highlightRing: THREE.Mesh;
  private physics: PhysicsWorld;
  private uidCounter = 1;

  constructor(scene: THREE.Scene, physics: PhysicsWorld) {
    this.physics = physics;
    scene.add(this.group);

    this.highlightRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.56, 24),
      new THREE.MeshBasicMaterial({ color: 0xc5ff3d, side: THREE.DoubleSide })
    );
    this.highlightRing.rotation.x = -Math.PI / 2;
    this.highlightRing.visible = false;
    scene.add(this.highlightRing);
  }

  clearAll(): void {
    for (const it of this.items) {
      this.group.remove(it.mesh);
      this.physics.removeBody(it.body);
    }
    this.items = [];
    this.highlightRing.visible = false;
  }

  spawnInitialCityItems(): void {
    this.clearAll();
    const layout: Array<[string, number, number, number, string?]> = [
      // === STARTER LIGHT TRASH (0.3 - 1.8 kg) right around spawn & roundabout so 5kg bin fills up fast! ===
      ['banana_peel', -4.0, 0.6, 13.5],
      ['energy_drink', -6.5, 0.6, 15.2],
      ['balloon', -8.2, 0.9, 13.8],
      ['pizza', -10.0, 0.6, 15.5],
      ['rotten_fish', -3.2, 0.6, 16.8],
      ['banana_peel', 5.5, 0.6, 14.5],
      ['energy_drink', 8.5, 0.6, 13.2],
      ['ice', -12.5, 0.6, 9.5],
      ['pizza', 10.5, 0.6, -12.5],
      ['banana_peel', 12.2, 0.6, -9.8],
      ['rotten_fish', -10.5, 0.6, -11.5],
      ['energy_drink', 2.5, 0.6, 18.5],

      // === MEDIUM LOOT (2.8 - 5.5 kg — upgrade capacity to haul more at once!) ===
      ['battery', -14.5, 0.6, 11.5],
      ['magnet', 12.5, 0.6, 11.5],
      ['radio', 8.5, 0.6, -15.5],
      ['brick', 15.2, 0.6, 9.2],
      ['chemical_container', -17.0, 0.7, 11.5],
      ['fire_extinguisher', 22.0, 2.1, 22.0], // Center of Skate & Stunt Bowl!
      ['rare_scrap', -28.0, 4.7, 0.0],        // On the Elevated Overpass Skybridge!

      // === MARKET DISTRICT (East) ===
      ['banana_peel', 30, 0.6, -22, 'market'],
      ['pizza', 34, 0.6, -21, 'market'],
      ['magnet', 32, 0.6, -27, 'market'],
      ['rare_scrap', 36, 0.6, -28, 'market'],
      ['shopping_cart', 40, 0.8, -22, 'market'], // 12kg Heavy Loot!

      // === FOOD PLAZA / CAFE (West) ===
      ['pizza', -30, 0.6, -21, 'restaurant'],
      ['rotten_fish', -38, 0.6, -22, 'restaurant'],
      ['energy_drink', -32, 0.6, -27, 'restaurant'],
      ['ice', -36, 0.6, -26, 'restaurant'],

      // === CENTRAL PARK (North) ===
      ['balloon', -4, 0.8, 32, 'park'],
      ['radio', 5, 0.6, 35, 'park'],
      ['energy_drink', -6, 0.6, 40, 'park'],
      ['rare_scrap', 0, 1.1, 43, 'park'],

      // === INDUSTRIAL & LAB (High-value heavy loot!) ===
      ['wheel', -36, 0.7, 30, 'industrial'], // 7.5kg Heavy Loot!
      ['wheel', 24, 0.7, 27, 'stunt'],
      ['chemical_container', -50, 0.7, -48, 'lab'],
      ['chemical_container', -58, 0.7, -58, 'lab'],
      ['battery', -46, 0.7, 36, 'industrial'],
      ['fire_extinguisher', -48, 0.7, 42, 'industrial'],
      ['shopping_cart', -44, 0.8, 38, 'industrial'],

      // === ROOFTOP REWARD ===
      ['rare_scrap', 38, 5.8, 22, 'rooftop'],
      ['chemical_container', 36, 5.8, 22, 'rooftop'],
    ];

    for (const [id, x, y, z, tag] of layout) {
      this.spawnItem(id, x, y, z, undefined, tag);
    }
  }

  /**
   * Replenishes fresh street trash so players always have trash to collect, haul, and dump!
   */
  replenishStreetTrash(): void {
    if (this.items.length >= 30) return;
    const lightPool = ['banana_peel', 'energy_drink', 'balloon', 'rotten_fish', 'pizza', 'ice'];
    const medPool = ['battery', 'radio', 'magnet', 'brick', 'chemical_container', 'rare_scrap'];
    const spots: Array<[number, number]> = [
      [-6, 15], [6, 15], [14, -10], [-14, -10], [28, -20], [-28, -20], [0, 28], [-22, 16], [22, 16], [-34, 28],
    ];
    const needed = Math.min(8, 32 - this.items.length);
    for (let i = 0; i < needed; i++) {
      const [sx, sz] = spots[Math.floor(Math.random() * spots.length)];
      const pool = Math.random() < 0.65 ? lightPool : medPool;
      const id = pool[Math.floor(Math.random() * pool.length)];
      this.spawnItem(id, sx + (Math.random() - 0.5) * 6, 0.9, sz + (Math.random() - 0.5) * 6);
    }
  }

  spawnItem(
    itemId: string,
    x: number,
    y: number,
    z: number,
    initialVelocity?: { x: number; y: number; z: number },
    zoneTag?: string
  ): WorldItem | null {
    const def = ITEMS[itemId];
    if (!def) return null;

    let geo: THREE.BufferGeometry;
    const [sx, sy, sz] = def.scale;
    switch (def.shape) {
      case 'cylinder':
        geo = new THREE.CylinderGeometry(sx, sx, sy, 12);
        break;
      case 'sphere':
        geo = new THREE.SphereGeometry(sx, 12, 10);
        break;
      case 'cone':
        geo = new THREE.ConeGeometry(sx, sy, 10);
        break;
      case 'torus':
        geo = new THREE.TorusGeometry(sx, sx * 0.35, 8, 16);
        break;
      case 'capsule':
        geo = new THREE.CapsuleGeometry(sx, sy * 0.5, 6, 10);
        break;
      default:
        geo = new THREE.BoxGeometry(sx, sy, sz);
        break;
    }

    const mat = new THREE.MeshStandardMaterial({
      color: def.color,
      emissive: def.emissive ?? 0x000000,
      emissiveIntensity: def.emissive ? 0.85 : 0,
      roughness: 0.42,
      metalness: def.category === 'tech' || def.category === 'rare' ? 0.55 : 0.15,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(x, y, z);
    this.group.add(mesh);

    const hx = Math.max(0.14, sx * 0.55);
    const hy = Math.max(0.14, sy * 0.55);
    const hz = Math.max(0.14, sz * 0.55);
    const { body } = this.physics.createDynamicBox(hx, hy, hz, x, y, z, Math.max(1.0, def.mass * 0.45), 0.6, 0.3);
    if (initialVelocity) {
      body.setLinvel(initialVelocity, true);
    }

    const item: WorldItem = {
      uid: `item_${this.uidCounter++}`,
      itemId,
      def,
      mesh,
      body,
      zoneTag,
    };
    this.items.push(item);
    return item;
  }

  findNearest(pos: THREE.Vector3, maxRange: number): WorldItem | null {
    let best: WorldItem | null = null;
    let bestDistSq = maxRange * maxRange;
    for (const it of this.items) {
      const t = it.body.translation();
      const dx = t.x - pos.x;
      const dy = t.y - pos.y;
      const dz = t.z - pos.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = it;
      }
    }
    return best;
  }

  removeWorldItem(uid: string): WorldItem | null {
    const idx = this.items.findIndex((i) => i.uid === uid);
    if (idx < 0) return null;
    const [removed] = this.items.splice(idx, 1);
    this.group.remove(removed.mesh);
    removed.mesh.geometry.dispose();
    (removed.mesh.material as THREE.Material).dispose();
    this.physics.removeBody(removed.body);
    return removed;
  }

  update(
    dt: number,
    timeSec: number,
    playerPos: THREE.Vector3,
    pickupRadius: number,
    magnetActive: boolean
  ): WorldItem | null {
    for (const it of this.items) {
      const t = it.body.translation();
      const r = it.body.rotation();
      it.mesh.position.set(t.x, t.y, t.z);
      it.mesh.quaternion.set(r.x, r.y, r.z, r.w);

      // Electromagnetic pull effect!
      if (magnetActive) {
        const dx = playerPos.x - t.x;
        const dy = playerPos.y + 0.4 - t.y;
        const dz = playerPos.z - t.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > 0.8 && dist < 13.5) {
          const pull = (1 - dist / 13.5) * 26 * dt;
          it.body.applyImpulse({ x: (dx / dist) * pull, y: (dy / dist) * pull + 2 * dt, z: (dz / dist) * pull }, true);
        }
      }
    }

    const nearest = this.findNearest(playerPos, pickupRadius);
    if (nearest) {
      const t = nearest.body.translation();
      this.highlightRing.visible = true;
      this.highlightRing.position.set(t.x, Math.max(0.06, t.y - 0.16), t.z);
      const pulse = 1 + Math.sin(timeSec * 7) * 0.14;
      this.highlightRing.scale.setScalar(pulse);
    } else {
      this.highlightRing.visible = false;
    }
    return nearest;
  }
}
