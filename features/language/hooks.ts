import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { resolveLanguage } from '@/i18n';

import { setLanguage } from './api';

/**
 * Tells the server which language the user reads (spec 12, section 4): once after sign-in and once
 * per change. Errors are ignored; the next app start tries again.
 */
export function useSyncLanguage(userId: string | undefined) {
  const { i18n } = useTranslation();
  const language = resolveLanguage(i18n.language);
  const synced = useRef<string | null>(null);

  useEffect(() => {
    if (!userId) {
      // Signed out: the next sign-in (maybe another account) must send it again.
      synced.current = null;
      return;
    }
    const key = `${userId}:${language}`;
    if (synced.current === key) return;
    synced.current = key;
    setLanguage(language).catch(() => undefined);
  }, [userId, language]);
}
