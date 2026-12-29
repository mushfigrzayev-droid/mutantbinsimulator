import * as THREE from 'three';
import { EventBus } from './EventBus';
import { SettingsManager, type GameSettings } from './SettingsManager';
import { InputManager } from './InputManager';
import { AudioManager } from './AudioManager';
import { AssetManager } from './AssetManager';
import { SaveManager, createFreshSave, type SaveSlotData } from './SaveManager';
import { Renderer } from './Renderer';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { PlayerController } from '../player/PlayerController';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera';
import { ParticleSystem } from '../effects/ParticleSystem';
import { DayNightCycle } from '../world/DayNightCycle';
import { WeatherSystem } from '../world/WeatherSystem';
import { TrafficSystem } from '../world/TrafficSystem';
import { WorldManager } from '../world/WorldManager';
import { ItemSystem } from '../gameplay/ItemSystem';
import { CombinationSystem } from '../gameplay/CombinationSystem';
import { MissionSystem } from '../gameplay/MissionSystem';
import { AchievementSystem } from '../gameplay/AchievementSystem';
import { RandomEventSystem } from '../gameplay/RandomEventSystem';
import { TrickSystem } from '../gameplay/TrickSystem';
import { NPCManager } from '../ai/NPCManager';
import { WantedSystem } from '../ai/WantedSystem';
import { GarbageTruckAI } from '../ai/GarbageTruckAI';
import { UIManager } from '../ui/UIManager';
import { ITEMS } from '../data/items';
import { DISTRICTS } from '../data/worldData';
import { i18n } from '../localization';

export type GameModeState = 'loading' | 'menu' | 'intro' | 'playing' | 'paused' | 'escape_minigame';

export class Game {
  public state: GameModeState = 'loading';
  private events = new EventBus();
  private settingsMgr = new SettingsManager();
  private audio = new AudioManager();
  private assets = new AssetManager();
  private saves = new SaveManager();
  private renderer: Renderer;
  private physics = new PhysicsWorld();
  private input: InputManager;
  private ui: UIManager;

  private player!: PlayerController;
  private camCtrl = new ThirdPersonCamera();
  private particles!: ParticleSystem;
  private dayNight!: DayNightCycle;
  private weather!: WeatherSystem;
  private traffic!: TrafficSystem;
  private world!: WorldManager;
  private items!: ItemSystem;
  private combinations = new CombinationSystem();
  private missions = new MissionSystem();
  private achievements = new AchievementSystem();
  private randomEvents = new RandomEventSystem();
  private tricks = new TrickSystem();
  private npcs!: NPCManager;
  private wanted = new WantedSystem();
  private truck!: GarbageTruckAI;

  private driftTrickCooldown = 0;
  private bounceCooldown = 0;
  private rooftopAwarded = false;
  private knockedPropIds = new Set<string>();

  private unlockedDistricts = new Set<string>(['old_district', 'central_park']);
  private companions = new Set<string>();
  private gameMode: 'story' | 'sandbox' = 'story';

  // Fixed timestep physics loop (60 Hz!)
  private readonly fixedDt = 1 / 60;
  private accumulator = 0;
  private lastFrameMs = 0;
  private totalTimeSec = 0;
  private autosaveTimer = 45;
  private fpsSamples: number[] = [];

  // Intro cutscene state
  private introTimer = 0;

  // Garbage truck escape minigame state
  private escapeProgress = 0;
  private escapeTimeLeft = 10;

  // Tracking for move mission
  private lastReportedDistance = 0;
  private lastHitCooldown = 0;
  private truckWarningSecs: number | null = null;
  private rafId = 0;
  private isTouch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    const s = this.settingsMgr.get();
    i18n.setLanguage(s.language);
    this.audio.applySettings(s);

    this.renderer = new Renderer(canvas, s.graphics);
    this.input = new InputManager(canvas, s.keyBindings);

    this.ui = new UIManager(uiRoot, {
      onContinue: () => void this.startContinue(),
      onNewGame: () => void this.startNewGame('story'),
      onSandbox: () => void this.startNewGame('sandbox'),
      onResume: () => this.resumeGameplay(),
      onRestart: () => void this.startNewGame(this.gameMode),
      onSaveNow: () => void this.saveCurrentProgress(true),
      onMainMenu: () => void this.enterMainMenu(),
      onSelectSlot: (idx) => this.player.inventory.selectSlot(idx),
      onEjectSelected: () => this.ejectSelectedItem(),
      onCombineItems: (a, b) => this.handleCombine(a, b),
      onPurchaseUpgrade: (id) => this.handleUpgradePurchase(id),
      onSelectSkin: (skinId) => this.handleSkinSelect(skinId),
      onUpdateSettings: (patch) => this.applySettingsPatch(patch),
      onExportSave: () => this.saves.exportJSON(this.buildSaveData()),
      onImportSave: (json) => this.handleImportSave(json),
      onSkipIntro: () => this.finishIntro(),
      onEscapeMash: () => this.handleEscapeMash(),
      onChooseEnding: (end) => this.handleEndingChosen(end),
      onCloseModal: () => this.handleCloseModal(),
      onTriggerTouchStick: (x, y) => this.input.setTouchStick(x, y),
      onTriggerTouchLook: (dx, dy) => this.input.addTouchLook(dx, dy),
      onTriggerTouchAction: (act, p) => this.input.triggerTouchAction(act, p),
      onUIClick: () => {
        this.audio.unlock();
        this.audio.playUIClick();
      },
    });

    // Unlock Web Audio on first user interaction
    const unlockOnce = () => {
      this.audio.unlock();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce);
    window.addEventListener('keydown', unlockOnce);
  }

  async boot(): Promise<void> {
    this.ui.setLoading(0.1, 'Physics Engine');
    await this.physics.init();

    await this.assets.preloadCore((ratio, label) => {
      this.ui.setLoading(0.15 + ratio * 0.75, label);
    });

    this.ui.setLoading(0.95, 'Building Bin City');
    await this.buildSceneSystems();

    this.ui.setLoading(1.0, 'Ready');
    this.ui.hideLoading();

    await this.enterMainMenu();

    this.lastFrameMs = performance.now();
    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      this.frame(now);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private async buildSceneSystems(): Promise<void> {
    // Cleanly reset physics world so restart never duplicates physics bodies!
    this.physics.resetWorld();
    this.renderer.scene.clear();

    this.dayNight = new DayNightCycle(this.renderer.scene);
    this.weather = new WeatherSystem(this.renderer.scene);
    this.particles = new ParticleSystem(this.renderer.scene);
    this.world = new WorldManager(this.renderer.scene, this.physics, this.assets, this.dayNight);
    this.world.buildBinCity();

    this.items = new ItemSystem(this.renderer.scene, this.physics);
    this.items.spawnInitialCityItems();

    this.traffic = new TrafficSystem(this.renderer.scene, this.assets);
    this.npcs = new NPCManager(this.renderer.scene, this.physics);
    this.npcs.spawnInitialPopulation();
    this.truck = new GarbageTruckAI(this.renderer.scene, this.assets);

    this.player = new PlayerController(this.physics, this.events, this.audio);
    await this.player.character.load(this.assets);
    this.renderer.scene.add(this.player.character.group);
    this.player.spawn([0, 0.85, 16]);

    this.applySettingsPatch(this.settingsMgr.get());
    this.wireEvents();
  }

  private wireEvents(): void {
    this.events.on('player:jump', () => {
      const mRes = this.missions.recordEvent('jump_count', 1);
      this.handleMissionResult(mRes);
    });

    this.events.on('player:impact', ({ speed, position }) => {
      this.camCtrl.addShake(Math.min(0.28, speed * 0.022));
      this.particles.emitBurst(position, 10, 0xffd166, 3.8, 0.7, 0.55);
      // Heavy impact spills an item if loaded and moving fast!
      if (speed > 9.5 && this.player.inventory.getCurrentWeight() > 15) {
        const spilled = this.player.inventory.spillRandomItems(1);
        for (const id of spilled) {
          this.items.spawnItem(id, position[0], position[1] + 0.9, position[2], {
            x: (Math.random() - 0.5) * 4,
            y: 4.5,
            z: (Math.random() - 0.5) * 4,
          });
        }
      }
      if (this.player.airTime > 1.15) {
        this.unlockAchievement('air_time');
        this.tricks.addTrick('BIG AIR LANDING!', 45);
      } else if (this.player.airTime > 0.65) {
        this.tricks.addTrick('HOP TRICK!', 20);
      }
    });

    this.events.on('player:smell', ({ position, radius }) => {
      this.particles.emitSmellCloud(position, radius);
      this.npcs.triggerSmellFlee(new THREE.Vector3(...position), radius);
      this.player.stats.addResources({ chaos: 6 });
    });

    this.events.on('player:ability', ({ abilityId }) => {
      const pos = this.player.getPosition();
      this.particles.emitBurst(pos, 22, 0xad65ff, 5.5, 1.3, 0.9);
      this.audio.playFanfare();
      this.ui.notify('MUTATION ACTIVE', abilityId.replaceAll('_', ' ').toUpperCase(), 'purple');
    });
  }

  private async enterMainMenu(): Promise<void> {
    this.state = 'menu';
    this.input.setContext('menu');
    this.ui.closeModal();
    this.dayNight.setTime(23 * 60 + 20); // Dramatic nighttime Baku street scene!
    this.player.teleportSafe([0, 0.85, 16]);
    const hasSave = await this.saves.hasAnySave();
    this.ui.showMainMenu(hasSave);
    this.syncModalContext();
  }

  private async startContinue(): Promise<void> {
    const data = await this.saves.load('autosave');
    if (!data) {
      await this.startNewGame('story');
      return;
    }
    await this.loadFromSaveData(data);
    this.state = 'playing';
    this.input.setContext('gameplay');
    this.ui.showGameplayHUD(this.isTouch);
  }

  private async startNewGame(mode: 'story' | 'sandbox'): Promise<void> {
    this.gameMode = mode;
    const fresh = createFreshSave('autosave', mode);
    if (mode === 'sandbox') {
      // Start Sandbox Mode in gorgeous Baku Golden Sunset (17:20) to showcase dynamic shadows & lighting!
      fresh.gameTimeMinutes = 17 * 60 + 20;
    }
    await this.buildSceneSystems();
    await this.loadFromSaveData(fresh);

    if (mode === 'story') {
      this.state = 'intro';
      this.introTimer = 0;
      this.input.setContext('intro');
      this.dayNight.setTime(3 * 60 + 47); // 03:47 AM opening scene!
      this.weather.triggerLightningFlash();
      this.ui.showIntro(0);
    } else {
      this.state = 'playing';
      this.input.setContext('gameplay');
      this.ui.showGameplayHUD(this.isTouch);
      this.ui.notify('SANDBOX MODE', 'Bin City is yours! Experiment freely.', 'lime');
    }
  }

  private finishIntro(): void {
    this.ui.hideIntro();
    this.state = 'playing';
    this.input.setContext('gameplay');
    this.ui.showGameplayHUD(this.isTouch);
    this.player.character.triggerChomp();
    this.audio.playFanfare();
    this.ui.notify(i18n.t('game.title'), i18n.t('mission.m01.desc'), 'lime');
  }

  private resumeGameplay(): void {
    this.ui.closeModal();
    if (this.state === 'paused') {
      this.state = 'playing';
      this.input.setContext('gameplay');
    }
  }

  private handleCloseModal(): void {
    this.ui.closeModal();
    if (this.state === 'paused') {
      this.state = 'playing';
      this.input.setContext('gameplay');
    }
  }

  private async loadFromSaveData(data: SaveSlotData): Promise<void> {
    this.gameMode = data.mode;
    this.dayNight.setTime(data.gameTimeMinutes);
    this.player.teleportSafe(data.playerPosition);
    this.player.stats.resources = { ...data.resources };
    this.player.stats.upgrades = { ...data.upgrades };
    this.player.stats.recomputeDerived();
    this.player.stats.health = Math.min(this.player.stats.maxHealth, data.health);
    this.player.stats.energy = data.energy;
    this.player.stats.unlockedSkins = new Set(data.unlockedSkins);
    this.player.stats.equippedSkin = data.equippedSkin;
    this.player.character.applySkin(data.equippedSkin);
    this.player.inventory.setMaxCapacity(this.player.stats.getCapacityKg());
    this.player.inventory.loadFrom(data.inventory);

    this.combinations.loadDiscovered(data.discoveredRecipes);
    this.missions.loadState(data.currentMissionIndex, data.completedMissions, data.endingChosen, data.mode);
    this.achievements.load(data.achievements);
    this.unlockedDistricts = new Set(data.unlockedDistricts);
    this.companions = new Set(data.companions);
    this.wanted.clear();
    this.npcs.clearPursuers();
    this.lastReportedDistance = this.player.distanceTraveled;
    this.syncModalContext();
  }

  private buildSaveData(): SaveSlotData {
    const pos = this.player.getPosition();
    return {
      version: 2,
      slotId: 'autosave',
      mode: this.gameMode,
      savedAt: Date.now(),
      gameTimeMinutes: this.dayNight.timeMinutes,
      playerPosition: [pos.x, Math.max(0.75, pos.y), pos.z],
      health: this.player.stats.health,
      energy: this.player.stats.energy,
      resources: { ...this.player.stats.resources },
      inventory: this.player.inventory.getSlots(),
      garageStorage: [],
      upgrades: { ...this.player.stats.upgrades },
      unlockedSkins: Array.from(this.player.stats.unlockedSkins),
      equippedSkin: this.player.stats.equippedSkin,
      discoveredRecipes: this.combinations.getDiscoveredIds(),
      completedMissions: Array.from(this.missions.completedIds),
      currentMissionIndex: this.missions.currentIndex,
      achievements: this.achievements.listUnlocked(),
      unlockedDistricts: Array.from(this.unlockedDistricts),
      companions: Array.from(this.companions),
      endingChosen: this.missions.endingChosen,
    };
  }

  private async saveCurrentProgress(showToast: boolean): Promise<void> {
    await this.saves.save(this.buildSaveData());
    if (showToast) {
      this.ui.notify(i18n.t('hud.saved'), '', 'lime');
    }
  }

  private handleImportSave(json: string): boolean {
    try {
      const data = this.saves.importJSON(json);
      void this.saves.save(data);
      void this.loadFromSaveData(data);
      return true;
    } catch {
      return false;
    }
  }

  private applySettingsPatch(patch: Partial<GameSettings>): void {
    this.settingsMgr.update(patch);
    const s = this.settingsMgr.get();
    i18n.setLanguage(s.language);
    this.renderer.applyPreset(s.graphics);
    this.audio.applySettings(s);
    this.input.setBindings(s.keyBindings);
    this.camCtrl.sensitivity = s.mouseSensitivity;
    this.camCtrl.reducedMotion = s.reducedMotion;
    this.weather?.setReducedEffects(s.reducedMotion || s.graphics === 'low');
    this.syncModalContext();
  }

  private syncModalContext(): void {
    if (!this.player) return;
    this.ui.setModalContext({
      slots: this.player.inventory.getSlots(),
      discoveredRecipes: this.combinations.getDiscoveredIds(),
      upgrades: this.player.stats.upgrades,
      resources: this.player.stats.resources,
      unlockedSkins: this.player.stats.unlockedSkins,
      equippedSkin: this.player.stats.equippedSkin,
      achievements: this.achievements.unlocked,
      settings: this.settingsMgr.get(),
      unlockedDistricts: this.unlockedDistricts,
    });
  }

  private handleUpgradePurchase(id: string): void {
    if (this.player.stats.purchaseUpgrade(id)) {
      this.audio.playFanfare();
      this.player.syncMassWithInventory();
      this.syncModalContext();
      void this.saveCurrentProgress(false);
    }
  }

  private handleSkinSelect(skinId: string): void {
    if (this.player.stats.unlockSkin(skinId)) {
      this.player.character.applySkin(skinId);
      this.audio.playFanfare();
      if (skinId !== 'classic_green') this.unlockAchievement('fashion_bin');
      this.syncModalContext();
      void this.saveCurrentProgress(false);
    }
  }

  private handleCombine(itemA: string, itemB: string): void {
    const res = this.combinations.combine(this.player.inventory, itemA, itemB);
    if (!res.success || !res.recipe) {
      this.ui.notify('No Recipe Match', 'Try combining two different items!', 'orange');
      return;
    }
    const r = res.recipe;
    this.audio.playFanfare();
    this.player.stats.addResources({ chaos: r.chaosReward, dna: r.dnaReward });
    this.player.stats.addBuff(r.effectId, r.duration);

    const pos = this.player.getPosition();
    if (r.effectId === 'mega_smell_cloud') {
      this.particles.emitSmellCloud([pos.x, pos.y + 0.5, pos.z], 14);
      this.npcs.triggerSmellFlee(pos, 16);
    } else if (r.effectId === 'npc_distraction') {
      this.npcs.triggerDistraction(pos, r.duration);
    } else if (r.effectId === 'aerial_propulsion') {
      this.physics.setGravityScale(0.45);
      setTimeout(() => this.physics.setGravityScale(1.0), r.duration * 1000);
    } else {
      this.particles.emitBurst(pos, 26, 0xc5ff3d, 6, 1.4, 1.0);
    }

    if (res.isNewDiscovery) {
      this.ui.notify(i18n.t('hud.recipe_discovered'), `${r.icon} ${i18n.t(r.nameKey)}`, 'purple');
      this.unlockAchievement('mad_chemist');
    } else {
      this.ui.notify(`${r.icon} ${i18n.t(r.nameKey)}`, i18n.t(r.descriptionKey), 'cyan');
    }

    this.handleMissionResult(this.missions.recordEvent('combine_recipe', 1));
    this.syncModalContext();
  }

  private ejectSelectedItem(): void {
    const id = this.player.inventory.popSelected();
    if (!id) return;
    const fwd = this.player.getForwardVector();
    const mouth = this.player.character.getMouthWorldPosition();
    const spawnPos = mouth.clone().addScaledVector(fwd, 1.0);
    this.items.spawnItem(id, spawnPos.x, spawnPos.y + 0.25, spawnPos.z, {
      x: fwd.x * 9.5,
      y: 4.5,
      z: fwd.z * 9.5,
    });
    this.player.character.triggerChomp();
    this.audio.playEject();
    this.particles.emitBurst(spawnPos, 8, 0x42d9ff, 3.2, 0.7, 0.5);
    this.syncModalContext();
  }

  private handleEscapeMash(): void {
    if (this.state !== 'escape_minigame') return;
    this.escapeProgress = Math.min(1, this.escapeProgress + 0.14);
    this.audio.playMetalImpact(0.4);
    if (this.escapeProgress >= 1) {
      this.ui.hideEscapeMinigame();
      this.state = 'playing';
      this.input.setContext('gameplay');
      const pos = this.truck.pos.clone().add(new THREE.Vector3(4.5, 1.2, 4.5));
      this.player.teleportSafe([pos.x, pos.y, pos.z]);
      this.audio.playFanfare();
      this.unlockAchievement('truck_dodger');
      this.handleMissionResult(this.missions.recordEvent('survive_truck', 1));
      this.ui.notify('ESCAPED!', 'Emergency hatch popped open!', 'lime');
    }
  }

  private handleEndingChosen(ending: 'peace' | 'revolution' | 'ordinary'): void {
    const completed = this.missions.chooseEnding(ending);
    if (completed) {
      this.handleMissionResult({ updated: true, completedMission: completed });
    }
    this.unlockAchievement('king_of_bin_city');
    this.ui.notify(i18n.t('ending.done'), i18n.t(`ending.${ending}`), 'lime');
    void this.saveCurrentProgress(true);
    this.resumeGameplay();
  }

  private unlockAchievement(id: string): void {
    const def = this.achievements.unlock(id);
    if (!def) return;
    this.player.stats.addResources({ chaos: def.chaosReward });
    this.audio.playFanfare();
    this.ui.notify(i18n.t('hud.achievement_unlocked'), `${def.icon} ${i18n.t(def.titleKey)} (+${def.chaosReward} Chaos)`, 'lime');
    this.checkDistrictUnlocks();
  }

  private checkDistrictUnlocks(): void {
    const chaos = this.player.stats.resources.chaos;
    for (const d of DISTRICTS) {
      if (!this.unlockedDistricts.has(d.id) && chaos >= d.unlockChaos) {
        this.unlockedDistricts.add(d.id);
        this.ui.notify('DISTRICT UNLOCKED', i18n.t(d.nameKey), 'cyan');
      }
    }
  }

  private handleMissionResult(res: { updated: boolean; completedMission: { id: string; titleKey: string; rewards: { scrap: number; dna: number; chaos: number }; unlocksDistrict?: string } | null }): void {
    if (!res.completedMission) return;
    const m = res.completedMission;
    this.player.stats.addResources(m.rewards);
    if (m.unlocksDistrict) this.unlockedDistricts.add(m.unlocksDistrict);
    this.audio.playFanfare();
    this.ui.notify(
      i18n.t('hud.mission_complete'),
      `${i18n.t(m.titleKey)} (+${m.rewards.scrap} Scrap, +${m.rewards.dna} DNA, +${m.rewards.chaos} Chaos)`,
      'lime'
    );
    this.checkDistrictUnlocks();

    // If Mission 04 starts next, dispatch the garbage truck soon!
    const next = this.missions.getActiveMission();
    if (next?.id === 'm04_run_bin_run') {
      this.truck.triggerEarlyDispatch(12);
    }
    void this.saveCurrentProgress(false);
  }

  private respawnAtGarage(reason: string): void {
    this.player.stats.health = this.player.stats.maxHealth;
    this.player.stats.energy = this.player.stats.maxEnergy;
    this.player.inventory.spillRandomItems(2); // Partial inventory loss, permanent upgrades preserved!
    this.wanted.clear();
    this.npcs.clearPursuers();
    this.player.teleportSafe([this.world.garagePos.x, 1.0, this.world.garagePos.z + 2.2]);
    this.ui.notify(i18n.t('hud.respawned'), reason, 'orange');
  }

  private frame(nowMs: number): void {
    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;
    this.totalTimeSec += rawDt;

    this.fpsSamples.push(1 / rawDt);
    if (this.fpsSamples.length > 30) this.fpsSamples.shift();

    // 1. Live 3D Nighttime Main Menu Orbit
    if (this.state === 'menu') {
      const ang = this.totalTimeSec * 0.25;
      const pPos = this.player.getPosition();
      this.renderer.camera.position.set(pPos.x + Math.sin(ang) * 4.4, 2.0, pPos.z + Math.cos(ang) * 4.4);
      this.renderer.camera.lookAt(pPos.x, 0.9, pPos.z);
      // Subtle comedic lid breathing on menu dumpster
      this.player.character.updateVisuals(rawDt, 0, Math.sin(this.totalTimeSec) * 0.3, Math.sin(this.totalTimeSec * 1.4) > 0.7 ? -2.2 : 0, false, false);
      this.dayNight.update(0, this.renderer.scene, pPos, 0.0085, this.renderer.three);
      this.renderer.render();
      return;
    }

    // 2. Story Opening Cutscene (03:47 AM)
    if (this.state === 'intro') {
      const inp = this.input.sample();
      this.introTimer += rawDt;
      if (inp.jumpPressed || inp.pausePressed || this.introTimer > 9.5) {
        this.finishIntro();
        return;
      }
      const stage = this.introTimer < 3.0 ? 0 : this.introTimer < 6.2 ? 1 : 2;
      this.ui.showIntro(stage);
      if (Math.abs(this.introTimer - 6.0) < rawDt * 1.2) {
        this.weather.triggerLightningFlash();
        this.player.character.triggerChomp();
        this.audio.playMetalImpact(0.8);
      }
      const pPos = this.player.getPosition();
      this.renderer.camera.position.set(pPos.x + 3.2 - this.introTimer * 0.15, 1.9, pPos.z + 3.8);
      this.renderer.camera.lookAt(pPos.x, 0.95, pPos.z);
      this.player.character.updateVisuals(rawDt, stage === 2 ? 1.5 : 0, 0, 0, false, false);
      this.weather.update(rawDt, pPos);
      this.dayNight.update(0, this.renderer.scene, pPos, 0.011, this.renderer.three);
      this.renderer.render();
      return;
    }

    // 3. Garbage Truck Escape Minigame
    if (this.state === 'escape_minigame') {
      const inp = this.input.sample();
      if (inp.jumpPressed) this.handleEscapeMash();
      this.escapeProgress = Math.max(0, this.escapeProgress - 0.16 * rawDt);
      this.escapeTimeLeft -= rawDt;
      this.ui.showEscapeMinigame(this.escapeProgress, this.escapeTimeLeft);
      if (this.escapeTimeLeft <= 0) {
        this.ui.hideEscapeMinigame();
        this.state = 'playing';
        this.input.setContext('gameplay');
        this.respawnAtGarage('Compactor caught you!');
      }
      this.renderer.render();
      return;
    }

    // 4. Paused (Suspends physics, AI, and timers cleanly!)
    if (this.state === 'paused') {
      const inp = this.input.sample();
      if (inp.pausePressed || inp.inventoryPressed || inp.mapPressed) {
        this.resumeGameplay();
      }
      this.renderer.render();
      return;
    }

    // 5. ACTIVE GAMEPLAY
    const input = this.input.sample();

    if (input.pausePressed) {
      this.state = 'paused';
      this.input.setContext('menu');
      this.syncModalContext();
      this.ui.openModal('pause');
      return;
    }
    if (input.inventoryPressed) {
      this.state = 'paused';
      this.input.setContext('menu');
      this.syncModalContext();
      this.ui.openModal('inventory');
      return;
    }
    if (input.mapPressed) {
      this.state = 'paused';
      this.input.setContext('menu');
      this.syncModalContext();
      this.ui.openModal('map');
      return;
    }
    if (input.slotSelect !== null) {
      this.player.inventory.selectSlot(input.slotSelect);
    }
    if (input.ejectPressed) {
      this.ejectSelectedItem();
    }
    // Live Lighting / Time-of-Day Cycle [T]
    if (input.cycleTimePressed) {
      const preset = this.dayNight.cycleTimePreset();
      this.audio.playUIClick();
      this.ui.notify('TIME OF DAY', preset.label, 'cyan');
    }
    // Live Weather Cycle [V]
    if (input.cycleWeatherPressed) {
      const order: Array<'clear' | 'rain' | 'fog' | 'wind' | 'snow' | 'thunderstorm'> = [
        'clear', 'rain', 'fog', 'wind', 'snow', 'thunderstorm',
      ];
      const nextW = order[(order.indexOf(this.weather.current) + 1) % order.length];
      this.weather.setWeather(nextW, 120);
      this.audio.playUIClick();
      this.ui.notify('WEATHER CHANGED', nextW.toUpperCase(), 'cyan');
    }
    // Comedic Lid Clatter Taunt [H] — baits curious NPCs & scores a trick!
    if (input.tauntPressed && !this.player.isDisguised) {
      this.player.character.triggerChomp();
      this.audio.playMetalImpact(0.7);
      this.audio.playLid(true);
      const tPos = this.player.getPosition();
      this.particles.emitBurst(tPos, 10, 0xc5ff3d, 4.2, 0.85, 0.6);
      this.npcs.triggerDistraction(tPos, 5.0);
      this.tricks.addTrick('LID CLATTER TAUNT!', 18);
    }

    // Weather & Gravity hooks
    const playerPos = this.player.getPosition();
    this.weather.update(rawDt, playerPos);
    this.player.weatherFrictionMult = this.weather.getFrictionMultiplier();
    this.player.windForce.copy(this.weather.windVector);

    // Fixed 60 Hz Physics Accumulator Loop!
    this.accumulator += rawDt;
    let steps = 0;
    while (this.accumulator >= this.fixedDt && steps < 4) {
      this.player.fixedUpdate(this.fixedDt, input, this.camCtrl.yaw);
      this.physics.step(this.fixedDt);
      this.accumulator -= this.fixedDt;
      steps++;
    }
    const alpha = this.accumulator / this.fixedDt;
    this.player.renderUpdate(alpha, rawDt, input.moveX, this.weather.getRainIntensity());

    const livePos = this.player.getPosition();

    // Update Camera (with Rapier wall collision prevention!)
    this.camCtrl.update(
      rawDt,
      this.renderer.camera,
      livePos,
      this.player.currentSpeed,
      input.lookDeltaX,
      input.lookDeltaY,
      input.wheelDelta,
      this.physics,
      this.player.body
    );

    // Day-Night Cycle & World Updates (with physical exposure & volumetric streetlamp lights!)
    this.dayNight.update(rawDt, this.renderer.scene, livePos, this.weather.getFogDensity(), this.renderer.three);
    this.world.update(rawDt, this.totalTimeSec, this.weather.windVector);
    this.particles.update(rawDt);

    // Ambient Traffic (headlight beams turn on automatically at night!)
    this.lastHitCooldown = Math.max(0, this.lastHitCooldown - rawDt);
    this.traffic.update(rawDt, livePos, this.dayNight.isNight(), (push) => {
      if (this.lastHitCooldown <= 0) {
        this.lastHitCooldown = 1.2;
        this.player.body.applyImpulse({ x: push.x * 260, y: 120, z: push.z * 260 }, true);
        this.player.stats.applyDamage(12);
        this.audio.playMetalImpact(0.9);
        this.camCtrl.addShake(0.25);
      }
    });

    // Interactive Fire Hydrant Geyser Launches!
    this.bounceCooldown = Math.max(0, this.bounceCooldown - rawDt);
    for (const h of this.world.hydrants) {
      const d = livePos.distanceTo(h.pos);
      if (d < 1.75 && (this.player.currentSpeed > 4.2 || h.burstTimer > 0)) {
        if (h.burstTimer <= 0) {
          h.burstTimer = 14;
          this.audio.playMetalImpact(0.85);
          this.camCtrl.addShake(0.24);
          this.particles.emitBurst(h.pos, 24, 0x42d9ff, 7.5, 1.2, 1.1, -6);
          this.ui.notify('HYDRANT BURST!', 'Ride the water geyser to launch onto rooftops!', 'cyan');
        }
        if (this.bounceCooldown <= 0) {
          this.bounceCooldown = 0.85;
          const lv = this.player.body.linvel();
          this.player.body.setLinvel({ x: lv.x * 0.9, y: 15.8, z: lv.z * 0.9 }, true);
          this.player.character.triggerChomp();
          this.audio.playJump(true);
          this.tricks.addTrick('HYDRANT GEYSER LAUNCH!', 55);
        }
      }
    }

    // Bouncy Market & Tea House Awnings (Trampoline Bounce!)
    if (this.bounceCooldown <= 0) {
      for (const bp of this.world.bouncePads) {
        const horizDist = Math.hypot(livePos.x - bp.center.x, livePos.z - bp.center.z);
        if (horizDist < bp.radius && livePos.y >= bp.yMin && livePos.y <= bp.yMax && this.player.body.linvel().y <= 1.2) {
          this.bounceCooldown = 0.75;
          const lv = this.player.body.linvel();
          this.player.body.setLinvel({ x: lv.x, y: 12.6, z: lv.z }, true);
          this.audio.playJump(true);
          this.particles.emitBurst(livePos, 14, 0xff8a34, 4.5, 0.9, 0.7);
          this.tricks.addTrick(bp.label, 40);
        }
      }
    }

    // Secret Golden Baku Armudu Tea Glass Collectibles!
    for (const g of this.world.goldenArmudus) {
      if (g.collected) continue;
      if (livePos.distanceTo(g.pos) < 2.2) {
        g.collected = true;
        g.mesh.visible = false;
        this.audio.playFanfare();
        this.particles.emitBurst(g.pos, 26, 0xffd23f, 6.2, 1.1, 0.95);
        this.player.stats.addResources({ chaos: 45, dna: 20, scrap: 20 });
        this.tricks.addTrick('GOLDEN ARMUDU FOUND!', 60);
        const foundCount = this.world.goldenArmudus.filter((x) => x.collected).length;
        this.ui.notify(`GOLDEN ARMUDU (${foundCount}/${this.world.goldenArmudus.length})`, '+45 Chaos · +20 DNA · +20 Scrap!', 'lime');
        this.checkDistrictUnlocks();
      }
    }

    // Drift King, Rooftop Explorer & Prop Bowling Combo Tricks!
    this.driftTrickCooldown = Math.max(0, this.driftTrickCooldown - rawDt);
    if (input.brakeHeld && this.player.isGrounded && this.player.currentSpeed > 5.0 && this.driftTrickCooldown <= 0) {
      this.driftTrickCooldown = 1.6;
      this.particles.emitBurst(livePos, 8, 0xe6e8eb, 2.5, 0.75, 0.5, -2);
      this.tricks.addTrick('DRIFT KING!', 25);
    }
    if (!this.rooftopAwarded && livePos.y > 4.9 && this.player.isGrounded) {
      this.rooftopAwarded = true;
      this.tricks.addTrick('ROOFTOP EXPLORER!', 65);
    }
    for (const prop of this.world.dynamicProps) {
      if (this.knockedPropIds.has(prop.id)) continue;
      const pv = prop.body.linvel();
      if (Math.hypot(pv.x, pv.y, pv.z) > 4.2) {
        this.knockedPropIds.add(prop.id);
        this.tricks.addTrick('STREET PROP BOWLING!', 22);
      }
    }
    const banked = this.tricks.update(rawDt);
    if (banked) {
      this.player.stats.addResources({ chaos: banked.bankedChaos, dna: banked.bankedDna });
      this.checkDistrictUnlocks();
      if (banked.comboCount >= 2) {
        this.audio.playFanfare();
        this.ui.notify(`x${banked.comboCount} COMBO BANKED!`, `+${banked.bankedChaos} Chaos · +${banked.bankedDna} DNA`, 'lime');
      }
    }

    // Items & Contextual Interactions [E]
    const vacuumBonus = this.player.stats.getUpgradeLevel('vacuum_intake') * 0.9;
    const pickupRadius = 2.9 + vacuumBonus;
    const magnetOn = this.player.stats.hasBuff('electromagnetic_pull');
    const nearestItem = this.items.update(rawDt, this.totalTimeSec, livePos, pickupRadius, magnetOn);

    let promptText: string | null = null;
    const nearDumpStation = this.world.dumpStations.find((ds) => livePos.distanceTo(ds.pos) < 4.6);
    const nearGarage = livePos.distanceTo(this.world.garagePos) < 4.8;
    const nearBin = this.world.awakenableBins.find((b) => !b.awakened && b.pos.distanceTo(livePos) < 3.4);
    const nearCrusher = livePos.distanceTo(this.world.crusherPos) < 5.2 && this.world.crusherHits < 3;
    const nearMonument =
      livePos.distanceTo(this.world.parkMonumentPos) < 5.2 &&
      this.missions.getActiveMission()?.id === 'm15_king_of_trash';

    if (nearDumpStation) {
      const cargo = this.player.inventory.getPendingCargoValue();
      if (cargo.itemCount > 0) {
        const bonusTag = cargo.fullLoadBonus ? ' ★ FULL +25%' : '';
        promptText = `${i18n.t('hud.press_e_dump')} (+${cargo.scrap} Scrap · +${cargo.dna} DNA${bonusTag})`;
        if (input.interactPressed) {
          const payout = this.player.inventory.emptyAll();
          this.player.stats.addResources({ scrap: payout.scrap, dna: payout.dna, chaos: payout.chaos });
          this.player.character.triggerChomp();
          this.audio.playFanfare();
          this.particles.emitBurst(nearDumpStation.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 32, 0xc5ff3d, 6.5, 1.2, 0.95);
          this.particles.emitBurst(nearDumpStation.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 18, 0x42d9ff, 5.2, 1.0, 0.85);
          this.tricks.addTrick(payout.fullLoadBonus ? 'FULL LOAD RECYCLED (+25%)!' : 'TRASH RECYCLED!', payout.fullLoadBonus ? 45 : 20);
          this.ui.notify(
            `♻️ ${nearDumpStation.name.toUpperCase()}`,
            `+${payout.scrap} Scrap · +${payout.dna} DNA · +${payout.chaos} Chaos! Visit Garage to Upgrade!`,
            'lime'
          );
          this.checkDistrictUnlocks();
          this.items.replenishStreetTrash();
          this.syncModalContext();
          void this.saveCurrentProgress(false);
        }
      } else {
        promptText = i18n.t('hud.dump_empty_hint');
      }
    } else if (nearGarage) {
      promptText = i18n.t('hud.press_e_garage');
      if (input.interactPressed) {
        this.state = 'paused';
        this.input.setContext('menu');
        void this.saveCurrentProgress(true);
        this.syncModalContext();
        this.ui.openModal('garage');
        return;
      }
    } else if (nearMonument) {
      promptText = i18n.t('hud.press_e_ending');
      if (input.interactPressed) {
        this.state = 'paused';
        this.input.setContext('menu');
        this.syncModalContext();
        this.ui.openModal('ending');
        return;
      }
    } else if (nearCrusher) {
      promptText = i18n.t('hud.press_e_crusher');
      if (input.interactPressed) {
        this.world.crusherHits++;
        this.audio.playMetalImpact(1.0);
        this.camCtrl.addShake(0.32);
        this.particles.emitBurst(this.world.crusherPos.clone().add(new THREE.Vector3(0, 2, 0)), 24, 0xff405c, 7, 1.3, 0.9);
        this.handleMissionResult(this.missions.recordEvent('smash_crusher', 1));
        this.ui.notify('CRUSHER DAMAGED!', `${this.world.crusherHits}/3 hits!`, 'orange');
      }
    } else if (nearBin) {
      promptText = i18n.t('hud.press_e_awaken');
      if (input.interactPressed) {
        nearBin.awakened = true;
        this.audio.playFanfare();
        this.particles.emitBurst(nearBin.pos, 20, 0xc5ff3d, 5, 1.2, 0.9);
        this.player.stats.addResources({ dna: 12, chaos: 18 });
        this.handleMissionResult(this.missions.recordEvent('awaken_bin', 1));
        this.ui.notify('TRASH BROTHER AWAKENED!', 'Another bin joins the cause!', 'lime');
      }
    } else if (nearestItem) {
      const canFit = this.player.inventory.canAdd(nearestItem.itemId, 1);
      promptText = canFit
        ? `${i18n.t('hud.press_e_consume')} ${nearestItem.def.icon} ${i18n.t(nearestItem.def.nameKey)} (${nearestItem.def.mass}kg)`
        : i18n.t('hud.too_heavy', { m: nearestItem.def.mass });
      if (input.interactPressed) {
        if (this.player.inventory.addItem(nearestItem.itemId, 1)) {
          const removed = this.items.removeWorldItem(nearestItem.uid);
          this.player.character.triggerChomp();
          this.audio.playConsume();
          this.particles.emitBurst(this.player.character.getMouthWorldPosition(), 12, nearestItem.def.color, 3.6, 0.8, 0.6);
          // Utility effects apply on eat, while Scrap/DNA are banked ONLY upon dumping at a Recycling Drop-Off Station!
          if (nearestItem.itemId === 'pizza') this.player.stats.heal(25);
          if (nearestItem.itemId === 'energy_drink') this.player.stats.energy = this.player.stats.maxEnergy;

          this.unlockAchievement('first_bite');
          this.tricks.addTrick('TRASH COLLECTED!', 12);
          this.handleMissionResult(this.missions.recordEvent('consume_count', 1));
          if (removed?.zoneTag === 'market' || livePos.distanceTo(this.world.marketPos) < 16) {
            this.handleMissionResult(this.missions.recordEvent('collect_market_items', 1));
          }
          if (this.player.inventory.getWeightRatio() >= 0.8) {
            this.ui.notify('BIN ALMOST FULL!', 'Roll to a glowing ♻️ Recycling Drop-Off to cash in Scrap & DNA!', 'cyan');
          }
        } else {
          this.audio.playMetalImpact(0.35);
          this.ui.notify(
            'TOO HEAVY / FULL!',
            i18n.t('hud.too_heavy', { m: nearestItem.def.mass }),
            'orange'
          );
        }
      }
    }

    // Track distance & zone missions
    const distDelta = this.player.distanceTraveled - this.lastReportedDistance;
    if (distDelta >= 1.0) {
      this.lastReportedDistance = this.player.distanceTraveled;
      this.handleMissionResult(this.missions.recordEvent('move_distance', distDelta));
    }
    for (const z of this.world.zones) {
      if (livePos.distanceTo(z.center) < z.radius) {
        this.handleMissionResult(this.missions.recordEvent('reach_zone', 1, z.id));
      }
    }

    // NPCs, Stealth, Disguise & Wanted System
    const npcResult = this.npcs.update(
      rawDt,
      this.totalTimeSec,
      livePos,
      this.player.currentSpeed,
      this.player.isDisguised,
      this.player.stats.hasBuff('invisibility'),
      !this.player.isGrounded,
      this.player.inventory.hasFood(),
      this.dayNight.getLightingVisibilityFactor(),
      this.weather.getVisibilityMultiplier(),
      this.wanted.level,
      this.player.body,
      {
        onDetection: (_npc, severity) => {
          const wRes = this.wanted.reportCrime(severity, [livePos.x, livePos.y, livePos.z]);
          if (wRes.levelChanged) {
            this.audio.playAlert();
            this.ui.notify(`WANTED LEVEL ${this.wanted.level}`, this.wanted.getSnapshot().unitLabel, 'danger');
            const spawnPt = new THREE.Vector3(livePos.x + (Math.random() > 0.5 ? 24 : -24), 0, livePos.z + 18);
            const pType = this.wanted.level >= 4 ? 'scientist' : this.wanted.level >= 3 ? 'police' : 'sanitation';
            this.npcs.spawnPursuer(pType, spawnPt);
            if (this.wanted.level >= 2) this.handleMissionResult(this.missions.recordEvent('reach_wanted', 2));
            if (this.wanted.level >= 3) this.unlockAchievement('public_menace');
          }
        },
        onCivilianDeposit: () => {
          const pool = ['banana_peel', 'energy_drink', 'pizza', 'rare_scrap'];
          const gift = pool[Math.floor(Math.random() * pool.length)];
          if (this.player.inventory.addItem(gift, 1)) {
            this.audio.playConsume();
            this.player.stats.addResources({ scrap: 5, chaos: 8 });
            this.ui.notify('Civilian Deposited Trash!', `+1 ${ITEMS[gift].icon} Nobody suspects a trash can!`, 'cyan');
          }
        },
        onDisguiseFooledNpc: () => {
          this.unlockAchievement('master_of_disguise');
          this.handleMissionResult(this.missions.recordEvent('disguise_near_npc', 1));
        },
        onPetBefriended: (animalType) => {
          this.companions.add(animalType);
          if (animalType === 'cat') {
            this.audio.playMeow();
            this.unlockAchievement('cat_whisperer');
            this.handleMissionResult(this.missions.recordEvent('feed_cat', 1));
          }
          this.ui.notify('NEW COMPANION!', `A Bin City ${animalType} now follows you!`, 'lime');
        },
        onPlayerCaughtByPursuer: () => {
          if (this.lastHitCooldown <= 0) {
            this.lastHitCooldown = 1.4;
            this.player.stats.applyDamage(18);
            this.audio.playMetalImpact(0.75);
            this.camCtrl.addShake(0.22);
            if (this.player.stats.health <= 0) {
              this.respawnAtGarage('Captured by City Pursuit!');
            }
          }
        },
      }
    );

    const wTick = this.wanted.update(rawDt, npcResult.spottedByLaw, [livePos.x, livePos.y, livePos.z], this.player.isDisguised);
    if (wTick.escaped) {
      this.npcs.clearPursuers();
      this.audio.playFanfare();
      this.player.stats.addResources({ chaos: 20 * wTick.prevLevel });
      this.handleMissionResult(this.missions.recordEvent('escape_wanted', 1));
      this.ui.notify('PURSUIT ESCAPED!', 'You vanished back into Bin City.', 'lime');
    }

    // Garbage Truck Threat
    this.truckWarningSecs = null;
    this.truck.update(rawDt, this.totalTimeSec, this.dayNight.timeMinutes, livePos, this.player.isDisguised, {
      onWarningTick: (s) => {
        this.truckWarningSecs = s;
      },
      onCaptured: () => {
        this.state = 'escape_minigame';
        this.input.setContext('minigame');
        this.escapeProgress = 0.15;
        this.escapeTimeLeft = 9.0;
        this.audio.playAlert();
      },
      onPatrolFinished: () => {
        this.handleMissionResult(this.missions.recordEvent('survive_truck', 1));
      },
    });

    // Random Event Director
    const evRes = this.randomEvents.update(rawDt, this.dayNight.isNight(), this.wanted.level >= 4);
    if (evRes.started) {
      const ev = evRes.started;
      this.ui.notify(i18n.t(ev.titleKey), i18n.t(ev.descKey), 'purple');
      if (ev.id === 'low_gravity') this.physics.setGravityScale(0.45);
      if (ev.id === 'city_blackout') this.dayNight.blackoutActive = true;
      if (ev.id === 'strong_wind') this.weather.setWeather('wind', ev.duration);
      if (ev.id === 'truck_invasion') this.truck.triggerEarlyDispatch(10);
      if (ev.id === 'rolling_footballs') {
        for (let i = 0; i < 6; i++) this.world.spawnFootball((Math.random() - 0.5) * 14, 3 + i * 0.5, (Math.random() - 0.5) * 14);
      }
      if (ev.id === 'golden_dumpster' || ev.id === 'rare_scrap_drop') {
        this.items.spawnItem('rare_scrap', 2, 1.5, 32);
        this.items.spawnItem('rare_scrap', -2, 1.5, 32);
      }
      if (ev.id === 'missing_delivery') {
        this.items.spawnItem('chemical_container', -10, 1.5, -10);
        this.items.spawnItem('chemical_container', 10, 1.5, -10);
      }
    }
    if (evRes.ended) {
      if (evRes.ended.id === 'low_gravity') this.physics.setGravityScale(1.0);
      if (evRes.ended.id === 'city_blackout') this.dayNight.blackoutActive = false;
    }

    // Periodic Autosave
    this.autosaveTimer -= rawDt;
    if (this.autosaveTimer <= 0) {
      this.autosaveTimer = 45;
      void this.saveCurrentProgress(false);
    }

    // Render 3D & HUD
    this.renderer.render();

    const avgFps = Math.round(this.fpsSamples.reduce((a, b) => a + b, 0) / Math.max(1, this.fpsSamples.length));
    const rStats = this.renderer.getStats();
    const activeEv = this.randomEvents.getActive();
    const curSettings = this.settingsMgr.get();

    this.ui.updateHUD({
      health: this.player.stats.health,
      maxHealth: this.player.stats.maxHealth,
      energy: this.player.stats.energy,
      maxEnergy: this.player.stats.maxEnergy,
      weight: this.player.inventory.getCurrentWeight(),
      maxWeight: this.player.inventory.getMaxCapacity(),
      pendingCargo: this.player.inventory.getPendingCargoValue(),
      scrap: this.player.stats.resources.scrap,
      dna: this.player.stats.resources.dna,
      chaos: this.player.stats.resources.chaos,
      timeText: this.dayNight.getFormattedTime(),
      weather: this.weather.current,
      districtKey: this.world.getDistrictAt(livePos),
      wanted: this.wanted.getSnapshot(),
      isDisguised: this.player.isDisguised,
      promptText,
      activeMission: this.missions.getActiveMission(),
      missionProgress: this.missions.progress,
      slots: this.player.inventory.getSlots(),
      selectedSlot: this.player.inventory.getSelectedIndex(),
      buffs: Array.from(this.player.stats.buffs.values()).map((b) => ({ id: b.id, remaining: b.remaining })),
      cooldowns: {
        smell: this.player.stats.getCooldown('smell'),
        special: this.player.stats.getCooldown('special'),
        right: this.player.stats.getCooldown('self_right'),
      },
      truckWarningSecs: this.truckWarningSecs,
      truckActive: this.truck.phase === 'active',
      activeEventTitle: activeEv ? i18n.t(activeEv.def.titleKey) : null,
      combo: this.tricks.getSnapshot(),
      armuduFound: this.world.goldenArmudus.filter((x) => x.collected).length,
      armuduTotal: this.world.goldenArmudus.length,
      minimap: {
        playerPos: livePos,
        playerYaw: this.camCtrl.yaw,
        garagePos: this.world.garagePos,
        marketPos: this.world.marketPos,
        restaurantPos: this.world.restaurantPos,
        parkPos: this.world.parkMonumentPos,
        labPos: this.world.labGatePos,
        dumpStations: this.world.dumpStations.map((d) => d.pos),
        npcs: this.npcs.agents,
        truckPos: this.truck.phase === 'active' ? this.truck.pos : null,
      },
      devStats: curSettings.showDevOverlay
        ? {
            fps: avgFps,
            frameMs: rawDt * 1000,
            drawCalls: rStats.drawCalls,
            triangles: rStats.triangles,
            rigidBodies: this.physics.getActiveBodyCount(),
            npcs: this.npcs.agents.length,
          }
        : undefined,
    });
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.audio.dispose();
    this.renderer.dispose();
  }
}
