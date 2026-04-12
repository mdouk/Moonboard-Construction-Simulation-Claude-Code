import type { BeamResult, FailureMode, SafetyStatus } from './types';

function severity(sf: number): 'safe' | 'marginal' | 'critical' {
  if (sf < 1.5) return 'critical';
  if (sf < 2.0) return 'marginal';
  return 'safe';
}

export function calculateBeamSafetyFactor(beamResults: BeamResult[]): number {
  const factors: number[] = [];
  for (const beam of beamResults) {
    factors.push(beam.safetyFactorBending, beam.safetyFactorShear, beam.safetyFactorDeflection);
  }
  return Math.min(...factors);
}

export function identifyFailureModes(beamResults: BeamResult[]): FailureMode[] {
  const modes: FailureMode[] = [];

  for (const beam of beamResults) {
    modes.push({
      type: 'beam_bending',
      descriptionKey: 'failureModes.beam_bending',
      safetyFactor: beam.safetyFactorBending,
      severity: severity(beam.safetyFactorBending),
      beamIndex: beam.beamIndex,
      loadCaseId: beam.loadCaseId,
    });
    modes.push({
      type: 'beam_shear',
      descriptionKey: 'failureModes.beam_shear',
      safetyFactor: beam.safetyFactorShear,
      severity: severity(beam.safetyFactorShear),
      beamIndex: beam.beamIndex,
      loadCaseId: beam.loadCaseId,
    });
    modes.push({
      type: 'excessive_deflection',
      descriptionKey: 'failureModes.excessive_deflection',
      safetyFactor: beam.safetyFactorDeflection,
      severity: severity(beam.safetyFactorDeflection),
      beamIndex: beam.beamIndex,
      loadCaseId: beam.loadCaseId,
    });
  }

  modes.sort((a, b) => a.safetyFactor - b.safetyFactor);
  return modes;
}

export function calculateSafetyScore(overallSF: number): number {
  if (overallSF >= 3.0) {
    return Math.min(100, 90 + (overallSF - 3.0) * 5);
  } else if (overallSF >= 2.0) {
    return 70 + ((overallSF - 2.0) / 1.0) * 19;
  } else if (overallSF >= 1.5) {
    return 50 + ((overallSF - 1.5) / 0.5) * 19;
  } else if (overallSF >= 1.0) {
    return 25 + ((overallSF - 1.0) / 0.5) * 24;
  } else {
    return Math.max(0, overallSF * 24);
  }
}

export function safetyStatus(sf: number): SafetyStatus {
  if (sf >= 2.0) return 'safe';
  if (sf >= 1.5) return 'marginal';
  return 'unsafe';
}
