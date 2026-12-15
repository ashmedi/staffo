import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { RefreshControl, View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { useRefetchOnFocus } from '@/lib/useRefetchOnFocus';

import { useMyRequests } from '../hooks';
import { RequestsSection } from './RequestsSection';

/** The employer's Zapytania tab: "New request" and the request list. */
export function RequestsTab() {
  const { t } = useTranslation();
  const router = useRouter();
  const requests = useMyRequests();
  useRefetchOnFocus(requests.refetch);

  return (
    <Screen
      tab
      logo
      refreshControl={<RefreshControl refreshing={requests.isRefetching} onRefresh={() => void requests.refetch()} />}
    >
      <Text variant="title" className="mb-4">
        {t('requests.home.title')}
      </Text>
      <Button testID="requests-new" title={t('requests.home.new')} onPress={() => router.push('/requests/new')} />
      <View className="mt-6">
        <RequestsSection />
      </View>
    </Screen>
  );
}
