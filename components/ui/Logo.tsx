import { useTranslation } from 'react-i18next';

import { Text } from './Text';

/** Text-only placeholder until the brand logo is confirmed. */
export function Logo() {
  const { t } = useTranslation();
  return (
    <Text variant="title" className="text-primary" accessibilityRole="image" accessibilityLabel={t('common.appName')}>
      {t('common.appName')}
    </Text>
  );
}
