import { describe, it, expect } from 'vitest';
import { generateLoadCases } from '../load-cases';
import { deriveGeometry } from '../geometry';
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

describe('load-cases', () => {
  it('generates exactly 2 load cases', () => {
    const geo = deriveGeometry(miniInput);
    const cases = generateLoadCases(geo, miniInput);
    expect(cases).toHaveLength(2);
  });

  it('first case is distributed', () => {
    const geo = deriveGeometry(miniInput);
    const cases = generateLoadCases(geo, miniInput);
    expect(cases[0].id).toBe('distributed');
    expect(cases[0].loadType).toBe('udl');
  });

  it('second case is single_beam_worst', () => {
    const geo = deriveGeometry(miniInput);
    const cases = generateLoadCases(geo, miniInput);
    expect(cases[1].id).toBe('single_beam_worst');
    expect(cases[1].loadType).toBe('point');
  });

  it('distributed case splits load across beams', () => {
    const geo = deriveGeometry(miniInput);
    const cases = generateLoadCases(geo, miniInput);
    const distributed = cases[0];
    // P = 80 * 9.81 * 1.5 = 1177.2 N total design load
    // Transverse per beam = 1177.2 * sin(40°) / 4 ≈ 189.1 N
    expect(distributed.transverseForcePerBeam).toBeCloseTo(189.1, 0);
  });

  it('single beam case applies full load to one beam', () => {
    const geo = deriveGeometry(miniInput);
    const cases = generateLoadCases(geo, miniInput);
    const worstCase = cases[1];
    // Full transverse = 1177.2 * sin(40°) ≈ 756.5 N on single beam
    expect(worstCase.transverseForcePerBeam).toBeCloseTo(756.5, 0);
  });

  it('single beam point load at correct worst position for pinned-pinned', () => {
    const geo = deriveGeometry(miniInput); // lag_screw → pinned-pinned
    const cases = generateLoadCases(geo, miniInput);
    // Worst position for pinned-pinned = midspan = 0.5
    expect(cases[1].pointLoadPosition).toBeCloseTo(0.5, 2);
  });

  it('single beam point load at correct worst position for fixed-pinned', () => {
    const input = { ...miniInput, ceilingMountType: 'through_bolt' as const };
    const geo = deriveGeometry(input);
    const cases = generateLoadCases(geo, input);
    // Worst position for fixed-pinned (max moment at fixed end) = L/3 from ceiling = 0.333
    expect(cases[1].pointLoadPosition).toBeCloseTo(1 / 3, 2);
  });

  it('includes dynamic multiplier in forces', () => {
    const geo = deriveGeometry(miniInput);
    const cases1 = generateLoadCases(geo, miniInput);
    const input2 = { ...miniInput, dynamicMultiplier: 3.0 };
    const cases2 = generateLoadCases(geo, input2);
    // Force should double when DLF goes from 1.5 to 3.0
    expect(cases2[0].transverseForcePerBeam).toBeCloseTo(
      cases1[0].transverseForcePerBeam * 2, 0,
    );
  });
});
