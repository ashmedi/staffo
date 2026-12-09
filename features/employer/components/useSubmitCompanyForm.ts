import { useRef, useState } from 'react';
import { useFormContext } from 'react-hook-form';

import { mapEmployerError, type EmployerErrorKey } from '../errors';
import type { CompanyFormValues } from '../schemas';

/**
 * Submits the whole form. Field errors from the server are put on the field (and
 * `onErrorStep` can move the user to the step that contains it); other errors become a banner.
 */
export function useSubmitCompanyForm({
  save,
  onErrorStep,
  onSaved,
}: {
  save: (values: CompanyFormValues) => Promise<unknown>;
  onErrorStep?: (step: 1 | 2 | 3) => void;
  onSaved?: () => void;
}) {
  const form = useFormContext<CompanyFormValues>();
  const [pending, setPending] = useState(false);
  const [bannerKey, setBannerKey] = useState<EmployerErrorKey | null>(null);
  // Synchronous lock: two taps in the same frame cannot both pass before `pending` renders.
  const submitting = useRef(false);

  const submit = form.handleSubmit(async (values) => {
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setBannerKey(null);
    try {
      await save(values);
      onSaved?.();
    } catch (error) {
      const info = mapEmployerError(error);
      if (info.field) form.setError(info.field, { type: 'server', message: info.key });
      else setBannerKey(info.key);
      if (info.step) onErrorStep?.(info.step);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  });

  return { submit: () => void submit(), isPending: pending, bannerKey };
}
