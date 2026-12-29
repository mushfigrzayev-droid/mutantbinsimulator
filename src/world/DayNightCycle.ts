import * as THREE from 'three';

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGroundColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunIntensity;
  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = dir.y;
    vec3 col;
    if (h >= 0.0) {
      float t = pow(clamp(h, 0.0, 1.0), 0.55);
      col = mix(uHorizonColor, uZenithColor, t);
    } else {
      float t = pow(clamp(-h, 0.0, 1.0), 0.65);
      col = mix(uHorizonColor, uGroundColor, t);
    }

    // Soft atmospheric sun glow & crisp solar disc
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, 12.0) * 0.42 * uSunIntensity;
    float disc = smoothstep(0.9965, 0.9992, sunDot) * 1.4 * uSunIntensity;
    col += uSunColor * (halo + disc);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export class DayNightCycle {
  // 0..1440 minutes (1 full day = 24 real minutes => 1 game minute per real second)
  public timeMinutes = 17 * 60 + 20; // Start sandbox in gorgeous warm Baku Golden Hour!
  public timeScale = 1.0;
  public blackoutActive = false;

  public readonly sunLight: THREE.DirectionalLight;
  public readonly fillLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly moonLight: THREE.DirectionalLight;

  private skyDome: THREE.Mesh;
  private skyUniforms: {
    uZenithColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uGroundColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uSunIntensity: { value: number };
  };
  private stars: THREE.Points;

  private streetLights: THREE.PointLight[] = [];
  private lampHalos: THREE.Mesh[] = [];
  private windowMats: THREE.MeshStandardMaterial[] = [];

  // Color palette keys for physically convincing sky & lighting transitions
  private cDayZenith = new THREE.Color(0x2d74c4);
  private cDayHorizon = new THREE.Color(0xaed6f5);
  private cSunsetZenith = new THREE.Color(0x283566);
  private cSunsetHorizon = new THREE.Color(0xf58a4c);
  private cNightZenith = new THREE.Color(0x050a18);
  private cNightHorizon = new THREE.Color(0x13203b);

  private cDaySun = new THREE.Color(0xfff5e0);
  private cSunsetSun = new THREE.Color(0xff8c42);
  private cDayGround = new THREE.Color(0x6e5f4d);
  private cNightGround = new THREE.Color(0x101520);

  private tmpZenith = new THREE.Color();
  private tmpHorizon = new THREE.Color();
  private tmpSun = new THREE.Color();

  constructor(scene: THREE.Scene) {
    // 1. Atmospheric Gradient Sky Dome
    this.skyUniforms = {
      uZenithColor: { value: this.cDayZenith.clone() },
      uHorizonColor: { value: this.cDayHorizon.clone() },
      uGroundColor: { value: this.cDayGround.clone() },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
      uSunColor: { value: this.cDaySun.clone() },
      uSunIntensity: { value: 1.0 },
    };
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(240, 28, 18),
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      })
    );
    scene.add(this.skyDome);

    // 2. Twinkling Night Starfield
    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.18 + Math.random() * 0.82);
      const r = 215;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xe6f0ff, size: 1.4, transparent: true, opacity: 0.0, fog: false })
    );
    scene.add(this.stars);

    // 3. Hemisphere Sky + Warm Limestone Bounce Light
    this.hemiLight = new THREE.HemisphereLight(0xcbe6ff, 0x73634f, 0.65);
    scene.add(this.hemiLight);

    // 4. Primary Key Sun Light with tight, crisp player-following shadow frustum!
    this.sunLight = new THREE.DirectionalLight(0xfff4d9, 2.2);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 150;
    const d = 42; // Tighter frustum = 2x sharper shadows on dumpster, cars, humans & balconies!
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.03;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // 5. Cool Sky Opposite Rim / Fill Light (eliminates pitch-black shadow sides in daylight!)
    this.fillLight = new THREE.DirectionalLight(0x8bb8e8, 0.45);
    this.fillLight.position.set(-40, 28, -35);
    scene.add(this.fillLight);

    // 6. Silver-Blue Moon Light for readable cinematic night scenes
    this.moonLight = new THREE.DirectionalLight(0x6d98db, 0.55);
    this.moonLight.position.set(-35, 52, -28);
    scene.add(this.moonLight);
  }

  registerStreetLight(light: THREE.PointLight, haloMesh?: THREE.Mesh): void {
    this.streetLights.push(light);
    if (haloMesh) this.lampHalos.push(haloMesh);
  }

  registerWindowMaterial(mat: THREE.MeshStandardMaterial): void {
    this.windowMats.push(mat);
  }

  setTime(minutes: number): void {
    this.timeMinutes = ((minutes % 1440) + 1440) % 1440;
  }

  cycleTimePreset(): { label: string; minutes: number } {
    const h = this.getHour();
    if (h >= 5 && h < 11) {
      this.setTime(13 * 60);
      return { label: 'Midday Sun (13:00)', minutes: 13 * 60 };
    }
    if (h >= 11 && h < 16.5) {
      this.setTime(17 * 60 + 35);
      return { label: 'Baku Golden Sunset (17:35)', minutes: 17 * 60 + 35 };
    }
    if (h >= 16.5 && h < 20.5) {
      this.setTime(22 * 60 + 30);
      return { label: 'Neon Night (22:30)', minutes: 22 * 60 + 30 };
    }
    this.setTime(6 * 60 + 40);
    return { label: 'Caspian Dawn (06:40)', minutes: 6 * 60 + 40 };
  }

  getHour(): number {
    return this.timeMinutes / 60;
  }

  getFormattedTime(): string {
    const h = Math.floor(this.timeMinutes / 60) % 24;
    const m = Math.floor(this.timeMinutes % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  isNight(): boolean {
    const h = this.getHour();
    return h < 6.0 || h >= 19.8;
  }

  getLightingVisibilityFactor(): number {
    if (this.blackoutActive) return 0.45;
    const h = this.getHour();
    if (h >= 7 && h <= 18.5) return 1.0;
    if (h >= 5.5 && h < 7) return 0.72;
    if (h > 18.5 && h <= 20.5) return 0.75;
    return 0.58;
  }

  update(
    dt: number,
    scene: THREE.Scene,
    focusPos: THREE.Vector3,
    fogDensityBase: number,
    renderer?: THREE.WebGLRenderer
  ): void {
    this.timeMinutes = (this.timeMinutes + dt * this.timeScale) % 1440;
    const hour = this.getHour();

    // Keep sky dome & stars centered on camera/player
    this.skyDome.position.set(focusPos.x, 0, focusPos.z);
    this.stars.position.set(focusPos.x, 0, focusPos.z);

    // Sun trajectory (rises 06:00, zenith 12:00, sets 18:30)
    const sunProgress = (hour - 5.75) / 13.0;
    const sunAngle = sunProgress * Math.PI;
    const sunElev = Math.sin(sunAngle);
    const sunAzX = Math.cos(sunAngle);

    const sunDir = new THREE.Vector3(sunAzX * 0.85, Math.max(-0.25, sunElev), 0.42).normalize();
    this.skyUniforms.uSunDir.value.copy(sunDir);

    // Snap shadow camera position slightly to prevent shimmering
    const snapX = Math.round(focusPos.x * 2) / 2;
    const snapZ = Math.round(focusPos.z * 2) / 2;
    this.sunLight.position.set(snapX + sunDir.x * 64, Math.max(8, sunDir.y * 68), snapZ + sunDir.z * 64);
    this.sunLight.target.position.set(snapX, 0, snapZ);
    this.sunLight.target.updateMatrixWorld();

    const dayFactor = Math.max(0, Math.min(1, (sunElev + 0.06) * 1.65));
    const goldenHour = Math.max(0, 1 - Math.abs(sunElev - 0.16) * 4.0) * (hour > 4.5 && hour < 20.5 ? 1 : 0);

    // Blend sky zenith, horizon & sun color temperature
    this.tmpZenith.copy(this.cNightZenith).lerp(this.cDayZenith, dayFactor);
    this.tmpHorizon.copy(this.cNightHorizon).lerp(this.cDayHorizon, dayFactor);
    this.tmpSun.copy(this.cDaySun).lerp(this.cSunsetSun, goldenHour * 0.85);

    if (goldenHour > 0.02) {
      this.tmpZenith.lerp(this.cSunsetZenith, goldenHour * 0.65);
      this.tmpHorizon.lerp(this.cSunsetHorizon, goldenHour * 0.82);
    }

    this.skyUniforms.uZenithColor.value.copy(this.tmpZenith);
    this.skyUniforms.uHorizonColor.value.copy(this.tmpHorizon);
    this.skyUniforms.uGroundColor.value.copy(this.cNightGround).lerp(this.cDayGround, dayFactor);
    this.skyUniforms.uSunColor.value.copy(this.tmpSun);
    this.skyUniforms.uSunIntensity.value = Math.max(0, Math.min(1, (sunElev + 0.05) * 3.0));

    // Light intensities & physically plausible IBL balance
    this.sunLight.color.copy(this.tmpSun);
    this.sunLight.intensity = dayFactor * (2.35 - goldenHour * 0.25);
    this.fillLight.intensity = 0.12 + dayFactor * 0.42;
    this.moonLight.intensity = (1 - dayFactor) * 0.68;
    this.hemiLight.intensity = 0.28 + dayFactor * 0.56;
    this.hemiLight.color.copy(this.tmpHorizon);
    this.hemiLight.groundColor.copy(this.cNightGround).lerp(this.cDayGround, dayFactor);

    scene.environmentIntensity = 0.22 + dayFactor * 0.46;
    if (renderer) {
      renderer.toneMappingExposure = 1.04 + (1 - dayFactor) * 0.16 + goldenHour * 0.06;
    }

    // Stars fade in cleanly at night
    (this.stars.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - dayFactor * 2.4) * 0.85;

    if (scene.background instanceof THREE.Color) {
      scene.background.copy(this.tmpHorizon);
    }
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(this.tmpHorizon);
      scene.fog.density = fogDensityBase * (1 + goldenHour * 0.22);
    }

    // Warm street lamps, volumetric light cones & glowing apartment windows at dusk/night!
    const nightLightsOn = !this.blackoutActive && (hour < 6.7 || hour > 18.0);
    const lampStrength = nightLightsOn ? (hour < 6.0 || hour > 19.2 ? 26 : 14) : 0;
    for (const sl of this.streetLights) {
      sl.intensity = lampStrength;
    }
    for (const halo of this.lampHalos) {
      halo.visible = nightLightsOn;
    }
    for (const wm of this.windowMats) {
      wm.emissiveIntensity = nightLightsOn ? 1.15 : 0.12;
    }
  }
}
