import { describe, it, expect } from 'vitest';
import {
  checkCeilingConnection,
  checkKickboardConnection,
  CONNECTION_ASSUMPTIONS,
} from '../connection-analysis';
import { getDefaultMaterial } from '../materials';
import type { SimulationInput } from '../types';

const miniInput: SimulationInput = {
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

describe('connection-analysis (advisory)', () => {
  it('exports assumption keys for UI display', () => {
    expect(CONNECTION_ASSUMPTIONS).toBeInstanceOf(Array);
    expect(CONNECTION_ASSUMPTIONS.length).toBeGreaterThan(0);
  });

  describe('checkCeilingConnection', () => {
    it('uses beam reaction as demand (not independently computed)', () => {
      const reactionForce = 500;
      const result = checkCeilingConnection(miniInput, reactionForce);
      expect(result.demandForce).toBe(reactionForce);
      expect(result.location).toBe('ceiling');
    });

    it('through-bolt has higher SF than lag screw', () => {
      const reaction = 500;
      const lagResult = checkCeilingConnection(miniInput, reaction);
      const throughInput = { ...miniInput, ceilingMountType: 'through_bolt' as const };
      const throughResult = checkCeilingConnection(throughInput, reaction);
      expect(throughResult.overallSafetyFactor).toBeGreaterThan(lagResult.overallSafetyFactor);
    });

    it('more bolts increases safety factor', () => {
      const reaction = 500;
      const result2 = checkCeilingConnection({ ...miniInput, ceilingMountCount: 2 }, reaction);
      const result4 = checkCeilingConnection({ ...miniInput, ceilingMountCount: 4 }, reaction);
      expect(result4.overallSafetyFactor).toBeGreaterThan(result2.overallSafetyFactor);
    });
  });

  describe('checkKickboardConnection', () => {
    it('uses beam reaction as demand', () => {
      const reactionForce = 300;
      const result = checkKickboardConnection(miniInput, reactionForce);
      expect(result.demandForce).toBe(reactionForce);
      expect(result.location).toBe('kickboard');
    });

    it('angle bracket produces high safety factor for moderate loads', () => {
      const result = checkKickboardConnection(miniInput, 300);
      expect(result.overallSafetyFactor).toBeGreaterThan(5);
    });
  });
});
