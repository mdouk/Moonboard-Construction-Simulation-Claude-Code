import { useTranslation } from 'react-i18next';
import { useParametersStore } from '@/store/parameters';

export function UnitToggle() {
  const { t } = useTranslation();
  const unitSystem = useParametersStore((s) => s.unitSystem);
  const setUnitSystem = useParametersStore((s) => s.setUnitSystem);

  return (
    <div className="flex gap-1">
      <button
        onClick={() => setUnitSystem('metric')}
        className={`px-3 py-1 text-xs rounded ${
          unitSystem === 'metric'
            ? 'bg-blue-600 text-white'
            : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
        }`}
      >
        {t('units.metric')}
      </button>
      <button
        onClick={() => setUnitSystem('imperial')}
        className={`px-3 py-1 text-xs rounded ${
          unitSystem === 'imperial'
            ? 'bg-blue-600 text-white'
            : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
        }`}
      >
        {t('units.imperial')}
      </button>
    </div>
  );
}
