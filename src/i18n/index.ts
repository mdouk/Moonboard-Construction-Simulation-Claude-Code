import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import el from './el.json';
import de from './de.json';

i18n.use(initReactI18next).init({
  resources: {
    el: { translation: el },
    en: { translation: en },
    de: { translation: de },
  },
  lng: 'el', // Greek default
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false, // React already escapes
  },
});

export default i18n;
