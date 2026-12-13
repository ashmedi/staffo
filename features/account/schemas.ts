import { z } from 'zod';

import { loginSchema, PASSWORD_MIN_LENGTH } from '@/features/auth/schemas';

/** Must match the "Email OTP length" setting of the Supabase project (spec 10, appendix A). */
export const CODE_LENGTH = 6;

/** Keeps the digits only, so a pasted "123 456" or "123-456" works. */
export function sanitizeCode(value: string): string {
  return value.replace(/\D/g, '').slice(0, CODE_LENGTH);
}

// Messages are i18n keys; components translate them when rendering.
export const codeSchema = z.object({
  code: z
    .string()
    .min(1, 'auth.validation.required')
    .length(CODE_LENGTH, 'account.verify.codeLength'),
});

export type CodeValues = z.infer<typeof codeSchema>;

const email = loginSchema.shape.email;

export const forgotSchema = z.object({ email });

export const resetSchema = z
  .object({
    code: codeSchema.shape.code,
    password: z.string().min(PASSWORD_MIN_LENGTH, 'auth.validation.passwordTooShort'),
    passwordRepeat: z.string().min(1, 'auth.validation.required'),
  })
  .refine((v) => v.password === v.passwordRepeat, {
    path: ['passwordRepeat'],
    message: 'auth.validation.passwordMismatch',
  });

export type ForgotInput = z.input<typeof forgotSchema>;
export type ForgotValues = z.output<typeof forgotSchema>;
export type ResetValues = z.infer<typeof resetSchema>;
