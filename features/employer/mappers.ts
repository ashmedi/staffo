import { normalizePhone } from '@/lib/phone';

import type { CompanyFormValues, CompanyResponse } from './schemas';

/**
 * NIP digits only, or null unless exactly 10 digits. Tolerates the ways a NIP is usually typed
 * or pasted: spaces (also non-breaking), any kind of dash, dots, and a leading "PL" (EU VAT format).
 */
export function normalizeTaxId(input: string): string | null {
  const compact = input.replace(/[^0-9A-Za-z]/g, '').replace(/^PL/i, '');
  return /^\d{10}$/.test(compact) ? compact : null;
}

const NIP_WEIGHTS = [6, 5, 7, 2, 3, 4, 5, 6, 7];

/** Same checksum as the backend (`private.is_valid_nip`). */
export function isValidTaxId(input: string): boolean {
  const digits = normalizeTaxId(input);
  if (!digits) return false;
  const sum = NIP_WEIGHTS.reduce((acc, weight, i) => acc + weight * Number(digits[i]), 0);
  const check = sum % 11;
  return check !== 10 && check === Number(digits[9]);
}

type CompanyParams = {
  p_name: string;
  p_tax_id: string;
  p_location_name: string;
  p_address: string;
  p_city_id: number;
  p_phone: string;
};

/** Form values (already validated) to the parameters of `register_company`. */
export function formToRegisterParams(values: CompanyFormValues): CompanyParams {
  const taxId = normalizeTaxId(values.taxId);
  const phone = normalizePhone(values.phone);
  if (taxId === null || phone === null || values.cityId === null) {
    throw new Error('formToRegisterParams called with an invalid form');
  }
  return {
    p_name: values.name.trim(),
    p_tax_id: taxId,
    p_location_name: values.locationName.trim(),
    p_address: values.address.trim(),
    p_city_id: values.cityId,
    p_phone: phone,
  };
}

/** Same parameters plus the venue to edit, for `update_my_company`. */
export function formToUpdateParams(values: CompanyFormValues, locationId: string) {
  return { ...formToRegisterParams(values), p_location_id: locationId };
}

/** Server company (first venue only) to form values, for the edit screens. */
export function companyToForm(company: CompanyResponse): CompanyFormValues {
  const venue = company.locations[0];
  return {
    name: company.name,
    taxId: company.tax_id,
    locationName: venue?.name ?? '',
    address: venue?.address ?? '',
    cityId: venue?.city_id ?? null,
    phone: company.phone ?? '',
  };
}
