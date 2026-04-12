import { describe, it, expect } from 'vitest';
import {
  calculateMomentOfInertia,
  analyzeSingleBeam,
} from '../beam-analysis';
import { deriveGeometry } from '../geometry';
import { generateLoadCases } from '../load-cases';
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

describe('beam-analysis', () => {
  describe('calculateMomentOfInertia', () => {
    it('calculates I for 45×95mm rectangular section', () => {
      const I = calculateMomentOfInertia(45, 95);
      expect(I).toBeCloseTo(3215156.25, 0);
    });
  });

  describe('analyzeSingleBeam — pinned-pinned UDL', () => {
    it('returns correct beam result structure', () => {
      const geo = deriveGeometry(miniInput);
      const cases = generateLoadCases(geo, miniInput);
      const result = analyzeSingleBeam(geo, cases[0], miniInput.material, 0);

      expect(result.beamIndex).toBe(0);
      expect(result.loadCaseId).toBe('distributed');
      expect(result.maxBendingStress).toBeGreaterThan(0);
      expect(result.maxShearStress).toBeGreaterThan(0);
      expect(result.maxDeflection).toBeGreaterThan(0);
      expect(result.reactionCeiling).toBeGreaterThan(0);
      expect(result.reactionKickboard).toBeGreaterThan(0);
    });

    it('pinned-pinned UDL: reactions are equal (R = wL/2)', () => {
      const geo = deriveGeometry(miniInput);
      const cases = generateLoadCases(geo, miniInput);
      const result = analyzeSingleBeam(geo, cases[0], miniInput.material, 0);
      expect(result.reactionCeiling).toBeCloseTo(result.reactionKickboard, 1);
    });

    it('pinned-pinned UDL: max moment = wL²/8 → correct stress', () => {
      const geo = deriveGeometry(miniInput);
      const cases = generateLoadCases(geo, miniInput);
      const result = analyzeSingleBeam(geo, cases[0], miniInput.material, 0);

      const w = cases[0].transverseForcePerBeam / geo.beamLength;
      const M_max = w * geo.beamLength ** 2 / 8;
      const I = calculateMomentOfInertia(miniInput.beamWidth, miniInput.beamHeight);
      const sigma = M_max * (miniInput.beamHeight / 2) / I;
      expect(result.maxBendingStress).toBeCloseTo(sigma, 2);
    });

    it('deflection limit uses L/240', () => {
      const geo = deriveGeometry(miniInput);
      const cases = generateLoadCases(geo, miniInput);
      const result = analyzeSingleBeam(geo, cases[0], miniInput.material, 0);
      const deflectionLimit = geo.beamLength / 240;
      expect(result.safetyFactorDeflection).toBeCloseTo(deflectionLimit / result.maxDeflection, 2);
    });
  });

  describe('analyzeSingleBeam — fixed-pinned UDL', () => {
    const fixedInput = { ...miniInput, ceilingMountType: 'through_bolt' as const };

    it('fixed-pinned: ceiling reaction > kickboard reaction (5wL/8 vs 3wL/8)', () => {
      const geo = deriveGeometry(fixedInput);
      const cases = generateLoadCases(geo, fixedInput);
      const result = analyzeSingleBeam(geo, cases[0], fixedInput.material, 0);
      expect(result.reactionCeiling).toBeGreaterThan(result.reactionKickboard);
      expect(result.reactionCeiling / result.reactionKickboard).toBeCloseTo(5 / 3, 1);
    });

    it('fixed-pinned has less deflection than pinned-pinned', () => {
      const geoFixed = deriveGeometry(fixedInput);
      const casesFixed = generateLoadCases(geoFixed, fixedInput);
      const resultFixed = analyzeSingleBeam(geoFixed, casesFixed[0], fixedInput.material, 0);

      const geoPinned = deriveGeometry(miniInput);
      const casesPinned = generateLoadCases(geoPinned, miniInput);
      const resultPinned = analyzeSingleBeam(geoPinned, casesPinned[0], miniInput.material, 0);

      expect(resultFixed.maxDeflection).toBeLessThan(resultPinned.maxDeflection);
    });
  });

  describe('analyzeSingleBeam — point load', () => {
    it('single beam worst case produces higher stress than distributed', () => {
      const geo = deriveGeometry(miniInput);
      const cases = generateLoadCases(geo, miniInput);
      const distributed = analyzeSingleBeam(geo, cases[0], miniInput.material, 0);
      const worstCase = analyzeSingleBeam(geo, cases[1], miniInput.material, 0);
      expect(worstCase.maxBendingStress).toBeGreaterThan(distributed.maxBendingStress);
    });
  });

  describe('stress profile', () => {
    it('generates stress profile with multiple points', () => {
      const geo = deriveGeometry(miniInput);
      const cases = generateLoadCases(geo, miniInput);
      const result = analyzeSingleBeam(geo, cases[0], miniInput.material, 0);
      expect(result.stressProfile.length).toBeGreaterThanOrEqual(10);
    });

    it('pinned-pinned UDL: max stress at midspan', () => {
      const geo = deriveGeometry(miniInput);
      const cases = generateLoadCases(geo, miniInput);
      const result = analyzeSingleBeam(geo, cases[0], miniInput.material, 0);
      const maxPoint = result.stressProfile.reduce((max, p) =>
        p.bendingStress > max.bendingStress ? p : max,
      );
      expect(maxPoint.position).toBeCloseTo(0.5, 1);
    });
  });

  describe('Mini MoonBoard preset sanity check', () => {
    it('Mini 40° with defaults should be safe (SF > 2.0)', () => {
      const geo = deriveGeometry(miniInput);
      const cases = generateLoadCases(geo, miniInput);
      const result = analyzeSingleBeam(geo, cases[0], miniInput.material, 0);
      expect(result.safetyFactorBending).toBeGreaterThan(2.0);
    });
  });
});
