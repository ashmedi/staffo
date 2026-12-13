import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, View } from 'react-native';
import type { ReactNode } from 'react';

import { Button, Screen, Switch, Text } from '@/components/ui';
import { colors } from '@/theme/tokens';

import { mapPushError } from '../errors';
import { pushPermissionKey, usePushEnabled, usePushPermission, useRegisterToken, useSetPushEnabled } from '../hooks';
import { isPushSupported, requestPermission } from '../registration';

/** `children` are the other settings sections, below Notifications. */
export function SettingsScreen({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const enabled = usePushEnabled();
  const permission = usePushPermission();
  const setEnabled = useSetPushEnabled();
  const register = useRegisterToken();
  const supported = isPushSupported();

  const granted = permission.data?.status === 'granted';
  // The system will not ask (any more): only the phone settings can change it.
  const blocked = supported && !granted && permission.data?.canAskAgain === false;
  // The permission query never runs where push is unsupported, so do not wait for it there.
  const loading = enabled.isPending || (supported && permission.isPending);

  const turnOn = async () => {
    let state = permission.data;
    if (state?.status !== 'granted' && state?.canAskAgain !== false) {
      state = await requestPermission().catch(() => state);
      void queryClient.invalidateQueries({ queryKey: pushPermissionKey });
    }
    if (state?.status !== 'granted') return; // blocked hint takes over
    setEnabled.mutate(true, { onSuccess: () => void register() });
  };

  const onChange = (value: boolean) => {
    if (setEnabled.isPending) return;
    if (value) void turnOn();
    else setEnabled.mutate(false);
  };

  return (
    <Screen>
      <Text variant="title" testID="settings-title">
        {t('notifications.settings.title')}
      </Text>

      {loading ? (
        <ActivityIndicator color={colors.text} className="mt-8" accessibilityLabel={t('common.loading')} />
      ) : enabled.isError ? (
        <View className="mt-6">
          <Text variant="error">{t('common.errors.unknown')}</Text>
          <Button
            variant="ghost"
            title={t('common.retry')}
            onPress={() => void enabled.refetch()}
            className="self-start"
          />
        </View>
      ) : (
        <View className="mt-6">
          <View className="flex-row items-center justify-between">
            <Text variant="heading" className="mr-4 flex-1">
              {t('notifications.settings.switch')}
            </Text>
            <Switch
              testID="push-switch"
              accessibilityLabel={t('notifications.settings.switch')}
              // On only when notifications can arrive: the account switch and the phone permission.
              value={enabled.data === true && granted}
              disabled={setEnabled.isPending || !supported}
              onValueChange={onChange}
            />
          </View>
          {setEnabled.isError ? (
            <Text variant="error" className="mt-2" testID="push-error">
              {t(mapPushError(setEnabled.error).key)}
            </Text>
          ) : null}
          {!supported ? (
            <Text variant="caption" className="mt-4" testID="push-unavailable">
              {t('notifications.settings.unavailable')}
            </Text>
          ) : null}
          {blocked ? (
            <View className="mt-4">
              <Text variant="caption" testID="push-blocked">
                {t('notifications.settings.blocked')}
              </Text>
              <Button
                testID="push-open-settings"
                variant="secondary"
                title={t('notifications.settings.openSettings')}
                onPress={() => void Linking.openSettings()}
                className="mt-3 self-start"
              />
            </View>
          ) : null}
        </View>
      )}

      {children}

      <Button
        testID="settings-back"
        variant="ghost"
        title={t('common.back')}
        onPress={() => router.back()}
        className="mt-8 self-start"
      />
    </Screen>
  );
}
