import type { SimulationInput, DerivedGeometry, LoadCase } from './types';

const GRAVITY = 9.81; // m/s²

/**
 * Generate the two standard load cases for analysis.
 * Both include dynamic amplification as equivalent static load.
 */
export function generateLoadCases(
  geometry: DerivedGeometry,
  input: SimulationInput,
): LoadCase[] {
  const { climberWeight, dynamicMultiplier, beamCount } = input;
  const { transverseLoadFactor, axialLoadFactor, supportCondition } = geometry;

  // Total design force (weight × gravity × dynamic factor)
  const totalDesignForce = climberWeight * GRAVITY * dynamicMultiplier;

  // Total transverse component (causes bending)
  const totalTransverse = totalDesignForce * transverseLoadFactor;
  // Total axial component (compression along beam — negligible for buckling)
  const totalAxial = totalDesignForce * axialLoadFactor;

  // Case 1: Distributed across all beams as UDL
  const distributed: LoadCase = {
    id: 'distributed',
    descriptionKey: 'loadCases.distributed',
    transverseForcePerBeam: totalTransverse / beamCount,
    axialForcePerBeam: totalAxial / beamCount,
    loadType: 'udl',
  };

  // Case 2: Full load on single beam as point load at worst position
  // Worst position depends on support condition:
  // - Fixed-pinned: max M at fixed end occurs at a = L/3 from ceiling
  // - Pinned-pinned: max M at midspan occurs at a = L/2
  const worstPosition = supportCondition === 'fixed-pinned' ? 1 / 3 : 0.5;

  const singleBeamWorst: LoadCase = {
    id: 'single_beam_worst',
    descriptionKey: 'loadCases.singleBeamWorst',
    transverseForcePerBeam: totalTransverse, // Full load on one beam
    axialForcePerBeam: totalAxial,
    loadType: 'point',
    pointLoadPosition: worstPosition,
    targetBeamIndex: 0, // Analyze worst case on beam 0 (symmetric)
  };

  return [distributed, singleBeamWorst];
}
