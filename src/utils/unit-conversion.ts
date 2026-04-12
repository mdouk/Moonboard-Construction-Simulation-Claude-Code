import type { UnitSystem } from '@/simulation/types';

// --- Primitive converters ---

const MM_PER_INCH = 25.4;
const KG_PER_LB = 0.453592;
const MPA_PER_PSI = 0.00689476;
const N_PER_LBF = 4.44822;

export const mmToInches = (mm: number): number => mm / MM_PER_INCH;
export const inchesToMm = (inches: number): number => inches * MM_PER_INCH;

export const kgToLbs = (kg: number): number => kg / KG_PER_LB;
export const lbsToKg = (lbs: number): number => lbs * KG_PER_LB;

export const mpaToPs = (mpa: number): number => mpa / MPA_PER_PSI;
export const psiToMpa = (psi: number): number => psi * MPA_PER_PSI;

export const nToLbf = (n: number): number => n / N_PER_LBF;
export const lbfToN = (lbf: number): number => lbf * N_PER_LBF;

// --- Generic converters (metric value in, display value out) ---

export const convertLength = (mm: number, system: UnitSystem): number =>
  system === 'metric' ? mm : mmToInches(mm);

export const convertWeight = (kg: number, system: UnitSystem): number =>
  system === 'metric' ? kg : kgToLbs(kg);

export const convertStress = (mpa: number, system: UnitSystem): number =>
  system === 'metric' ? mpa : mpaToPs(mpa);

export const convertForce = (n: number, system: UnitSystem): number =>
  system === 'metric' ? n : nToLbf(n);

// --- Reverse converters (display value in, metric value out) ---

export const inputToMetricLength = (value: number, system: UnitSystem): number =>
  system === 'metric' ? value : inchesToMm(value);

export const inputToMetricWeight = (value: number, system: UnitSystem): number =>
  system === 'metric' ? value : lbsToKg(value);

// --- Formatting ---

type ValueType = 'length' | 'weight' | 'stress' | 'force' | 'angle';

const UNITS: Record<ValueType, Record<UnitSystem, string>> = {
  length: { metric: 'mm', imperial: 'in' },
  weight: { metric: 'kg', imperial: 'lbs' },
  stress: { metric: 'MPa', imperial: 'psi' },
  force: { metric: 'N', imperial: 'lbf' },
  angle: { metric: '°', imperial: '°' },
};

const CONVERTERS: Record<ValueType, (v: number, s: UnitSystem) => number> = {
  length: convertLength,
  weight: convertWeight,
  stress: convertStress,
  force: convertForce,
  angle: (v) => v, // Degrees are universal
};

export const formatValue = (
  metricValue: number,
  type: ValueType,
  system: UnitSystem,
  decimals: number = 1,
): string => {
  const converted = CONVERTERS[type](metricValue, system);
  return `${converted.toFixed(decimals)} ${UNITS[type][system]}`;
};
