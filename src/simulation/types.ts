// --- Material ---

export interface MaterialProperties {
  id: string;
  nameKey: string; // i18n key
  elasticModulus: number; // E in MPa
  allowableBendingStress: number; // σ_allow in MPa
  allowableShearStress: number; // τ_allow in MPa
  density: number; // kg/m³
  type: 'wood' | 'steel';
  // Connection-specific properties
  lagScrewShearStrength: number; // τ_wood for pullout, MPa (0 for steel)
  boltBearingStrength: number; // MPa
}

// --- Simulation Input ---

export type CeilingMountType = 'bolt' | 'lag_screw' | 'through_bolt';
export type KickboardMountType = 'bolt' | 'lag_screw' | 'angle_bracket';

export interface SimulationInput {
  beamCount: number;
  beamWidth: number; // mm
  beamHeight: number; // mm
  beamSpacing: number; // mm
  ceilingHeight: number; // mm
  wallTiltAngle: number; // degrees
  kickboardHeight: number; // mm
  wallWidth: number; // mm
  wallHeight: number; // mm (derived: ceilingHeight - kickboardHeight)
  material: MaterialProperties;
  ceilingMountType: CeilingMountType;
  ceilingMountCount: number; // per beam
  ceilingMountDiameter: number; // mm
  kickboardMountType: KickboardMountType;
  climberWeight: number; // kg
  dynamicMultiplier: number; // 1.0-3.0
}

// --- Beam Results ---

export interface StressPoint {
  position: number; // 0.0 (ceiling) to 1.0 (tip)
  bendingStress: number; // MPa
  shearStress: number; // MPa
}

export interface BeamResult {
  beamIndex: number;
  maxBendingStress: number; // MPa
  maxShearStress: number; // MPa
  maxDeflection: number; // mm
  safetyFactorBending: number;
  safetyFactorShear: number;
  safetyFactorDeflection: number;
  stressProfile: StressPoint[]; // For 3D gradient overlay
}

// --- Connection Results ---

export interface ConnectionResult {
  location: 'ceiling' | 'kickboard';
  mountType: string;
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

// --- Failure Modes ---

export type FailureModeType =
  | 'beam_bending'
  | 'beam_shear'
  | 'excessive_deflection'
  | 'bolt_pullout'
  | 'bolt_shear'
  | 'bearing_failure'
  | 'kickboard_buckling';

export interface FailureMode {
  type: FailureModeType;
  descriptionKey: string; // i18n key
  safetyFactor: number;
  severity: 'safe' | 'marginal' | 'critical';
  beamIndex?: number;
  location?: 'ceiling' | 'kickboard';
}

// --- Recommendations ---

export interface Recommendation {
  messageKey: string; // i18n key
  params: Record<string, string | number>; // For interpolation
  impactPercent: number; // Estimated improvement
  priority: number; // 1 = highest
}

// --- Stress Map (for 3D overlay) ---

export interface StressMap {
  beams: {
    beamIndex: number;
    normalizedStresses: number[]; // 0.0-1.0 along beam length, values 0.0 (safe) to 1.0 (at limit)
  }[];
  ceilingConnections: number[]; // One per beam, 0.0-1.0
  kickboardConnections: number[]; // One per beam, 0.0-1.0
}

// --- Overall Result ---

export type SafetyStatus = 'safe' | 'marginal' | 'unsafe';

export interface SimulationResult {
  overallSafetyFactor: number;
  safetyScore: number; // 0-100
  status: SafetyStatus;
  beamResults: BeamResult[];
  connectionResults: {
    ceiling: ConnectionResult;
    kickboard: ConnectionResult;
  };
  failureModes: FailureMode[];
  recommendations: Recommendation[];
  stressDistribution: StressMap;
}

// --- Worker Protocol ---

export interface WorkerRequest {
  type: 'simulate';
  input: SimulationInput;
}

export interface WorkerSuccessResponse {
  type: 'result';
  result: SimulationResult;
}

export interface WorkerErrorResponse {
  type: 'error';
  message: string;
}

export type WorkerResponse = WorkerSuccessResponse | WorkerErrorResponse;

// --- Presets ---

export interface MoonBoardPreset {
  id: string;
  nameKey: string; // i18n key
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
