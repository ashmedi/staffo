import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { LegalDocument } from '@/features/legal/components/LegalDocument';
import { legalParamsSchema } from '@/features/onboarding/schemas';

/** Public: opened from login, registration, onboarding, the re-acceptance gate and settings. */
export default function LegalScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const parsed = legalParamsSchema.safeParse(useLocalSearchParams());
  if (!parsed.success) return <Redirect href="/" />;

  return (
    <Screen>
      <View className="mb-4 self-start rounded-control bg-surface px-3 py-1">
        <Text variant="caption" testID="legal-draft-badge">
          {t('legal.draftBadge')}
        </Text>
      </View>
      <LegalDocument doc={parsed.data.doc} />
      <Button
        testID="legal-back"
        variant="secondary"
        title={t('common.back')}
        onPress={() => router.back()}
        className="mt-6"
      />
    </Screen>
  );
}
