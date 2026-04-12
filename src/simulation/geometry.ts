import type { SimulationInput, DerivedGeometry, SupportCondition, BeamPosition } from './types';

const DEG_TO_RAD = Math.PI / 180;

/**
 * Derive structural geometry from raw user inputs.
 * This is the SINGLE SOURCE OF TRUTH for geometry — both solver and 3D view consume this.
 */
export function deriveGeometry(input: SimulationInput): DerivedGeometry {
  const { ceilingHeight, kickboardHeight, wallTiltAngle, beamCount, beamSpacing, ceilingMountType } = input;

  const wallHeight = ceilingHeight - kickboardHeight;
  const thetaRad = wallTiltAngle * DEG_TO_RAD;
  const beamLength = wallHeight / Math.cos(thetaRad);

  const supportCondition: SupportCondition =
    ceilingMountType === 'through_bolt' ? 'fixed-pinned' : 'pinned-pinned';

  const totalSpan = (beamCount - 1) * beamSpacing;
  const startX = -totalSpan / 2;
  const beamPositions: BeamPosition[] = [];
  for (let i = 0; i < beamCount; i++) {
    beamPositions.push({
      index: i,
      xOffset: startX + i * beamSpacing,
    });
  }

  return {
    beamLength,
    wallHeight,
    supportCondition,
    transverseLoadFactor: Math.sin(thetaRad),
    axialLoadFactor: Math.cos(thetaRad),
    beamPositions,
  };
}
