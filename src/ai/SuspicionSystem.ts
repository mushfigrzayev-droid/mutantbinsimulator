export type SuspicionTier = 'normal' | 'look' | 'investigate' | 'react' | 'detected';

export interface PerceptionInputs {
  distance: number;
  maxRange: number;
  inFov: boolean;
  hasLineOfSight: boolean;
  playerSpeed: number;
  isDisguised: boolean;
  isInvisible: boolean;
  isAirborne: boolean;
  lightingFactor: number; // 0.45..1.0
  weatherVisFactor: number; // 0.5..1.0
  currentSuspicion: number; // 0..100
  dt: number;
}

export function getSuspicionTier(suspicion: number): SuspicionTier {
  if (suspicion >= 100) return 'detected';
  if (suspicion >= 75) return 'react';
  if (suspicion >= 50) return 'investigate';
  if (suspicion >= 25) return 'look';
  return 'normal';
}

/**
 * Deterministic suspicion update function (unit-tested).
 * Enforces realistic stealth: disguising while unobserved keeps suspicion low,
 * but disguising directly in front of an already-suspicious witness cannot instantly erase detection.
 */
export function computeNextSuspicion(inp: PerceptionInputs): number {
  const effectiveRange = inp.maxRange * inp.lightingFactor * inp.weatherVisFactor;
  const canSee =
    !inp.isInvisible &&
    inp.hasLineOfSight &&
    inp.inFov &&
    inp.distance <= effectiveRange;

  if (!canSee) {
    // Decay smoothly once out of sight
    const decayRate = inp.isDisguised ? 16 : 11;
    return Math.max(0, inp.currentSuspicion - decayRate * inp.dt);
  }

  const prox = Math.max(0.15, 1 - inp.distance / Math.max(1, effectiveRange));

  // If disguised and nearly stationary
  if (inp.isDisguised && inp.playerSpeed < 0.8) {
    // Disguise cannot erase confirmed/high detection while directly watched!
    if (inp.currentSuspicion >= 75) {
      return Math.min(100, inp.currentSuspicion + 8 * prox * inp.dt);
    }
    return Math.max(0, inp.currentSuspicion - 7 * inp.dt);
  }

  // Moving or jumping trash can is hilarious and super suspicious!
  let rate = 0;
  if (inp.playerSpeed > 0.7) {
    rate += (24 + inp.playerSpeed * 5.2) * prox;
  }
  if (inp.isAirborne) {
    rate += 38 * prox;
  }
  if (rate <= 0) {
    // Standing still without disguise slowly settles
    return Math.max(0, inp.currentSuspicion - 4 * inp.dt);
  }

  return Math.min(100, inp.currentSuspicion + rate * inp.dt);
}
