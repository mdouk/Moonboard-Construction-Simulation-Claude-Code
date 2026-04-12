import { z } from 'zod';
import type { SimulationInput } from './types';

const materialSchema = z.object({
  id: z.string(),
  nameKey: z.string(),
  elasticModulus: z.number().positive(),
  allowableBendingStress: z.number().positive(),
  allowableShearStress: z.number().positive(),
  density: z.number().positive(),
  type: z.enum(['wood', 'steel']),
  lagScrewShearStrength: z.number().min(0),
  boltBearingStrength: z.number().positive(),
});

const simulationInputSchema = z.object({
  beamCount: z.number().int().min(2).max(8),
  beamWidth: z.number().positive(),
  beamHeight: z.number().positive(),
  beamSpacing: z.number().positive(),
  ceilingHeight: z.number().positive(),
  wallTiltAngle: z.number().min(15).max(50),
  kickboardHeight: z.number().min(0),
  wallWidth: z.number().positive(),
  material: materialSchema,
  ceilingMountType: z.enum(['bolt', 'lag_screw', 'through_bolt']),
  ceilingMountCount: z.number().int().min(1).max(8),
  ceilingMountDiameter: z.number().min(4).max(24),
  kickboardMountType: z.enum(['bolt', 'lag_screw', 'angle_bracket']),
  climberWeight: z.number().min(30).max(200),
  dynamicMultiplier: z.number().min(1.0).max(4.0),
}).refine(
  (data) => data.kickboardHeight < data.ceilingHeight,
  { message: 'kickboardHeight must be less than ceilingHeight' },
).refine(
  (data) => (data.beamCount - 1) * data.beamSpacing <= data.wallWidth,
  { message: 'Total beam span exceeds wall width' },
);

export type ValidationResult =
  | { success: true; data: SimulationInput }
  | { success: false; errors: string[] };

export class ValidationError extends Error {
  constructor(public errors: string[]) {
    super(`Validation failed: ${errors.join(', ')}`);
  }
}

export function validateInput(input: SimulationInput): ValidationResult {
  const result = simulationInputSchema.safeParse(input);
  if (result.success) {
    return { success: true, data: result.data as SimulationInput };
  }
  return {
    success: false,
    errors: result.error.issues.map((e) => e.message),
  };
}
