export type WantedState = 'clear' | 'chase' | 'search';

export interface WantedSnapshot {
  level: number; // 0..5
  state: WantedState;
  escapeTimer: number;
  searchRadius: number;
  lastKnownPos: [number, number, number] | null;
  unitLabel: string;
}

const LEVEL_LABELS = [
  'Clear',
  'L1: Sanitation Worker',
  'L2: Municipal Patrol',
  'L3: Police Pursuit',
  'L4: Lab Capture Team',
  'L5: Drone Lockdown',
];

export class WantedSystem {
  public level = 0;
  public state: WantedState = 'clear';
  public heat = 0;
  public escapeTimer = 0;
  public lastKnownPos: [number, number, number] | null = null;
  public searchRadius = 18;

  reportCrime(severity: number, playerPos: [number, number, number]): { levelChanged: boolean; prevLevel: number } {
    const prev = this.level;
    this.heat = Math.min(500, this.heat + severity);
    this.lastKnownPos = [...playerPos];
    this.state = 'chase';
    this.escapeTimer = 14 + this.level * 3;

    const targetLevel =
      this.heat >= 340 ? 5 : this.heat >= 240 ? 4 : this.heat >= 150 ? 3 : this.heat >= 75 ? 2 : this.heat >= 25 ? 1 : 0;
    if (targetLevel > this.level) {
      this.level = targetLevel;
      this.searchRadius = 16 + this.level * 5;
      this.escapeTimer = 14 + this.level * 3;
    }
    return { levelChanged: this.level !== prev, prevLevel: prev };
  }

  update(dt: number, isSpottedByLaw: boolean, playerPos: [number, number, number], isDisguised: boolean): { escaped: boolean; prevLevel: number } {
    if (this.level === 0) return { escaped: false, prevLevel: 0 };

    if (isSpottedByLaw) {
      this.state = 'chase';
      this.lastKnownPos = [...playerPos];
      this.escapeTimer = 12 + this.level * 2.5;
      return { escaped: false, prevLevel: this.level };
    }

    this.state = 'search';
    const coolMult = isDisguised ? 1.75 : 1.0;
    this.escapeTimer -= dt * coolMult;
    this.heat = Math.max(0, this.heat - dt * 5 * coolMult);

    if (this.escapeTimer <= 0) {
      const prevLevel = this.level;
      this.level = 0;
      this.heat = 0;
      this.state = 'clear';
      this.lastKnownPos = null;
      return { escaped: true, prevLevel };
    }
    return { escaped: false, prevLevel: this.level };
  }

  clear(): void {
    this.level = 0;
    this.heat = 0;
    this.state = 'clear';
    this.escapeTimer = 0;
    this.lastKnownPos = null;
  }

  getSnapshot(): WantedSnapshot {
    return {
      level: this.level,
      state: this.state,
      escapeTimer: Math.max(0, Math.ceil(this.escapeTimer)),
      searchRadius: this.searchRadius,
      lastKnownPos: this.lastKnownPos,
      unitLabel: LEVEL_LABELS[this.level] ?? LEVEL_LABELS[0],
    };
  }
}
