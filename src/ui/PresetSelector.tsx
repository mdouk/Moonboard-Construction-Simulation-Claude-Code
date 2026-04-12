import { useTranslation } from 'react-i18next';
import { PRESETS } from '@/simulation/types';
import { useParametersStore } from '@/store/parameters';

export function PresetSelector() {
  const { t } = useTranslation();
  const activePreset = useParametersStore((s) => s.activePreset);
  const applyPreset = useParametersStore((s) => s.applyPreset);

  return (
    <div className="mb-4">
      <label className="block text-sm font-medium text-gray-300 mb-1">
        {t('sidebar.preset')}
      </label>
      <select
        value={activePreset}
        onChange={(e) => applyPreset(e.target.value)}
        className="w-full bg-gray-700 text-white rounded px-3 py-2 text-sm border border-gray-600 focus:border-blue-500 focus:outline-none"
      >
        {PRESETS.map((p) => (
          <option key={p.id} value={p.id}>
            {t(p.nameKey)}
          </option>
        ))}
        <option value="custom">{t('presets.custom')}</option>
      </select>
    </div>
  );
}
