import { RANDOM_EVENTS, type RandomEventDefinition } from '../data/worldData';

export class RandomEventSystem {
  private cooldown = 195; // 3.25 minutes between events
  private activeEvent: { def: RandomEventDefinition; remaining: number } | null = null;
  private recentIds: string[] = [];

  getActive(): { def: RandomEventDefinition; remaining: number } | null {
    return this.activeEvent;
  }

  triggerSpecific(eventId: string): RandomEventDefinition | null {
    const def = RANDOM_EVENTS.find((e) => e.id === eventId);
    if (!def) return null;
    this.activeEvent = { def, remaining: def.duration };
    this.recentIds.push(def.id);
    if (this.recentIds.length > 4) this.recentIds.shift();
    this.cooldown = 180 + Math.random() * 180;
    return def;
  }

  update(dt: number, isNight: boolean, suppressNew: boolean): { started: RandomEventDefinition | null; ended: RandomEventDefinition | null } {
    let ended: RandomEventDefinition | null = null;
    if (this.activeEvent) {
      this.activeEvent.remaining -= dt;
      if (this.activeEvent.remaining <= 0) {
        ended = this.activeEvent.def;
        this.activeEvent = null;
      }
      return { started: null, ended };
    }

    if (suppressNew) return { started: null, ended: null };

    this.cooldown -= dt;
    if (this.cooldown <= 0) {
      const candidates = RANDOM_EVENTS.filter((e) => {
        if (this.recentIds.includes(e.id)) return false;
        if (e.nightOnly && !isNight) return false;
        return true;
      });
      const pool = candidates.length > 0 ? candidates : RANDOM_EVENTS;
      const totalWeight = pool.reduce((s, e) => s + e.weight, 0);
      let roll = Math.random() * totalWeight;
      let chosen = pool[0];
      for (const e of pool) {
        roll -= e.weight;
        if (roll <= 0) {
          chosen = e;
          break;
        }
      }
      this.activeEvent = { def: chosen, remaining: chosen.duration };
      this.recentIds.push(chosen.id);
      if (this.recentIds.length > 4) this.recentIds.shift();
      this.cooldown = 180 + Math.random() * 180; // 3–6 minutes
      return { started: chosen, ended: null };
    }
    return { started: null, ended: null };
  }
}
