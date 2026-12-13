import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Checkbox, Screen, StepIndicator, Text } from '@/components/ui';

import { mapOnboardingError, onboardingErrorKey } from '../errors';
import { useCompleteOnboarding } from '../hooks';
import type { LegalDoc } from '@/lib/legal';
import type { Role } from '../schemas';
import { SignOutButton } from './SignOutButton';

export function ConsentsStep({ role }: { role: Role }) {
  const { t } = useTranslation();
  const router = useRouter();
  const complete = useCompleteOnboarding();
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [adult, setAdult] = useState(false);
  // Synchronous lock: two taps in the same frame cannot both pass before `isPending` renders.
  const submitting = useRef(false);

  const finish = () => {
    if (submitting.current) return;
    submitting.current = true;
    complete.mutate(role, { onSettled: () => (submitting.current = false) });
  };

  const openDoc = (doc: LegalDoc) => router.push({ pathname: '/legal/[doc]', params: { doc } });

  return (
    <Screen>
      <StepIndicator current={2} total={2} />
      <Text variant="title" className="mt-4">
        {t('onboarding.consents.title')}
      </Text>
      <Text variant="caption" className="mb-6 mt-2">
        {t('onboarding.consents.subtitle')}
      </Text>
      <View className="flex-1">
        <Checkbox
          testID="consent-terms"
          label={t('onboarding.consents.terms')}
          accessibilityLabel={t('onboarding.consents.terms')}
          checked={terms}
          onCheckedChange={setTerms}
        />
        <Button
          testID="consent-terms-link"
          variant="ghost"
          title={t('onboarding.consents.readTerms')}
          onPress={() => openDoc('terms')}
          className="mb-2 self-start"
        />
        <Checkbox
          testID="consent-privacy"
          label={t('onboarding.consents.privacy')}
          accessibilityLabel={t('onboarding.consents.privacy')}
          checked={privacy}
          onCheckedChange={setPrivacy}
        />
        <Button
          testID="consent-privacy-link"
          variant="ghost"
          title={t('onboarding.consents.readPrivacy')}
          onPress={() => openDoc('privacy')}
          className="mb-2 self-start"
        />
        <Checkbox
          testID="consent-adult"
          label={t('onboarding.consents.adult')}
          accessibilityLabel={t('onboarding.consents.adult')}
          checked={adult}
          onCheckedChange={setAdult}
        />
      </View>
      {complete.isError ? (
        <Text variant="error" className="mt-4" testID="consent-error">
          {t(onboardingErrorKey[mapOnboardingError(complete.error)])}
        </Text>
      ) : null}
      <Button
        testID="consent-finish"
        title={t('onboarding.finish')}
        disabled={!(terms && privacy && adult)}
        // Disabled and ignored while the request runs: no double submit.
        loading={complete.isPending}
        onPress={finish}
        className="mt-6"
      />
      <Button
        testID="consent-back"
        variant="ghost"
        title={t('common.back')}
        disabled={complete.isPending}
        onPress={() => router.back()}
      />
      <SignOutButton />
    </Screen>
  );
}

