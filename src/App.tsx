import { useTranslation } from 'react-i18next';

function App() {
  const { t } = useTranslation();
  return (
    <div className="h-screen bg-gray-900 text-white flex items-center justify-center">
      <h1 className="text-3xl font-bold">{t('app.title')}</h1>
    </div>
  );
}

export default App;
