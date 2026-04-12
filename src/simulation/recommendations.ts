import type { SimulationInput, BeamResult, Recommendation } from './types';

export function generateRecommendations(
  input: SimulationInput,
  beamResults: BeamResult[],
): Recommendation[] {
  const recs: Recommendation[] = [];

  const minBending = Math.min(...beamResults.map((b) => b.safetyFactorBending));
  const minShear = Math.min(...beamResults.map((b) => b.safetyFactorShear));
  const minDeflection = Math.min(...beamResults.map((b) => b.safetyFactorDeflection));
  const overallMin = Math.min(minBending, minShear, minDeflection);

  if (overallMin >= 2.5) return recs;

  if (minBending < 2.5) {
    const suggestedHeight = Math.ceil(input.beamHeight * Math.sqrt(2.5 / minBending));
    const improvement = Math.round(((suggestedHeight / input.beamHeight) ** 2 - 1) * 100);
    recs.push({
      messageKey: 'recommendations.increase_beam_height',
      params: { current: input.beamHeight, suggested: suggestedHeight, improvement },
      impactPercent: improvement,
      priority: minBending < 1.5 ? 1 : 2,
    });
  }

  if ((minBending < 2.5 || minDeflection < 2.5) && input.beamCount < 8) {
    const suggestedCount = Math.min(8, input.beamCount + 1);
    const improvement = Math.round(((suggestedCount / input.beamCount) - 1) * 100);
    recs.push({
      messageKey: 'recommendations.increase_beam_count',
      params: { current: input.beamCount, suggested: suggestedCount, improvement },
      impactPercent: improvement,
      priority: 2,
    });
  }

  if (minBending < 2.0 && input.wallTiltAngle > 25) {
    const currentSin = Math.sin(input.wallTiltAngle * Math.PI / 180);
    const suggestedSin = Math.sin(25 * Math.PI / 180);
    const improvement = Math.round((1 - suggestedSin / currentSin) * 100);
    recs.push({
      messageKey: 'recommendations.reduce_tilt_angle',
      params: { current: input.wallTiltAngle, suggested: 25, improvement },
      impactPercent: improvement,
      priority: 3,
    });
  }

  recs.sort((a, b) => a.priority - b.priority || b.impactPercent - a.impactPercent);
  return recs;
}
