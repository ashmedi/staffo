import type { FieldError, Merge, FieldErrorsImpl } from 'react-hook-form';

type AnyError = FieldError | Merge<FieldError, FieldErrorsImpl<never>> | undefined;

/** The i18n key of a form error (array fields keep it in `root`). */
export function errorKey(error: AnyError | { root?: { message?: string } }): string | undefined {
  if (!error) return undefined;
  const e = error as { message?: string; root?: { message?: string } };
  return e.message ?? e.root?.message;
}
