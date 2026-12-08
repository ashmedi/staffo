import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';
import pl from './locales/pl.json';

export const supportedLanguages = ['pl', 'en'] as const;
export type Language = (typeof supportedLanguages)[number];
export const fallbackLanguage: Language = 'pl';

/** Device language if it is Polish or English, otherwise Polish. */
export function resolveLanguage(languageCode: string | null | undefined): Language {
  return (supportedLanguages as readonly string[]).includes(languageCode ?? '')
    ? (languageCode as Language)
    : fallbackLanguage;
}

// eslint-disable-next-line import/no-named-as-default-member
void i18n.use(initReactI18next).init({
  resources: { pl: { translation: pl }, en: { translation: en } },
  lng: resolveLanguage(getLocales()[0]?.languageCode),
  fallbackLng: fallbackLanguage,
  interpolation: { escapeValue: false },
  returnNull: false,
  saveMissing: __DEV__,
  missingKeyHandler: (_lngs, _ns, key) => {
    if (__DEV__) console.warn(`[i18n] Missing translation key: ${key}`);
  },
});

export default i18n;
