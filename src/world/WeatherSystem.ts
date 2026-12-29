import * as THREE from 'three';

export type WeatherType = 'clear' | 'rain' | 'fog' | 'wind' | 'snow' | 'thunderstorm';

export class WeatherSystem {
  public current: WeatherType = 'clear';
  private timer = 110;
  private lightningTimer = 7;
  private flashLight: THREE.DirectionalLight;
  private precipPoints: THREE.Points;
  private precipPositions: Float32Array;
  private readonly count = 450;
  public windVector = new THREE.Vector3();
  private reducedEffects = false;

  constructor(scene: THREE.Scene) {
    this.flashLight = new THREE.DirectionalLight(0xd8ecff, 0);
    this.flashLight.position.set(10, 50, 10);
    scene.add(this.flashLight);

    const geo = new THREE.BufferGeometry();
    this.precipPositions = new Float32Array(this.count * 3);
    for (let i = 0; i < this.count; i++) {
      this.precipPositions[i * 3] = (Math.random() - 0.5) * 60;
      this.precipPositions[i * 3 + 1] = Math.random() * 24;
      this.precipPositions[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(this.precipPositions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xc8e4ff,
      size: 0.18,
      transparent: true,
      opacity: 0.0,
    });
    this.precipPoints = new THREE.Points(geo, mat);
    this.precipPoints.frustumCulled = false;
    scene.add(this.precipPoints);
  }

  setReducedEffects(reduced: boolean): void {
    this.reducedEffects = reduced;
  }

  setWeather(w: WeatherType, duration = 120): void {
    this.current = w;
    this.timer = duration;
  }

  getFrictionMultiplier(): number {
    if (this.current === 'rain' || this.current === 'thunderstorm') return 0.72;
    if (this.current === 'snow') return 0.58;
    return 1.0;
  }

  getVisibilityMultiplier(): number {
    if (this.current === 'fog') return 0.52;
    if (this.current === 'rain' || this.current === 'thunderstorm') return 0.78;
    if (this.current === 'snow') return 0.82;
    return 1.0;
  }

  getFogDensity(): number {
    if (this.current === 'fog') return 0.028;
    if (this.current === 'rain' || this.current === 'thunderstorm') return 0.013;
    if (this.current === 'snow') return 0.015;
    return 0.0068;
  }

  getRainIntensity(): number {
    if (this.current === 'thunderstorm') return 1.0;
    if (this.current === 'rain') return 0.7;
    if (this.current === 'wind') return 0.4;
    return 0;
  }

  triggerLightningFlash(): void {
    this.flashLight.intensity = 4.5;
  }

  update(dt: number, focusPos: THREE.Vector3): void {
    this.timer -= dt;
    if (this.timer <= 0) {
      const pool: WeatherType[] = ['clear', 'clear', 'clear', 'wind', 'rain', 'fog', 'snow', 'thunderstorm'];
      this.current = pool[Math.floor(Math.random() * pool.length)];
      this.timer = 90 + Math.random() * 90;
    }

    // Wind vector
    if (this.current === 'wind') {
      this.windVector.set(4.5, 0, -2.2);
    } else if (this.current === 'thunderstorm') {
      this.windVector.set(2.6, 0, -1.5);
    } else {
      this.windVector.set(0, 0, 0);
    }

    // Lightning
    if (this.flashLight.intensity > 0.01) {
      this.flashLight.intensity = Math.max(0, this.flashLight.intensity - dt * 12);
    }
    if (this.current === 'thunderstorm') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.triggerLightningFlash();
        this.lightningTimer = 6 + Math.random() * 10;
      }
    }

    // Rain / snow particles
    const mat = this.precipPoints.material as THREE.PointsMaterial;
    const active =
      !this.reducedEffects &&
      (this.current === 'rain' || this.current === 'thunderstorm' || this.current === 'snow');
    mat.opacity = active ? (this.current === 'snow' ? 0.75 : 0.55) : 0;
    mat.size = this.current === 'snow' ? 0.28 : 0.16;
    mat.color.setHex(this.current === 'snow' ? 0xffffff : 0xaad8ff);
    this.precipPoints.visible = active;

    if (active) {
      const fallSpeed = this.current === 'snow' ? 3.2 : 17.5;
      const posAttr = this.precipPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.count; i++) {
        let x = this.precipPositions[i * 3];
        let y = this.precipPositions[i * 3 + 1];
        let z = this.precipPositions[i * 3 + 2];

        y -= fallSpeed * dt;
        x += this.windVector.x * 0.4 * dt;
        z += this.windVector.z * 0.4 * dt;

        if (y < 0.2) {
          y = 22 + Math.random() * 4;
          x = focusPos.x + (Math.random() - 0.5) * 56;
          z = focusPos.z + (Math.random() - 0.5) * 56;
        }
        this.precipPositions[i * 3] = x;
        this.precipPositions[i * 3 + 1] = y;
        this.precipPositions[i * 3 + 2] = z;
      }
      posAttr.needsUpdate = true;
    }
  }
}
