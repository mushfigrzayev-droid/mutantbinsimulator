export type EventMap = {
  'game:stateChanged': { state: string; prev: string };
  'player:jump': { isDouble: boolean };
  'player:impact': { speed: number; position: [number, number, number] };
  'player:consume': { itemId: string; position: [number, number, number] };
  'player:eject': { itemId: string; position: [number, number, number] };
  'player:disguise': { active: boolean };
  'player:smell': { position: [number, number, number]; radius: number };
  'player:ability': { abilityId: string };
  'player:damaged': { amount: number; source: string };
  'player:respawn': { reason: string };
  'recipe:discovered': { recipeId: string };
  'recipe:activated': { recipeId: string; effectId: string; duration: number };
  'mission:updated': { missionId: string };
  'mission:completed': { missionId: string };
  'achievement:unlocked': { achievementId: string };
  'wanted:changed': { level: number; prev: number };
  'wanted:escaped': { prevLevel: number };
  'truck:warning': { secondsLeft: number };
  'truck:captured': Record<string, never>;
  'truck:escaped': Record<string, never>;
  'npc:depositTrash': { npcType: string; itemId: string };
  'pet:befriended': { animalType: 'cat' | 'dog' };
  'bin:awakened': { count: number };
  'crusher:hit': { hits: number; maxHits: number };
  'event:started': { eventId: string };
  'ui:notify': { title: string; body?: string; tone?: 'lime' | 'cyan' | 'orange' | 'danger' | 'purple' };
};

type Handler<T> = (payload: T) => void;

export class EventBus {
  private map = new Map<keyof EventMap, Set<Handler<never>>>();

  on<K extends keyof EventMap>(event: K, handler: Handler<EventMap[K]>): () => void {
    let set = this.map.get(event);
    if (!set) {
      set = new Set();
      this.map.set(event, set);
    }
    set.add(handler as Handler<never>);
    return () => set?.delete(handler as Handler<never>);
  }

  emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): void {
    const set = this.map.get(event);
    if (!set) return;
    for (const fn of set) {
      (fn as Handler<EventMap[K]>)(payload);
    }
  }
}
