import { i18n, type LanguageCode } from '../localization';
import { ITEMS, RECIPES } from '../data/items';
import { UPGRADES, SKINS } from '../data/upgrades';
import { ACHIEVEMENTS, DISTRICTS } from '../data/worldData';
import type { GameSettings, GraphicsPreset } from '../core/SettingsManager';
import type { InventorySlot } from '../player/Inventory';
import type { MissionDefinition } from '../data/missions';
import type { WantedSnapshot } from '../ai/WantedSystem';
import type { ComboSnapshot } from '../gameplay/TrickSystem';
import { Minimap, type MinimapData } from './Minimap';

export interface UIHandlers {
  onContinue: () => void;
  onNewGame: () => void;
  onSandbox: () => void;
  onResume: () => void;
  onRestart: () => void;
  onSaveNow: () => void;
  onMainMenu: () => void;
  onSelectSlot: (idx: number) => void;
  onEjectSelected: () => void;
  onCombineItems: (a: string, b: string) => void;
  onPurchaseUpgrade: (id: string) => void;
  onSelectSkin: (skinId: string) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onExportSave: () => string;
  onImportSave: (json: string) => boolean;
  onSkipIntro: () => void;
  onEscapeMash: () => void;
  onChooseEnding: (ending: 'peace' | 'revolution' | 'ordinary') => void;
  onCloseModal: () => void;
  onTriggerTouchStick: (x: number, y: number) => void;
  onTriggerTouchLook: (dx: number, dy: number) => void;
  onTriggerTouchAction: (action: string, pressed: boolean) => void;
  onUIClick: () => void;
}

export interface HUDFrameState {
  health: number;
  maxHealth: number;
  energy: number;
  maxEnergy: number;
  weight: number;
  maxWeight: number;
  pendingCargo: { scrap: number; dna: number; chaos: number; itemCount: number; fullLoadBonus: boolean };
  scrap: number;
  dna: number;
  chaos: number;
  timeText: string;
  weather: string;
  districtKey: string;
  wanted: WantedSnapshot;
  isDisguised: boolean;
  promptText: string | null;
  activeMission: MissionDefinition | null;
  missionProgress: Map<string, number>;
  slots: InventorySlot[];
  selectedSlot: number;
  buffs: Array<{ id: string; remaining: number }>;
  cooldowns: { smell: number; special: number; right: number };
  truckWarningSecs: number | null;
  truckActive: boolean;
  activeEventTitle: string | null;
  combo: ComboSnapshot;
  armuduFound: number;
  armuduTotal: number;
  minimap: MinimapData;
  devStats?: {
    fps: number;
    frameMs: number;
    drawCalls: number;
    triangles: number;
    rigidBodies: number;
    npcs: number;
  };
}

export type ActiveModal =
  | null
  | 'pause'
  | 'inventory'
  | 'garage'
  | 'settings'
  | 'achievements'
  | 'map'
  | 'ending';

export class UIManager {
  private root: HTMLElement;
  private handlers: UIHandlers;
  public readonly minimap = new Minimap();

  private loadingEl!: HTMLElement;
  private loadingFill!: HTMLElement;
  private loadingLabel!: HTMLElement;
  private menuEl!: HTMLElement;
  private hudEl!: HTMLElement;
  private modalEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private introEl!: HTMLElement;
  private escapeEl!: HTMLElement;
  private devEl!: HTMLElement;
  private mobileEl!: HTMLElement;

  // Cached HUD nodes for 60 FPS zero-allocation updates
  private hpFill!: HTMLElement;
  private hpText!: HTMLElement;
  private nrgFill!: HTMLElement;
  private nrgText!: HTMLElement;
  private wtFill!: HTMLElement;
  private wtText!: HTMLElement;
  private cargoLine!: HTMLElement;
  private buffStrip!: HTMLElement;
  private missionBox!: HTMLElement;
  private truckAlertEl!: HTMLElement;
  private eventBannerEl!: HTMLElement;
  private timeTextEl!: HTMLElement;
  private resTextEl!: HTMLElement;
  private wantedEl!: HTMLElement;
  private invBarEl!: HTMLElement;
  private abilitiesEl!: HTMLElement;
  private promptEl!: HTMLElement;
  private disguiseEl!: HTMLElement;
  private comboEl!: HTMLElement;

  private activeModal: ActiveModal = null;
  private selectedCombineItems: string[] = [];
  private garageTab: 'upgrades' | 'skins' = 'upgrades';
  private hasSave = false;

  constructor(root: HTMLElement, handlers: UIHandlers) {
    this.root = root;
    this.handlers = handlers;
    this.buildDOM();
    i18n.onChange(() => this.refreshStaticLabels());
  }

  private buildDOM(): void {
    this.root.innerHTML = '';

    // 1. Loading Screen
    this.loadingEl = document.createElement('div');
    this.loadingEl.className = 'loading-screen';
    this.loadingEl.innerHTML = `
      <h1 class="loading-title">WHAT THE BIN?!</h1>
      <div class="progress-track"><div class="progress-fill" id="ld-fill"></div></div>
      <div id="ld-label" style="color:#9aa3b2;font-size:0.86rem;">Loading Bin City...</div>
    `;
    this.loadingFill = this.loadingEl.querySelector('#ld-fill')!;
    this.loadingLabel = this.loadingEl.querySelector('#ld-label')!;

    // 2. Main Menu
    this.menuEl = document.createElement('div');
    this.menuEl.className = 'main-menu';
    this.menuEl.style.display = 'none';

    // 3. Gameplay HUD
    this.hudEl = document.createElement('div');
    this.hudEl.className = 'hud';
    this.hudEl.style.display = 'none';
    this.hudEl.innerHTML = `
      <div class="hud-top-left hud-box">
        <div class="bar-row"><span class="bar-label" id="lbl-hp">HP</span><div class="bar-track"><div class="bar-val bar-hp" id="bar-hp"></div></div><span id="txt-hp">100</span></div>
        <div class="bar-row"><span class="bar-label" id="lbl-nrg">NRG</span><div class="bar-track"><div class="bar-val bar-nrg" id="bar-nrg"></div></div><span id="txt-nrg">100</span></div>
        <div class="bar-row"><span class="bar-label" id="lbl-wt">WT</span><div class="bar-track"><div class="bar-val bar-wt" id="bar-wt"></div></div><span id="txt-wt">0/5</span></div>
        <div id="hud-cargo" style="font-size:0.72rem;font-weight:700;color:var(--cyan);display:none;"></div>
        <div class="buff-strip" id="hud-buffs"></div>
      </div>

      <div class="hud-top-center">
        <div class="hud-box mission-banner" id="hud-mission" style="display:none;"></div>
        <div class="alert-banner" id="hud-truck-alert" style="display:none;"></div>
        <div class="event-banner" id="hud-event" style="display:none;"></div>
      </div>

      <div class="hud-top-right">
        <div class="hud-box">
          <div class="time-line" id="hud-time">09:30 · Clear · Old District</div>
          <div class="resource-row" id="hud-res"></div>
        </div>
        <div class="hud-box wanted-box" id="hud-wanted" style="display:none;"></div>
      </div>

      <div class="hud-bottom-left">
        <div class="minimap-wrap" id="minimap-mount"></div>
      </div>

      <div class="hud-bottom-center">
        <div class="inv-bar" id="hud-inv"></div>
        <div class="controls-strip" id="hud-controls"></div>
      </div>

      <div class="hud-bottom-right" id="hud-abilities"></div>

      <div class="hud-center-prompt">
        <div class="disguise-pill" id="hud-disguise" style="display:none;"></div>
        <div class="prompt-pill" id="hud-prompt" style="display:none;"></div>
      </div>

      <div class="combo-widget" id="hud-combo" style="display:none;"></div>
    `;

    this.hpFill = this.hudEl.querySelector('#bar-hp')!;
    this.hpText = this.hudEl.querySelector('#txt-hp')!;
    this.nrgFill = this.hudEl.querySelector('#bar-nrg')!;
    this.nrgText = this.hudEl.querySelector('#txt-nrg')!;
    this.wtFill = this.hudEl.querySelector('#bar-wt')!;
    this.wtText = this.hudEl.querySelector('#txt-wt')!;
    this.cargoLine = this.hudEl.querySelector('#hud-cargo')!;
    this.buffStrip = this.hudEl.querySelector('#hud-buffs')!;
    this.missionBox = this.hudEl.querySelector('#hud-mission')!;
    this.truckAlertEl = this.hudEl.querySelector('#hud-truck-alert')!;
    this.eventBannerEl = this.hudEl.querySelector('#hud-event')!;
    this.timeTextEl = this.hudEl.querySelector('#hud-time')!;
    this.resTextEl = this.hudEl.querySelector('#hud-res')!;
    this.wantedEl = this.hudEl.querySelector('#hud-wanted')!;
    this.invBarEl = this.hudEl.querySelector('#hud-inv')!;
    this.abilitiesEl = this.hudEl.querySelector('#hud-abilities')!;
    this.promptEl = this.hudEl.querySelector('#hud-prompt')!;
    this.disguiseEl = this.hudEl.querySelector('#hud-disguise')!;
    this.comboEl = this.hudEl.querySelector('#hud-combo')!;
    this.hudEl.querySelector('#minimap-mount')!.appendChild(this.minimap.canvas);

    // 4. Dev Stats Overlay
    this.devEl = document.createElement('div');
    this.devEl.className = 'dev-overlay';
    this.devEl.style.display = 'none';

    // 5. Toasts
    this.toastEl = document.createElement('div');
    this.toastEl.className = 'toast-stack';

    // 6. Intro Cutscene
    this.introEl = document.createElement('div');
    this.introEl.className = 'intro-overlay';
    this.introEl.style.display = 'none';

    // 7. Escape Minigame
    this.escapeEl = document.createElement('div');
    this.escapeEl.className = 'escape-overlay';
    this.escapeEl.style.display = 'none';

    // 8. Modal container
    this.modalEl = document.createElement('div');
    this.modalEl.className = 'modal-backdrop';
    this.modalEl.style.display = 'none';

    // 9. Mobile Controls
    this.mobileEl = document.createElement('div');
    this.mobileEl.className = 'mobile-controls';
    this.mobileEl.style.display = 'none';
    this.buildMobileControls();

    this.root.append(
      this.hudEl,
      this.devEl,
      this.mobileEl,
      this.toastEl,
      this.menuEl,
      this.introEl,
      this.escapeEl,
      this.modalEl,
      this.loadingEl
    );

    this.refreshStaticLabels();
  }

  private buildMobileControls(): void {
    this.mobileEl.innerHTML = `
      <div class="touch-joystick" id="touch-joy"><div class="touch-knob" id="touch-knob"></div></div>
      <div class="touch-pad-look" id="touch-look"></div>
      <div class="touch-actions">
        <button class="touch-btn" data-act="interact">EAT</button>
        <button class="touch-btn" data-act="jump">JUMP</button>
        <button class="touch-btn" data-act="boost">BOOST</button>
        <button class="touch-btn" data-act="eject">EJECT</button>
        <button class="touch-btn" data-act="disguise">HIDE</button>
        <button class="touch-btn" data-act="ability">MUTATE</button>
      </div>
    `;

    const joy = this.mobileEl.querySelector('#touch-joy') as HTMLElement;
    const knob = this.mobileEl.querySelector('#touch-knob') as HTMLElement;
    let joyId: number | null = null;
    const updateJoy = (clientX: number, clientY: number) => {
      const r = joy.getBoundingClientRect();
      const dx = clientX - (r.left + r.width / 2);
      const dy = clientY - (r.top + r.height / 2);
      const maxR = r.width * 0.42;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(maxR, dist);
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * clamped;
      const ky = Math.sin(ang) * clamped;
      knob.style.transform = `translate(${kx}px, ${ky}px)`;
      this.handlers.onTriggerTouchStick(kx / maxR, -ky / maxR);
    };
    joy.addEventListener('pointerdown', (e) => {
      joyId = e.pointerId;
      joy.setPointerCapture(e.pointerId);
      updateJoy(e.clientX, e.clientY);
    });
    joy.addEventListener('pointermove', (e) => {
      if (e.pointerId === joyId) updateJoy(e.clientX, e.clientY);
    });
    const endJoy = () => {
      joyId = null;
      knob.style.transform = 'translate(0px, 0px)';
      this.handlers.onTriggerTouchStick(0, 0);
    };
    joy.addEventListener('pointerup', endJoy);
    joy.addEventListener('pointercancel', endJoy);

    const lookPad = this.mobileEl.querySelector('#touch-look') as HTMLElement;
    let lastX = 0;
    let lastY = 0;
    let lookId: number | null = null;
    lookPad.addEventListener('pointerdown', (e) => {
      lookId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    lookPad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== lookId) return;
      this.handlers.onTriggerTouchLook((e.clientX - lastX) * 1.6, (e.clientY - lastY) * 1.6);
      lastX = e.clientX;
      lastY = e.clientY;
    });
    lookPad.addEventListener('pointerup', () => { lookId = null; });

    this.mobileEl.querySelectorAll<HTMLButtonElement>('.touch-btn').forEach((btn) => {
      const act = btn.dataset.act!;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.handlers.onTriggerTouchAction(act, true);
      });
      btn.addEventListener('pointerup', () => this.handlers.onTriggerTouchAction(act, false));
      btn.addEventListener('pointercancel', () => this.handlers.onTriggerTouchAction(act, false));
    });
  }

  setLoading(ratio: number, label: string): void {
    this.loadingFill.style.width = `${Math.round(ratio * 100)}%`;
    this.loadingLabel.textContent = `${i18n.t('menu.loading')} (${label})`;
  }

  hideLoading(): void {
    this.loadingEl.style.display = 'none';
  }

  showMainMenu(hasSave: boolean): void {
    this.hasSave = hasSave;
    this.hudEl.style.display = 'none';
    this.mobileEl.style.display = 'none';
    this.introEl.style.display = 'none';
    this.escapeEl.style.display = 'none';
    this.menuEl.style.display = 'flex';
    this.renderMainMenu();
  }

  private renderMainMenu(): void {
    const lang = i18n.getLanguage();
    this.menuEl.innerHTML = `
      <div class="menu-brand">
        <h1>${i18n.t('game.title')}</h1>
        <div class="menu-subtitle">${i18n.t('game.subtitle')}</div>
        <div class="menu-tagline">${i18n.t('game.tagline')}</div>
      </div>

      <div class="menu-actions">
        <button class="btn btn-primary" id="btn-continue" ${this.hasSave ? '' : 'disabled'}><span>${i18n.t('menu.continue')}</span><span>▶</span></button>
        <button class="btn ${this.hasSave ? '' : 'btn-primary'}" id="btn-new"><span>${i18n.t('menu.new_game')}</span><span>★</span></button>
        <button class="btn" id="btn-sandbox"><span>${i18n.t('menu.sandbox')}</span><span>∞</span></button>
        <button class="btn" id="btn-custom"><span>${i18n.t('menu.customization')}</span><span>🎨</span></button>
        <button class="btn" id="btn-ach"><span>${i18n.t('menu.achievements')}</span><span>🏆</span></button>
        <button class="btn" id="btn-settings"><span>${i18n.t('menu.settings')}</span><span>⚙</span></button>
      </div>

      <div class="lang-row">
        ${(['en', 'az', 'ru'] as LanguageCode[])
          .map((c) => `<button class="lang-chip ${lang === c ? 'active' : ''}" data-lang="${c}">${c.toUpperCase()}</button>`)
          .join('')}
      </div>
    `;

    this.menuEl.querySelector('#btn-continue')?.addEventListener('click', () => {
      this.handlers.onUIClick();
      this.handlers.onContinue();
    });
    this.menuEl.querySelector('#btn-new')?.addEventListener('click', () => {
      this.handlers.onUIClick();
      this.handlers.onNewGame();
    });
    this.menuEl.querySelector('#btn-sandbox')?.addEventListener('click', () => {
      this.handlers.onUIClick();
      this.handlers.onSandbox();
    });
    this.menuEl.querySelector('#btn-custom')?.addEventListener('click', () => {
      this.handlers.onUIClick();
      this.openModal('garage');
    });
    this.menuEl.querySelector('#btn-ach')?.addEventListener('click', () => {
      this.handlers.onUIClick();
      this.openModal('achievements');
    });
    this.menuEl.querySelector('#btn-settings')?.addEventListener('click', () => {
      this.handlers.onUIClick();
      this.openModal('settings');
    });
    this.menuEl.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => {
      b.addEventListener('click', () => {
        this.handlers.onUIClick();
        this.handlers.onUpdateSettings({ language: b.dataset.lang as LanguageCode });
      });
    });
  }

  showGameplayHUD(isTouchDevice: boolean): void {
    this.menuEl.style.display = 'none';
    this.introEl.style.display = 'none';
    this.escapeEl.style.display = 'none';
    this.hudEl.style.display = 'block';
    this.mobileEl.style.display = isTouchDevice ? 'block' : 'none';
  }

  showIntro(stage: number): void {
    this.menuEl.style.display = 'none';
    this.hudEl.style.display = 'none';
    this.introEl.style.display = 'flex';
    const lines = [i18n.t('intro.line1'), i18n.t('intro.line2'), i18n.t('intro.line3')];
    this.introEl.innerHTML = `
      <div class="intro-time">${i18n.t('intro.time')}</div>
      <div class="intro-caption">${lines[Math.min(2, stage)]}</div>
      <button class="btn btn-primary btn-small" id="btn-skip-intro">${i18n.t('intro.skip')}</button>
    `;
    this.introEl.querySelector('#btn-skip-intro')?.addEventListener('click', () => {
      this.handlers.onSkipIntro();
    });
  }

  hideIntro(): void {
    this.introEl.style.display = 'none';
  }

  showEscapeMinigame(progress: number, timeLeft: number): void {
    this.escapeEl.style.display = 'flex';
    this.escapeEl.innerHTML = `
      <div class="escape-card">
        <h2 style="color:var(--danger);font-family:var(--font-display);margin:0 0 8px;">${i18n.t('hud.escape_title')}</h2>
        <p style="font-size:0.88rem;color:var(--muted);margin:0 0 14px;">${i18n.t('hud.escape_hint')}</p>
        <div class="progress-track" style="width:100%;height:16px;margin-bottom:10px;">
          <div class="progress-fill" style="width:${Math.round(progress * 100)}%;background:linear-gradient(90deg,var(--orange),var(--lime));"></div>
        </div>
        <div style="font-family:var(--font-display);font-size:1.1rem;margin-bottom:14px;">${Math.ceil(timeLeft)}s · ${Math.round(progress * 100)}%</div>
        <button class="btn btn-primary" style="width:100%;justify-content:center;" id="btn-escape-mash">PUSH HATCH! [SPACE]</button>
      </div>
    `;
    this.escapeEl.querySelector('#btn-escape-mash')?.addEventListener('click', () => {
      this.handlers.onEscapeMash();
    });
  }

  hideEscapeMinigame(): void {
    this.escapeEl.style.display = 'none';
  }

  updateHUD(frame: HUDFrameState): void {
    this.hpFill.style.width = `${Math.max(0, (frame.health / frame.maxHealth) * 100)}%`;
    this.hpText.textContent = `${Math.round(frame.health)}`;
    this.nrgFill.style.width = `${Math.max(0, (frame.energy / frame.maxEnergy) * 100)}%`;
    this.nrgText.textContent = `${Math.round(frame.energy)}`;
    this.wtFill.style.width = `${Math.min(100, (frame.weight / frame.maxWeight) * 100)}%`;
    this.wtText.textContent = `${frame.weight}/${frame.maxWeight}kg`;
    if (frame.pendingCargo.itemCount > 0) {
      this.cargoLine.style.display = 'block';
      const isFull = frame.pendingCargo.fullLoadBonus;
      this.cargoLine.style.color = isFull ? 'var(--lime)' : 'var(--cyan)';
      this.cargoLine.textContent = isFull
        ? `♻️ FULL (+25%)! +${frame.pendingCargo.scrap} Scrap · +${frame.pendingCargo.dna} DNA`
        : `♻️ Cargo: +${frame.pendingCargo.scrap} Scrap · +${frame.pendingCargo.dna} DNA`;
    } else {
      this.cargoLine.style.display = 'none';
    }

    this.buffStrip.innerHTML = frame.buffs
      .map((b) => `<span class="buff-pill">${b.id.replaceAll('_', ' ')} ${Math.ceil(b.remaining)}s</span>`)
      .join('');

    if (frame.activeMission) {
      this.missionBox.style.display = 'block';
      const objs = frame.activeMission.objectives
        .map((o) => {
          const cur = Math.floor(frame.missionProgress.get(o.id) ?? 0);
          return `<div class="mission-obj">${cur >= o.target ? '✅' : '▸'} ${i18n.t(o.descKey)} (${cur}/${o.target})</div>`;
        })
        .join('');
      this.missionBox.innerHTML = `<div class="mission-title">${i18n.t(frame.activeMission.titleKey)}</div>${objs}`;
    } else {
      this.missionBox.style.display = 'none';
    }

    if (frame.truckWarningSecs !== null) {
      this.truckAlertEl.style.display = 'block';
      this.truckAlertEl.textContent = i18n.t('hud.truck_warning', { s: frame.truckWarningSecs });
    } else if (frame.truckActive) {
      this.truckAlertEl.style.display = 'block';
      this.truckAlertEl.textContent = i18n.t('hud.truck_active');
    } else {
      this.truckAlertEl.style.display = 'none';
    }

    if (frame.activeEventTitle) {
      this.eventBannerEl.style.display = 'block';
      this.eventBannerEl.textContent = `${i18n.t('hud.random_event')}: ${frame.activeEventTitle}`;
    } else {
      this.eventBannerEl.style.display = 'none';
    }

    this.timeTextEl.textContent = `${frame.timeText} · ${frame.weather.toUpperCase()} · ${i18n.t(frame.districtKey)}`;
    this.resTextEl.innerHTML = `
      <span class="res-scrap">${i18n.t('hud.scrap')}: ${frame.scrap}</span>
      <span class="res-dna">${i18n.t('hud.dna')}: ${frame.dna}</span>
      <span class="res-chaos">${i18n.t('hud.chaos')}: ${frame.chaos}</span>
      <span style="color:#ffd23f;">🏆 ${frame.armuduFound}/${frame.armuduTotal}</span>
    `;

    if (frame.combo.active) {
      this.comboEl.style.display = 'block';
      this.comboEl.innerHTML = `
        <div class="combo-mult">x${frame.combo.multiplier} COMBO · +${frame.combo.points * frame.combo.multiplier}</div>
        <div class="combo-trick">${frame.combo.lastTrickName}</div>
        <div class="combo-bar"><div class="combo-bar-fill" style="width:${Math.round(frame.combo.timerRatio * 100)}%"></div></div>
      `;
    } else {
      this.comboEl.style.display = 'none';
    }

    if (frame.wanted.level > 0) {
      this.wantedEl.style.display = 'block';
      const stars = '★'.repeat(frame.wanted.level) + '☆'.repeat(5 - frame.wanted.level);
      const timerTxt = frame.wanted.state === 'search' ? ` (${frame.wanted.escapeTimer}s)` : '';
      this.wantedEl.textContent = `${i18n.t('hud.wanted')} ${stars} · ${frame.wanted.unitLabel}${timerTxt}`;
    } else {
      this.wantedEl.style.display = 'none';
    }

    // Inventory bar (5 slots)
    let invHtml = '';
    for (let i = 0; i < 5; i++) {
      const slot = frame.slots[i];
      const def = slot ? ITEMS[slot.itemId] : null;
      invHtml += `<div class="inv-slot ${i === frame.selectedSlot ? 'selected' : ''}" data-slot="${i}">
        <span class="slot-num">${i + 1}</span>
        <span class="slot-icon">${def ? def.icon : ''}</span>
        ${slot && slot.count > 1 ? `<span class="slot-count">x${slot.count}</span>` : ''}
      </div>`;
    }
    this.invBarEl.innerHTML = invHtml;
    this.invBarEl.querySelectorAll<HTMLElement>('.inv-slot').forEach((el) => {
      el.onclick = () => this.handlers.onSelectSlot(Number(el.dataset.slot));
    });

    // Abilities
    this.abilitiesEl.innerHTML = `
      <div class="ability-card ${frame.cooldowns.smell > 0 ? 'cooling' : 'active'}">☁️<br>${frame.cooldowns.smell > 0 ? `${Math.ceil(frame.cooldowns.smell)}s` : '[X]'}</div>
      <div class="ability-card ${frame.cooldowns.special > 0 ? 'cooling' : 'active'}">🧬<br>${frame.cooldowns.special > 0 ? `${Math.ceil(frame.cooldowns.special)}s` : '[G]'}</div>
      <div class="ability-card ${frame.isDisguised ? 'active' : ''}">🕵️<br>[C]</div>
      <div class="ability-card ${frame.cooldowns.right > 0 ? 'cooling' : ''}">🔄<br>${frame.cooldowns.right > 0 ? `${Math.ceil(frame.cooldowns.right)}s` : '[R]'}</div>
    `;

    this.disguiseEl.style.display = frame.isDisguised ? 'block' : 'none';
    this.disguiseEl.textContent = i18n.t('hud.disguised');

    if (frame.promptText) {
      this.promptEl.style.display = 'block';
      this.promptEl.textContent = frame.promptText;
    } else {
      this.promptEl.style.display = 'none';
    }

    this.minimap.render(frame.minimap);

    if (frame.devStats) {
      this.devEl.style.display = 'block';
      const s = frame.devStats;
      this.devEl.innerHTML = `FPS: ${s.fps} (${s.frameMs.toFixed(1)}ms)<br>Draw Calls: ${s.drawCalls}<br>Triangles: ${s.triangles.toLocaleString()}<br>Active Bodies: ${s.rigidBodies}<br>Active NPCs: ${s.npcs}`;
    } else {
      this.devEl.style.display = 'none';
    }
  }

  notify(title: string, body = '', tone: 'lime' | 'cyan' | 'orange' | 'danger' | 'purple' = 'lime'): void {
    const t = document.createElement('div');
    t.className = `toast tone-${tone}`;
    t.innerHTML = `<div class="toast-title">${title}</div>${body ? `<div class="toast-body">${body}</div>` : ''}`;
    this.toastEl.appendChild(t);
    setTimeout(() => t.remove(), 4200);
  }

  getActiveModal(): ActiveModal {
    return this.activeModal;
  }

  closeModal(): void {
    this.activeModal = null;
    this.modalEl.style.display = 'none';
    this.selectedCombineItems = [];
  }

  // Modal state snapshot passed from Game
  private modalState: {
    slots: InventorySlot[];
    discoveredRecipes: string[];
    upgrades: Record<string, number>;
    resources: { scrap: number; dna: number; chaos: number };
    unlockedSkins: Set<string>;
    equippedSkin: string;
    achievements: Set<string>;
    settings: GameSettings;
    unlockedDistricts: Set<string>;
  } | null = null;

  setModalContext(state: NonNullable<UIManager['modalState']>): void {
    this.modalState = state;
    if (this.activeModal) {
      this.renderActiveModal();
    }
  }

  openModal(modal: ActiveModal): void {
    this.activeModal = modal;
    if (!modal) {
      this.closeModal();
      return;
    }
    this.modalEl.style.display = 'flex';
    this.renderActiveModal();
  }

  private renderActiveModal(): void {
    if (!this.activeModal || !this.modalState) return;
    const st = this.modalState;
    let bodyHtml = '';
    let title = '';

    if (this.activeModal === 'pause') {
      title = i18n.t('menu.paused');
      bodyHtml = `
        <div style="display:flex;flex-direction:column;gap:10px;max-width:340px;margin:0 auto;">
          <button class="btn btn-primary" id="m-resume">${i18n.t('menu.resume')}</button>
          <button class="btn" id="m-save">${i18n.t('menu.save_now')}</button>
          <button class="btn" id="m-settings">${i18n.t('menu.settings')}</button>
          <button class="btn" id="m-restart">${i18n.t('menu.restart')}</button>
          <button class="btn btn-danger" id="m-menu">${i18n.t('menu.main_menu')}</button>
        </div>
      `;
    } else if (this.activeModal === 'inventory') {
      title = i18n.t('panel.inventory');
      const itemsHtml = st.slots.length === 0
        ? `<p style="color:var(--muted)">Empty — roll up to street items and press [E]!</p>`
        : st.slots.map((s) => {
            const def = ITEMS[s.itemId];
            const picked = this.selectedCombineItems.includes(s.itemId);
            return `<div class="card-item ${picked ? 'highlight' : ''}" data-pick="${s.itemId}" style="cursor:pointer;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>${def.icon} ${i18n.t(def.nameKey)}</strong>
                <span style="color:var(--lime);">x${s.count} · ${def.mass}kg</span>
              </div>
              <small style="color:var(--muted);">${i18n.t(def.descriptionKey)}</small>
            </div>`;
          }).join('');

      const recipesHtml = RECIPES.map((r) => {
        const known = st.discoveredRecipes.includes(r.id);
        return `<div class="card-item ${known ? 'highlight' : ''}">
          <strong>${known ? `${r.icon} ${i18n.t(r.nameKey)}` : '🔒 ' + i18n.t('panel.unknown_recipe')}</strong>
          <small style="color:var(--muted);">${known ? i18n.t(r.descriptionKey) : `${ITEMS[r.ingredients[0]].icon} + ${ITEMS[r.ingredients[1]].icon}`}</small>
        </div>`;
      }).join('');

      bodyHtml = `
        <div class="grid-2">
          <div>
            <h3 style="margin-top:0;color:var(--cyan);">Stored Items (Click 2 to Combine)</h3>
            <div style="display:flex;flex-direction:column;gap:8px;">${itemsHtml}</div>
            <div style="display:flex;gap:8px;margin-top:12px;">
              <button class="btn btn-primary btn-small" id="btn-combine" ${this.selectedCombineItems.length === 2 ? '' : 'disabled'}>${i18n.t('panel.combine')}</button>
              <button class="btn btn-small" id="btn-eject">${i18n.t('panel.eject')}</button>
            </div>
          </div>
          <div>
            <h3 style="margin-top:0;color:var(--purple);">${i18n.t('panel.recipes')} (${st.discoveredRecipes.length}/${RECIPES.length})</h3>
            <div style="display:flex;flex-direction:column;gap:8px;">${recipesHtml}</div>
          </div>
        </div>
      `;
    } else if (this.activeModal === 'garage') {
      title = i18n.t('panel.garage');
      const resBar = `<div class="resource-row" style="margin-bottom:12px;">
        <span class="res-scrap">${i18n.t('hud.scrap')}: ${st.resources.scrap}</span>
        <span class="res-dna">${i18n.t('hud.dna')}: ${st.resources.dna}</span>
        <span class="res-chaos">${i18n.t('hud.chaos')}: ${st.resources.chaos}</span>
      </div>`;

      const tabs = `<div class="tab-bar">
        <button class="btn btn-small ${this.garageTab === 'upgrades' ? 'btn-primary' : ''}" id="tab-upg">${i18n.t('panel.upgrades')}</button>
        <button class="btn btn-small ${this.garageTab === 'skins' ? 'btn-primary' : ''}" id="tab-skins">${i18n.t('panel.skins')}</button>
      </div>`;

      if (this.garageTab === 'upgrades') {
        const upgHtml = UPGRADES.map((u) => {
          const lvl = st.upgrades[u.id] ?? 0;
          const mult = Math.pow(u.costMultiplier, lvl);
          const cs = Math.round(u.baseCost.scrap * mult);
          const cd = Math.round(u.baseCost.dna * mult);
          const cc = Math.round(u.baseCost.chaos * mult);
          const locked = !!u.prerequisite && (st.upgrades[u.prerequisite] ?? 0) <= 0;
          const maxed = lvl >= u.maxLevel;
          const canBuy = !locked && !maxed && st.resources.scrap >= cs && st.resources.dna >= cd && st.resources.chaos >= cc;
          return `<div class="card-item ${lvl > 0 ? 'highlight' : ''}">
            <div style="display:flex;justify-content:space-between;">
              <strong>${u.icon} ${i18n.t(u.nameKey)}</strong>
              <span style="color:var(--cyan);">${lvl}/${u.maxLevel}</span>
            </div>
            <small style="color:var(--muted);">${i18n.t(u.descKey)}</small>
            <small style="color:var(--orange);">${maxed ? i18n.t('panel.maxed') : `Scrap ${cs} · DNA ${cd} · Chaos ${cc}`}</small>
            <button class="btn btn-small ${canBuy ? 'btn-primary' : ''}" data-upg="${u.id}" ${canBuy ? '' : 'disabled'}>${maxed ? i18n.t('panel.maxed') : locked ? 'LOCKED' : i18n.t('panel.upgrade')}</button>
          </div>`;
        }).join('');
        bodyHtml = `${resBar}${tabs}<div class="grid-3">${upgHtml}</div>`;
      } else {
        const skinsHtml = SKINS.map((sk) => {
          const owned = st.unlockedSkins.has(sk.id);
          const eq = st.equippedSkin === sk.id;
          const canBuy = owned || st.resources.chaos >= sk.costChaos;
          return `<div class="card-item ${eq ? 'highlight' : ''}">
            <div style="height:26px;border-radius:6px;background:#${sk.bodyColor.toString(16).padStart(6, '0')};border:2px solid #${sk.accentColor.toString(16).padStart(6, '0')};"></div>
            <strong>${i18n.t(sk.nameKey)}</strong>
            <button class="btn btn-small ${eq ? '' : canBuy ? 'btn-primary' : ''}" data-skin="${sk.id}" ${canBuy ? '' : 'disabled'}>
              ${eq ? i18n.t('panel.equipped') : owned ? i18n.t('panel.equip') : `${i18n.t('panel.unlock')} (${sk.costChaos} Chaos)`}
            </button>
          </div>`;
        }).join('');
        bodyHtml = `${resBar}${tabs}<div class="grid-3">${skinsHtml}</div>`;
      }
    } else if (this.activeModal === 'achievements') {
      title = i18n.t('panel.achievements');
      bodyHtml = `<div class="grid-2">${ACHIEVEMENTS.map((a) => {
        const done = st.achievements.has(a.id);
        return `<div class="card-item ${done ? 'highlight' : ''}">
          <strong>${done ? a.icon : '🔒'} ${i18n.t(a.titleKey)}</strong>
          <small style="color:var(--muted);">${i18n.t(a.descKey)}</small>
          <small style="color:var(--purple);">+${a.chaosReward} Chaos</small>
        </div>`;
      }).join('')}</div>`;
    } else if (this.activeModal === 'map') {
      title = i18n.t('panel.map');
      bodyHtml = `<div class="grid-2">${DISTRICTS.map((d) => {
        const open = st.unlockedDistricts.has(d.id);
        return `<div class="card-item ${open ? 'highlight' : ''}">
          <strong style="color:${d.themeColor};">${open ? '📍' : '🔒'} ${i18n.t(d.nameKey)}</strong>
          <small style="color:var(--muted);">Coords: (${d.center[0]}, ${d.center[1]}) · ${open ? 'Unlocked' : `Unlock at ${d.unlockChaos} Chaos`}</small>
        </div>`;
      }).join('')}</div>`;
    } else if (this.activeModal === 'settings') {
      title = i18n.t('panel.settings');
      const s = st.settings;
      bodyHtml = `
        <div class="grid-2">
          <div class="card-item">
            <label>${i18n.t('panel.language')}</label>
            <div class="lang-row">
              ${(['en', 'az', 'ru'] as LanguageCode[]).map((c) => `<button class="lang-chip ${s.language === c ? 'active' : ''}" data-set-lang="${c}">${c.toUpperCase()}</button>`).join('')}
            </div>
            <label style="margin-top:8px;">${i18n.t('panel.graphics')}</label>
            <select id="set-gfx" style="padding:8px;border-radius:6px;background:#101113;color:#fff;border:1px solid var(--border);">
              ${(['low', 'medium', 'high', 'ultra'] as GraphicsPreset[]).map((p) => `<option value="${p}" ${s.graphics === p ? 'selected' : ''}>${p.toUpperCase()}</option>`).join('')}
            </select>
            <label style="margin-top:8px;">${i18n.t('panel.sensitivity')}: ${s.mouseSensitivity.toFixed(1)}</label>
            <input type="range" id="set-sens" min="0.4" max="2.2" step="0.1" value="${s.mouseSensitivity}" />
            <label style="display:flex;align-items:center;gap:8px;margin-top:6px;"><input type="checkbox" id="set-rm" ${s.reducedMotion ? 'checked' : ''} /> ${i18n.t('panel.reduced_motion')}</label>
            <label style="display:flex;align-items:center;gap:8px;"><input type="checkbox" id="set-dev" ${s.showDevOverlay ? 'checked' : ''} /> ${i18n.t('panel.dev_overlay')}</label>
          </div>
          <div class="card-item">
            <label>${i18n.t('panel.vol_master')}</label><input type="range" data-vol="master" min="0" max="1" step="0.05" value="${s.volumes.master}" />
            <label>${i18n.t('panel.vol_sfx')}</label><input type="range" data-vol="sfx" min="0" max="1" step="0.05" value="${s.volumes.sfx}" />
            <label>${i18n.t('panel.vol_ambience')}</label><input type="range" data-vol="ambience" min="0" max="1" step="0.05" value="${s.volumes.ambience}" />
            <label>${i18n.t('panel.vol_music')}</label><input type="range" data-vol="music" min="0" max="1" step="0.05" value="${s.volumes.music}" />
            <label>${i18n.t('panel.vol_ui')}</label><input type="range" data-vol="ui" min="0" max="1" step="0.05" value="${s.volumes.ui}" />
            <div style="display:flex;gap:8px;margin-top:10px;">
              <button class="btn btn-small" id="btn-export">${i18n.t('panel.export_save')}</button>
              <button class="btn btn-small" id="btn-import">${i18n.t('panel.import_save')}</button>
            </div>
          </div>
        </div>
      `;
    } else if (this.activeModal === 'ending') {
      title = i18n.t('ending.title');
      bodyHtml = `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <button class="btn btn-primary" data-end="peace">🕊️ ${i18n.t('ending.peace')}</button>
          <button class="btn" style="border-color:var(--orange);" data-end="revolution">🔥 ${i18n.t('ending.revolution')}</button>
          <button class="btn" style="border-color:var(--cyan);" data-end="ordinary">☕ ${i18n.t('ending.ordinary')}</button>
        </div>
      `;
    }

    this.modalEl.innerHTML = `
      <div class="modal-card">
        <div class="modal-header">
          <h2>${title}</h2>
          <button class="btn btn-small" id="modal-close">${i18n.t('panel.close')} [ESC]</button>
        </div>
        ${bodyHtml}
      </div>
    `;

    this.modalEl.querySelector('#modal-close')?.addEventListener('click', () => {
      this.handlers.onUIClick();
      this.handlers.onCloseModal();
    });

    // Wire dynamic modal buttons
    this.modalEl.querySelector('#m-resume')?.addEventListener('click', () => { this.handlers.onUIClick(); this.handlers.onResume(); });
    this.modalEl.querySelector('#m-save')?.addEventListener('click', () => { this.handlers.onUIClick(); this.handlers.onSaveNow(); });
    this.modalEl.querySelector('#m-settings')?.addEventListener('click', () => { this.handlers.onUIClick(); this.openModal('settings'); });
    this.modalEl.querySelector('#m-restart')?.addEventListener('click', () => { this.handlers.onUIClick(); this.handlers.onRestart(); });
    this.modalEl.querySelector('#m-menu')?.addEventListener('click', () => { this.handlers.onUIClick(); this.handlers.onMainMenu(); });

    this.modalEl.querySelectorAll<HTMLElement>('[data-pick]').forEach((el) => {
      el.onclick = () => {
        const id = el.dataset.pick!;
        if (this.selectedCombineItems.includes(id)) {
          this.selectedCombineItems = this.selectedCombineItems.filter((x) => x !== id);
        } else {
          if (this.selectedCombineItems.length >= 2) this.selectedCombineItems.shift();
          this.selectedCombineItems.push(id);
        }
        this.renderActiveModal();
      };
    });
    this.modalEl.querySelector('#btn-combine')?.addEventListener('click', () => {
      if (this.selectedCombineItems.length === 2) {
        this.handlers.onCombineItems(this.selectedCombineItems[0], this.selectedCombineItems[1]);
        this.selectedCombineItems = [];
      }
    });
    this.modalEl.querySelector('#btn-eject')?.addEventListener('click', () => this.handlers.onEjectSelected());

    this.modalEl.querySelector('#tab-upg')?.addEventListener('click', () => { this.garageTab = 'upgrades'; this.renderActiveModal(); });
    this.modalEl.querySelector('#tab-skins')?.addEventListener('click', () => { this.garageTab = 'skins'; this.renderActiveModal(); });
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-upg]').forEach((b) => {
      b.onclick = () => this.handlers.onPurchaseUpgrade(b.dataset.upg!);
    });
    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((b) => {
      b.onclick = () => this.handlers.onSelectSkin(b.dataset.skin!);
    });

    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-set-lang]').forEach((b) => {
      b.onclick = () => this.handlers.onUpdateSettings({ language: b.dataset.setLang as LanguageCode });
    });
    this.modalEl.querySelector<HTMLSelectElement>('#set-gfx')?.addEventListener('change', (e) => {
      this.handlers.onUpdateSettings({ graphics: (e.target as HTMLSelectElement).value as GraphicsPreset });
    });
    this.modalEl.querySelector<HTMLInputElement>('#set-sens')?.addEventListener('input', (e) => {
      this.handlers.onUpdateSettings({ mouseSensitivity: Number((e.target as HTMLInputElement).value) });
    });
    this.modalEl.querySelector<HTMLInputElement>('#set-rm')?.addEventListener('change', (e) => {
      this.handlers.onUpdateSettings({ reducedMotion: (e.target as HTMLInputElement).checked });
    });
    this.modalEl.querySelector<HTMLInputElement>('#set-dev')?.addEventListener('change', (e) => {
      this.handlers.onUpdateSettings({ showDevOverlay: (e.target as HTMLInputElement).checked });
    });
    this.modalEl.querySelectorAll<HTMLInputElement>('[data-vol]').forEach((inp) => {
      inp.oninput = () => {
        const key = inp.dataset.vol as keyof GameSettings['volumes'];
        this.handlers.onUpdateSettings({
          volumes: { ...st.settings.volumes, [key]: Number(inp.value) },
        });
      };
    });
    this.modalEl.querySelector('#btn-export')?.addEventListener('click', () => {
      const json = this.handlers.onExportSave();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'what-the-bin-save.json';
      a.click();
      URL.revokeObjectURL(url);
    });
    this.modalEl.querySelector('#btn-import')?.addEventListener('click', () => {
      const text = window.prompt('Paste exported Save JSON:');
      if (text) {
        const ok = this.handlers.onImportSave(text);
        this.notify(ok ? 'Save Imported!' : 'Invalid Save JSON', '', ok ? 'lime' : 'danger');
      }
    });

    this.modalEl.querySelectorAll<HTMLButtonElement>('[data-end]').forEach((b) => {
      b.onclick = () => {
        this.handlers.onChooseEnding(b.dataset.end as 'peace' | 'revolution' | 'ordinary');
        this.closeModal();
      };
    });
  }

  private refreshStaticLabels(): void {
    const lblHp = this.hudEl.querySelector('#lbl-hp');
    const lblNrg = this.hudEl.querySelector('#lbl-nrg');
    const lblWt = this.hudEl.querySelector('#lbl-wt');
    const ctrl = this.hudEl.querySelector('#hud-controls');
    if (lblHp) lblHp.textContent = i18n.t('hud.health');
    if (lblNrg) lblNrg.textContent = i18n.t('hud.energy');
    if (lblWt) lblWt.textContent = i18n.t('hud.weight');
    if (ctrl) ctrl.textContent = i18n.t('hud.controls_hint');
    if (this.menuEl.style.display !== 'none') this.renderMainMenu();
    if (this.activeModal) this.renderActiveModal();
  }
}
