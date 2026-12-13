/** Stored with every consent. Bump it when the texts in `content/legal` change: users must accept again. */
export const LEGAL_VERSION = '0.1-draft';

export const legalDocs = ['terms', 'privacy'] as const;
export type LegalDoc = (typeof legalDocs)[number];
