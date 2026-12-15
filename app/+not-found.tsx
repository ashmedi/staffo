import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen, Text } from '@/components/ui';

export default function NotFoundScreen() {
  const { t } = useTranslation();

  return (
    <Screen logo centered scroll={false}>
      <Text variant="title" className="mb-4">
        {t('notFound.title')}
      </Text>
      <Link href="/" replace>
        <Text className="min-h-touch py-3 font-semibold text-text underline">{t('notFound.link')}</Text>
      </Link>
    </Screen>
  );
}
