import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Screen, SelectableCard, StepIndicator, Text } from '@/components/ui';

import type { Role } from '../schemas';
import { SignOutButton } from './SignOutButton';

export function RoleStep() {
  const { t } = useTranslation();
  const router = useRouter();
  const [role, setRole] = useState<Role | null>(null);

  return (
    <Screen logo>
      <StepIndicator current={1} total={2} />
      <Text variant="title" className="mt-4">
        {t('onboarding.role.title')}
      </Text>
      <Text variant="caption" className="mb-6 mt-2">
        {t('onboarding.role.subtitle')}
      </Text>
      <View accessibilityRole="radiogroup" className="flex-1">
        <SelectableCard
          testID="role-card-worker"
          title={t('onboarding.role.worker.title')}
          description={t('onboarding.role.worker.desc')}
          selected={role === 'worker'}
          onSelect={() => setRole('worker')}
          className="mb-4"
        />
        <SelectableCard
          testID="role-card-employer"
          title={t('onboarding.role.employer.title')}
          description={t('onboarding.role.employer.desc')}
          selected={role === 'employer'}
          onSelect={() => setRole('employer')}
        />
      </View>
      <Button
        testID="role-continue"
        title={t('onboarding.continue')}
        disabled={!role}
        // Nothing is saved yet: the role travels to step 2 as a route parameter.
        onPress={() => role && router.push({ pathname: '/consents', params: { role } })}
        className="mt-6"
      />
      <SignOutButton />
    </Screen>
  );
}
