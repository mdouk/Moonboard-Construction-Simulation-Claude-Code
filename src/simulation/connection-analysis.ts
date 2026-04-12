import type { SimulationInput, ConnectionResult } from './types';

// --- Hardcoded assumptions (clearly exposed for UI) ---

const BOLT_SHEAR_STRENGTH = 160; // MPa, grade 4.6 bolt (conservative)
const DEFAULT_LAG_EMBED_DEPTH = 80; // mm
const THROUGH_BOLT_PULLOUT_FACTOR = 3.0; // Through-bolts have much higher pullout
const ANGLE_BRACKET_CAPACITY = 15000; // N, generic steel angle bracket
const KICKBOARD_BOLT_DIAMETER = 8; // mm
const KICKBOARD_BOLTS_PER_BEAM = 2;

/** i18n keys for each assumption — displayed in UI advisory panel */
export const CONNECTION_ASSUMPTIONS: string[] = [
  'connectionAssumptions.boltGrade',
  'connectionAssumptions.embedDepth',
  'connectionAssumptions.substrate',
  'connectionAssumptions.edgeDistance',
  'connectionAssumptions.bracketCapacity',
  'connectionAssumptions.kickboardBolts',
];

function boltShearCapacity(diameterMm: number): number {
  const area = Math.PI * Math.pow(diameterMm / 2, 2);
  return area * BOLT_SHEAR_STRENGTH;
}

function lagScrewPullout(diameterMm: number, embedDepth: number, woodShearStrength: number): number {
  return Math.PI * diameterMm * embedDepth * woodShearStrength;
}

function bearingCapacity(diameterMm: number, memberThickness: number, bearingStrength: number): number {
  return bearingStrength * diameterMm * memberThickness;
}

/**
 * Check ceiling connection adequacy using beam reaction as demand.
 * This is ADVISORY — assumptions stated, not authoritative.
 */
export function checkCeilingConnection(
  input: SimulationInput,
  ceilingReaction: number,
): ConnectionResult {
  const { ceilingMountType, ceilingMountCount, ceilingMountDiameter, material, beamWidth } = input;
  const nBolts = ceilingMountCount;

  const actualShearPerBolt = ceilingReaction / nBolts;
  const allowableShearPerBolt = boltShearCapacity(ceilingMountDiameter);
  const safetyFactorShear = allowableShearPerBolt / actualShearPerBolt;

  const actualPullout = ceilingReaction / nBolts;
  let allowablePullout: number;

  if (ceilingMountType === 'through_bolt') {
    allowablePullout = bearingCapacity(ceilingMountDiameter, beamWidth, material.boltBearingStrength) * THROUGH_BOLT_PULLOUT_FACTOR;
  } else if (ceilingMountType === 'lag_screw') {
    allowablePullout = lagScrewPullout(ceilingMountDiameter, DEFAULT_LAG_EMBED_DEPTH, material.lagScrewShearStrength);
  } else {
    allowablePullout = lagScrewPullout(ceilingMountDiameter, DEFAULT_LAG_EMBED_DEPTH * 0.7, material.lagScrewShearStrength);
  }

  const safetyFactorPullout = allowablePullout / actualPullout;

  const actualBearing = ceilingReaction / (nBolts * ceilingMountDiameter * beamWidth);
  // Through-bolts bear on both faces, effectively doubling bearing area
  const bearingStrengthFactor = ceilingMountType === 'through_bolt' ? 2.0 : 1.0;
  const allowableBearing = material.boltBearingStrength * bearingStrengthFactor;
  const safetyFactorBearing = allowableBearing / actualBearing;

  const overallSafetyFactor = Math.min(safetyFactorShear, safetyFactorPullout, safetyFactorBearing);

  return {
    location: 'ceiling',
    mountType: ceilingMountType,
    demandForce: ceilingReaction,
    actualShearPerBolt,
    allowableShearPerBolt,
    safetyFactorShear,
    actualPullout,
    allowablePullout,
    safetyFactorPullout,
    actualBearing,
    allowableBearing,
    safetyFactorBearing,
    overallSafetyFactor,
  };
}

/**
 * Check kickboard connection adequacy using beam reaction as demand.
 */
export function checkKickboardConnection(
  input: SimulationInput,
  kickboardReaction: number,
): ConnectionResult {
  const { kickboardMountType, material, beamWidth } = input;
  const nBolts = KICKBOARD_BOLTS_PER_BEAM;
  const boltDiam = KICKBOARD_BOLT_DIAMETER;

  const actualShearPerBolt = kickboardReaction / nBolts;

  let allowableShearPerBolt: number;
  if (kickboardMountType === 'angle_bracket') {
    allowableShearPerBolt = ANGLE_BRACKET_CAPACITY / nBolts;
  } else {
    allowableShearPerBolt = boltShearCapacity(boltDiam);
  }

  const safetyFactorShear = allowableShearPerBolt / actualShearPerBolt;

  let actualPullout = 0;
  let allowablePullout = ANGLE_BRACKET_CAPACITY;
  let safetyFactorPullout = 10;

  if (kickboardMountType !== 'angle_bracket') {
    actualPullout = kickboardReaction * 0.3 / nBolts;
    if (kickboardMountType === 'lag_screw') {
      allowablePullout = lagScrewPullout(boltDiam, 60, material.lagScrewShearStrength);
    } else {
      allowablePullout = lagScrewPullout(boltDiam, 42, material.lagScrewShearStrength);
    }
    safetyFactorPullout = actualPullout > 0 ? allowablePullout / actualPullout : 10;
  }

  const actualBearing = kickboardReaction / (nBolts * boltDiam * beamWidth);
  const allowableBearing = material.boltBearingStrength;
  const safetyFactorBearing = allowableBearing / actualBearing;

  const overallSafetyFactor = Math.min(safetyFactorShear, safetyFactorPullout, safetyFactorBearing);

  return {
    location: 'kickboard',
    mountType: kickboardMountType,
    demandForce: kickboardReaction,
    actualShearPerBolt,
    allowableShearPerBolt,
    safetyFactorShear,
    actualPullout,
    allowablePullout,
    safetyFactorPullout,
    actualBearing,
    allowableBearing,
    safetyFactorBearing,
    overallSafetyFactor,
  };
}
