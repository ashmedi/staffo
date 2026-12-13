import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, RefreshControl, View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { colors } from '@/theme/tokens';

import { mapSafetyError } from '../errors';
import { useMyBlocks, useUnblock } from '../hooks';

export function BlockedList() {
  const { t } = useTranslation();
  const router = useRouter();
  const blocks = useMyBlocks();
  const unblock = useUnblock();

  return (
    <Screen refreshControl={<RefreshControl refreshing={blocks.isRefetching} onRefresh={() => void blocks.refetch()} />}>
      <Button
        testID="blocked-back"
        variant="ghost"
        title={t('common.back')}
        onPress={() => router.back()}
        className="self-start"
      />
      <Text variant="title" className="mb-4">
        {t('safety.blockedTitle')}
      </Text>

      {blocks.isPending ? (
        <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
      ) : blocks.isError ? (
        <View testID="blocked-error">
          <Text variant="error">{t(mapSafetyError(blocks.error).key)}</Text>
          <Button variant="ghost" title={t('common.retry')} onPress={() => void blocks.refetch()} className="self-start" />
        </View>
      ) : blocks.data.length === 0 ? (
        <Text variant="caption" testID="blocked-empty">
          {t('safety.blockedEmpty')}
        </Text>
      ) : (
        blocks.data.map((block) => (
          <View key={block.id} className="mb-3 flex-row items-center rounded-card border border-border p-4">
            <Text variant="heading" className="mr-3 flex-1">
              {block.name}
            </Text>
            <Button
              testID={`unblock-${block.id}`}
              variant="secondary"
              title={t('safety.unblock')}
              accessibilityLabel={t('safety.unblockLabel', { name: block.name })}
              loading={unblock.isPending && unblock.variables?.id === block.id}
              disabled={unblock.isPending}
              onPress={() => unblock.mutate(block)}
            />
          </View>
        ))
      )}
      {unblock.isError ? (
        <Text variant="error" testID="unblock-error">
          {t(mapSafetyError(unblock.error).key)}
        </Text>
      ) : null}
    </Screen>
  );
}
