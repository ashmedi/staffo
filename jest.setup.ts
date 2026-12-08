import i18n from '@/i18n';

// Tests never talk to Supabase: API modules are mocked per test. This stub only
// keeps lib/env.ts (which requires real env variables) out of the test run.
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

// Deterministic language for assertions (Polish is the reference text).
void i18n.changeLanguage('pl');
