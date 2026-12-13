import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/ui';
import { legalDocs } from '@/lib/legal';

export function LegalLinks({ testIdPrefix }: { testIdPrefix: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View className="flex-row flex-wrap justify-center">
      {legalDocs.map((doc) => (
        <Button
          key={doc}
          testID={`${testIdPrefix}-${doc}`}
          variant="ghost"
          title={t(`legal.${doc}`)}
          onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc } })}
        />
      ))}
    </View>
  );
}
