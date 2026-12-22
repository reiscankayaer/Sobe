/** Doldurma anları (toplam sürenin oranı). Animasyon ve ses aynı değerleri kullanır. */
export const RELOAD_CUES = {
  mag: { out: 0.14, in: 0.6, back: 0.79, forward: 0.88 },
  shells: { until: 0.7, count: 3, push: 0.85, back: 0.83, forward: 0.93 },
  break: { open: 0.12, in: 0.52, close: 0.84 },
} as const;
