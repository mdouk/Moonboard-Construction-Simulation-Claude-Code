import { useTranslation } from 'react-i18next';
import { useParametersStore } from '@/store/parameters';

const LANGUAGES = [
  { code: 'el', label: 'EL' },
  { code: 'en', label: 'EN' },
  { code: 'de', label: 'DE' },
];

export function LanguageToggle() {
  const { i18n } = useTranslation();
  const language = useParametersStore((s) => s.language);
  const setLanguage = useParametersStore((s) => s.setLanguage);

  const handleChange = (lang: string) => {
    setLanguage(lang);
    i18n.changeLanguage(lang);
  };

  return (
    <div className="flex gap-1">
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          onClick={() => handleChange(l.code)}
          className={`px-3 py-1 text-xs rounded ${
            language === l.code
              ? 'bg-blue-600 text-white'
              : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
          }`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
