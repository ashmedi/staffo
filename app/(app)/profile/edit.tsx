import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { AreaSection } from '@/features/worker/components/AreaSection';
import { AvailabilitySection } from '@/features/worker/components/AvailabilitySection';
import { ContactSection } from '@/features/worker/components/ContactSection';
import { PositionsSection } from '@/features/worker/components/PositionsSection';
import { useSubmitWorkerForm } from '@/features/worker/components/useSubmitWorkerForm';
import { useMyWorkerProfile } from '@/features/worker/hooks';
import { profileToForm } from '@/features/worker/mappers';
import { workerFormSchema, type WorkerFormValues } from '@/features/worker/schemas';
import { colors } from '@/theme/tokens';

export default function EditProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const profile = useMyWorkerProfile();

  if (profile.isPending) {
    return (
      <Screen scroll={false} centered>
        <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
      </Screen>
    );
  }
  // Only when there is nothing to edit: a failed background refresh must not throw away typed input.
  if (!profile.data) {
    return (
      <Screen scroll={false} centered>
        <Text variant="error">{t('common.errors.unknown')}</Text>
        <Button variant="ghost" title={t('common.retry')} onPress={() => void profile.refetch()} className="self-start" />
        <Button variant="ghost" title={t('common.back')} onPress={() => router.back()} className="self-start" />
      </Screen>
    );
  }
  return <EditForm initial={profileToForm(profile.data)} />;
}

function EditForm({ initial }: { initial: WorkerFormValues }) {
  const router = useRouter();
  const defaultValues = useMemo(() => initial, [initial]);
  const form = useForm<WorkerFormValues>({
    resolver: zodResolver(workerFormSchema),
    defaultValues,
    mode: 'onChange',
  });

  return (
    <FormProvider {...form}>
      <EditBody onDone={() => router.back()} />
    </FormProvider>
  );
}

function EditBody({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const { submit, isPending, bannerKey } = useSubmitWorkerForm({ onSaved: onDone });

  const sections = [
    { title: t('worker.setup.positions.title'), body: <PositionsSection /> },
    { title: t('worker.setup.area.title'), body: <AreaSection /> },
    { title: t('worker.setup.availability.title'), body: <AvailabilitySection /> },
    { title: t('worker.setup.contact.title'), body: <ContactSection /> },
  ];

  return (
    <Screen>
      <Text variant="title" className="mb-6">
        {t('worker.edit.title')}
      </Text>
      {sections.map((s) => (
        <View key={s.title} className="mb-8">
          <Text variant="heading" className="mb-4">
            {s.title}
          </Text>
          {s.body}
        </View>
      ))}
      {bannerKey ? (
        <Text variant="error" className="mb-4" testID="edit-error">
          {t(bannerKey)}
        </Text>
      ) : null}
      <Button testID="edit-save" title={t('worker.edit.save')} loading={isPending} onPress={submit} />
      <BackButton disabled={isPending} />
    </Screen>
  );
}

function BackButton({ disabled }: { disabled: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  return <Button testID="edit-cancel" variant="ghost" title={t('common.back')} disabled={disabled} onPress={() => router.back()} />;
}
