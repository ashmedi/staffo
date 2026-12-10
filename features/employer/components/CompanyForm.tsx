import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { colors } from '@/theme/tokens';

import { useMyCompany, useUpdateMyCompany } from '../hooks';
import { companyToForm } from '../mappers';
import { companyFormSchema, type CompanyFormValues, type CompanyResponse } from '../schemas';
import { CompanySection, EmployerContactSection, VenueSection } from './sections';
import { useSubmitCompanyForm } from './useSubmitCompanyForm';

/** Edit screen body shared by `(awaiting-verification)/edit` and `(app)/company/edit`. */
export function CompanyEditScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const company = useMyCompany();

  if (company.isPending) {
    return (
      <Screen scroll={false} centered>
        <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
      </Screen>
    );
  }
  // Only when there is nothing to edit: a failed background refresh must not throw away typed input.
  if (!company.data) {
    return (
      <Screen scroll={false} centered>
        <Text variant="error">{t('common.errors.unknown')}</Text>
        <Button variant="ghost" title={t('common.retry')} onPress={() => void company.refetch()} className="self-start" />
        <Button variant="ghost" title={t('common.back')} onPress={() => router.back()} className="self-start" />
      </Screen>
    );
  }
  return <CompanyForm company={company.data} />;
}

export function CompanyForm({ company }: { company: CompanyResponse }) {
  const router = useRouter();
  const defaultValues = useMemo(() => companyToForm(company), [company]);
  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companyFormSchema),
    defaultValues,
    mode: 'onChange',
  });

  return (
    <FormProvider {...form}>
      <CompanyFormBody
        locationId={company.locations[0]?.id ?? ''}
        isVerified={company.is_verified}
        onDone={() => router.back()}
      />
    </FormProvider>
  );
}

function CompanyFormBody({
  locationId,
  isVerified,
  onDone,
}: {
  locationId: string;
  isVerified: boolean;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const update = useUpdateMyCompany();
  const { submit, isPending, bannerKey } = useSubmitCompanyForm({
    save: (values) => update.mutateAsync({ values, locationId }),
    onSaved: onDone,
  });

  return (
    <Screen>
      <Text variant="title" className="mb-6">
        {t('employer.edit.title')}
      </Text>
      <Text variant="heading" className="mb-4">
        {t('employer.setup.company.title')}
      </Text>
      <CompanySection lockIdentity={isVerified} />
      <Text variant="heading" className="mb-4 mt-8">
        {t('employer.setup.location.title')}
      </Text>
      <VenueSection />
      <Text variant="heading" className="mb-4 mt-8">
        {t('employer.setup.contact.title')}
      </Text>
      <EmployerContactSection />
      {bannerKey ? (
        <Text variant="error" className="mb-4" testID="company-edit-error">
          {t(bannerKey)}
        </Text>
      ) : null}
      <View className="mt-4">
        <Button testID="company-edit-save" title={t('employer.edit.save')} loading={isPending} onPress={submit} />
        <Button
          testID="company-edit-cancel"
          variant="ghost"
          title={t('common.back')}
          disabled={isPending}
          onPress={() => router.back()}
        />
      </View>
    </Screen>
  );
}
