import type { DerivedGeometry, LoadCase, MaterialProperties, BeamResult, StressPoint } from './types';

const STRESS_SAMPLE_COUNT = 20;

/**
 * Moment of inertia for rectangular cross-section.
 * I = b × h³ / 12
 */
export function calculateMomentOfInertia(b: number, h: number): number {
  return (b * Math.pow(h, 3)) / 12;
}

/**
 * Analyze a single beam under a given load case.
 *
 * Beam models:
 * - Fixed-Pinned: ceiling is fixed (moment-resisting), kickboard is pinned
 * - Pinned-Pinned: both ends pinned (no moment resistance)
 */
export function analyzeSingleBeam(
  geometry: DerivedGeometry,
  loadCase: LoadCase,
  material: MaterialProperties,
  beamIndex: number,
  dimensions?: { width: number; height: number },
): BeamResult {
  const b = dimensions?.width ?? 45;
  const h = dimensions?.height ?? 95;

  const { beamLength: L, supportCondition } = geometry;
  const { transverseForcePerBeam: P_t, loadType, pointLoadPosition } = loadCase;
  const I = calculateMomentOfInertia(b, h);
  const E = material.elasticModulus;

  let maxBendingStress: number;
  let maxShearStress: number;
  let maxDeflection: number;
  let reactionCeiling: number;
  let reactionKickboard: number;
  let stressProfile: StressPoint[];

  if (loadType === 'udl') {
    const w = P_t / L; // N/mm

    if (supportCondition === 'fixed-pinned') {
      reactionCeiling = (5 * w * L) / 8;
      reactionKickboard = (3 * w * L) / 8;
      const M_max_ceiling = (w * L * L) / 8;
      const M_max_span = (9 * w * L * L) / 128;
      const M_governing = Math.max(M_max_ceiling, M_max_span);
      maxBendingStress = (M_governing * (h / 2)) / I;
      maxShearStress = (3 * reactionCeiling) / (2 * b * h);
      maxDeflection = (w * Math.pow(L, 4)) / (185 * E * I);

      stressProfile = generateStressProfileFixedPinnedUDL(w, L, I, h, b);
    } else {
      reactionCeiling = (w * L) / 2;
      reactionKickboard = (w * L) / 2;
      const M_max = (w * L * L) / 8;
      maxBendingStress = (M_max * (h / 2)) / I;
      maxShearStress = (3 * reactionCeiling) / (2 * b * h);
      maxDeflection = (5 * w * Math.pow(L, 4)) / (384 * E * I);

      stressProfile = generateStressProfilePinnedPinnedUDL(w, L, I, h, b);
    }
  } else {
    const a = (pointLoadPosition ?? 0.5) * L;
    const bLen = L - a;

    if (supportCondition === 'fixed-pinned') {
      reactionCeiling = (P_t * bLen * bLen * (3 * L - bLen)) / (2 * L * L * L);
      reactionKickboard = (P_t * a * (3 * L * L - a * a)) / (2 * L * L * L);
      const M_at_fixed = (P_t * a * bLen * bLen) / (2 * L * L);
      maxBendingStress = (M_at_fixed * (h / 2)) / I;
      maxShearStress = (3 * Math.max(reactionCeiling, reactionKickboard)) / (2 * b * h);
      maxDeflection = (P_t * a * a * bLen * bLen) / (3 * E * I * L);

      stressProfile = generateStressProfileFixedPinnedPoint(P_t, a, L, I, h, b);
    } else {
      reactionCeiling = (P_t * bLen) / L;
      reactionKickboard = (P_t * a) / L;
      const M_max = (P_t * a * bLen) / L;
      maxBendingStress = (M_max * (h / 2)) / I;
      maxShearStress = (3 * Math.max(reactionCeiling, reactionKickboard)) / (2 * b * h);
      maxDeflection = (P_t * a * a * bLen * bLen) / (3 * E * I * L);

      stressProfile = generateStressProfilePinnedPinnedPoint(P_t, a, L, I, h, b);
    }
  }

  const safetyFactorBending = material.allowableBendingStress / maxBendingStress;
  const safetyFactorShear = material.allowableShearStress / maxShearStress;
  const deflectionLimit = L / 240;
  const safetyFactorDeflection = deflectionLimit / maxDeflection;

  return {
    beamIndex,
    loadCaseId: loadCase.id,
    maxBendingStress,
    maxShearStress,
    maxDeflection,
    safetyFactorBending,
    safetyFactorShear,
    safetyFactorDeflection,
    reactionCeiling,
    reactionKickboard,
    stressProfile,
  };
}

// --- Stress Profile Generators ---

function generateStressProfilePinnedPinnedUDL(
  w: number, L: number, I: number, h: number, b: number,
): StressPoint[] {
  const points: StressPoint[] = [];
  for (let i = 0; i < STRESS_SAMPLE_COUNT; i++) {
    const position = i / (STRESS_SAMPLE_COUNT - 1);
    const x = position * L;
    const M = (w * L * x) / 2 - (w * x * x) / 2;
    const bendingStress = Math.abs(M * (h / 2)) / I;
    const V = Math.abs(w * L / 2 - w * x);
    const shearStress = (3 * V) / (2 * b * h);
    points.push({ position, bendingStress, shearStress });
  }
  return points;
}

function generateStressProfileFixedPinnedUDL(
  w: number, L: number, I: number, h: number, b: number,
): StressPoint[] {
  const points: StressPoint[] = [];
  const M_A = -(w * L * L) / 8;
  for (let i = 0; i < STRESS_SAMPLE_COUNT; i++) {
    const position = i / (STRESS_SAMPLE_COUNT - 1);
    const x = position * L;
    const R_A = (5 * w * L) / 8;
    const M = M_A + R_A * x - (w * x * x) / 2;
    const bendingStress = Math.abs(M * (h / 2)) / I;
    const V = Math.abs(R_A - w * x);
    const shearStress = (3 * V) / (2 * b * h);
    points.push({ position, bendingStress, shearStress });
  }
  return points;
}

function generateStressProfilePinnedPinnedPoint(
  P: number, a: number, L: number, I: number, h: number, b: number,
): StressPoint[] {
  const points: StressPoint[] = [];
  const bLen = L - a;
  const R_A = (P * bLen) / L;
  for (let i = 0; i < STRESS_SAMPLE_COUNT; i++) {
    const position = i / (STRESS_SAMPLE_COUNT - 1);
    const x = position * L;
    let M: number;
    if (x <= a) {
      M = R_A * x;
    } else {
      M = R_A * x - P * (x - a);
    }
    const bendingStress = Math.abs(M * (h / 2)) / I;
    let V: number;
    if (x < a) {
      V = R_A;
    } else {
      V = R_A - P;
    }
    const shearStress = (3 * Math.abs(V)) / (2 * b * h);
    points.push({ position, bendingStress, shearStress });
  }
  return points;
}

function generateStressProfileFixedPinnedPoint(
  P: number, a: number, L: number, I: number, h: number, b: number,
): StressPoint[] {
  const points: StressPoint[] = [];
  const bLen = L - a;
  const R_A = (P * bLen * bLen * (3 * L - bLen)) / (2 * L * L * L);
  const M_A = -(P * a * bLen * bLen) / (2 * L * L);
  for (let i = 0; i < STRESS_SAMPLE_COUNT; i++) {
    const position = i / (STRESS_SAMPLE_COUNT - 1);
    const x = position * L;
    let M: number;
    if (x <= a) {
      M = M_A + R_A * x;
    } else {
      M = M_A + R_A * x - P * (x - a);
    }
    const bendingStress = Math.abs(M * (h / 2)) / I;
    let V: number;
    if (x < a) {
      V = R_A;
    } else {
      V = R_A - P;
    }
    const shearStress = (3 * Math.abs(V)) / (2 * b * h);
    points.push({ position, bendingStress, shearStress });
  }
  return points;
}
