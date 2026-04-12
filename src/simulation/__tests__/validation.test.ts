import { describe, it, expect } from 'vitest';
import { validateInput } from '../validation';
import { getDefaultMaterial } from '../materials';
import type { SimulationInput } from '../types';

const validInput: SimulationInput = {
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

describe('validation', () => {
  it('accepts valid Mini MoonBoard preset', () => {
    const result = validateInput(validInput);
    expect(result.success).toBe(true);
  });

  it('rejects negative beam height', () => {
    const result = validateInput({ ...validInput, beamHeight: -10 });
    expect(result.success).toBe(false);
  });

  it('rejects zero ceiling height', () => {
    const result = validateInput({ ...validInput, ceilingHeight: 0 });
    expect(result.success).toBe(false);
  });

  it('rejects tilt angle outside 15-50°', () => {
    expect(validateInput({ ...validInput, wallTiltAngle: 10 }).success).toBe(false);
    expect(validateInput({ ...validInput, wallTiltAngle: 55 }).success).toBe(false);
  });

  it('rejects kickboardHeight >= ceilingHeight', () => {
    const result = validateInput({ ...validInput, kickboardHeight: 2500, ceilingHeight: 2020 });
    expect(result.success).toBe(false);
  });

  it('rejects beam spacing exceeding wall width', () => {
    const result = validateInput({ ...validInput, beamSpacing: 1000, beamCount: 4 });
    expect(result.success).toBe(false);
  });

  it('rejects beamCount outside 2-8', () => {
    expect(validateInput({ ...validInput, beamCount: 1 }).success).toBe(false);
    expect(validateInput({ ...validInput, beamCount: 9 }).success).toBe(false);
  });

  it('rejects climber weight outside 30-200 kg', () => {
    expect(validateInput({ ...validInput, climberWeight: 10 }).success).toBe(false);
    expect(validateInput({ ...validInput, climberWeight: 250 }).success).toBe(false);
  });

  it('rejects dynamic multiplier outside 1.0-4.0', () => {
    expect(validateInput({ ...validInput, dynamicMultiplier: 0.5 }).success).toBe(false);
    expect(validateInput({ ...validInput, dynamicMultiplier: 5.0 }).success).toBe(false);
  });
});
