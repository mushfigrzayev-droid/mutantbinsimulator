import * as THREE from 'three';
import { SKINS, type SkinDefinition } from '../data/upgrades';
import type { AssetManager } from '../core/AssetManager';

export class DumpsterCharacter {
  public readonly group = new THREE.Group();
  public bodyNode: THREE.Object3D | null = null;
  public lidPivot: THREE.Object3D | null = null;
  public wheels: THREE.Object3D[] = [];
  public frontWheels: THREE.Object3D[] = [];
  public effectsRoot: THREE.Object3D | null = null;
  public itemSocket: THREE.Object3D | null = null;
  public cameraTarget: THREE.Object3D | null = null;

  private lidAngle = 0;
  private lidTargetAngle = 0;
  private lidVelocity = 0;
  private lidManuallyOpen = false;
  private wheelSpin = 0;
  private steerVisual = 0;
  private scaleCurrent = 1.0;

  private bodyMatRef: THREE.MeshStandardMaterial[] = [];
  private lidMatRef: THREE.MeshStandardMaterial[] = [];
  private accentMatRef: THREE.MeshStandardMaterial[] = [];
  private glowMatRef: THREE.MeshStandardMaterial[] = [];
  private mutantLight: THREE.PointLight;
  private camoActive = false;

  // Offset from physics rigid body center (center is at y=0.58m above ground)
  public readonly visualYOffset = -0.58;
  private visualRoot = new THREE.Group();

  constructor() {
    this.group.name = 'PlayerDumpsterVisual';
    this.visualRoot.position.y = this.visualYOffset;
    this.group.add(this.visualRoot);
    // Subtle toxic-lime mutant ooze glow inside the bin that spills out when lid opens!
    this.mutantLight = new THREE.PointLight(0xc5ff3d, 0.8, 5.5, 1.8);
    this.mutantLight.position.set(0, 0.42, 0);
    this.group.add(this.mutantLight);
  }

  async load(assets: AssetManager): Promise<void> {
    const cloned = assets.cloneModel('/assets/models/player/dumpster.glb');
    if (cloned) {
      this.attachLoadedModel(cloned);
    } else {
      try {
        const gltf = await assets.loadGLB('/assets/models/player/dumpster.glb');
        this.attachLoadedModel(gltf.scene.clone(true));
      } catch {
        this.buildFallbackColliderVisual();
      }
    }
  }

  private attachLoadedModel(model: THREE.Object3D): void {
    this.visualRoot.clear();
    this.visualRoot.add(model);

    this.bodyNode = model.getObjectByName('Body') ?? null;
    this.lidPivot = model.getObjectByName('LidPivot') ?? null;
    this.effectsRoot = model.getObjectByName('EffectsRoot') ?? null;
    this.itemSocket = model.getObjectByName('ItemSocket') ?? null;
    this.cameraTarget = model.getObjectByName('CameraTarget') ?? null;

    const fl = model.getObjectByName('Wheel_FL');
    const fr = model.getObjectByName('Wheel_FR');
    const rl = model.getObjectByName('Wheel_RL');
    const rr = model.getObjectByName('Wheel_RR');
    this.wheels = [fl, fr, rl, rr].filter((w): w is THREE.Object3D => !!w);
    this.frontWheels = [fl, fr].filter((w): w is THREE.Object3D => !!w);

    this.bodyMatRef = [];
    this.lidMatRef = [];
    this.accentMatRef = [];
    this.glowMatRef = [];

    model.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const clonedMats = mats.map((m) => m.clone());
        obj.material = Array.isArray(obj.material) ? clonedMats : clonedMats[0];

        for (const m of clonedMats) {
          if (m instanceof THREE.MeshStandardMaterial) {
            if (m.name.includes('Paint')) this.bodyMatRef.push(m);
            else if (m.name.includes('Lid')) this.lidMatRef.push(m);
            else if (m.name.includes('Hazard')) this.accentMatRef.push(m);
            else if (m.name.includes('MutantGlow')) this.glowMatRef.push(m);
          }
        }
      }
    });
  }

  private buildFallbackColliderVisual(): void {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1c5e35, roughness: 0.45, metalness: 0.3, name: 'Dumpster_Paint' });
    const lidMat = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.55, name: 'Dumpster_Lid' });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.92), bodyMat);
    body.position.y = 0.65;
    body.castShadow = true;
    const pivot = new THREE.Group();
    pivot.position.set(0, 1.12, 0.46);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 0.94), lidMat);
    lid.position.set(0, 0.04, -0.46);
    pivot.add(lid);
    this.visualRoot.add(body, pivot);
    this.bodyNode = body;
    this.lidPivot = pivot;
    this.bodyMatRef = [bodyMat];
    this.lidMatRef = [lidMat];
  }

  applySkin(skinId: string): void {
    const skin = SKINS.find((s) => s.id === skinId) ?? SKINS[0];
    const patternTex = skin.pattern ? createSkinPatternTexture(skin) : null;

    for (const m of this.bodyMatRef) {
      m.color.setHex(skin.bodyColor);
      m.metalness = skin.metalness;
      m.roughness = skin.roughness;
      m.map = patternTex;
      m.needsUpdate = true;
    }
    for (const m of this.lidMatRef) {
      m.color.setHex(skin.lidColor);
      m.roughness = Math.min(0.85, skin.roughness + 0.08);
      m.needsUpdate = true;
    }
    for (const m of this.accentMatRef) {
      m.color.setHex(skin.accentColor);
      m.needsUpdate = true;
    }
    for (const m of this.glowMatRef) {
      m.color.setHex(skin.glowColor);
      m.emissive.setHex(skin.glowColor);
      m.emissiveIntensity = 2.2;
      m.needsUpdate = true;
    }
  }

  setCamo(active: boolean): void {
    if (this.camoActive === active) return;
    this.camoActive = active;
    this.visualRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          m.transparent = active;
          m.opacity = active ? 0.25 : 1.0;
          m.needsUpdate = true;
        }
      }
    });
  }

  toggleLid(): boolean {
    this.lidManuallyOpen = !this.lidManuallyOpen;
    this.lidTargetAngle = this.lidManuallyOpen ? 1.25 : 0;
    return this.lidManuallyOpen;
  }

  setLidClosed(forceClosed: boolean): void {
    if (forceClosed) {
      this.lidManuallyOpen = false;
      this.lidTargetAngle = 0;
    }
  }

  impulseLid(vel: number): void {
    this.lidVelocity += vel;
  }

  triggerChomp(): void {
    this.lidVelocity = 8.5;
  }

  updateVisuals(
    dt: number,
    forwardSpeed: number,
    steerInput: number,
    verticalVel: number,
    disguised: boolean,
    giantForm: boolean,
    capacityLevel = 0
  ): void {
    // 1. Scale interpolation: subtly grows sturdier with Capacity upgrades, huge in Giant Form!
    const baseScale = 1.0 + Math.min(6, capacityLevel) * 0.045;
    const targetScale = giantForm ? 1.72 : baseScale;
    this.scaleCurrent += (targetScale - this.scaleCurrent) * Math.min(1, dt * 6);
    this.group.scale.setScalar(this.scaleCurrent);

    // 2. Spring-damper lid physics animation (reacts to jumps, braking, impacts, manual toggle!)
    if (disguised) {
      this.lidTargetAngle = 0;
      this.lidVelocity *= 0.6;
    }
    // Air-drag / jump flutter on lid
    const dynamicTarget = disguised
      ? 0
      : Math.max(0, this.lidTargetAngle + (verticalVel < -1.5 ? Math.min(0.65, -verticalVel * 0.08) : 0));

    const stiffness = 62;
    const damping = 9.5;
    const acc = (dynamicTarget - this.lidAngle) * stiffness - this.lidVelocity * damping;
    this.lidVelocity += acc * dt;
    this.lidAngle += this.lidVelocity * dt;
    if (this.lidAngle < 0) {
      this.lidAngle = 0;
      if (this.lidVelocity < -1.5) this.lidVelocity = -this.lidVelocity * 0.28;
      else this.lidVelocity = 0;
    }
    if (this.lidAngle > 1.75) {
      this.lidAngle = 1.75;
      this.lidVelocity = Math.min(0, this.lidVelocity);
    }
    if (this.lidPivot) {
      // Right-hand rule around +X: positive rotation lifts the front (-Z) edge UPWARD (+Y)!
      this.lidPivot.rotation.x = this.lidAngle;
    }
    // Toxic green glow shines brighter when the dumpster lid opens (hides cleanly when disguised!)
    this.mutantLight.intensity = disguised ? 0.0 : 0.45 + this.lidAngle * 2.2;

    // 3. Caster wheel spin + front steering swivel
    const wheelRadius = 0.11;
    if (!disguised) {
      this.wheelSpin -= (forwardSpeed / wheelRadius) * dt;
    }
    this.steerVisual += (steerInput * 0.45 - this.steerVisual) * Math.min(1, dt * 12);

    for (const w of this.wheels) {
      w.rotation.order = 'YXZ';
      w.rotation.x = this.wheelSpin;
    }
    for (const fw of this.frontWheels) {
      fw.rotation.y = -this.steerVisual;
    }
  }

  getMouthWorldPosition(out = new THREE.Vector3()): THREE.Vector3 {
    if (this.itemSocket) {
      return this.itemSocket.getWorldPosition(out);
    }
    return this.group.getWorldPosition(out).add(new THREE.Vector3(0, 0.5, 0));
  }
}

function createSkinPatternTexture(skin: SkinDefinition): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

  ctx.fillStyle = hex(skin.bodyColor);
  ctx.fillRect(0, 0, 256, 256);

  if (skin.pattern === 'carpet') {
    // Traditional Azerbaijani geometric medallion motif
    ctx.strokeStyle = '#e6b800';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, 232, 232);
    ctx.strokeStyle = '#182b49';
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, 200, 200);
    for (let gx = 64; gx <= 192; gx += 64) {
      for (let gy = 64; gy <= 192; gy += 64) {
        ctx.fillStyle = '#e6b800';
        ctx.beginPath();
        ctx.moveTo(gx, gy - 26);
        ctx.lineTo(gx + 26, gy);
        ctx.lineTo(gx, gy + 26);
        ctx.lineTo(gx - 26, gy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#182b49';
        ctx.beginPath();
        ctx.moveTo(gx, gy - 12);
        ctx.lineTo(gx + 12, gy);
        ctx.lineTo(gx, gy + 12);
        ctx.lineTo(gx - 12, gy);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (skin.pattern === 'taxi') {
    // Classic Baku eggplant taxi + yellow checkered stripe
    ctx.fillStyle = '#ffd100';
    for (let i = 0; i < 16; i++) {
      ctx.fillRect(i * 16, 112 + (i % 2) * 16, 16, 16);
    }
  } else if (skin.pattern === 'police') {
    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(0, 108, 256, 40);
    ctx.fillStyle = '#ff405c';
    ctx.fillRect(0, 100, 128, 8);
    ctx.fillStyle = '#42d9ff';
    ctx.fillRect(128, 100, 128, 8);
  } else if (skin.pattern === 'cyberpunk') {
    ctx.strokeStyle = '#42d9ff';
    ctx.lineWidth = 4;
    for (let y = 24; y < 256; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(180, y);
      ctx.lineTo(220, y + 20);
      ctx.stroke();
    }
    ctx.fillStyle = '#ff2ad4';
    ctx.fillRect(20, 140, 60, 12);
  } else if (skin.pattern === 'disco') {
    const colors = ['#ff66e0', '#42d9ff', '#ffdf00', '#c5ff3d', '#ad65ff'];
    for (let x = 0; x < 256; x += 32) {
      for (let y = 0; y < 256; y += 32) {
        ctx.fillStyle = colors[((x + y) / 32) % colors.length];
        ctx.fillRect(x + 2, y + 2, 28, 28);
      }
    }
  } else if (skin.pattern === 'toxic') {
    ctx.fillStyle = '#c5ff3d';
    for (let i = -256; i < 512; i += 44) {
      ctx.beginPath();
      ctx.moveTo(i, 180);
      ctx.lineTo(i + 20, 180);
      ctx.lineTo(i + 50, 256);
      ctx.lineTo(i + 30, 256);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
