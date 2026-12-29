import { MISSIONS, type MissionDefinition, type MissionObjective } from '../data/missions';

export class MissionSystem {
  public currentIndex = 0;
  public completedIds = new Set<string>();
  public progress = new Map<string, number>();
  public endingChosen: string | null = null;
  public mode: 'story' | 'sandbox' = 'story';

  reset(mode: 'story' | 'sandbox'): void {
    this.mode = mode;
    this.currentIndex = 0;
    this.completedIds.clear();
    this.progress.clear();
    this.endingChosen = null;
  }

  loadState(currentIndex: number, completed: string[], endingChosen: string | null, mode: 'story' | 'sandbox'): void {
    this.mode = mode;
    this.currentIndex = Math.max(0, Math.min(MISSIONS.length, currentIndex));
    this.completedIds = new Set(completed);
    this.progress.clear();
    this.endingChosen = endingChosen;
  }

  getActiveMission(): MissionDefinition | null {
    if (this.mode === 'sandbox') return null;
    if (this.currentIndex >= MISSIONS.length) return null;
    return MISSIONS[this.currentIndex];
  }

  getObjectiveProgress(objId: string): number {
    return this.progress.get(objId) ?? 0;
  }

  recordEvent(
    type: MissionObjective['type'],
    amount = 1,
    zoneId?: string
  ): { updated: boolean; completedMission: MissionDefinition | null } {
    const mission = this.getActiveMission();
    if (!mission) return { updated: false, completedMission: null };

    let updated = false;
    for (const obj of mission.objectives) {
      if (obj.type !== type) continue;
      if (obj.zoneId && obj.zoneId !== zoneId) continue;
      const cur = this.progress.get(obj.id) ?? 0;
      if (cur < obj.target) {
        this.progress.set(obj.id, Math.min(obj.target, cur + amount));
        updated = true;
      }
    }

    if (!updated) return { updated: false, completedMission: null };

    const allDone = mission.objectives.every((o) => (this.progress.get(o.id) ?? 0) >= o.target);
    if (allDone) {
      this.completedIds.add(mission.id);
      this.currentIndex++;
      this.progress.clear();
      return { updated: true, completedMission: mission };
    }
    return { updated: true, completedMission: null };
  }

  chooseEnding(endingId: 'peace' | 'revolution' | 'ordinary'): MissionDefinition | null {
    this.endingChosen = endingId;
    const res = this.recordEvent('choose_ending', 1);
    return res.completedMission;
  }
}
