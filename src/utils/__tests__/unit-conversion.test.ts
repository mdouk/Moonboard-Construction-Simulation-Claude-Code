import { describe, it, expect } from 'vitest';
import {
  mmToInches,
  inchesToMm,
  kgToLbs,
  lbsToKg,
  mpaToPs,
  psiToMpa,
  nToLbf,
  lbfToN,
  convertLength,
  convertWeight,
  convertStress,
  formatValue,
} from '../unit-conversion';

describe('unit-conversion', () => {
  describe('length conversions', () => {
    it('converts mm to inches', () => {
      expect(mmToInches(25.4)).toBeCloseTo(1.0, 4);
    });

    it('converts inches to mm', () => {
      expect(inchesToMm(1.0)).toBeCloseTo(25.4, 4);
    });

    it('round-trips mm → inches → mm', () => {
      expect(inchesToMm(mmToInches(95))).toBeCloseTo(95, 4);
    });
  });

  describe('weight conversions', () => {
    it('converts kg to lbs', () => {
      expect(kgToLbs(1.0)).toBeCloseTo(2.20462, 3);
    });

    it('converts lbs to kg', () => {
      expect(lbsToKg(2.20462)).toBeCloseTo(1.0, 3);
    });
  });

  describe('stress conversions', () => {
    it('converts MPa to psi', () => {
      expect(mpaToPs(1.0)).toBeCloseTo(145.038, 0);
    });

    it('converts psi to MPa', () => {
      expect(psiToMpa(145.038)).toBeCloseTo(1.0, 3);
    });
  });

  describe('force conversions', () => {
    it('converts N to lbf', () => {
      expect(nToLbf(4.44822)).toBeCloseTo(1.0, 3);
    });

    it('converts lbf to N', () => {
      expect(lbfToN(1.0)).toBeCloseTo(4.44822, 3);
    });
  });

  describe('generic converters', () => {
    it('convertLength passes through for metric', () => {
      expect(convertLength(100, 'metric')).toBe(100);
    });

    it('convertLength converts for imperial', () => {
      expect(convertLength(25.4, 'imperial')).toBeCloseTo(1.0, 4);
    });

    it('convertWeight passes through for metric', () => {
      expect(convertWeight(80, 'metric')).toBe(80);
    });

    it('convertWeight converts for imperial', () => {
      expect(convertWeight(1, 'imperial')).toBeCloseTo(2.20462, 3);
    });
  });

  describe('formatValue', () => {
    it('formats length in metric', () => {
      expect(formatValue(95, 'length', 'metric')).toBe('95.0 mm');
    });

    it('formats length in imperial', () => {
      expect(formatValue(25.4, 'length', 'imperial')).toBe('1.0 in');
    });

    it('formats weight in metric', () => {
      expect(formatValue(80, 'weight', 'metric')).toBe('80.0 kg');
    });

    it('formats stress in metric', () => {
      expect(formatValue(10, 'stress', 'metric')).toBe('10.0 MPa');
    });
  });
});
