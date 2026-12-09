/** Version recorded with the consents. Bump together with the legal texts in i18n (`legal.*`). */
export const LEGAL_VERSION = '0.1-draft';

export const legalDocs = ['terms', 'privacy'] as const;
export type LegalDoc = (typeof legalDocs)[number];
