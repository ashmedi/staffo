import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, View } from 'react-native';

import { Button, Screen, Text, TextField } from '@/components/ui';
import { FormError } from '@/features/auth/components/FormError';
import { useSession } from '@/features/auth/hooks';
import { useMyProfile } from '@/features/profile/hooks';

import { mapDeleteError } from '../errors';
import { useDeleteAccount } from '../hooks';

export function DeleteAccountForm({ onCancel }: { onCancel: () => void }) {
  const { t } = useTranslation();
  const email = useSession().session?.user.email ?? '';
  const role = useMyProfile().data?.role;
  const remove = useDeleteAccount();
  const [password, setPassword] = useState('');

  // Stays busy after success until the goodbye screen replaces this one.
  const busy = remove.isPending || remove.isSuccess;
  const items =
    role === 'worker'
      ? ['worker', 'notifications', 'workerNotified']
      : role === 'employer'
        ? ['employer', 'company', 'notifications', 'employerNotified']
        : ['generic'];

  const confirm = () =>
    Alert.alert(t('account.delete.title'), t('account.delete.warning'), [
      { text: t('safety.cancel'), style: 'cancel' },
      {
        text: t('account.delete.confirm'),
        style: 'destructive',
        onPress: () => remove.mutate({ email, password }),
      },
    ]);

  return (
    <Screen>
      <Text variant="title">{t('account.delete.title')}</Text>
      <Text className="mt-2">{t('account.delete.warning')}</Text>
      <View className="my-4">
        {items.map((item) => (
          <Text key={item} className="mb-2">
            {`• ${t(`account.delete.items.${item}`)}`}
          </Text>
        ))}
      </View>
      <TextField
        testID="delete-password"
        password
        label={t('account.delete.password')}
        value={password}
        onChangeText={setPassword}
        editable={!busy}
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
      />
      <FormError testID="delete-error" message={remove.isError ? t(mapDeleteError(remove.error).key) : undefined} />
      <Button
        testID="delete-submit"
        variant="danger"
        title={t('account.delete.confirm')}
        disabled={password.length === 0}
        loading={busy}
        onPress={confirm}
      />
      <Button
        testID="delete-cancel"
        variant="ghost"
        title={t('common.back')}
        disabled={busy}
        onPress={onCancel}
        className="mt-2"
      />
    </Screen>
  );
}
