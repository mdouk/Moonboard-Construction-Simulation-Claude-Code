import { useTranslation } from 'react-i18next';
import { useSimulationStore } from '@/store/simulation';

function safetyColor(score: number): string {
  if (score >= 70) return 'bg-green-500';
  if (score >= 50) return 'bg-yellow-500';
  if (score >= 25) return 'bg-orange-500';
  return 'bg-red-500';
}

function sfColor(sf: number): string {
  if (sf >= 2.0) return 'text-green-400';
  if (sf >= 1.5) return 'text-yellow-400';
  return 'text-red-400';
}

export function ResultsPanel() {
  const { t } = useTranslation();
  const result = useSimulationStore((s) => s.result);
  const error = useSimulationStore((s) => s.error);
  const isRunning = useSimulationStore((s) => s.isRunning);

  if (error) {
    return (
      <div className="h-full p-4 bg-gray-800 overflow-y-auto">
        <div className="text-red-400 text-sm">{t('results.error')}: {error}</div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="h-full p-4 bg-gray-800 flex items-center justify-center">
        <p className="text-gray-500 text-sm">{isRunning ? t('results.computing') : t('results.noResults')}</p>
      </div>
    );
  }

  return (
    <div className="h-full p-4 bg-gray-800 overflow-y-auto">
      <div className="flex items-center gap-4 mb-4">
        {/* Main Safety Score */}
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-gray-300 mb-1">{t('results.beamSafety')}</h3>
          <div className="flex items-center gap-3">
            <div className="flex-1 h-6 bg-gray-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${safetyColor(result.safetyScore)}`}
                style={{ width: `${result.safetyScore}%` }}
              />
            </div>
            <span className={`text-2xl font-bold ${sfColor(result.overallSafetyFactor)}`}>
              {result.safetyScore}
            </span>
          </div>
        </div>

        {/* Status Badge */}
        <div className={`px-3 py-1 rounded text-sm font-medium ${
          result.status === 'safe' ? 'bg-green-900 text-green-300' :
          result.status === 'marginal' ? 'bg-yellow-900 text-yellow-300' :
          'bg-red-900 text-red-300'
        }`}>
          {t(`results.status.${result.status}`)}
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-3 gap-3 mb-4 text-sm">
        <div className="bg-gray-700 rounded p-2">
          <div className="text-xs text-gray-400">{t('results.safetyFactor')}</div>
          <div className={`text-lg font-bold ${sfColor(result.overallSafetyFactor)}`}>
            {result.overallSafetyFactor.toFixed(2)}
          </div>
        </div>
        <div className="bg-gray-700 rounded p-2">
          <div className="text-xs text-gray-400">{t('results.governingCase')}</div>
          <div className="text-lg font-bold text-white">
            {t(`loadCases.${result.governingLoadCase}`)}
          </div>
        </div>
        <div className="bg-gray-700 rounded p-2">
          <div className="text-xs text-gray-400">{t('results.maxDeflection')}</div>
          <div className="text-lg font-bold text-white">
            {result.beamResults[0]?.maxDeflection.toFixed(1)} mm
          </div>
        </div>
      </div>

      {/* Failure Modes */}
      {result.failureModes.length > 0 && (
        <div className="mb-4">
          <h4 className="text-xs font-semibold text-gray-400 mb-1">{t('results.failureModes')}</h4>
          {result.failureModes.slice(0, 3).map((mode, i) => (
            <div key={i} className="flex justify-between items-center text-xs py-1 border-b border-gray-700">
              <span className="text-gray-300">{t(mode.descriptionKey)}</span>
              <span className={sfColor(mode.safetyFactor)}>SF {mode.safetyFactor.toFixed(2)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Recommendations */}
      {result.recommendations.length > 0 && (
        <div className="mb-4">
          <h4 className="text-xs font-semibold text-gray-400 mb-1">{t('results.recommendations')}</h4>
          {result.recommendations.map((rec, i) => (
            <div key={i} className="text-xs text-gray-300 py-1 border-b border-gray-700">
              {t(rec.messageKey, rec.params)}
            </div>
          ))}
        </div>
      )}

      {/* Connection Advisory — SEPARATE SECTION */}
      <div className="border-t border-gray-600 pt-3 mt-3">
        <h4 className="text-xs font-semibold text-yellow-400 mb-1">
          {t('results.connectionAdvisory')}
        </h4>
        <div className="grid grid-cols-2 gap-2 text-xs mb-2">
          <div className="bg-gray-700 rounded p-2">
            <div className="text-gray-400">{t('results.ceiling')}</div>
            <div className={sfColor(result.connectionAdvisory.ceiling.overallSafetyFactor)}>
              SF {result.connectionAdvisory.ceiling.overallSafetyFactor.toFixed(2)}
            </div>
          </div>
          <div className="bg-gray-700 rounded p-2">
            <div className="text-gray-400">{t('results.kickboard')}</div>
            <div className={sfColor(result.connectionAdvisory.kickboard.overallSafetyFactor)}>
              SF {result.connectionAdvisory.kickboard.overallSafetyFactor.toFixed(2)}
            </div>
          </div>
        </div>
        <div className="text-xs text-gray-500 italic">
          {t('results.advisoryDisclaimer')}
        </div>
      </div>
    </div>
  );
}
