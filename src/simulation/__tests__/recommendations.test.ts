import { describe, it, expect } from 'vitest';
import { generateRecommendations } from '../recommendations';
import { getDefaultMaterial } from '../materials';
import type { SimulationInput, BeamResult } from '../types';

const input: SimulationInput = {
  beamCount: 4,
  beamWidth: 45,
  beamHeight: 95,
  beamSpacing: 813,
  ceilingHeight: 2020,
  wallTiltAngle: 40,
  kickboardHeight: 150,
  wallWidth: 2440,
  material: getDefaultMaterial(),
  ceilingMountType: 'lag_screw',
  ceilingMountCount: 2,
  ceilingMountDiameter: 10,
  kickboardMountType: 'angle_bracket',
  climberWeight: 80,
  dynamicMultiplier: 1.5,
};

describe('recommendations', () => {
  it('suggests beam height increase when bending is weak', () => {
    const weakBeam: BeamResult = {
      beamIndex: 0,
      loadCaseId: 'single_beam_worst',
      maxBendingStress: 8,
      maxShearStress: 0.3,
      maxDeflection: 5,
      safetyFactorBending: 1.25,
      safetyFactorShear: 5.0,
      safetyFactorDeflection: 2.0,
      reactionCeiling: 500,
      reactionKickboard: 300,
      stressProfile: [],
    };

    const recs = generateRecommendations(input, [weakBeam]);
    const heightRec = recs.find((r) => r.messageKey === 'recommendations.increase_beam_height');
    expect(heightRec).toBeDefined();
    expect(heightRec!.priority).toBe(1);
  });

  it('returns recommendations sorted by priority', () => {
    const weakBeam: BeamResult = {
      beamIndex: 0,
      loadCaseId: 'distributed',
      maxBendingStress: 8,
      maxShearStress: 0.3,
      maxDeflection: 5,
      safetyFactorBending: 1.25,
      safetyFactorShear: 5.0,
      safetyFactorDeflection: 2.0,
      reactionCeiling: 500,
      reactionKickboard: 300,
      stressProfile: [],
    };

    const recs = generateRecommendations(input, [weakBeam]);
    for (let i = 1; i < recs.length; i++) {
      expect(recs[i].priority).toBeGreaterThanOrEqual(recs[i - 1].priority);
    }
  });

  it('does not generate recommendations when all SFs are high', () => {
    const safeBeam: BeamResult = {
      beamIndex: 0,
      loadCaseId: 'distributed',
      maxBendingStress: 2,
      maxShearStress: 0.1,
      maxDeflection: 1,
      safetyFactorBending: 5.0,
      safetyFactorShear: 15.0,
      safetyFactorDeflection: 10.0,
      reactionCeiling: 200,
      reactionKickboard: 150,
      stressProfile: [],
    };

    const recs = generateRecommendations(input, [safeBeam]);
    expect(recs).toHaveLength(0);
  });
});
