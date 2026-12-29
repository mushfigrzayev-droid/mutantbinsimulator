export const SAVE_SCHEMA_VERSION = 2;

export interface SaveSlotData {
  version: number;
  slotId: string;
  mode: 'story' | 'sandbox';
  savedAt: number;
  gameTimeMinutes: number; // 0..1440
  playerPosition: [number, number, number];
  health: number;
  energy: number;
  resources: { scrap: number; dna: number; chaos: number };
  inventory: Array<{ itemId: string; count: number }>;
  garageStorage: Array<{ itemId: string; count: number }>;
  upgrades: Record<string, number>;
  unlockedSkins: string[];
  equippedSkin: string;
  discoveredRecipes: string[];
  completedMissions: string[];
  currentMissionIndex: number;
  achievements: string[];
  unlockedDistricts: string[];
  companions: string[];
  endingChosen: string | null;
}

export function createFreshSave(slotId: string, mode: 'story' | 'sandbox'): SaveSlotData {
  return {
    version: SAVE_SCHEMA_VERSION,
    slotId,
    mode,
    savedAt: Date.now(),
    gameTimeMinutes: mode === 'story' ? 3 * 60 + 47 : 9 * 60 + 30,
    playerPosition: [0, 0.85, 16],
    health: 100,
    energy: 100,
    resources: mode === 'sandbox' ? { scrap: 16, dna: 8, chaos: 40 } : { scrap: 0, dna: 0, chaos: 0 },
    inventory: [],
    garageStorage: [],
    upgrades: {},
    unlockedSkins: ['classic_green'],
    equippedSkin: 'classic_green',
    discoveredRecipes: [],
    completedMissions: [],
    currentMissionIndex: 0,
    achievements: [],
    unlockedDistricts: ['old_district', 'central_park'],
    companions: [],
    endingChosen: null,
  };
}

/**
 * Pure deterministic save validator + migration pipeline (unit tested).
 */
export function migrateAndValidateSave(raw: unknown, fallbackSlot = 'autosave'): SaveSlotData {
  const base = createFreshSave(fallbackSlot, 'story');
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const mode = obj.mode === 'sandbox' ? 'sandbox' : 'story';
  const posRaw = Array.isArray(obj.playerPosition) ? obj.playerPosition : base.playerPosition;
  const px = typeof posRaw[0] === 'number' && Number.isFinite(posRaw[0]) ? Math.max(-72, Math.min(72, posRaw[0])) : 0;
  // Never restore below world floor
  const py = typeof posRaw[1] === 'number' && Number.isFinite(posRaw[1]) ? Math.max(0.65, Math.min(24, posRaw[1])) : 0.85;
  const pz = typeof posRaw[2] === 'number' && Number.isFinite(posRaw[2]) ? Math.max(-72, Math.min(72, posRaw[2])) : 8;

  const resRaw = (obj.resources && typeof obj.resources === 'object' ? obj.resources : {}) as Record<string, unknown>;

  // v1 -> v2 migration: ensure default unlocked districts and skins
  const unlockedSkins = Array.isArray(obj.unlockedSkins)
    ? Array.from(new Set(['classic_green', ...obj.unlockedSkins.filter((s): s is string => typeof s === 'string')]))
    : ['classic_green'];

  const unlockedDistricts = Array.isArray(obj.unlockedDistricts)
    ? Array.from(new Set(['old_district', 'central_park', ...obj.unlockedDistricts.filter((s): s is string => typeof s === 'string')]))
    : ['old_district', 'central_park'];

  return {
    version: SAVE_SCHEMA_VERSION,
    slotId: typeof obj.slotId === 'string' ? obj.slotId : fallbackSlot,
    mode,
    savedAt: typeof obj.savedAt === 'number' ? obj.savedAt : Date.now(),
    gameTimeMinutes:
      typeof obj.gameTimeMinutes === 'number' && Number.isFinite(obj.gameTimeMinutes)
        ? ((obj.gameTimeMinutes % 1440) + 1440) % 1440
        : base.gameTimeMinutes,
    playerPosition: [px, py, pz],
    health: typeof obj.health === 'number' ? Math.max(10, Math.min(300, obj.health)) : 100,
    energy: typeof obj.energy === 'number' ? Math.max(0, Math.min(200, obj.energy)) : 100,
    resources: {
      scrap: typeof resRaw.scrap === 'number' ? Math.max(0, Math.floor(resRaw.scrap)) : 0,
      dna: typeof resRaw.dna === 'number' ? Math.max(0, Math.floor(resRaw.dna)) : 0,
      chaos: typeof resRaw.chaos === 'number' ? Math.max(0, Math.floor(resRaw.chaos)) : 0,
    },
    inventory: Array.isArray(obj.inventory)
      ? obj.inventory.filter(
          (e): e is { itemId: string; count: number } =>
            !!e && typeof e === 'object' && typeof (e as Record<string, unknown>).itemId === 'string' && typeof (e as Record<string, unknown>).count === 'number' && (e as Record<string, unknown>).count as number > 0
        )
      : [],
    garageStorage: Array.isArray(obj.garageStorage)
      ? obj.garageStorage.filter(
          (e): e is { itemId: string; count: number } =>
            !!e && typeof e === 'object' && typeof (e as Record<string, unknown>).itemId === 'string' && typeof (e as Record<string, unknown>).count === 'number' && (e as Record<string, unknown>).count as number > 0
        )
      : [],
    upgrades: obj.upgrades && typeof obj.upgrades === 'object' ? { ...(obj.upgrades as Record<string, number>) } : {},
    unlockedSkins,
    equippedSkin: typeof obj.equippedSkin === 'string' && unlockedSkins.includes(obj.equippedSkin) ? obj.equippedSkin : 'classic_green',
    discoveredRecipes: Array.isArray(obj.discoveredRecipes)
      ? obj.discoveredRecipes.filter((r): r is string => typeof r === 'string')
      : [],
    completedMissions: Array.isArray(obj.completedMissions)
      ? obj.completedMissions.filter((m): m is string => typeof m === 'string')
      : [],
    currentMissionIndex: typeof obj.currentMissionIndex === 'number' ? Math.max(0, Math.floor(obj.currentMissionIndex)) : 0,
    achievements: Array.isArray(obj.achievements)
      ? obj.achievements.filter((a): a is string => typeof a === 'string')
      : [],
    unlockedDistricts,
    companions: Array.isArray(obj.companions)
      ? obj.companions.filter((c): c is string => typeof c === 'string')
      : [],
    endingChosen: typeof obj.endingChosen === 'string' ? obj.endingChosen : null,
  };
}

const DB_NAME = 'WhatTheBinDB';
const STORE_NAME = 'saves';
const BACKUP_LS_KEY = 'what_the_bin_backup_save';

export class SaveManager {
  private dbPromise: Promise<IDBDatabase | null>;

  constructor() {
    this.dbPromise = this.openDB();
  }

  private openDB(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'slotId' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async save(data: SaveSlotData): Promise<void> {
    const clean = migrateAndValidateSave({ ...data, savedAt: Date.now() }, data.slotId);
    try {
      localStorage.setItem(`${BACKUP_LS_KEY}_${clean.slotId}`, JSON.stringify(clean));
    } catch {
      // ignore
    }
    const db = await this.dbPromise;
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(clean);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async load(slotId = 'autosave'): Promise<SaveSlotData | null> {
    const db = await this.dbPromise;
    if (db) {
      const fromDb = await new Promise<unknown>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get(slotId);
          req.onsuccess = () => resolve(req.result ?? null);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
      if (fromDb) return migrateAndValidateSave(fromDb, slotId);
    }
    try {
      const backup = localStorage.getItem(`${BACKUP_LS_KEY}_${slotId}`);
      if (backup) return migrateAndValidateSave(JSON.parse(backup), slotId);
    } catch {
      // Corrupted backup gracefully ignored
    }
    return null;
  }

  async hasAnySave(): Promise<boolean> {
    const s = await this.load('autosave');
    return s !== null;
  }

  exportJSON(data: SaveSlotData): string {
    return JSON.stringify(migrateAndValidateSave(data, data.slotId), null, 2);
  }

  importJSON(jsonText: string, slotId = 'autosave'): SaveSlotData {
    const parsed: unknown = JSON.parse(jsonText);
    return migrateAndValidateSave(parsed, slotId);
  }
}
