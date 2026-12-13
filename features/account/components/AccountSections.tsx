import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { useSession, useSignOut } from '@/features/auth/hooks';
import { legalDocs } from '@/lib/legal';

/** Settings below Notifications: account, information, sign out and the app version. */
export function AccountSections() {
  const { t } = useTranslation();
  const router = useRouter();
  const email = useSession().session?.user.email;
  const signOut = useSignOut();

  return (
    <View>
      <Text variant="heading" className="mb-1 mt-8">
        {t('account.sections.account')}
      </Text>
      <Text variant="caption" className="mb-2" testID="settings-email">
        {email}
      </Text>
      <Button
        testID="settings-blocked"
        variant="secondary"
        title={t('safety.blockedTitle')}
        onPress={() => router.push('/blocked')}
        className="mb-2"
      />
      <Button
        testID="settings-delete"
        variant="secondary"
        title={t('account.delete.title')}
        onPress={() => router.push('/delete-account')}
      />

      <Text variant="heading" className="mb-2 mt-8">
        {t('account.sections.information')}
      </Text>
      {legalDocs.map((doc) => (
        <Button
          key={doc}
          testID={`settings-${doc}`}
          variant="secondary"
          title={t(`legal.${doc}`)}
          onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc } })}
          className="mb-2"
        />
      ))}
      <Button testID="settings-help" variant="secondary" title={t('help.title')} onPress={() => router.push('/help')} />

      <Button
        testID="settings-sign-out"
        variant="ghost"
        title={t('home.signOut')}
        loading={signOut.isPending}
        onPress={() => signOut.mutate()}
        className="mt-8"
      />
      <Text variant="caption" className="text-center" testID="settings-version">
        {t('account.sections.version', { version: Constants.expoConfig?.version ?? '' })}
      </Text>
    </View>
  );
}
