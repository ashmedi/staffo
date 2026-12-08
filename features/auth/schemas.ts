import { z } from 'zod';

// Messages are i18n keys; components translate them when rendering.
export const PASSWORD_MIN_LENGTH = 8;
export const FIRST_NAME_MAX_LENGTH = 50;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'auth.validation.required')
  .pipe(z.email('auth.validation.emailInvalid'));

const passwordRequired = z.string().min(1, 'auth.validation.required');

export const loginSchema = z.object({
  email,
  password: passwordRequired,
});

export const registerSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(1, 'auth.validation.required')
      .max(FIRST_NAME_MAX_LENGTH, 'auth.validation.firstNameTooLong'),
    email,
    password: passwordRequired.min(PASSWORD_MIN_LENGTH, 'auth.validation.passwordTooShort'),
    passwordRepeat: z.string().min(1, 'auth.validation.required'),
  })
  .refine((v) => v.password === v.passwordRepeat, {
    path: ['passwordRepeat'],
    message: 'auth.validation.passwordMismatch',
  });

export type LoginInput = z.input<typeof loginSchema>;
export type LoginValues = z.output<typeof loginSchema>;
export type RegisterInput = z.input<typeof registerSchema>;
export type RegisterValues = z.output<typeof registerSchema>;
