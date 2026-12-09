import { useRef, useState } from 'react';
import { useFormContext } from 'react-hook-form';

import { mapWorkerError, type WorkerErrorKey } from '../errors';
import { useSaveWorkerProfile } from '../hooks';
import type { WorkerFormValues } from '../schemas';

/**
 * Saves the whole form through `save_worker_profile`. Field errors from the server are put
 * on the field (and `onErrorStep` can move the user to the step that contains it).
 */
export function useSubmitWorkerForm({
  onErrorStep,
  onSaved,
}: { onErrorStep?: (step: 1 | 2 | 3 | 4) => void; onSaved?: () => void } = {}) {
  const form = useFormContext<WorkerFormValues>();
  const save = useSaveWorkerProfile();
  const [bannerKey, setBannerKey] = useState<WorkerErrorKey | null>(null);
  // Synchronous lock: two taps in the same frame cannot both pass before `isPending` renders.
  const submitting = useRef(false);

  const submit = form.handleSubmit(async (values) => {
    if (submitting.current) return;
    submitting.current = true;
    setBannerKey(null);
    try {
      await save.mutateAsync(values);
      onSaved?.();
    } catch (error) {
      const info = mapWorkerError(error);
      if (info.field) form.setError(info.field, { type: 'server', message: info.key });
      else setBannerKey(info.key);
      if (info.step) onErrorStep?.(info.step);
    } finally {
      submitting.current = false;
    }
  });

  return { submit: () => void submit(), isPending: save.isPending, bannerKey };
}
