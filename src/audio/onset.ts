/**
 * Mesure le début réel du son dans un tampon décodé. Les décodeurs MP3 ajoutent parfois
 * un silence initial ; on le compense pour garder les notes calées au millième.
 */
export function detectOnset(samples: Float32Array, sampleRate: number, threshold = 0.0015): number {
  for (let i = 0; i < samples.length; i++) {
    if (Math.abs(samples[i] as number) > threshold) return i / sampleRate;
  }
  return 0;
}

/** Correction (s) à appliquer, bornée pour ne jamais dériver sur un faux positif. */
export function onsetCorrection(measured: number, expected: number, limit = 0.12): number {
  const d = measured - expected;
  return Math.abs(d) > limit ? 0 : d;
}
