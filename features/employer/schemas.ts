import { z } from 'zod';

import { PHONE_PREFIX, normalizePhone } from '@/lib/phone';

import { isValidTaxId } from './mappers';

const msg = (key: string) => ({ message: key });

/** Whole setup / edit form. Error messages are i18n keys. */
export const companyFormSchema = z
  .object({
    name: z
      .string()
      .refine((v) => v.trim().length >= 2, msg('employer.validation.nameRequired'))
      .refine((v) => v.trim().length <= 100, msg('employer.validation.nameTooLong')),
    taxId: z.string().refine(isValidTaxId, msg('employer.validation.taxIdInvalid')),
    locationName: z
      .string()
      .refine((v) => v.trim().length >= 1, msg('employer.validation.locationNameRequired'))
      .refine((v) => v.trim().length <= 100, msg('employer.validation.locationNameTooLong')),
    address: z
      .string()
      .refine((v) => v.trim().length >= 3, msg('employer.validation.addressRequired'))
      .refine((v) => v.trim().length <= 200, msg('employer.validation.addressTooLong')),
    cityId: z.number().int().nullable(),
    phone: z.string().refine((v) => normalizePhone(v) !== null, msg('employer.validation.phoneInvalid')),
  })
  .superRefine((v, ctx) => {
    if (v.cityId === null) {
      ctx.addIssue({ code: 'custom', path: ['cityId'], ...msg('employer.validation.cityRequired') });
    }
  });

export type CompanyFormValues = z.infer<typeof companyFormSchema>;

export const defaultCompanyFormValues: CompanyFormValues = {
  name: '',
  taxId: '',
  locationName: '',
  address: '',
  cityId: null,
  phone: PHONE_PREFIX,
};

/** Which form fields belong to which wizard step. */
export const stepFields = {
  1: ['name', 'taxId'],
  2: ['locationName', 'address', 'cityId'],
  3: ['phone'],
} as const satisfies Record<number, readonly (keyof CompanyFormValues)[]>;
export type WizardStep = keyof typeof stepFields;

/** Messages (i18n keys) of the problems that block a step. Pure; also drives "Next". */
export function stepIssues(step: WizardStep, values: CompanyFormValues): string[] {
  const result = companyFormSchema.safeParse(values);
  if (result.success) return [];
  const fields: readonly string[] = stepFields[step];
  return [
    ...new Set(result.error.issues.filter((i) => fields.includes(String(i.path[0]))).map((i) => i.message)),
  ];
}

/** Response of `get_my_company`, validated at runtime. */
export const companyResponseSchema = z.object({
  company_id: z.string(),
  name: z.string(),
  tax_id: z.string(),
  is_verified: z.boolean(),
  verified_at: z.string().nullable(),
  phone: z.string().nullable(),
  locations: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      address: z.string(),
      city_id: z.number().int().nullable(),
      city: z.string(),
    }),
  ),
});
export type CompanyResponse = z.infer<typeof companyResponseSchema>;

export function isStepValid(step: WizardStep, values: CompanyFormValues): boolean {
  return stepIssues(step, values).length === 0;
}
