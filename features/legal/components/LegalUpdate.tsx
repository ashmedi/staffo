import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { useSignOut } from '@/features/auth/hooks';
import { isSessionError, isNetworkError } from '@/features/auth/errors';

import { useAcceptLegal } from '../hooks';
import { LegalLinks } from './LegalLinks';

/** Blocks the app until the current terms and privacy policy are accepted (spec 10, section 4.3). */
export function LegalUpdate() {
  const { t } = useTranslation();
  const accept = useAcceptLegal();
  const signOut = useSignOut();

  const onAccept = () => {
    if (accept.isPending) return;
    accept.mutate(undefined, {
      onError: (error) => {
        if (isSessionError(error)) signOut.mutate();
      },
    });
  };

  return (
    <Screen logo centered>
      <Text variant="title" testID="legal-update-title">
        {t('legal.update.title')}
      </Text>
      <Text variant="caption" className="mb-6 mt-2">
        {t('legal.update.body')}
      </Text>
      <View className="mb-6">
        <LegalLinks testIdPrefix="legal-update" />
      </View>
      {accept.isError ? (
        <Text variant="error" className="mb-4" testID="legal-update-error">
          {t(isNetworkError(accept.error) ? 'common.errors.network' : 'common.errors.unknown')}
        </Text>
      ) : null}
      <Button testID="legal-accept" title={t('legal.update.accept')} loading={accept.isPending} onPress={onAccept} />
      <Button
        testID="legal-update-sign-out"
        variant="ghost"
        title={t('home.signOut')}
        loading={signOut.isPending}
        onPress={() => signOut.mutate()}
        className="mt-2"
      />
    </Screen>
  );
}
