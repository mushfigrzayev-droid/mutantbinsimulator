import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { AssetManager } from '../core/AssetManager';
import type { DayNightCycle } from './DayNightCycle';
import { createCityTextures, type CityTextureSet } from './ProceduralTextures';

export interface DynamicProp {
  id: string;
  mesh: THREE.Object3D;
  body: RAPIER.RigidBody;
  breakable?: boolean;
  isFootball?: boolean;
}

export interface AwakenableBin {
  id: string;
  pos: THREE.Vector3;
  mesh: THREE.Object3D;
  awakened: boolean;
  wanderAngle: number;
}

export interface WorldZone {
  id: string;
  label: string;
  center: THREE.Vector3;
  radius: number;
}

export interface DumpStation {
  id: string;
  name: string;
  pos: THREE.Vector3;
  mesh: THREE.Group;
  beaconMesh: THREE.Mesh;
  arrowMesh: THREE.Mesh;
}

export interface FireHydrant {
  id: string;
  pos: THREE.Vector3;
  mesh: THREE.Group;
  geyserMesh: THREE.Mesh;
  burstTimer: number;
}

export interface GoldenCollectible {
  id: string;
  pos: THREE.Vector3;
  mesh: THREE.Group;
  collected: boolean;
}

export interface BouncePad {
  center: THREE.Vector3;
  radius: number;
  yMin: number;
  yMax: number;
  label: string;
}

export class WorldManager {
  public readonly worldGroup = new THREE.Group();
  public dynamicProps: DynamicProp[] = [];
  public awakenableBins: AwakenableBin[] = [];
  public zones: WorldZone[] = [];
  public dumpStations: DumpStation[] = [];
  public hydrants: FireHydrant[] = [];
  public goldenArmudus: GoldenCollectible[] = [];
  public bouncePads: BouncePad[] = [];

  public readonly garagePos = new THREE.Vector3(-18, 0, 18);
  public readonly marketPos = new THREE.Vector3(34, 0, -24);
  public readonly restaurantPos = new THREE.Vector3(-34, 0, -24);
  public readonly parkMonumentPos = new THREE.Vector3(0, 0, 38);
  public readonly crusherPos = new THREE.Vector3(-50, 0, 38);
  public readonly labGatePos = new THREE.Vector3(-52, 0, -52);
  public readonly labCorePos = new THREE.Vector3(-60, 0, -60);

  public crusherMesh: THREE.Group | null = null;
  public crusherHits = 0;

  private physics: PhysicsWorld;
  private assets: AssetManager;
  private dayNight: DayNightCycle;
  private textures!: CityTextureSet;

  // Shared PBR materials for rich urban variety
  private brickMat!: THREE.MeshStandardMaterial;
  private slateMat!: THREE.MeshStandardMaterial;
  private creamMat!: THREE.MeshStandardMaterial;
  private concreteMat!: THREE.MeshStandardMaterial;
  private windowMat!: THREE.MeshStandardMaterial;
  private shopGlassMat!: THREE.MeshStandardMaterial;
  private ironMat!: THREE.MeshStandardMaterial;
  private roadMat!: THREE.MeshStandardMaterial;
  private roadHorizMat!: THREE.MeshStandardMaterial;
  private sidewalkMat!: THREE.MeshStandardMaterial;
  private curbMat!: THREE.MeshStandardMaterial;
  private grassMat!: THREE.MeshStandardMaterial;
  private rampMat!: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene, physics: PhysicsWorld, assets: AssetManager, dayNight: DayNightCycle) {
    this.physics = physics;
    this.assets = assets;
    this.dayNight = dayNight;
    scene.add(this.worldGroup);
    this.initSharedMaterials();
  }

  private initSharedMaterials(): void {
    this.textures = createCityTextures();

    this.brickMat = new THREE.MeshStandardMaterial({
      color: 0xc26d52,
      map: this.textures.limestoneMap,
      bumpMap: this.textures.limestoneBump,
      bumpScale: 0.06,
      roughness: 0.82,
    });
    this.slateMat = new THREE.MeshStandardMaterial({
      color: 0x3b4859,
      map: this.textures.limestoneMap,
      bumpMap: this.textures.limestoneBump,
      bumpScale: 0.04,
      roughness: 0.55,
      metalness: 0.22,
    });
    this.creamMat = new THREE.MeshStandardMaterial({
      color: 0xeadfce,
      map: this.textures.limestoneMap,
      bumpMap: this.textures.limestoneBump,
      bumpScale: 0.05,
      roughness: 0.78,
    });
    this.concreteMat = new THREE.MeshStandardMaterial({
      color: 0x8c929c,
      roughness: 0.86,
      metalness: 0.08,
    });

    this.windowMat = new THREE.MeshStandardMaterial({
      map: this.textures.windowMap,
      emissive: 0xffd082,
      emissiveIntensity: 0.25,
      roughness: 0.16,
      metalness: 0.62,
    });
    this.shopGlassMat = new THREE.MeshStandardMaterial({
      color: 0x264154,
      emissive: 0x8ef0ff,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.72,
    });
    this.dayNight.registerWindowMaterial(this.windowMat);
    this.dayNight.registerWindowMaterial(this.shopGlassMat);

    this.ironMat = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.38, metalness: 0.85 });

    this.roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphaltMap,
      bumpMap: this.textures.asphaltBump,
      bumpScale: 0.035,
      roughness: 0.84,
      metalness: 0.06,
    });
    const horizAsphalt = this.textures.asphaltMap.clone();
    horizAsphalt.rotation = Math.PI / 2;
    horizAsphalt.center.set(0.5, 0.5);
    horizAsphalt.needsUpdate = true;
    this.roadHorizMat = new THREE.MeshStandardMaterial({
      map: horizAsphalt,
      roughness: 0.84,
      metalness: 0.06,
    });

    this.sidewalkMat = new THREE.MeshStandardMaterial({
      map: this.textures.sidewalkMap,
      bumpMap: this.textures.sidewalkBump,
      bumpScale: 0.04,
      roughness: 0.78,
    });
    this.curbMat = new THREE.MeshStandardMaterial({ color: 0xc2c7cf, roughness: 0.80 });
    this.grassMat = new THREE.MeshStandardMaterial({ map: this.textures.grassMap, roughness: 0.92 });
    this.rampMat = new THREE.MeshStandardMaterial({ map: this.textures.woodRampMap, roughness: 0.68 });
  }

  buildBinCity(): void {
    this.worldGroup.clear();
    this.dynamicProps = [];
    this.awakenableBins = [];
    this.zones = [];
    this.dumpStations = [];
    this.hydrants = [];
    this.goldenArmudus = [];
    this.bouncePads = [];
    this.crusherHits = 0;

    // 1. Base 150x150m urban plaza ground + solid Rapier floor
    const groundMesh = new THREE.Mesh(new THREE.BoxGeometry(160, 1, 160), this.sidewalkMat);
    groundMesh.position.set(0, -0.5, 0);
    groundMesh.receiveShadow = true;
    this.worldGroup.add(groundMesh);
    this.physics.createStaticBox(80, 0.5, 80, 0, -0.5, 0, undefined, 0.9, 0.05);

    // City perimeter concrete barrier wall with yellow-black industrial stripe
    const wallSpecs: Array<[number, number, number, number, number, number]> = [
      [75, 1.4, 0.9, 0, 1.4, -74],
      [75, 1.4, 0.9, 0, 1.4, 74],
      [0.9, 1.4, 75, -74, 1.4, 0],
      [0.9, 1.4, 75, 74, 1.4, 0],
    ];
    for (const [hx, hy, hz, x, y, z] of wallSpecs) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2), this.concreteMat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      this.worldGroup.add(m);
      this.physics.createStaticBox(hx, hy, hz, x, y, z);
    }

    // Modern Coastal City Skyline Silhouette in the distance
    this.buildModernSkyline();

    // 2. Dynamic Street Network: Main Avenues + Downtown Fountain Roundabout + Ring Road + Neon Alley!
    this.addRoadStrip(0, 0, 10.4, 114);
    this.addRoadStrip(0, 0, 114, 10.4);
    this.addRoadStrip(0, -48, 108, 9.4);
    this.addRoadStrip(0, 48, 108, 9.4);
    this.addRoadStrip(-48, 0, 9.4, 108);
    this.addRoadStrip(48, 0, 9.4, 108);
    this.buildCentralRoundabout(0, 0);
    this.addCrosswalksAroundRoundabout();

    // 3. Elevated Overpass Skybridge (Drive OVER or UNDER on the West Avenue at x = -28!)
    this.buildOverpassBridge(-28, 0);

    // 4. Skate & Stunt Bowl Plaza (East Courtyard at x = 22, z = 22)
    this.buildStuntPlaza(22, 22);

    // 5. Lush Central Park & Fountain Monument (North at x = 0, z = 38)
    const parkBorder = new THREE.Mesh(new THREE.BoxGeometry(34, 0.14, 22), this.curbMat);
    parkBorder.position.set(0, 0.05, 38);
    this.worldGroup.add(parkBorder);
    const parkGrass = new THREE.Mesh(new THREE.BoxGeometry(32.5, 0.16, 20.5), this.grassMat);
    parkGrass.position.set(0, 0.06, 38);
    parkGrass.receiveShadow = true;
    this.worldGroup.add(parkGrass);
    this.buildParkMonument(0, 38);

    // 6. Diverse Multi-Style Urban Buildings (Brick Lofts, Glass Neon Towers, Pastel Corner Shops, Shipping Containers!)
    // Neon Alleyway Corridor (North-East commercial towers with glowing neon signs)
    this.addUrbanBuilding(38, 22, 11, 5.4, 10, 'brick', 0x42d9ff, 'ARCADE');
    this.addUrbanBuilding(24, -22, 12, 9.8, 10, 'slate', 0xff405c, 'CYBER MART');
    this.addUrbanBuilding(-22, -22, 12, 8.2, 10, 'cream', 0xff8a34, 'STREET CAFE');
    this.addUrbanBuilding(-34, 24, 11, 7.2, 9.5, 'brick', 0xc5ff3d, 'LOFT 47');
    this.addUrbanBuilding(20, 62, 16, 12.5, 10, 'slate', 0x42d9ff);
    this.addUrbanBuilding(-20, 62, 15, 10.5, 10, 'brick', 0xff8a34);
    this.addUrbanBuilding(-22, -62, 16, 11.2, 9.5, 'slate', 0xad65ff);
    this.addUrbanBuilding(22, -62, 16, 9.5, 9.5, 'cream', 0x42d9ff);
    this.addUrbanBuilding(62, -16, 9, 11.0, 15, 'slate', 0xc5ff3d);
    this.addUrbanBuilding(62, 18, 9, 8.8, 14, 'brick', 0xff405c);

    // Colorful Street Market Stalls (East) & Food Truck / Cafe Patio (West)
    this.buildMarketStalls(38, -24);
    this.buildCafePatio(-36, -24);

    // Climbable Shipping Containers in the Industrial Zone!
    this.addShippingContainer(-42, 22, 6.2, 2.6, 2.5, 0x2563eb, 0);
    this.addShippingContainer(-42, 26, 6.2, 2.6, 2.5, 0xd97706, 0.12);
    this.addRamp(-36.5, 0, 22, 3.2, 2.5, 5.8, Math.PI / 2);

    // 7. Player Garage & 3 GLOWING RECYCLING DROP-OFF STATIONS!
    this.buildPlayerGarage(this.garagePos.x, this.garagePos.z);
    this.buildDumpStation('dump_home', 'Garage Recycler', -11, 18);
    this.buildDumpStation('dump_downtown', 'Downtown Drop-Off', 14, -14);
    this.buildDumpStation('dump_industrial', 'Industrial Compactor', -38, 36);

    // 8. Secret Laboratory & Industrial Crusher Boss
    this.buildSecretLab(this.labGatePos.x, this.labGatePos.z);
    this.buildCrusherBoss(this.crusherPos.x, this.crusherPos.z);

    // 9. Rooftop Parkour Ramp & Street Furniture
    this.addRamp(38, 0, 12.2, 3.8, 3.2, 9.5, 0);
    this.addStaticPlatform(38, 3.1, 17.5, 4.4, 0.35, 3.4);

    const lampCoords: Array<[number, number, number]> = [
      [-6.5, -16, 0], [6.5, -16, Math.PI],
      [-6.5, 16, 0], [6.5, 16, Math.PI],
      [-20, -6.5, Math.PI / 2], [20, -6.5, Math.PI / 2],
      [-20, 6.5, -Math.PI / 2], [20, 6.5, -Math.PI / 2],
      [-11, 21, 0], [14, -17, Math.PI],
    ];
    const lampHaloGeo = new THREE.ConeGeometry(2.8, 4.4, 14, 1, true);
    const lampHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffd280,
      transparent: true,
      opacity: 0.11,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    lampCoords.forEach(([lx, lz, rot], idx) => {
      const lamp = this.assets.cloneModel('/assets/models/environment/street_lamp.glb');
      if (lamp) {
        lamp.position.set(lx, 0, lz);
        lamp.rotation.y = rot;
        this.worldGroup.add(lamp);
      }
      const halo = new THREE.Mesh(lampHaloGeo, lampHaloMat);
      halo.position.set(lx, 2.15, lz);
      halo.visible = false;
      this.worldGroup.add(halo);
      if (idx < 8) {
        const pt = new THREE.PointLight(0xffcb78, 22, 26, 1.5);
        pt.position.set(lx, 4.15, lz);
        this.worldGroup.add(pt);
        this.dayNight.registerStreetLight(pt, halo);
      } else {
        this.dayNight.registerStreetLight(new THREE.PointLight(0xffcb78, 0, 1), halo);
      }
    });

    const benchCoords: Array<[number, number, number]> = [
      [-9, 32, 0], [9, 32, 0], [-9, 43, Math.PI], [9, 43, Math.PI], [-34, -16, Math.PI / 2],
    ];
    for (const [bx, bz, rot] of benchCoords) {
      const b = this.assets.cloneModel('/assets/models/environment/park_bench.glb');
      if (b) {
        b.position.set(bx, 0, bz);
        b.rotation.y = rot;
        this.worldGroup.add(b);
      }
      this.physics.createStaticBox(0.95, 0.42, 0.35, bx, 0.42, bz);
    }

    // Parked realistic Blender cars
    this.addParkedCar('/assets/models/vehicles/baku_taxi.glb', 16, 7.2, -Math.PI / 2);
    this.addParkedCar('/assets/models/vehicles/sedan.glb', -15, -7.2, Math.PI / 2, 0x26466d);
    this.addParkedCar('/assets/models/vehicles/sedan.glb', -7.2, -28, 0, 0x992028);

    // Blender Urban Trees
    const treeCoords: Array<[number, number, number]> = [
      [-14, 30, 1.0], [14, 30, 1.12], [-14, 44, 0.95], [14, 44, 1.08],
      [-24, 38, 1.15], [24, 38, 0.92], [-42, -36, 1.1], [42, -36, 0.98],
      [-12, -14, 0.88], [12, 14, 0.92],
    ];
    for (const [tx, tz, sc] of treeCoords) this.addRealisticTree(tx, tz, sc);

    // Ordinary City Dumpsters (for hiding & Awakening)
    const binCoords: Array<[number, number, number]> = [
      [-14, 11, 0.2], [15, -9, -Math.PI / 2], [29, -16, Math.PI],
      [-28, -14, 0], [16, 32, -0.4], [-40, 28, Math.PI / 2],
    ];
    binCoords.forEach(([bx, bz, rot], idx) => {
      const m = this.assets.cloneModel('/assets/models/player/dumpster.glb') ?? this.makeSimpleBinMesh();
      m.position.set(bx, 0, bz);
      m.rotation.y = rot;
      this.worldGroup.add(m);
      this.awakenableBins.push({
        id: `city_bin_${idx}`,
        pos: new THREE.Vector3(bx, 0.55, bz),
        mesh: m,
        awakened: false,
        wanderAngle: rot,
      });
    });

    // Dynamic physics props
    this.spawnInitialDynamicProps();

    // 4 Interactive Launchable Fire Hydrants
    const hydrantCoords: Array<[number, number]> = [
      [-6.8, 11.5], [6.8, -11.5], [25.5, -10.5], [-25.5, 11.5],
    ];
    hydrantCoords.forEach(([hx, hz], idx) => this.buildFireHydrant(`hydrant_${idx}`, hx, hz));

    // 8 Secret Golden Trash Trophies (scattered on rooftops, overpass, skate plaza, park!)
    const trophyCoords: Array<[number, number, number]> = [
      [-28, 5.2, 0],       // On top of the Elevated Overpass Skybridge!
      [22, 2.8, 22],       // Center of the Skate & Stunt Bowl!
      [38, 6.2, 22],       // Arcade Building Rooftop!
      [0, 1.6, 42],        // Central Park Fountain Plaza
      [38, 3.2, -24],      // Above Market Stall Awning
      [-36, 3.4, -24],     // Above Street Cafe Awning
      [-18, 4.9, 18],      // Player Garage Roof!
      [-42, 3.4, 22],      // Atop Blue Industrial Shipping Container!
    ];
    trophyCoords.forEach(([ax, ay, az], idx) => this.buildGoldenTrophy(`trophy_${idx}`, ax, ay, az));

    // Bouncy Trampoline Awnings
    this.bouncePads.push(
      { center: new THREE.Vector3(38, 2.6, -24), radius: 7.5, yMin: 1.8, yMax: 3.6, label: 'MARKET AWNING BOUNCE!' },
      { center: new THREE.Vector3(-36, 2.9, -24), radius: 5.5, yMin: 2.0, yMax: 3.9, label: 'CAFE AWNING BOUNCE!' }
    );

    this.zones = [
      { id: 'garage', label: 'Player Garage', center: this.garagePos, radius: 5.5 },
      { id: 'market', label: 'Market District', center: this.marketPos, radius: 14 },
      { id: 'restaurant', label: 'Food Street', center: this.restaurantPos, radius: 13 },
      { id: 'park_monument', label: 'Central Park', center: this.parkMonumentPos, radius: 6 },
      { id: 'secret_lab_gate', label: 'Secret Laboratory Gate', center: this.labGatePos, radius: 8 },
      { id: 'secret_lab_core', label: 'Secret Laboratory Core', center: this.labCorePos, radius: 7 },
      { id: 'crusher_yard', label: 'Industrial Yard', center: this.crusherPos, radius: 9 },
    ];
  }

  private buildModernSkyline(): void {
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 180),
      new THREE.MeshStandardMaterial({ color: 0x165278, roughness: 0.22, metalness: 0.48 })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.set(0, -0.22, -165);
    this.worldGroup.add(sea);

    // Varied distant downtown skyscraper skyline around the northern horizon
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x263242,
      emissive: 0x2c4b6e,
      emissiveIntensity: 0.35,
      metalness: 0.72,
      roughness: 0.28,
    });
    const specs: Array<[number, number, number, number, number]> = [
      [-64, 118, 12, 38, 12], [-42, 124, 14, 52, 14], [-18, 120, 11, 44, 11],
      [6, 126, 15, 64, 15], [30, 122, 12, 48, 12], [56, 118, 13, 36, 13],
    ];
    for (const [tx, tz, w, h, d] of specs) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), towerMat);
      m.position.set(tx, h / 2, tz);
      this.worldGroup.add(m);
    }
  }

  private buildCentralRoundabout(cx: number, cz: number): void {
    // Wide asphalt roundabout ring
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(11.2, 11.2, 0.05, 36),
      this.roadMat
    );
    ring.position.set(cx, 0.025, cz);
    ring.receiveShadow = true;
    this.worldGroup.add(ring);

    // Raised stone center island with lush grass & glowing turquoise city fountain!
    const curb = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.6, 0.36, 28), this.curbMat);
    curb.position.set(cx, 0.18, cz);
    curb.receiveShadow = true;
    this.worldGroup.add(curb);
    this.physics.createStaticBox(3.1, 0.4, 3.1, cx, 0.4, cz);

    const grass = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.9, 0.40, 24), this.grassMat);
    grass.position.set(cx, 0.20, cz);
    this.worldGroup.add(grass);

    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.65, 24), this.curbMat);
    basin.position.set(cx, 0.65, cz);
    this.worldGroup.add(basin);

    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 2.15, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: 0x42d9ff, emissive: 0x0b4c63, emissiveIntensity: 0.65, roughness: 0.12, metalness: 0.35 })
    );
    water.position.set(cx, 0.96, cz);
    this.worldGroup.add(water);

    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.45, 2.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xd4dde6, metalness: 0.8, roughness: 0.25 })
    );
    spire.position.set(cx, 1.9, cz);
    spire.castShadow = true;
    this.worldGroup.add(spire);
  }

  private addCrosswalksAroundRoundabout(): void {
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xebeef2 });
    const dist = 12.6;
    for (let i = -3; i <= 3; i++) {
      for (const s of [-1, 1]) {
        const zStripe = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.05, 2.2), stripeMat);
        zStripe.position.set(i * 1.25, 0.028, s * dist);
        this.worldGroup.add(zStripe);
        const xStripe = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 0.65), stripeMat);
        xStripe.position.set(s * dist, 0.028, i * 1.25);
        this.worldGroup.add(xStripe);
      }
    }
  }

  private buildOverpassBridge(x: number, z: number): void {
    // Elevated concrete bridge deck running North-South over the East-West Cross Street!
    const deckY = 4.0;
    const deckW = 5.4;
    const deckLen = 13.0;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.45, deckLen), this.concreteMat);
    deck.position.set(x, deckY, z);
    deck.castShadow = true;
    deck.receiveShadow = true;
    this.worldGroup.add(deck);
    this.physics.createStaticBox(deckW / 2, 0.22, deckLen / 2, x, deckY, z);

    // Side safety guardrails + glowing cyan neon strip under the overpass!
    for (const sx of [-deckW / 2 + 0.15, deckW / 2 - 0.15]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, deckLen), this.ironMat);
      rail.position.set(x + sx, deckY + 0.56, z);
      this.worldGroup.add(rail);
      this.physics.createStaticBox(0.11, 0.36, deckLen / 2, x + sx, deckY + 0.56, z);
    }
    // 4 Support pillars flanking the road underneath
    for (const px of [-2.2, 2.2]) {
      for (const pz of [-6.0, 6.0]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, deckY, 12), this.concreteMat);
        pillar.position.set(x + px, deckY / 2, z + pz);
        pillar.castShadow = true;
        this.worldGroup.add(pillar);
        this.physics.createStaticBox(0.4, deckY / 2, 0.4, x + px, deckY / 2, z + pz);
      }
    }
    // Two smooth ramps leading up to the overpass from North (+Z) and South (-Z)!
    this.addRamp(x, 0, z + 11.4, deckW - 0.3, deckY, 10.2, Math.PI);
    this.addRamp(x, 0, z - 11.4, deckW - 0.3, deckY, 10.2, 0);
  }

  private buildStuntPlaza(cx: number, cz: number): void {
    // Concrete skate-park slab with facing kicker ramps and center stunt deck!
    const slab = new THREE.Mesh(new THREE.BoxGeometry(16, 0.12, 16), this.concreteMat);
    slab.position.set(cx, 0.06, cz);
    slab.receiveShadow = true;
    this.worldGroup.add(slab);

    this.addStaticPlatform(cx, 1.6, cz, 4.4, 0.32, 4.4);
    this.addRamp(cx, 0, cz - 4.8, 4.2, 1.6, 5.2, 0);
    this.addRamp(cx, 0, cz + 4.8, 4.2, 1.6, 5.2, Math.PI);
    this.addRamp(cx - 4.8, 0, cz, 4.2, 1.6, 5.2, Math.PI / 2);
  }

  /**
   * Glowing RECYCLING DROP-OFF STATION where players empty their collected trash
   * to convert cargo into Scrap, DNA, and Chaos!
   */
  private buildDumpStation(id: string, name: string, x: number, z: number): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x202730, metalness: 0.72, roughness: 0.32 });
    const hopperMat = new THREE.MeshStandardMaterial({ color: 0x165c42, metalness: 0.4, roughness: 0.4 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xc5ff3d });
    const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x42d9ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide });

    // Heavy industrial compactor chute housing
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.9, 2.4), frameMat);
    base.position.set(0, 0.95, -0.8);
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);
    this.physics.createStaticBox(1.7, 0.95, 1.2, x, 0.95, z - 0.8);

    // Open intake hopper lip
    const hopper = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 1.1), hopperMat);
    hopper.position.set(0, 0.65, 0.65);
    g.add(hopper);

    // Neon top arch sign ("DUMP HERE")
    const arch = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.28, 0.28), glowMat);
    arch.position.set(0, 2.25, 0.35);
    g.add(arch);

    // Pulsing drop-off zone ring on the ground
    const beacon = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.35, 32), glowMat);
    beacon.rotation.x = -Math.PI / 2;
    beacon.position.set(0, 0.08, 1.65);
    g.add(beacon);

    // Vertical holographic light beam so players can spot Drop-Off Stations from anywhere!
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.85, 6.5, 20, 1, true), cyanGlow);
    beam.position.set(0, 3.3, 1.65);
    g.add(beam);

    // Bouncing downward arrow indicator
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.0, 6), glowMat);
    arrow.rotation.x = Math.PI;
    arrow.position.set(0, 3.8, 1.65);
    g.add(arrow);

    const pt = new THREE.PointLight(0xc5ff3d, 10, 12);
    pt.position.set(0, 2.6, 1.2);
    g.add(pt);

    this.worldGroup.add(g);
    this.dumpStations.push({
      id,
      name,
      pos: new THREE.Vector3(x, 0.5, z + 1.5),
      mesh: g,
      beaconMesh: beacon,
      arrowMesh: arrow,
    });
  }

  private addUrbanBuilding(
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    style: 'brick' | 'slate' | 'cream',
    neonColor: number,
    signLabel?: string
  ): void {
    const mainMat = style === 'brick' ? this.brickMat : style === 'slate' ? this.slateMat : this.creamMat;
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const plinthH = Math.min(2.6, h * 0.35);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, plinthH, d + 0.24), this.concreteMat);
    plinth.position.y = plinthH / 2;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);

    const upperH = h - plinthH;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, upperH, d), mainMat);
    body.position.y = plinthH + upperH / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    this.physics.createStaticBox(w / 2, h / 2, d / 2, x, h / 2, z);

    const roofRim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.36, d + 0.5), this.ironMat);
    roofRim.position.y = h + 0.18;
    g.add(roofRim);

    // Glowing neon storefront sign bar
    const neonMat = new THREE.MeshBasicMaterial({ color: neonColor });
    const awningMat = new THREE.MeshStandardMaterial({ color: neonColor, roughness: 0.55 });
    for (const side of [-1, 1]) {
      const fz = side * (d / 2 + 0.14);
      const sw = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 1.55, 0.12), this.shopGlassMat);
      sw.position.set(-w * 0.18, 1.25, fz);
      g.add(sw);
      const awn = new THREE.Mesh(new THREE.BoxGeometry(w * 0.48, 0.12, 1.0), awningMat);
      awn.position.set(-w * 0.18, 2.28, fz + side * 0.45);
      awn.rotation.x = side * 0.26;
      g.add(awn);
      if (signLabel) {
        const signBar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.52, 0.26, 0.14), neonMat);
        signBar.position.set(0, plinthH + 0.35, fz + side * 0.08);
        g.add(signBar);
      }
    }

    // Multi-pane windows on all 4 sides
    const floors = Math.max(1, Math.floor((h - plinthH - 0.5) / 2.65));
    const frontCols = Math.max(2, Math.floor(w / 3.1));
    const sideCols = Math.max(2, Math.floor(d / 3.4));
    for (let fl = 0; fl < floors; fl++) {
      const wy = plinthH + 1.45 + fl * 2.6;
      if (wy > h - 0.9) break;
      for (let c = 0; c < frontCols; c++) {
        const wx = -((w - 2.8) / 2) + c * ((w - 2.8) / Math.max(1, frontCols - 1));
        for (const side of [-1, 1]) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.62, 0.10), this.windowMat);
          win.position.set(wx, wy, side * (d / 2 + 0.04));
          g.add(win);
        }
      }
      for (let c = 0; c < sideCols; c++) {
        const wz = -((d - 2.8) / 2) + c * ((d - 2.8) / Math.max(1, sideCols - 1));
        for (const side of [-1, 1]) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.62, 1.22), this.windowMat);
          win.position.set(side * (w / 2 + 0.04), wy, wz);
          g.add(win);
        }
      }
    }

    this.worldGroup.add(g);
  }

  private addShippingContainer(x: number, z: number, w: number, h: number, d: number, colorHex: number, rotY: number): void {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: colorHex, metalness: 0.45, roughness: 0.55 })
    );
    m.position.set(x, h / 2, z);
    m.rotation.y = rotY;
    m.castShadow = true;
    m.receiveShadow = true;
    this.worldGroup.add(m);
    this.physics.createStaticBox(w / 2, h / 2, d / 2, x, h / 2, z, { x: 0, y: rotY, z: 0 });
  }

  private addRoadStrip(cx: number, cz: number, width: number, length: number): void {
    const horiz = width > length;
    const m = new THREE.Mesh(new THREE.BoxGeometry(width, 0.04, length), horiz ? this.roadHorizMat : this.roadMat);
    m.position.set(cx, 0.02, cz);
    m.receiveShadow = true;
    this.worldGroup.add(m);

    const curbOffset = (horiz ? length : width) / 2 + 0.16;
    const span = horiz ? width : length;
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(horiz ? span : 0.32, 0.11, horiz ? 0.32 : span),
        this.curbMat
      );
      curb.position.set(horiz ? cx : cx + side * curbOffset, 0.045, horiz ? cz + side * curbOffset : cz);
      curb.receiveShadow = true;
      this.worldGroup.add(curb);
    }

    const whiteLineMat = new THREE.MeshBasicMaterial({ color: 0xe6e8eb });
    for (let d = -span / 2 + 5; d < span / 2 - 5; d += 6.5) {
      if (Math.abs(horiz ? cx + d : cz + d) < 13.5 && (cx === 0 || cz === 0)) continue;
      const dash = new THREE.Mesh(
        new THREE.BoxGeometry(horiz ? 2.8 : 0.18, 0.048, horiz ? 0.18 : 2.8),
        whiteLineMat
      );
      dash.position.set(horiz ? cx + d : cx, 0.026, horiz ? cz : cz + d);
      this.worldGroup.add(dash);
    }
  }

  private addParkedCar(glbUrl: string, x: number, z: number, rotY: number, tintHex?: number): void {
    const car = this.assets.cloneModel(glbUrl);
    if (!car) return;
    car.position.set(x, 0, z);
    car.rotation.y = rotY;
    car.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (tintHex !== undefined) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          const cloned = mats.map((m) => {
            const c = m.clone();
            if (c instanceof THREE.MeshStandardMaterial && c.name.includes('Car_Paint')) c.color.setHex(tintHex);
            return c;
          });
          o.material = Array.isArray(o.material) ? cloned : cloned[0];
        }
      }
    });
    this.worldGroup.add(car);
    const isEastWest = Math.abs(Math.sin(rotY)) > 0.7;
    this.physics.createStaticBox(isEastWest ? 2.15 : 0.95, 0.75, isEastWest ? 0.95 : 2.15, x, 0.75, z);
  }

  private addRealisticTree(x: number, z: number, scale: number): void {
    const model = this.assets.cloneModel('/assets/models/environment/urban_tree.glb');
    if (model) {
      model.position.set(x, 0, z);
      model.scale.setScalar(scale);
      model.rotation.y = (x * 1.7 + z * 0.9) % (Math.PI * 2);
      model.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      this.worldGroup.add(model);
    }
    const planter = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.26, 12), this.curbMat);
    planter.position.set(x, 0.13, z);
    this.worldGroup.add(planter);
    this.physics.createStaticBox(0.36, 1.5, 0.36, x, 1.5, z);
  }

  private buildPlayerGarage(x: number, z: number): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x303742, map: this.textures.limestoneMap, roughness: 0.7, metalness: 0.22 });
    const neonMat = new THREE.MeshBasicMaterial({ color: 0xc5ff3d });

    const back = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.0, 0.5), wallMat);
    back.position.set(0, 2.0, -3.2);
    back.castShadow = true;
    g.add(back);
    this.physics.createStaticBox(3.6, 2.0, 0.25, x, 2.0, z - 3.2);

    for (const sx of [-3.35, 3.35]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.0, 6.4), wallMat);
      side.position.set(sx, 2.0, 0);
      side.castShadow = true;
      g.add(side);
      this.physics.createStaticBox(0.25, 2.0, 3.2, x + sx, 2.0, z);
    }

    const roof = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.45, 7.0), wallMat);
    roof.position.set(0, 4.15, 0);
    roof.castShadow = true;
    g.add(roof);
    this.physics.createStaticBox(3.8, 0.22, 3.5, x, 4.15, z);

    const signBar = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.28, 0.22), neonMat);
    signBar.position.set(0, 3.65, 3.35);
    g.add(signBar);

    const pad = new THREE.Mesh(
      new THREE.RingGeometry(1.45, 1.85, 28),
      new THREE.MeshBasicMaterial({ color: 0xc5ff3d, side: THREE.DoubleSide })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(0, 0.06, 0.6);
    g.add(pad);

    const garageLight = new THREE.PointLight(0xc5ff3d, 10, 14);
    garageLight.position.set(0, 3.2, 0.5);
    g.add(garageLight);

    this.worldGroup.add(g);
  }

  private buildMarketStalls(cx: number, cz: number): void {
    const awningColors = [0xff8a34, 0xd9383a, 0x26a66b];
    for (let i = 0; i < 3; i++) {
      const sx = cx + (i - 1) * 5.2;
      const sz = cz;
      const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.0, 1.6), this.rampMat);
      counter.position.set(sx, 0.5, sz);
      counter.castShadow = true;
      this.worldGroup.add(counter);
      this.physics.createStaticBox(1.9, 0.5, 0.8, sx, 0.5, sz);
      for (const px of [-1.8, 1.8]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), this.ironMat);
        pole.position.set(sx + px, 1.3, sz - 0.7);
        this.worldGroup.add(pole);
      }
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(4.1, 0.14, 2.2),
        new THREE.MeshStandardMaterial({ color: awningColors[i], roughness: 0.6 })
      );
      awning.position.set(sx, 2.6, sz);
      awning.rotation.x = 0.22;
      this.worldGroup.add(awning);
    }
  }

  private buildCafePatio(cx: number, cz: number): void {
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(10, 0.18, 4.5),
      new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.55 })
    );
    awning.position.set(cx, 2.9, cz);
    this.worldGroup.add(awning);
    for (let i = -1; i <= 1; i++) {
      const tbl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, 0.08, 16),
        new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.45 })
      );
      tbl.position.set(cx + i * 3.1, 0.76, cz);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, 0.76, 10), this.ironMat);
      leg.position.set(cx + i * 3.1, 0.38, cz);
      this.worldGroup.add(tbl, leg);
      this.physics.createStaticBox(0.65, 0.39, 0.65, cx + i * 3.1, 0.39, cz);
    }
  }

  private buildParkMonument(cx: number, cz: number): void {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.6, 24), this.creamMat);
    base.position.set(cx, 0.3, cz);
    this.worldGroup.add(base);
    this.physics.createStaticBox(2.4, 0.3, 2.4, cx, 0.3, cz);
    const obelisk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.85, 4.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xf0be32, metalness: 0.75, roughness: 0.28 })
    );
    obelisk.position.set(cx, 2.8, cz);
    obelisk.castShadow = true;
    this.worldGroup.add(obelisk);
  }

  private buildSecretLab(cx: number, cz: number): void {
    const labMat = new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.45, metalness: 0.65 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xc5ff3d });
    const gate = new THREE.Mesh(new THREE.BoxGeometry(8, 4.8, 1.2), labMat);
    gate.position.set(cx, 2.4, cz + 4);
    this.worldGroup.add(gate);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.35, 1.3), glowMat);
    stripe.position.set(cx, 4.1, cz + 4);
    this.worldGroup.add(stripe);
    const vat = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 3.4, 16), glowMat);
    vat.position.set(this.labCorePos.x, 1.7, this.labCorePos.z);
    this.worldGroup.add(vat);
  }

  private buildCrusherBoss(cx: number, cz: number): void {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xff405c, metalness: 0.65, roughness: 0.35 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x22262c, metalness: 0.8, roughness: 0.3 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.8, 3.8), steelMat);
    frame.position.y = 1.9;
    frame.castShadow = true;
    g.add(frame);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.1, 3.2), bodyMat);
    jaw.position.y = 2.6;
    jaw.name = 'CrusherJaw';
    g.add(jaw);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 12), new THREE.MeshBasicMaterial({ color: 0xff405c }));
    beacon.position.y = 4.1;
    g.add(beacon);
    this.worldGroup.add(g);
    this.physics.createStaticBox(2.3, 1.9, 1.9, cx, 1.9, cz);
    this.crusherMesh = g;
  }

  private addRamp(x: number, y: number, z: number, width: number, height: number, length: number, rotY: number): void {
    const angle = Math.atan2(height, length);
    const slopeLen = Math.hypot(length, height);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.25, slopeLen), this.rampMat);
    mesh.position.set(x, y + height * 0.45, z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = rotY;
    mesh.rotation.x = -angle;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.worldGroup.add(mesh);

    const q = new THREE.Quaternion().setFromEuler(mesh.rotation);
    const R = this.physics.rapier;
    const rb = this.physics.world.createRigidBody(
      R.RigidBodyDesc.fixed()
        .setTranslation(mesh.position.x, mesh.position.y, mesh.position.z)
        .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
    );
    this.physics.world.createCollider(R.ColliderDesc.cuboid(width / 2, 0.14, slopeLen / 2).setFriction(0.75), rb);
  }

  private addStaticPlatform(x: number, y: number, z: number, w: number, h: number, d: number): void {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.rampMat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    this.worldGroup.add(m);
    this.physics.createStaticBox(w / 2, h / 2, d / 2, x, y, z);
  }

  private makeSimpleBinMesh(): THREE.Object3D {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 0.9), new THREE.MeshStandardMaterial({ color: 0x1c5e35, roughness: 0.5 }));
    m.position.y = 0.5;
    return m;
  }

  private spawnInitialDynamicProps(): void {
    const crateCoords: Array<[number, number]> = [
      [11, 8], [11.8, 8], [11.4, 8.7], [30, -20], [31, -20], [-20, -18], [8, -14],
    ];
    crateCoords.forEach(([x, z], i) => {
      this.spawnProp(`crate_${i}`, '/assets/models/props/crate.glb', x, 0.45 + (i === 2 ? 0.75 : 0), z, 0.35, 0.35, 0.35, 6, true);
    });
    const coneCoords: Array<[number, number]> = [
      [6, 13], [6, 15], [-6, -13], [-6, -15], [15, 2], [-15, 2],
    ];
    coneCoords.forEach(([x, z], i) => {
      this.spawnProp(`cone_${i}`, '/assets/models/props/traffic_cone.glb', x, 0.35, z, 0.22, 0.34, 0.22, 2.2, false);
    });
    const barrelCoords: Array<[number, number]> = [
      [-9, 13], [-10.2, 13.5], [16, 16], [-44, 34], [-45, 35.5],
    ];
    barrelCoords.forEach(([x, z], i) => {
      this.spawnProp(`barrel_${i}`, '/assets/models/props/barrel.glb', x, 0.5, z, 0.3, 0.46, 0.3, 10, false);
    });
  }

  spawnProp(id: string, glbUrl: string, x: number, y: number, z: number, hx: number, hy: number, hz: number, mass: number, breakable: boolean): void {
    const model = this.assets.cloneModel(glbUrl);
    const holder = new THREE.Group();
    if (model) {
      model.position.y = -hy;
      model.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      holder.add(model);
    } else {
      holder.add(new THREE.Mesh(new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2), new THREE.MeshStandardMaterial({ color: 0xd48b3c })));
    }
    this.worldGroup.add(holder);
    const { body } = this.physics.createDynamicBox(hx, hy, hz, x, y, z, mass);
    this.dynamicProps.push({ id, mesh: holder, body, breakable });
  }

  spawnFootball(x: number, y: number, z: number): void {
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.4 }));
    ball.castShadow = true;
    this.worldGroup.add(ball);
    const { body } = this.physics.createDynamicSphere(0.32, x, y, z, 1.5, 0.4, 0.8);
    body.applyImpulse({ x: (Math.random() - 0.5) * 14, y: 2, z: (Math.random() - 0.5) * 14 }, true);
    this.dynamicProps.push({ id: `ball_${Date.now()}_${Math.random()}`, mesh: ball, body, isFootball: true });
  }

  private buildFireHydrant(id: string, x: number, z: number): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const redMat = new THREE.MeshStandardMaterial({ color: 0xd92332, metalness: 0.45, roughness: 0.32 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xd9dde3, metalness: 0.85, roughness: 0.25 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.72, 12), redMat);
    body.position.y = 0.36;
    body.castShadow = true;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), redMat);
    dome.position.y = 0.74;
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.44, 8), capMat);
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.y = 0.56;
    g.add(body, dome, nozzle);

    const geyser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.12, 6.2, 12),
      new THREE.MeshBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: 0.65 })
    );
    geyser.position.y = 3.5;
    geyser.visible = false;
    g.add(geyser);
    this.worldGroup.add(g);
    this.hydrants.push({ id, pos: new THREE.Vector3(x, 0.4, z), mesh: g, geyserMesh: geyser, burstTimer: 0 });
  }

  private buildGoldenTrophy(id: string, x: number, y: number, z: number): void {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd23f,
      emissive: 0xc27800,
      emissiveIntensity: 0.75,
      metalness: 0.92,
      roughness: 0.16,
    });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.14, 0.42, 12), goldMat);
    cup.position.y = 0.10;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.18, 0.24, 10), goldMat);
    stem.position.y = -0.18;
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.34, 0.44, 20),
      new THREE.MeshBasicMaterial({ color: 0xffdf6b, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = -0.28;
    g.add(cup, stem, halo);
    this.worldGroup.add(g);
    this.goldenArmudus.push({ id, pos: new THREE.Vector3(x, y, z), mesh: g, collected: false });
  }

  update(dt: number, timeSec: number, wind: THREE.Vector3): void {
    for (const p of this.dynamicProps) {
      if (wind.lengthSq() > 0.1 && !p.body.isSleeping()) {
        p.body.applyImpulse({ x: wind.x * 0.4 * dt, y: 0, z: wind.z * 0.4 * dt }, true);
      }
      const t = p.body.translation();
      const r = p.body.rotation();
      p.mesh.position.set(t.x, t.y, t.z);
      p.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }

    for (const bin of this.awakenableBins) {
      if (!bin.awakened) continue;
      bin.wanderAngle += Math.sin(timeSec * 0.7 + bin.pos.x) * 0.8 * dt;
      bin.pos.x = Math.max(-65, Math.min(65, bin.pos.x + Math.cos(bin.wanderAngle) * 2.2 * dt));
      bin.pos.z = Math.max(-65, Math.min(65, bin.pos.z + Math.sin(bin.wanderAngle) * 2.2 * dt));
      bin.mesh.position.set(bin.pos.x, Math.abs(Math.sin(timeSec * 6)) * 0.22, bin.pos.z);
      bin.mesh.rotation.y = -bin.wanderAngle + Math.PI / 2;
    }

    if (this.crusherMesh) {
      const jaw = this.crusherMesh.getObjectByName('CrusherJaw');
      if (jaw) jaw.position.y = this.crusherHits >= 3 ? 1.1 : 2.1 + Math.sin(timeSec * 3.5) * 0.75;
    }

    for (const ds of this.dumpStations) {
      ds.arrowMesh.position.y = 3.7 + Math.sin(timeSec * 4.2) * 0.35;
      ds.arrowMesh.rotation.y += dt * 2.0;
      const pulse = 1 + Math.sin(timeSec * 4.5) * 0.08;
      ds.beaconMesh.scale.setScalar(pulse);
    }

    for (const h of this.hydrants) {
      if (h.burstTimer > 0) {
        h.burstTimer = Math.max(0, h.burstTimer - dt);
        h.geyserMesh.visible = true;
        const pulse = 0.88 + Math.sin(timeSec * 24) * 0.14;
        h.geyserMesh.scale.set(pulse, 0.9 + Math.sin(timeSec * 16) * 0.12, pulse);
        h.geyserMesh.rotation.y += dt * 7;
      } else {
        h.geyserMesh.visible = false;
      }
    }

    for (const g of this.goldenArmudus) {
      if (g.collected) continue;
      g.mesh.rotation.y += dt * 2.4;
      g.mesh.position.y = g.pos.y + Math.sin(timeSec * 3.2 + g.pos.x) * 0.16;
    }
  }

  getDistrictAt(pos: THREE.Vector3): string {
    if (pos.x > 16 && pos.z < -8) return 'district.market_district';
    if (pos.x < -16 && pos.z < -8 && pos.x > -48) return 'district.food_street';
    if (pos.z > 24 && Math.abs(pos.x) < 22) return 'district.central_park';
    if (pos.x < -44 && pos.z < -42) return 'district.secret_laboratory';
    if (pos.x < -36 && pos.z > 20) return 'district.industrial_zone';
    if (pos.z < -46) return 'district.boulevard';
    return 'district.old_district';
  }
}
