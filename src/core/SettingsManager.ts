import type { LanguageCode } from '../localization';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export interface KeyBindings {
  forward: string;
  backward: string;
  left: string;
  right: string;
  jump: string;
  boost: string;
  brake: string;
  interact: string;
  eject: string;
  lid: string;
  selfRight: string;
  disguise: string;
  smell: string;
  ability: string;
  inventory: string;
  map: string;
}

export interface GameSettings {
  language: LanguageCode;
  graphics: GraphicsPreset;
  mouseSensitivity: number;
  reducedMotion: boolean;
  showDevOverlay: boolean;
  touchScale: number;
  volumes: {
    master: number;
    sfx: number;
    ambience: number;
    music: number;
    ui: number;
  };
  keyBindings: KeyBindings;
}

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  jump: 'Space',
  boost: 'ShiftLeft',
  brake: 'ControlLeft',
  interact: 'KeyE',
  eject: 'KeyQ',
  lid: 'KeyF',
  selfRight: 'KeyR',
  disguise: 'KeyC',
  smell: 'KeyX',
  ability: 'KeyG',
  inventory: 'Tab',
  map: 'KeyM',
};

export function createDefaultSettings(): GameSettings {
  const isTouch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0;
  return {
    language: 'en',
    graphics: isTouch ? 'low' : 'medium',
    mouseSensitivity: 1.0,
    reducedMotion:
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    showDevOverlay: false,
    touchScale: 1.0,
    volumes: {
      master: 0.75,
      sfx: 0.85,
      ambience: 0.55,
      music: 0.45,
      ui: 0.75,
    },
    keyBindings: { ...DEFAULT_KEY_BINDINGS },
  };
}

const STORAGE_KEY = 'what_the_bin_settings_v1';

export class SettingsManager {
  private settings: GameSettings;
  private listeners = new Set<(s: GameSettings) => void>();

  constructor() {
    this.settings = this.load();
  }

  get(): GameSettings {
    return this.settings;
  }

  update(patch: Partial<GameSettings>): void {
    this.settings = {
      ...this.settings,
      ...patch,
      volumes: patch.volumes ? { ...this.settings.volumes, ...patch.volumes } : this.settings.volumes,
      keyBindings: patch.keyBindings
        ? { ...this.settings.keyBindings, ...patch.keyBindings }
        : this.settings.keyBindings,
    };
    this.save();
    for (const cb of this.listeners) cb(this.settings);
  }

  onChange(cb: (s: GameSettings) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private load(): GameSettings {
    const def = createDefaultSettings();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        ...def,
        ...parsed,
        volumes: { ...def.volumes, ...(parsed.volumes ?? {}) },
        keyBindings: { ...def.keyBindings, ...(parsed.keyBindings ?? {}) },
      };
    } catch {
      return def;
    }
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage quota errors
    }
  }
}
