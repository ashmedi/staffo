import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { Screen } from '@/components/ui';
import { RequestForm } from '@/features/requests/components/RequestForm';
import { useMyRequest } from '@/features/requests/hooks';
import { requestIdSchema } from '@/features/requests/schemas';
import { requestToPrefill } from '@/features/requests/mappers';
import { colors } from '@/theme/tokens';

export default function NewRequestScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const sourceId = requestIdSchema.safeParse(from).success ? from : undefined;
  const source = useMyRequest(sourceId);
  const prefill = useMemo(() => (source.data ? requestToPrefill(source.data) : undefined), [source.data]);

  // "Create similar": wait for the source request; if it cannot be loaded, show an empty form.
  if (sourceId && source.isPending) {
    return (
      <Screen scroll={false} centered back={{ testID: 'request-cancel-form', onPress: () => router.back() }}>
        <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
      </Screen>
    );
  }
  return <RequestForm initial={prefill} />;
}
