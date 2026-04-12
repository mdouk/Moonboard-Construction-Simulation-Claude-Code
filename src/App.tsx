import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Sidebar } from '@/ui/Sidebar';
import { ResultsPanel } from '@/ui/ResultsPanel';
import { Scene } from '@/3d/Scene';
import { useParametersStore } from '@/store/parameters';
import { initWorker, requestSimulation, subscribePhysicsChanges } from '@/store/simulation';

function App() {
  const { i18n } = useTranslation();
  const language = useParametersStore((s) => s.language);

  // Initialize worker on mount
  useEffect(() => {
    initWorker();
    // Run initial simulation
    requestSimulation();
    // Subscribe ONLY to physics-affecting field changes
    const unsubscribe = subscribePhysicsChanges();
    return unsubscribe;
  }, []);

  // Sync language from persisted store (does NOT trigger simulation)
  useEffect(() => {
    if (i18n.language !== language) {
      i18n.changeLanguage(language);
    }
  }, [language, i18n]);

  return (
    <div className="h-screen w-screen flex bg-gray-900 text-white overflow-hidden">
      <div className="w-[28%] min-w-[280px] max-w-[400px] border-r border-gray-700 flex-shrink-0">
        <Sidebar />
      </div>
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex-[2] min-h-0">
          <Scene />
        </div>
        <div className="flex-1 min-h-0 border-t border-gray-700">
          <ResultsPanel />
        </div>
      </div>
    </div>
  );
}

export default App;
