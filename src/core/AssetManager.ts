import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

export class AssetManager {
  private loader = new GLTFLoader();
  private cache = new Map<string, GLTF>();

  async loadGLB(url: string): Promise<GLTF> {
    const cached = this.cache.get(url);
    if (cached) return cached;
    const gltf = await this.loader.loadAsync(url);
    this.cache.set(url, gltf);
    return gltf;
  }

  cloneModel(url: string): THREE.Object3D | null {
    const cached = this.cache.get(url);
    if (!cached) return null;
    return cached.scene.clone(true);
  }

  async preloadCore(onProgress?: (ratio: number, label: string) => void): Promise<void> {
    const manifest: Array<[string, string]> = [
      ['/assets/models/player/dumpster.glb', 'Player Dumpster'],
      ['/assets/models/environment/street_lamp.glb', 'Street Lamps'],
      ['/assets/models/environment/park_bench.glb', 'Park Benches'],
      ['/assets/models/environment/urban_tree.glb', 'Urban Trees'],
      ['/assets/models/props/traffic_cone.glb', 'Traffic Cones'],
      ['/assets/models/props/barrel.glb', 'Barrels'],
      ['/assets/models/props/crate.glb', 'Market Crates'],
      ['/assets/models/vehicles/garbage_truck.glb', 'Garbage Truck'],
      ['/assets/models/vehicles/baku_taxi.glb', 'Baku Taxi'],
      ['/assets/models/vehicles/sedan.glb', 'City Sedan'],
    ];

    for (let i = 0; i < manifest.length; i++) {
      const [url, label] = manifest[i];
      onProgress?.(i / manifest.length, label);
      try {
        await this.loadGLB(url);
      } catch (err) {
        console.warn(`[AssetManager] Optional model failed to load (${url}):`, err);
      }
    }
    onProgress?.(1, 'Ready');
  }
}
