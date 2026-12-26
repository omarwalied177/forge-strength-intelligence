// Training math. Every number the dashboard shows is computed here from raw sets,
// so a corrected set propagates everywhere instead of leaving a stale total behind.

export type SetLike = {
  weight_kg: number | string;
  reps: number;
  rir?: number | string | null;
  rpe?: number | string | null;
  set_type?: string;
  completed?: boolean;
};

export const num = (v: number | string | null | undefined): number =>
  v === null || v === undefined ? 0 : typeof v === "number" ? v : Number(v);

/** A hard set is a working set taken close enough to failure to drive adaptation.
 *  Warm-ups and back-offs are excluded, which is the convention used in the
 *  weekly-set-volume literature (see REFERENCES.md). */
export function isHardSet(set: SetLike): boolean {
  if (set.set_type === "warmup") return false;
  const rir = set.rir === null || set.rir === undefined ? null : num(set.rir);
  const rpe = set.rpe === null || set.rpe === undefined ? null : num(set.rpe);
  const toFailure = rir ?? (rpe !== null ? 10 - rpe : null);
  return toFailure === null ? true : toFailure <= 4;
}

/** Tonnage: weight x reps, warm-ups included, as logged. */
export function volume(sets: SetLike[]): number {
  return sets.reduce((total, s) => total + num(s.weight_kg) * s.reps, 0);
}

export function hardSetCount(sets: SetLike[]): number {
  return sets.filter(isHardSet).length;
}

/**
 * Estimated one-rep max from a set taken to (or near) failure.
 *
 * Uses the Lombardi equation, weight x reps^0.1, because recent cross-validation
 * work on the bench press found it the most accurate of the equations tested:
 *   - Pioske et al. 2025, Am J Sports Sci Med 13(1):1-7, doi:10.12691/ajssm-13-1-1
 *     (Lombardi had the lowest total error, TE 1.99 kg, over 4-11 reps to failure)
 *   - Roberts et al. 2025, J Strength Cond Res 39(2):e96-e105, PMID 39495260
 *     (recommends the same exponential form with a small intercept correction)
 * The classic linear equations are kept for comparison in estimateComparison()
 * because the most-quoted one is not the most accurate: the Brzycki form
 * weight/(1.0278 - 0.0278 x reps) had the highest total error in the 2025
 * cross-validation. Both studies used recreationally active men on the bench
 * press, so the estimate is labelled as an estimate everywhere it is shown.
 */
export function e1rm(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return weightKg * Math.pow(reps, 0.1);
}

export function estimateComparison(weightKg: number, reps: number) {
  if (weightKg <= 0 || reps <= 0) return null;
  const brzycki = reps >= 37 ? null : weightKg / (1.0278 - 0.0278 * reps);
  const epley = weightKg * (1 + reps / 30);
  const lombardi = weightKg * Math.pow(reps, 0.1);
  return { lombardi, epley, brzycki };
}

export function e1rmConfidence(reps: number): "high" | "moderate" | "low" {
  if (reps <= 5) return "high";
  if (reps <= 8) return "moderate";
  return "low";
}

/** Reps in reserve implied by a logged RPE, or the reverse. RPE 10 = 0 RIR. */
export function rirFromRpe(rpe: number | null): number | null {
  return rpe === null ? null : Math.max(0, 10 - rpe);
}

export function bestE1rm(sets: SetLike[]): { value: number; reps: number; weight: number } | null {
  let best: { value: number; reps: number; weight: number } | null = null;
  for (const s of sets) {
    if (s.set_type === "warmup") continue;
    const value = e1rm(num(s.weight_kg), s.reps);
    if (!best || value > best.value) best = { value, reps: s.reps, weight: num(s.weight_kg) };
  }
  return best;
}

export function round(n: number, digits = 1): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

export function formatKg(kg: number, units: "kg" | "lb" = "kg"): string {
  if (units === "lb") return `${Math.round(kg * 2.20462)} lb`;
  return `${round(kg, kg < 100 ? 1 : 0)} kg`;
}

export function startOfWeek(date: Date): Date {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7; // Monday first
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d;
}

export function daysAgo(n: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
}
