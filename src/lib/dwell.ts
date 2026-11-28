export const PHOTO_DWELL = { min: 2, max: 30, fallback: 7 } as const;

export function photoSeconds(value: unknown): number | null {
  const seconds = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(seconds)) return null;
  if (seconds < PHOTO_DWELL.min || seconds > PHOTO_DWELL.max) return null;
  return seconds;
}
