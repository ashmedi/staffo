import { zodResolver } from '@hookform/resolvers/zod';
import { Stack } from 'expo-router';
import { FormProvider, useForm } from 'react-hook-form';

import { companyFormSchema, defaultCompanyFormValues, type CompanyFormValues } from '@/features/employer/schemas';

export const unstable_settings = { anchor: 'company' };

/** One form for the whole wizard: going back keeps every answer. Nothing is saved until the last step. */
export default function EmployerSetupLayout() {
  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companyFormSchema),
    defaultValues: defaultCompanyFormValues,
    mode: 'onChange',
  });

  return (
    <FormProvider {...form}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="company" />
        <Stack.Screen name="location" />
        <Stack.Screen name="contact" />
      </Stack>
    </FormProvider>
  );
}
