import { isNetworkError } from '@/features/auth/errors';

import type { CompanyFormValues } from './schemas';

export type EmployerErrorKey =
  | 'employer.errors.invalidName'
  | 'employer.errors.invalidTaxId'
  | 'employer.errors.invalidLocation'
  | 'employer.errors.invalidPhone'
  | 'employer.errors.companyLocked'
  | 'employer.errors.generic'
  | 'common.errors.network'
  | 'common.errors.unknown';

export type EmployerErrorInfo = {
  key: EmployerErrorKey;
  /** The user must be signed out (expired session). */
  signOut?: boolean;
  /** The company already exists: refetch it and let the route guard navigate. */
  refetchCompany?: boolean;
  /** Form field and wizard step that contain the problem. */
  field?: keyof CompanyFormValues;
  step?: 1 | 2 | 3;
};

type ErrorLike = { code?: unknown; status?: unknown; message?: unknown };

const GENERIC_CODES = ['not_an_employer', 'no_company', 'invalid_city', 'invalid_location_id'];

/** Spec 04, section 5. The exception message is exactly one of the backend codes. */
export function mapEmployerError(error: unknown): EmployerErrorInfo {
  const e: ErrorLike = typeof error === 'object' && error !== null ? (error as ErrorLike) : {};
  const message = typeof e.message === 'string' ? e.message : '';

  switch (message) {
    case 'invalid_name':
      return { key: 'employer.errors.invalidName', field: 'name', step: 1 };
    case 'invalid_tax_id':
      return { key: 'employer.errors.invalidTaxId', field: 'taxId', step: 1 };
    case 'invalid_location':
      return { key: 'employer.errors.invalidLocation', field: 'locationName', step: 2 };
    case 'invalid_address':
      return { key: 'employer.errors.invalidLocation', field: 'address', step: 2 };
    case 'invalid_phone':
      return { key: 'employer.errors.invalidPhone', field: 'phone', step: 3 };
    case 'company_locked':
      return { key: 'employer.errors.companyLocked' };
    case 'company_exists':
      return { key: 'employer.errors.generic', refetchCompany: true };
    case 'not_authenticated':
      return { key: 'common.errors.unknown', signOut: true };
  }
  if (e.status === 401 || e.code === 'PGRST301' || e.code === 'PGRST303') {
    return { key: 'common.errors.unknown', signOut: true };
  }
  if (GENERIC_CODES.includes(message)) {
    // The code (not user data) helps debugging.
    if (__DEV__) console.warn('[employer] Unexpected server code', message);
    return { key: 'employer.errors.generic' };
  }
  if (isNetworkError(e)) return { key: 'common.errors.network' };
  return { key: 'common.errors.unknown' };
}
