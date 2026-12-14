import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Button, SegmentedSwitch, Text } from '@/components/ui';
import { colors } from '@/theme/tokens';

import { useMyRequests } from '../hooks';
import { groupRequests } from '../mappers';
import { RequestRow } from './RequestRow';

type Tab = 'active' | 'archive';

/** "My requests" on the employer's Zapytania tab: Active / Archive. Pull-to-refresh is done by the screen. */
export function RequestsSection() {
  const { t } = useTranslation();
  const requests = useMyRequests();
  const [tab, setTab] = useState<Tab>('active');
  const groups = useMemo(() => groupRequests(requests.data ?? []), [requests.data]);
  const list = groups[tab];

  return (
    <View>
      <Text variant="heading" className="mb-3">
        {t('requests.home.title')}
      </Text>
      <SegmentedSwitch
        options={[
          { value: 'active', label: t('requests.home.active'), testID: 'request-tab-active' },
          { value: 'archive', label: t('requests.home.archive'), testID: 'request-tab-archive' },
        ]}
        value={tab}
        onChange={setTab}
      />
      <View className="mt-4">
        {requests.isPending ? (
          <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
        ) : requests.isError ? (
          <View>
            <Text variant="error">{t('common.errors.unknown')}</Text>
            <Button variant="ghost" title={t('common.retry')} onPress={() => void requests.refetch()} className="self-start" />
          </View>
        ) : list.length === 0 ? (
          <Text variant="caption" testID={`requests-empty-${tab}`}>
            {t(tab === 'active' ? 'requests.home.emptyActive' : 'requests.home.emptyArchive')}
          </Text>
        ) : (
          list.map((request) => <RequestRow key={request.id} request={request} />)
        )}
      </View>
    </View>
  );
}
