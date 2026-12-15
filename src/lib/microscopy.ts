/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type FilmType = 'thick' | 'thin';

/**
 * WHO-style semi-quantitative parasitemia grading (parasites / µL).
 */
export function gradeDensity(density: number): string {
  if (density <= 0) return 'Undetected (Negative)';
  if (density < 100) return 'Scanty (+) — <100 /µL (Very Low)';
  if (density < 1000) return 'Low (++) — 100–1,000 /µL';
  if (density < 10000) return 'Moderate (+++) — 1,000–10,000 /µL';
  if (density < 100000) return 'High (++++) — 10,000–100,000 /µL';
  return 'Hyper-parasitemia (+++++) — >100,000 /µL';
}

/**
 * Thin-film % parasitemia ≈ (parasites/µL) / (5×10⁶ RBC/µL) × 100.
 * Returns the percent value (e.g. 0.37 = 0.37%).
 */
export function estimateParasitemiaPercent(densityPerMicroL: number): number {
  const rbcPerMicroL = 5_000_000;
  return (densityPerMicroL / rbcPerMicroL) * 100;
}

export function detectionLimitNote(filmType: FilmType, fields = 200): string {
  if (filmType === 'thick') {
    return `Thick film (×1000): ${fields} oil-immersion fields ≈ 0.2 µL examined. Detection limit ≈ 20–50 parasites/µL — the most sensitive screening method.`;
  }
  return 'Thin film (×1000): ~10,000 RBCs surveyed — used to confirm species and quantify % parasitemia. Less sensitive; confirm low/negative results with a thick film.';
}

/** Plain-language guidance for low-knowledge health workers. */
export function workerGuidance(detected: boolean, species: string, density: number): string {
  if (!detected) {
    return 'No malaria parasites seen. If the patient still has fever, repeat the test or refer for a thick blood film.';
  }
  const grade = gradeDensity(density);
  const sp = species.replace('Plasmodium ', 'P. ');
  return `${sp} found (${grade}). Start the recommended drug shown below immediately and refer severe cases to a higher facility.`;
}

export const SLIDE_REJECTION_GUIDANCE = 'REJECTED: Thick smear too thick / poorly stained. Repeat: Make 3 drops, spread to coin size, dry 30 mins, stain 10% Giemsa 20 mins.';

export const DISCORDANCE_NOTE = 'DISCORDANT — RDT Pf positive but microscopy negative. Possible persistent HRP2 antigenaemia or a poorly stained/thick smear. Repeat the thick film.';

/** Slide preparation quality gate (confidence < 50% or slide quality < 50 → reject). */
export function evaluateSlideQuality(
  confidenceScore: number,
  slideQualityScore?: number
): { rejected: boolean; score: number; note: string } {
  const confPct = Math.round((confidenceScore || 0) * 100);
  const quality = typeof slideQualityScore === 'number' ? slideQualityScore : confPct;
  const rejected = confPct < 50 || quality < 50;
  return { rejected, score: quality, note: rejected ? SLIDE_REJECTION_GUIDANCE : '' };
}

/** Discordance: RDT (Pf/pan) positive but microscopy negative. */
export function evaluateDiscordance(
  rdtPositive: boolean,
  microscopyDetected: boolean
): { flag: boolean; note: string } {
  if (rdtPositive && !microscopyDetected) {
    return { flag: true, note: DISCORDANCE_NOTE };
  }
  return { flag: false, note: '' };
}