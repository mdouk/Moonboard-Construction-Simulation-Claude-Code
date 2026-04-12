import { describe, it, expect } from 'vitest';
import { MATERIALS, getMaterialById, getDefaultMaterial } from '../materials';

describe('materials', () => {
  it('contains 6 materials', () => {
    expect(MATERIALS).toHaveLength(6);
  });

  it('all materials have positive values', () => {
    for (const mat of MATERIALS) {
      expect(mat.elasticModulus).toBeGreaterThan(0);
      expect(mat.allowableBendingStress).toBeGreaterThan(0);
      expect(mat.allowableShearStress).toBeGreaterThan(0);
      expect(mat.density).toBeGreaterThan(0);
      expect(mat.boltBearingStrength).toBeGreaterThan(0);
    }
  });

  it('wood materials have lagScrewShearStrength > 0', () => {
    const woods = MATERIALS.filter((m) => m.type === 'wood');
    expect(woods.length).toBe(4);
    for (const mat of woods) {
      expect(mat.lagScrewShearStrength).toBeGreaterThan(0);
    }
  });

  it('steel materials have lagScrewShearStrength = 0', () => {
    const steels = MATERIALS.filter((m) => m.type === 'steel');
    expect(steels.length).toBe(2);
    for (const mat of steels) {
      expect(mat.lagScrewShearStrength).toBe(0);
    }
  });

  it('getMaterialById returns correct material', () => {
    const mat = getMaterialById('softwood');
    expect(mat.elasticModulus).toBe(11000);
  });

  it('getMaterialById throws for unknown id', () => {
    expect(() => getMaterialById('unobtainium')).toThrow();
  });

  it('getDefaultMaterial returns softwood', () => {
    expect(getDefaultMaterial().id).toBe('softwood');
  });
});
