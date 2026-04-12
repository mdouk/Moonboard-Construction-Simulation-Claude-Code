import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SimulationInput, UnitSystem, CeilingMountType, KickboardMountType } from '@/simulation/types';
import { PRESETS } from '@/simulation/types';
import { getDefaultMaterial } from '@/simulation/materials';

interface ParametersState {
  input: SimulationInput;
  activePreset: string;
  unitSystem: UnitSystem;
  language: string;

  setParameter: <K extends keyof SimulationInput>(key: K, value: SimulationInput[K]) => void;
  applyPreset: (presetId: string) => void;
  setUnitSystem: (system: UnitSystem) => void;
  setLanguage: (lang: string) => void;
}

const defaultMaterial = getDefaultMaterial();
const defaultPreset = PRESETS[0]; // Mini MoonBoard 40°

const defaultInput: SimulationInput = {
  beamCount: defaultPreset.beamCount,
  beamWidth: defaultPreset.beamWidth,
  beamHeight: defaultPreset.beamHeight,
  beamSpacing: defaultPreset.beamSpacing,
  ceilingHeight: defaultPreset.ceilingHeight,
  wallTiltAngle: defaultPreset.wallTiltAngle,
  kickboardHeight: defaultPreset.kickboardHeight,
  wallWidth: defaultPreset.wallWidth,
  wallHeight: defaultPreset.ceilingHeight - defaultPreset.kickboardHeight,
  material: defaultMaterial,
  ceilingMountType: 'lag_screw',
  ceilingMountCount: 2,
  ceilingMountDiameter: 10,
  kickboardMountType: 'angle_bracket',
  climberWeight: 80,
  dynamicMultiplier: 1.5,
};

export const useParametersStore = create<ParametersState>()(
  persist(
    (set) => ({
      input: defaultInput,
      activePreset: 'mini-40',
      unitSystem: 'metric',
      language: 'el',

      setParameter: (key, value) =>
        set((state) => ({
          input: {
            ...state.input,
            [key]: value,
            ...(key === 'ceilingHeight' || key === 'kickboardHeight'
              ? {
                  wallHeight:
                    (key === 'ceilingHeight' ? (value as number) : state.input.ceilingHeight) -
                    (key === 'kickboardHeight' ? (value as number) : state.input.kickboardHeight),
                }
              : {}),
          },
          activePreset: 'custom',
        })),

      applyPreset: (presetId) => {
        const preset = PRESETS.find((p) => p.id === presetId);
        if (!preset) return;
        set((state) => ({
          input: {
            ...state.input,
            beamCount: preset.beamCount,
            beamWidth: preset.beamWidth,
            beamHeight: preset.beamHeight,
            beamSpacing: preset.beamSpacing,
            ceilingHeight: preset.ceilingHeight,
            wallTiltAngle: preset.wallTiltAngle,
            kickboardHeight: preset.kickboardHeight,
            wallWidth: preset.wallWidth,
            wallHeight: preset.ceilingHeight - preset.kickboardHeight,
          },
          activePreset: presetId,
        }));
      },

      setUnitSystem: (system) => set({ unitSystem: system }),
      setLanguage: (lang) => set({ language: lang }),
    }),
    {
      name: 'moonboard-params',
      partialize: (state) => ({
        input: state.input,
        activePreset: state.activePreset,
        unitSystem: state.unitSystem,
        language: state.language,
      }),
    },
  ),
);
