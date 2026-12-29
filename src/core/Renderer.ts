import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { GraphicsPreset } from './SettingsManager';

export function checkWebGL2Support(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    return gl !== null;
  } catch {
    return false;
  }
}

export class Renderer {
  public readonly three: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  private preset: GraphicsPreset = 'medium';
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;

  constructor(canvas: HTMLCanvasElement, preset: GraphicsPreset) {
    this.preset = preset;
    this.three = new THREE.WebGLRenderer({
      canvas,
      antialias: preset !== 'low',
      powerPreference: 'high-performance',
    });
    this.three.outputColorSpace = THREE.SRGBColorSpace;
    this.three.toneMapping = THREE.ACESFilmicToneMapping;
    this.three.toneMappingExposure = 1.08;
    this.three.shadowMap.enabled = true;
    this.three.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d1522);
    this.scene.fog = new THREE.FogExp2(0x88b8de, 0.0052);

    // Physical Image-Based Lighting (IBL) via PMREM so car paint, chrome, glass, and dumpster steel reflect realistically!
    this.pmrem = new THREE.PMREMGenerator(this.three);
    this.pmrem.compileEquirectangularShader();
    this.envRT = this.pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.55;

    this.camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 320);
    this.applyPreset(preset);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  applyPreset(preset: GraphicsPreset): void {
    this.preset = preset;
    const dprCap =
      preset === 'low' ? 1.0 : preset === 'medium' ? 1.5 : preset === 'high' ? 2.0 : Math.min(window.devicePixelRatio, 2.5);
    this.three.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    this.three.shadowMap.enabled = preset !== 'low';
  }

  getPreset(): GraphicsPreset {
    return this.preset;
  }

  resize(): void {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.three.setSize(w, h, false);
  }

  render(): void {
    this.three.render(this.scene, this.camera);
  }

  getStats(): { drawCalls: number; triangles: number } {
    return {
      drawCalls: this.three.info.render.calls,
      triangles: this.three.info.render.triangles,
    };
  }

  dispose(): void {
    this.envRT.dispose();
    this.pmrem.dispose();
    this.three.dispose();
  }
}
