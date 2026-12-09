import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { legalParamsSchema } from '@/features/onboarding/schemas';

type Item = { heading: string; body: string };

export default function LegalScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const parsed = legalParamsSchema.safeParse(useLocalSearchParams());
  if (!parsed.success) return <Redirect href="/role" />;

  const { doc } = parsed.data;
  const items = t(`legal.${doc}.items`, { returnObjects: true }) as Item[];

  return (
    <Screen>
      <View className="mb-4 self-start rounded-control bg-surface px-3 py-1">
        <Text variant="caption" testID="legal-draft-badge">
          {t('legal.draftBadge')}
        </Text>
      </View>
      <Text variant="title" className="mb-4">
        {t(`legal.${doc}.title`)}
      </Text>
      {items.map((item) => (
        <View key={item.heading} className="mb-4">
          <Text variant="heading">{item.heading}</Text>
          <Text className="mt-1">{item.body}</Text>
        </View>
      ))}
      <Button testID="legal-back" variant="secondary" title={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
