// --- Material ---

export interface MaterialProperties {
  id: string;
  nameKey: string; // i18n key
  elasticModulus: number; // E in MPa
  allowableBendingStress: number; // σ_allow in MPa
  allowableShearStress: number; // τ_allow in MPa
  density: number; // kg/m³
  type: 'wood' | 'steel';
  lagScrewShearStrength: number; // τ_wood for pullout, MPa (0 for steel)
  boltBearingStrength: number; // MPa
}

// --- Simulation Input (raw independent params only) ---

export type CeilingMountType = 'bolt' | 'lag_screw' | 'through_bolt';
export type KickboardMountType = 'bolt' | 'lag_screw' | 'angle_bracket';

export interface SimulationInput {
  beamCount: number; // 2-8
  beamWidth: number; // mm
  beamHeight: number; // mm
  beamSpacing: number; // mm
  ceilingHeight: number; // mm (floor to ceiling)
  wallTiltAngle: number; // degrees from vertical (15-50)
  kickboardHeight: number; // mm
  wallWidth: number; // mm
  material: MaterialProperties;
  ceilingMountType: CeilingMountType;
  ceilingMountCount: number; // per beam
  ceilingMountDiameter: number; // mm
  kickboardMountType: KickboardMountType;
  climberWeight: number; // kg
  dynamicMultiplier: number; // 1.0-4.0
}

// --- Derived Geometry (computed, never stored) ---

export type SupportCondition = 'fixed-pinned' | 'pinned-pinned';

export interface BeamPosition {
  index: number;
  xOffset: number; // mm from center of wall
}

export interface DerivedGeometry {
  beamLength: number; // mm — distance between supports along beam axis
  wallHeight: number; // mm — vertical span (ceilingHeight - kickboardHeight)
  supportCondition: SupportCondition;
  transverseLoadFactor: number; // sin(θ)
  axialLoadFactor: number; // cos(θ)
  beamPositions: BeamPosition[];
}

// --- Load Cases ---

export type LoadCaseId = 'distributed' | 'single_beam_worst';

export interface LoadCase {
  id: LoadCaseId;
  descriptionKey: string; // i18n key
  transverseForcePerBeam: number; // N, perpendicular to beam
  axialForcePerBeam: number; // N, along beam (compression)
  loadType: 'udl' | 'point';
  // For UDL: intensity w = transverseForcePerBeam / beamLength
  // For point load: position along beam (0 = ceiling, 1 = kickboard)
  pointLoadPosition?: number; // 0-1, only for point loads
  targetBeamIndex?: number; // Which beam gets full load (for single_beam_worst)
}

// --- Beam Results ---

export interface StressPoint {
  position: number; // 0.0 (ceiling) to 1.0 (kickboard)
  bendingStress: number; // MPa
  shearStress: number; // MPa
}

export interface BeamResult {
  beamIndex: number;
  loadCaseId: LoadCaseId;
  maxBendingStress: number; // MPa
  maxShearStress: number; // MPa
  maxDeflection: number; // mm
  safetyFactorBending: number;
  safetyFactorShear: number;
  safetyFactorDeflection: number;
  reactionCeiling: number; // N — reaction force at ceiling support
  reactionKickboard: number; // N — reaction force at kickboard support
  stressProfile: StressPoint[];
}

// --- Connection Results (Advisory) ---

export interface ConnectionResult {
  location: 'ceiling' | 'kickboard';
  mountType: string;
  demandForce: number; // N — from beam reaction
  actualShearPerBolt: number; // N
  allowableShearPerBolt: number; // N
  safetyFactorShear: number;
  actualPullout: number; // N (0 for angle_bracket)
  allowablePullout: number; // N
  safetyFactorPullout: number;
  actualBearing: number; // MPa
  allowableBearing: number; // MPa
  safetyFactorBearing: number;
  overallSafetyFactor: number;
}

export interface ConnectionAdvisory {
  ceiling: ConnectionResult;
  kickboard: ConnectionResult;
  assumptions: string[]; // i18n keys for stated assumptions
}

// --- Failure Modes ---

export type FailureModeType =
  | 'beam_bending'
  | 'beam_shear'
  | 'excessive_deflection'
  | 'bolt_pullout'
  | 'bolt_shear'
  | 'bearing_failure';

export interface FailureMode {
  type: FailureModeType;
  descriptionKey: string; // i18n key
  safetyFactor: number;
  severity: 'safe' | 'marginal' | 'critical';
  beamIndex?: number;
  location?: 'ceiling' | 'kickboard';
  loadCaseId?: LoadCaseId;
}

// --- Recommendations ---

export interface Recommendation {
  messageKey: string; // i18n key
  params: Record<string, string | number>;
  impactPercent: number;
  priority: number; // 1 = highest
}

// --- Stress Map (for 3D overlay) ---

export interface StressMap {
  beams: {
    beamIndex: number;
    normalizedStresses: number[]; // 0.0-1.0 along beam, value 0.0 (safe) to 1.0 (at limit)
  }[];
  ceilingConnections: number[]; // Per beam, 0.0-1.0
  kickboardConnections: number[]; // Per beam, 0.0-1.0
}

// --- Overall Result ---

export type SafetyStatus = 'safe' | 'marginal' | 'unsafe';

export interface SimulationResult {
  overallSafetyFactor: number; // Min beam SF from governing case
  safetyScore: number; // 0-100 (beam-driven only)
  status: SafetyStatus;
  governingLoadCase: LoadCaseId;
  beamResults: BeamResult[]; // From governing case
  allCaseResults: Record<LoadCaseId, BeamResult[]>; // Both cases for reference
  connectionAdvisory: ConnectionAdvisory;
  failureModes: FailureMode[];
  recommendations: Recommendation[];
  stressDistribution: StressMap;
  geometry: DerivedGeometry; // For 3D view consumption
}

// --- Worker Protocol ---

export interface WorkerRequest {
  type: 'simulate';
  requestId: number;
  input: SimulationInput;
}

export interface WorkerSuccessResponse {
  type: 'result';
  requestId: number;
  result: SimulationResult;
}

export interface WorkerErrorResponse {
  type: 'error';
  requestId: number;
  message: string;
}

export type WorkerResponse = WorkerSuccessResponse | WorkerErrorResponse;

// --- Presets ---

export interface MoonBoardPreset {
  id: string;
  nameKey: string;
  beamCount: number;
  beamWidth: number;
  beamHeight: number;
  beamSpacing: number;
  ceilingHeight: number;
  wallTiltAngle: number;
  kickboardHeight: number;
  wallWidth: number;
}

export const PRESETS: MoonBoardPreset[] = [
  {
    id: 'mini-40',
    nameKey: 'presets.mini40',
    beamCount: 4,
    beamWidth: 45,
    beamHeight: 95,
    beamSpacing: 813,
    ceilingHeight: 2020,
    wallTiltAngle: 40,
    kickboardHeight: 150,
    wallWidth: 2440,
  },
  {
    id: 'standard-40',
    nameKey: 'presets.standard40',
    beamCount: 4,
    beamWidth: 45,
    beamHeight: 95,
    beamSpacing: 813,
    ceilingHeight: 3150,
    wallTiltAngle: 40,
    kickboardHeight: 370,
    wallWidth: 2440,
  },
  {
    id: 'standard-25',
    nameKey: 'presets.standard25',
    beamCount: 4,
    beamWidth: 45,
    beamHeight: 95,
    beamSpacing: 813,
    ceilingHeight: 3700,
    wallTiltAngle: 25,
    kickboardHeight: 370,
    wallWidth: 2440,
  },
];

// --- Unit System ---

export type UnitSystem = 'metric' | 'imperial';
