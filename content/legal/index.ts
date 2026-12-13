import type { LegalDoc } from '@/lib/legal';

import enPrivacy from './en/privacy';
import enTerms from './en/terms';
import plPrivacy from './pl/privacy';
import plTerms from './pl/terms';

export const legalContent: Record<'pl' | 'en', Record<LegalDoc, string>> = {
  pl: { terms: plTerms, privacy: plPrivacy },
  en: { terms: enTerms, privacy: enPrivacy },
};
