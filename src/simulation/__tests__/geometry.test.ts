import { describe, it, expect } from 'vitest';
import { deriveGeometry } from '../geometry';
import { getDefaultMaterial } from '../materials';
import type { SimulationInput } from '../types';

const miniPresetInput: SimulationInput = {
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

describe('geometry', () => {
  describe('deriveGeometry', () => {
    it('computes wallHeight as ceilingHeight - kickboardHeight', () => {
      const geo = deriveGeometry(miniPresetInput);
      expect(geo.wallHeight).toBe(1870);
    });

    it('computes beamLength = wallHeight / cos(θ)', () => {
      const geo = deriveGeometry(miniPresetInput);
      expect(geo.beamLength).toBeCloseTo(2441, 0);
    });

    it('returns fixed-pinned for through_bolt ceiling', () => {
      const input = { ...miniPresetInput, ceilingMountType: 'through_bolt' as const };
      const geo = deriveGeometry(input);
      expect(geo.supportCondition).toBe('fixed-pinned');
    });

    it('returns pinned-pinned for lag_screw ceiling', () => {
      const geo = deriveGeometry(miniPresetInput);
      expect(geo.supportCondition).toBe('pinned-pinned');
    });

    it('returns pinned-pinned for bolt ceiling', () => {
      const input = { ...miniPresetInput, ceilingMountType: 'bolt' as const };
      const geo = deriveGeometry(input);
      expect(geo.supportCondition).toBe('pinned-pinned');
    });

    it('computes transverseLoadFactor = sin(θ)', () => {
      const geo = deriveGeometry(miniPresetInput);
      expect(geo.transverseLoadFactor).toBeCloseTo(Math.sin(40 * Math.PI / 180), 6);
    });

    it('computes axialLoadFactor = cos(θ)', () => {
      const geo = deriveGeometry(miniPresetInput);
      expect(geo.axialLoadFactor).toBeCloseTo(Math.cos(40 * Math.PI / 180), 6);
    });

    it('positions beams symmetrically around center', () => {
      const geo = deriveGeometry(miniPresetInput);
      expect(geo.beamPositions).toHaveLength(4);
      const totalWidth = 3 * 813;
      expect(geo.beamPositions[0].xOffset).toBeCloseTo(-totalWidth / 2, 0);
      expect(geo.beamPositions[3].xOffset).toBeCloseTo(totalWidth / 2, 0);
    });

    it('Standard 25° preset produces correct beam length', () => {
      const input: SimulationInput = {
        ...miniPresetInput,
        ceilingHeight: 3700,
        wallTiltAngle: 25,
        kickboardHeight: 370,
      };
      const geo = deriveGeometry(input);
      expect(geo.beamLength).toBeCloseTo(3674, 0);
    });
  });
});
