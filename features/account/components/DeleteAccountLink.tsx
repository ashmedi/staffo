import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';

export function DeleteAccountLink() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Button
      testID="delete-account-link"
      variant="ghost"
      title={t('account.delete.title')}
      onPress={() => router.push('/delete-account')}
    />
  );
}
