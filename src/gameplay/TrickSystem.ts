export interface ComboSnapshot {
  active: boolean;
  multiplier: number;
  points: number;
  timerRatio: number;
  lastTrickName: string;
  tricks: string[];
}

export class TrickSystem {
  private points = 0;
  private multiplier = 0;
  private timer = 0;
  private readonly maxTimer = 4.2;
  private tricks: string[] = [];
  private lastTrickName = '';

  addTrick(name: string, basePoints: number): ComboSnapshot {
    this.points += basePoints;
    this.multiplier = Math.min(5, this.multiplier + 1);
    this.timer = this.maxTimer;
    this.lastTrickName = name;
    this.tricks.push(name);
    if (this.tricks.length > 4) this.tricks.shift();
    return this.getSnapshot();
  }

  update(dt: number): { bankedChaos: number; bankedDna: number; comboCount: number } | null {
    if (this.multiplier <= 0) return null;
    this.timer -= dt;
    if (this.timer <= 0) {
      const total = Math.round(this.points * this.multiplier);
      const count = this.multiplier;
      const dna = Math.max(2, Math.floor(total / 25));
      this.reset();
      return { bankedChaos: total, bankedDna: dna, comboCount: count };
    }
    return null;
  }

  reset(): void {
    this.points = 0;
    this.multiplier = 0;
    this.timer = 0;
    this.tricks = [];
    this.lastTrickName = '';
  }

  getSnapshot(): ComboSnapshot {
    return {
      active: this.multiplier > 0,
      multiplier: this.multiplier,
      points: this.points,
      timerRatio: this.multiplier > 0 ? Math.max(0, this.timer / this.maxTimer) : 0,
      lastTrickName: this.lastTrickName,
      tricks: [...this.tricks],
    };
  }
}
