import type { MaterialProperties } from './types';

export const MATERIALS: MaterialProperties[] = [
  {
    id: 'softwood',
    nameKey: 'materials.softwood',
    elasticModulus: 11000,
    allowableBendingStress: 10,
    allowableShearStress: 1.5,
    density: 450,
    type: 'wood',
    lagScrewShearStrength: 3.5,
    boltBearingStrength: 12,
  },
  {
    id: 'hardwood',
    nameKey: 'materials.hardwood',
    elasticModulus: 12500,
    allowableBendingStress: 14,
    allowableShearStress: 2.5,
    density: 700,
    type: 'wood',
    lagScrewShearStrength: 5.5,
    boltBearingStrength: 18,
  },
  {
    id: 'lvl',
    nameKey: 'materials.lvl',
    elasticModulus: 14000,
    allowableBendingStress: 20,
    allowableShearStress: 3.0,
    density: 580,
    type: 'wood',
    lagScrewShearStrength: 4.5,
    boltBearingStrength: 16,
  },
  {
    id: 'plywood',
    nameKey: 'materials.plywood',
    elasticModulus: 10000,
    allowableBendingStress: 8,
    allowableShearStress: 2.0,
    density: 550,
    type: 'wood',
    lagScrewShearStrength: 3.0,
    boltBearingStrength: 10,
  },
  {
    id: 'steel_tube',
    nameKey: 'materials.steel_tube',
    elasticModulus: 200000,
    allowableBendingStress: 250,
    allowableShearStress: 145,
    density: 7850,
    type: 'steel',
    lagScrewShearStrength: 0,
    boltBearingStrength: 400,
  },
  {
    id: 'steel_angle',
    nameKey: 'materials.steel_angle',
    elasticModulus: 200000,
    allowableBendingStress: 250,
    allowableShearStress: 145,
    density: 7850,
    type: 'steel',
    lagScrewShearStrength: 0,
    boltBearingStrength: 400,
  },
];

export function getMaterialById(id: string): MaterialProperties {
  const material = MATERIALS.find((m) => m.id === id);
  if (!material) {
    throw new Error(`Unknown material: ${id}`);
  }
  return material;
}

export function getDefaultMaterial(): MaterialProperties {
  return getMaterialById('softwood');
}
