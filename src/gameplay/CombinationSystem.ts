import { RECIPES, type RecipeDefinition } from '../data/items';
import type { Inventory } from '../player/Inventory';

export interface CombineResult {
  success: boolean;
  recipe?: RecipeDefinition;
  isNewDiscovery?: boolean;
}

export class CombinationSystem {
  public discovered = new Set<string>();

  findRecipe(itemA: string, itemB: string): RecipeDefinition | null {
    for (const r of RECIPES) {
      const [a, b] = r.ingredients;
      if ((a === itemA && b === itemB) || (a === itemB && b === itemA)) {
        return r;
      }
    }
    return null;
  }

  getAvailableRecipes(inventory: Inventory): RecipeDefinition[] {
    return RECIPES.filter((r) => {
      const [a, b] = r.ingredients;
      return inventory.hasItem(a) && inventory.hasItem(b);
    });
  }

  combine(inventory: Inventory, itemA: string, itemB: string): CombineResult {
    const recipe = this.findRecipe(itemA, itemB);
    if (!recipe) return { success: false };
    const [a, b] = recipe.ingredients;
    if (!inventory.hasItem(a) || !inventory.hasItem(b)) return { success: false };
    inventory.removeItem(a, 1);
    inventory.removeItem(b, 1);
    const isNew = !this.discovered.has(recipe.id);
    this.discovered.add(recipe.id);
    return { success: true, recipe, isNewDiscovery: isNew };
  }

  loadDiscovered(ids: string[]): void {
    this.discovered = new Set(ids);
  }

  getDiscoveredIds(): string[] {
    return Array.from(this.discovered);
  }
}
