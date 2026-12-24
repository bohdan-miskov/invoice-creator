export const MIN_UI_SCALE = 85;
export const MAX_UI_SCALE = 160;
export const UI_SCALE_PRESETS = [100, 115, 125, 140, 150] as const;

export function applyUiScale(scalePercent: number): void {
  const clamped = Math.min(
    MAX_UI_SCALE,
    Math.max(MIN_UI_SCALE, Math.round(scalePercent))
  );
  document.documentElement.style.zoom =
    clamped === 100 ? "" : String(clamped / 100);
}
