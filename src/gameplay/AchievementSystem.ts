import { ACHIEVEMENTS, type AchievementDefinition } from '../data/worldData';

export class AchievementSystem {
  public unlocked = new Set<string>();

  unlock(id: string): AchievementDefinition | null {
    if (this.unlocked.has(id)) return null;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return null;
    this.unlocked.add(id);
    return def;
  }

  load(ids: string[]): void {
    this.unlocked = new Set(ids);
  }

  listUnlocked(): string[] {
    return Array.from(this.unlocked);
  }
}
