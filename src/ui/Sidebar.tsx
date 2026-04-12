import { useTranslation } from 'react-i18next';
import { useParametersStore } from '@/store/parameters';
import { useSimulationStore } from '@/store/simulation';
import { MATERIALS } from '@/simulation/materials';
import { PresetSelector } from './PresetSelector';
import { LanguageToggle } from './LanguageToggle';
import { UnitToggle } from './UnitToggle';
import { convertLength, convertWeight, inputToMetricLength, inputToMetricWeight } from '@/utils/unit-conversion';
import type { CeilingMountType, KickboardMountType } from '@/simulation/types';

function LengthInput({
  label,
  paramKey,
  min,
  max,
  step,
}: {
  label: string;
  paramKey: 'beamWidth' | 'beamHeight' | 'beamSpacing' | 'ceilingHeight' | 'kickboardHeight' | 'wallWidth' | 'ceilingMountDiameter';
  min?: number;
  max?: number;
  step?: number;
}) {
  const value = useParametersStore((s) => s.input[paramKey]);
  const unitSystem = useParametersStore((s) => s.unitSystem);
  const setParameter = useParametersStore((s) => s.setParameter);

  const displayValue = convertLength(value as number, unitSystem);
  const unit = unitSystem === 'metric' ? 'mm' : 'in';

  return (
    <div className="mb-2">
      <label className="block text-xs text-gray-400 mb-0.5">
        {label} ({unit})
      </label>
      <input
        type="number"
        value={Math.round(displayValue * 100) / 100}
        min={min}
        max={max}
        step={step || 1}
        onChange={(e) => {
          const metricValue = inputToMetricLength(parseFloat(e.target.value) || 0, unitSystem);
          setParameter(paramKey, metricValue);
        }}
        className="w-full bg-gray-700 text-white rounded px-2 py-1 text-sm border border-gray-600 focus:border-blue-500 focus:outline-none"
      />
    </div>
  );
}

export function Sidebar() {
  const { t } = useTranslation();
  const input = useParametersStore((s) => s.input);
  const unitSystem = useParametersStore((s) => s.unitSystem);
  const setParameter = useParametersStore((s) => s.setParameter);
  const isRunning = useSimulationStore((s) => s.isRunning);

  return (
    <div className="h-full overflow-y-auto p-4 bg-gray-800">
      <h2 className="text-lg font-bold mb-4 text-white">{t('sidebar.title')}</h2>

      {isRunning && (
        <div className="mb-3 text-xs text-blue-400 animate-pulse">{t('sidebar.computing')}</div>
      )}

      <PresetSelector />

      {/* Beam Configuration */}
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-gray-300 mb-2">{t('sidebar.beamConfig')}</h3>
        <div className="mb-2">
          <label className="block text-xs text-gray-400 mb-0.5">{t('sidebar.beamCount')}</label>
          <input
            type="number"
            value={input.beamCount}
            min={2}
            max={8}
            onChange={(e) => setParameter('beamCount', parseInt(e.target.value) || 2)}
            className="w-full bg-gray-700 text-white rounded px-2 py-1 text-sm border border-gray-600 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <LengthInput label={t('sidebar.beamWidth')} paramKey="beamWidth" />
        <LengthInput label={t('sidebar.beamHeight')} paramKey="beamHeight" />
        <LengthInput label={t('sidebar.beamSpacing')} paramKey="beamSpacing" />
      </div>

      {/* Geometry */}
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-gray-300 mb-2">{t('sidebar.geometry')}</h3>
        <LengthInput label={t('sidebar.ceilingHeight')} paramKey="ceilingHeight" />
        <div className="mb-2">
          <label className="block text-xs text-gray-400 mb-0.5">{t('sidebar.tiltAngle')} ({'\u00B0'})</label>
          <input
            type="number"
            value={input.wallTiltAngle}
            min={15}
            max={50}
            step={1}
            onChange={(e) => setParameter('wallTiltAngle', parseFloat(e.target.value) || 25)}
            className="w-full bg-gray-700 text-white rounded px-2 py-1 text-sm border border-gray-600 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <LengthInput label={t('sidebar.kickboardHeight')} paramKey="kickboardHeight" />
        <LengthInput label={t('sidebar.wallWidth')} paramKey="wallWidth" />
      </div>

      {/* Material */}
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-gray-300 mb-2">{t('sidebar.material')}</h3>
        <select
          value={input.material.id}
          onChange={(e) => {
            const mat = MATERIALS.find((m) => m.id === e.target.value);
            if (mat) setParameter('material', mat);
          }}
          className="w-full bg-gray-700 text-white rounded px-3 py-2 text-sm border border-gray-600 focus:border-blue-500 focus:outline-none"
        >
          {MATERIALS.map((m) => (
            <option key={m.id} value={m.id}>
              {t(m.nameKey)}
            </option>
          ))}
        </select>
      </div>

      {/* Connection Configuration */}
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-gray-300 mb-2">{t('sidebar.connections')}</h3>
        <div className="mb-2">
          <label className="block text-xs text-gray-400 mb-0.5">{t('sidebar.ceilingMount')}</label>
          <select
            value={input.ceilingMountType}
            onChange={(e) => setParameter('ceilingMountType', e.target.value as CeilingMountType)}
            className="w-full bg-gray-700 text-white rounded px-3 py-2 text-sm border border-gray-600 focus:border-blue-500 focus:outline-none"
          >
            <option value="lag_screw">{t('mounts.lag_screw')}</option>
            <option value="bolt">{t('mounts.bolt')}</option>
            <option value="through_bolt">{t('mounts.through_bolt')}</option>
          </select>
        </div>
        <div className="mb-2">
          <label className="block text-xs text-gray-400 mb-0.5">{t('sidebar.mountCount')}</label>
          <input
            type="number"
            value={input.ceilingMountCount}
            min={1}
            max={8}
            onChange={(e) => setParameter('ceilingMountCount', parseInt(e.target.value) || 2)}
            className="w-full bg-gray-700 text-white rounded px-2 py-1 text-sm border border-gray-600 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <LengthInput label={t('sidebar.mountDiameter')} paramKey="ceilingMountDiameter" />
        <div className="mb-2">
          <label className="block text-xs text-gray-400 mb-0.5">{t('sidebar.kickboardMount')}</label>
          <select
            value={input.kickboardMountType}
            onChange={(e) => setParameter('kickboardMountType', e.target.value as KickboardMountType)}
            className="w-full bg-gray-700 text-white rounded px-3 py-2 text-sm border border-gray-600 focus:border-blue-500 focus:outline-none"
          >
            <option value="angle_bracket">{t('mounts.angle_bracket')}</option>
            <option value="bolt">{t('mounts.bolt')}</option>
            <option value="lag_screw">{t('mounts.lag_screw')}</option>
          </select>
        </div>
      </div>

      {/* Load Parameters */}
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-gray-300 mb-2">{t('sidebar.loadParams')}</h3>
        <div className="mb-2">
          <label className="block text-xs text-gray-400 mb-0.5">
            {t('sidebar.climberWeight')} ({unitSystem === 'metric' ? 'kg' : 'lbs'})
          </label>
          <input
            type="range"
            min={unitSystem === 'metric' ? 30 : 66}
            max={unitSystem === 'metric' ? 200 : 441}
            value={Math.round(convertWeight(input.climberWeight, unitSystem))}
            onChange={(e) => {
              const metricWeight = inputToMetricWeight(parseFloat(e.target.value), unitSystem);
              setParameter('climberWeight', metricWeight);
            }}
            className="w-full"
          />
          <div className="text-xs text-gray-400 text-center">
            {Math.round(convertWeight(input.climberWeight, unitSystem))} {unitSystem === 'metric' ? 'kg' : 'lbs'}
          </div>
        </div>
        <div className="mb-2">
          <label className="block text-xs text-gray-400 mb-0.5">
            {t('sidebar.dynamicMultiplier')}
          </label>
          <input
            type="range"
            min={1.0}
            max={4.0}
            step={0.1}
            value={input.dynamicMultiplier}
            onChange={(e) => setParameter('dynamicMultiplier', parseFloat(e.target.value))}
            className="w-full"
          />
          <div className="text-xs text-gray-400 text-center">
            {'\u00D7'}{input.dynamicMultiplier.toFixed(1)}
          </div>
        </div>
      </div>

      {/* Language & Unit Toggles */}
      <div className="border-t border-gray-700 pt-4 mt-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-gray-400">{t('sidebar.language')}</span>
          <LanguageToggle />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-400">{t('sidebar.units')}</span>
          <UnitToggle />
        </div>
      </div>
    </div>
  );
}
