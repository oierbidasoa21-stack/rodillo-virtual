/**
 * Perceived effort of a session (RPE), on the 1–10 scale the user picks after
 * riding (phase 15b, T20). It is the user's own feeling, never computed; zone
 * suggestions use it as a hint.
 */
export const RPE_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export type Rpe = (typeof RPE_VALUES)[number];

export const isRpe = (v: unknown): v is Rpe =>
  typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 10;

/** What each value means, in words (Borg CR10, simplified). */
export function rpeLabel(v: Rpe): string {
  if (v <= 1) return 'Muy suave';
  if (v <= 2) return 'Suave';
  if (v <= 3) return 'Moderado';
  if (v <= 4) return 'Algo duro';
  if (v <= 6) return 'Duro';
  if (v <= 8) return 'Muy duro';
  if (v <= 9) return 'Durísimo';
  return 'Máximo';
}
