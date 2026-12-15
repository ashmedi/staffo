import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from './Text';

/** Greeting and role at the top of the Start tab (under the screen's logo). */
export function HomeHeader({ firstName, role }: { firstName: string | undefined; role: 'worker' | 'employer' }) {
  const { t } = useTranslation();
  return (
    <View>
      <Text variant="title" testID="home-greeting">
        {firstName ? t('home.greeting', { name: firstName }) : t('home.greetingFallback')}
      </Text>
      <Text variant="caption" className="mt-1" testID="home-role">
        {t(`home.role.${role}`)}
      </Text>
    </View>
  );
}
