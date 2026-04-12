// Stub — full implementation in Task 5
import type { MaterialProperties } from './types';

const SOFTWOOD_PINE: MaterialProperties = {
  id: 'softwood-pine',
  nameKey: 'materials.softwoodPine',
  elasticModulus: 11000,
  allowableBendingStress: 10,
  allowableShearStress: 1.2,
  density: 500,
  type: 'wood',
  lagScrewShearStrength: 4.5,
  boltBearingStrength: 12,
};

export function getDefaultMaterial(): MaterialProperties {
  return SOFTWOOD_PINE;
}
