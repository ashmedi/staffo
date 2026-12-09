import { zodResolver } from '@hookform/resolvers/zod';
import { Stack } from 'expo-router';
import { FormProvider, useForm } from 'react-hook-form';

import { defaultWorkerFormValues, workerFormSchema, type WorkerFormValues } from '@/features/worker/schemas';

export const unstable_settings = { anchor: 'positions' };

/** One form for the whole wizard: going back keeps every answer. Nothing is saved until the last step. */
export default function WorkerSetupLayout() {
  const form = useForm<WorkerFormValues>({
    resolver: zodResolver(workerFormSchema),
    defaultValues: defaultWorkerFormValues,
    mode: 'onChange',
  });

  return (
    <FormProvider {...form}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="positions" />
        <Stack.Screen name="area" />
        <Stack.Screen name="availability" />
        <Stack.Screen name="contact" />
      </Stack>
    </FormProvider>
  );
}
