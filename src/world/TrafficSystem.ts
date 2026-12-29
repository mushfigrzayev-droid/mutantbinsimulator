import * as THREE from 'three';
import type { AssetManager } from '../core/AssetManager';

interface TrafficCar {
  mesh: THREE.Object3D;
  wheels: THREE.Object3D[];
  headlightCones: THREE.Mesh[];
  route: Array<[number, number]>;
  waypointIndex: number;
  speed: number;
  wheelAngle: number;
  pos: THREE.Vector3;
}

const OUTER_ROAD_LOOP: Array<[number, number]> = [
  [-48, -48],
  [48, -48],
  [48, 48],
  [-48, 48],
];

const INNER_BOULEVARD_LOOP: Array<[number, number]> = [
  [-7.5, -44],
  [-7.5, -14],
  [7.5, -14],
  [7.5, 14],
  [-7.5, 14],
  [-7.5, 44],
  [7.5, 44],
  [7.5, -44],
];

const CROSS_STREET_LOOP: Array<[number, number]> = [
  [-44, 7.5],
  [-14, 7.5],
  [-14, -7.5],
  [14, -7.5],
  [14, 7.5],
  [44, 7.5],
  [44, -7.5],
  [-44, -7.5],
];

export class TrafficSystem {
  private cars: TrafficCar[] = [];
  private group = new THREE.Group();

  constructor(scene: THREE.Scene, assets: AssetManager) {
    scene.add(this.group);

    const fleet: Array<{
      url: string;
      paint?: number;
      route: Array<[number, number]>;
      startIdx: number;
      t: number;
      speed: number;
    }> = [
      // Iconic Baku Purple TX4 Taxis cruising downtown & boulevard!
      { url: '/assets/models/vehicles/baku_taxi.glb', route: INNER_BOULEVARD_LOOP, startIdx: 0, t: 0.25, speed: 6.8 },
      { url: '/assets/models/vehicles/baku_taxi.glb', route: OUTER_ROAD_LOOP, startIdx: 0, t: 0.15, speed: 8.2 },
      // Realistic metallic modern city sedans
      { url: '/assets/models/vehicles/sedan.glb', paint: 0xd8dde3, route: CROSS_STREET_LOOP, startIdx: 0, t: 0.35, speed: 7.4 },
      { url: '/assets/models/vehicles/sedan.glb', paint: 0x1e3554, route: OUTER_ROAD_LOOP, startIdx: 1, t: 0.45, speed: 8.8 },
      { url: '/assets/models/vehicles/sedan.glb', paint: 0x992028, route: OUTER_ROAD_LOOP, startIdx: 2, t: 0.30, speed: 7.9 },
      { url: '/assets/models/vehicles/sedan.glb', paint: 0x2d3238, route: OUTER_ROAD_LOOP, startIdx: 3, t: 0.55, speed: 8.4 },
    ];

    for (const spec of fleet) {
      const model = assets.cloneModel(spec.url) ?? this.buildFallbackCar(spec.paint ?? 0x6c2d7c);
      const wheels: THREE.Object3D[] = [];
      const headlightCones: THREE.Mesh[] = [];
      // Volumetric soft headlight beam cones for cinematic night traffic!
      const coneGeo = new THREE.ConeGeometry(0.95, 5.2, 12, 1, true);
      coneGeo.rotateX(Math.PI / 2);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xfff3cc,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      for (const hx of [-0.64, 0.64]) {
        const beam = new THREE.Mesh(coneGeo, coneMat);
        beam.position.set(hx, 0.65, -4.7);
        beam.visible = false;
        model.add(beam);
        headlightCones.push(beam);
      }
      model.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (spec.paint !== undefined) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            const cloned = mats.map((m) => {
              const c = m.clone();
              if (c instanceof THREE.MeshStandardMaterial && c.name.includes('Car_Paint')) {
                c.color.setHex(spec.paint!);
              }
              return c;
            });
            obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
          }
        }
        if (obj.name.startsWith('Wheel_')) {
          wheels.push(obj);
        }
      });

      const a = spec.route[spec.startIdx % spec.route.length];
      const b = spec.route[(spec.startIdx + 1) % spec.route.length];
      const x = a[0] + (b[0] - a[0]) * spec.t;
      const z = a[1] + (b[1] - a[1]) * spec.t;
      model.position.set(x, 0, z);
      this.group.add(model);

      this.cars.push({
        mesh: model,
        wheels,
        headlightCones,
        route: spec.route,
        waypointIndex: (spec.startIdx + 1) % spec.route.length,
        speed: spec.speed,
        wheelAngle: 0,
        pos: new THREE.Vector3(x, 0, z),
      });
    }
  }

  private buildFallbackCar(colorHex: number): THREE.Group {
    const g = new THREE.Group();
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.72, 4.1),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3, metalness: 0.5 })
    );
    chassis.position.y = 0.65;
    g.add(chassis);
    return g;
  }

  update(dt: number, playerPos: THREE.Vector3, isNight: boolean, onHitPlayer?: (pushDir: THREE.Vector3) => void): void {
    for (const car of this.cars) {
      for (const beam of car.headlightCones) {
        beam.visible = isNight;
      }
      const [tx, tz] = car.route[car.waypointIndex];
      const dx = tx - car.pos.x;
      const dz = tz - car.pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 1.8) {
        car.waypointIndex = (car.waypointIndex + 1) % car.route.length;
        continue;
      }

      const pDist = car.pos.distanceTo(playerPos);
      // Brake smoothly if player is right ahead
      const speedMult = pDist < 4.5 ? 0.15 : pDist < 8.0 ? 0.5 : 1.0;
      const actualSpeed = car.speed * speedMult;

      const step = actualSpeed * dt;
      car.pos.x += (dx / dist) * step;
      car.pos.z += (dz / dist) * step;
      car.mesh.position.copy(car.pos);
      // Blender +Y front exports to Three.js -Z front!
      car.mesh.rotation.y = Math.atan2(-dx, -dz);

      // Realistic wheel rotation!
      car.wheelAngle -= (actualSpeed / 0.34) * dt;
      for (const w of car.wheels) {
        w.rotation.x = car.wheelAngle;
      }

      if (pDist < 2.25 && actualSpeed > 1.2 && onHitPlayer) {
        const push = playerPos.clone().sub(car.pos).setY(0.35).normalize();
        onHitPlayer(push);
      }
    }
  }

  getCarPositions(): Array<{ x: number; z: number }> {
    return this.cars.map((c) => ({ x: c.pos.x, z: c.pos.z }));
  }
}
