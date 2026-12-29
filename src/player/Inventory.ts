import { ITEMS, type ItemDefinition } from '../data/items';

export interface InventorySlot {
  itemId: string;
  count: number;
}

export class Inventory {
  private slots: InventorySlot[] = [];
  private selectedIndex = 0;
  private maxCapacityKg = 5;
  private maxSlots = 5;

  setMaxCapacity(kg: number): void {
    this.maxCapacityKg = Math.max(2, kg);
  }

  getMaxCapacity(): number {
    return this.maxCapacityKg;
  }

  getMaxSlots(): number {
    return this.maxSlots;
  }

  getSlots(): InventorySlot[] {
    return this.slots.map((s) => ({ ...s }));
  }

  getSelectedIndex(): number {
    return this.selectedIndex;
  }

  selectSlot(index: number): void {
    this.selectedIndex = Math.max(0, Math.min(this.maxSlots - 1, index));
  }

  getSelectedItem(): ItemDefinition | null {
    const slot = this.slots[this.selectedIndex];
    if (!slot) return null;
    return ITEMS[slot.itemId] ?? null;
  }

  getCurrentWeight(): number {
    let total = 0;
    for (const slot of this.slots) {
      const def = ITEMS[slot.itemId];
      if (def) total += def.mass * slot.count;
    }
    return Math.round(total * 10) / 10;
  }

  getWeightRatio(): number {
    return Math.min(1, this.getCurrentWeight() / this.maxCapacityKg);
  }

  /**
   * Computes total unbanked Scrap, DNA, and Chaos held inside the dumpster belly.
   * Players must dump their cargo at a Recycling Drop-Off Station to cash these in!
   */
  getPendingCargoValue(): { scrap: number; dna: number; chaos: number; itemCount: number; fullLoadBonus: boolean } {
    let scrap = 0;
    let dna = 0;
    let chaos = 0;
    let itemCount = 0;
    for (const slot of this.slots) {
      const def = ITEMS[slot.itemId];
      if (!def) continue;
      scrap += def.value.scrap * slot.count;
      dna += def.value.dna * slot.count;
      chaos += def.value.chaos * slot.count;
      itemCount += slot.count;
    }
    const fullLoadBonus = itemCount > 0 && this.getWeightRatio() >= 0.78;
    if (fullLoadBonus) {
      scrap = Math.round(scrap * 1.25);
      dna = Math.round(dna * 1.25);
      chaos = Math.round(chaos * 1.25);
    }
    return { scrap, dna, chaos, itemCount, fullLoadBonus };
  }

  emptyAll(): { scrap: number; dna: number; chaos: number; itemCount: number; fullLoadBonus: boolean } {
    const payout = this.getPendingCargoValue();
    this.clear();
    return payout;
  }

  canAdd(itemId: string, count = 1): boolean {
    const def = ITEMS[itemId];
    if (!def || count <= 0) return false;
    if (this.getCurrentWeight() + def.mass * count > this.maxCapacityKg + 0.001) {
      return false;
    }
    if (def.stackable) {
      const existing = this.slots.find((s) => s.itemId === itemId);
      if (existing) return true;
    }
    return this.slots.length < this.maxSlots;
  }

  addItem(itemId: string, count = 1): boolean {
    if (!this.canAdd(itemId, count)) return false;
    const def = ITEMS[itemId];
    if (def.stackable) {
      const existing = this.slots.find((s) => s.itemId === itemId);
      if (existing) {
        existing.count += count;
        return true;
      }
    }
    this.slots.push({ itemId, count });
    return true;
  }

  removeItem(itemId: string, count = 1): boolean {
    const idx = this.slots.findIndex((s) => s.itemId === itemId);
    if (idx < 0 || this.slots[idx].count < count) return false;
    this.slots[idx].count -= count;
    if (this.slots[idx].count <= 0) {
      this.slots.splice(idx, 1);
      if (this.selectedIndex >= this.slots.length) {
        this.selectedIndex = Math.max(0, this.slots.length - 1);
      }
    }
    return true;
  }

  popSelected(): string | null {
    const slot = this.slots[this.selectedIndex] ?? this.slots[0];
    if (!slot) return null;
    const id = slot.itemId;
    this.removeItem(id, 1);
    return id;
  }

  spillRandomItems(maxItems = 2): string[] {
    const spilled: string[] = [];
    for (let i = 0; i < maxItems; i++) {
      if (this.slots.length === 0) break;
      const idx = Math.floor(Math.random() * this.slots.length);
      const id = this.slots[idx].itemId;
      if (this.removeItem(id, 1)) spilled.push(id);
    }
    return spilled;
  }

  hasItem(itemId: string): boolean {
    return this.slots.some((s) => s.itemId === itemId && s.count > 0);
  }

  hasFood(): boolean {
    return this.slots.some((s) => ITEMS[s.itemId]?.category === 'food');
  }

  clear(): void {
    this.slots = [];
    this.selectedIndex = 0;
  }

  loadFrom(slots: InventorySlot[]): void {
    this.slots = [];
    for (const s of slots) {
      if (ITEMS[s.itemId] && s.count > 0) {
        this.slots.push({ itemId: s.itemId, count: Math.floor(s.count) });
      }
    }
    this.selectedIndex = Math.min(this.selectedIndex, Math.max(0, this.slots.length - 1));
  }
}
