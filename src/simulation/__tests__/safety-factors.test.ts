import { describe, it, expect } from 'vitest';
import {
  identifyFailureModes,
  calculateSafetyScore,
  calculateBeamSafetyFactor,
  safetyStatus,
} from '../safety-factors';
import type { BeamResult } from '../types';

describe('safety-factors', () => {
  const mockBeamResult: BeamResult = {
    beamIndex: 0,
    loadCaseId: 'distributed',
    maxBendingStress: 5,
    maxShearStress: 0.5,
    maxDeflection: 3,
    safetyFactorBending: 2.0,
    safetyFactorShear: 3.0,
    safetyFactorDeflection: 3.5,
    reactionCeiling: 500,
    reactionKickboard: 300,
    stressProfile: [],
  };

  describe('calculateBeamSafetyFactor', () => {
    it('returns minimum SF across all beam checks', () => {
      const sf = calculateBeamSafetyFactor([mockBeamResult]);
      expect(sf).toBe(2.0);
    });

    it('considers all beams', () => {
      const weakBeam = { ...mockBeamResult, beamIndex: 1, safetyFactorBending: 1.2 };
      const sf = calculateBeamSafetyFactor([mockBeamResult, weakBeam]);
      expect(sf).toBe(1.2);
    });
  });

  describe('calculateSafetyScore', () => {
    it('returns 90-100 for SF >= 3.0', () => {
      expect(calculateSafetyScore(3.0)).toBeGreaterThanOrEqual(90);
      expect(calculateSafetyScore(5.0)).toBeLessThanOrEqual(100);
    });

    it('returns 70-89 for SF 2.0-3.0', () => {
      expect(calculateSafetyScore(2.5)).toBeGreaterThanOrEqual(70);
      expect(calculateSafetyScore(2.5)).toBeLessThanOrEqual(89);
    });

    it('returns 50-69 for SF 1.5-2.0', () => {
      expect(calculateSafetyScore(1.75)).toBeGreaterThanOrEqual(50);
      expect(calculateSafetyScore(1.75)).toBeLessThanOrEqual(69);
    });

    it('returns 25-49 for SF 1.0-1.5', () => {
      expect(calculateSafetyScore(1.25)).toBeGreaterThanOrEqual(25);
      expect(calculateSafetyScore(1.25)).toBeLessThanOrEqual(49);
    });

    it('returns 0-24 for SF < 1.0', () => {
      expect(calculateSafetyScore(0.5)).toBeGreaterThanOrEqual(0);
      expect(calculateSafetyScore(0.5)).toBeLessThanOrEqual(24);
    });
  });

  describe('identifyFailureModes', () => {
    it('returns modes sorted by SF ascending', () => {
      const modes = identifyFailureModes([mockBeamResult]);
      for (let i = 1; i < modes.length; i++) {
        expect(modes[i].safetyFactor).toBeGreaterThanOrEqual(modes[i - 1].safetyFactor);
      }
    });

    it('assigns severity based on SF thresholds', () => {
      const weakBeam = { ...mockBeamResult, safetyFactorBending: 1.2 };
      const modes = identifyFailureModes([weakBeam]);
      const bendingMode = modes.find((m) => m.type === 'beam_bending');
      expect(bendingMode?.severity).toBe('critical');
    });
  });

  describe('safetyStatus', () => {
    it('safe for SF >= 2.0', () => expect(safetyStatus(2.5)).toBe('safe'));
    it('marginal for SF 1.5-2.0', () => expect(safetyStatus(1.7)).toBe('marginal'));
    it('unsafe for SF < 1.5', () => expect(safetyStatus(1.2)).toBe('unsafe'));
  });
});
