import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Screen, StepIndicator, Text } from '@/components/ui';
import { SignOutButton } from '@/features/onboarding/components/SignOutButton';

import { stepIssues, type WizardStep as Step, type WorkerFormValues } from '../schemas';

export const stepRoutes = {
  1: '/positions',
  2: '/area',
  3: '/availability',
  4: '/contact',
} as const;

type Props = {
  step: Step;
  title: string;
  children: ReactNode;
  /** Last step only: replaces "Next". */
  finish?: { onPress: () => void; loading: boolean; errorKey: string | null };
};

export function WizardStep({ step, title, children, finish }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const { watch } = useFormContext<WorkerFormValues>();
  const issues = stepIssues(step, watch());
  const valid = issues.length === 0;

  return (
    <Screen>
      <StepIndicator current={step} total={4} />
      <Text variant="title" className="mb-6 mt-4">
        {title}
      </Text>
      <View>{children}</View>
      {!valid ? (
        <Text variant="caption" className="mt-4" testID="wizard-hint">
          {t(issues[0])}
        </Text>
      ) : null}
      {finish?.errorKey ? (
        <Text variant="error" className="mt-4" testID="wizard-error">
          {t(finish.errorKey)}
        </Text>
      ) : null}
      {finish ? (
        <Button
          testID="wizard-finish"
          title={t('worker.setup.finish')}
          disabled={!valid}
          loading={finish.loading}
          onPress={finish.onPress}
          className="mt-6"
        />
      ) : (
        <Button
          testID="wizard-next"
          title={t('worker.setup.next')}
          disabled={!valid}
          onPress={() => router.push(stepRoutes[(step + 1) as 2 | 3 | 4])}
          className="mt-6"
        />
      )}
      {step > 1 ? (
        <Button
          testID="wizard-back"
          variant="ghost"
          title={t('common.back')}
          disabled={finish?.loading}
          onPress={() => router.back()}
        />
      ) : null}
      <SignOutButton />
    </Screen>
  );
}

