import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Logo } from './Logo';
import { Text } from './Text';

/** Logo, greeting and role at the top of the Start tab. */
export function HomeHeader({ firstName, role }: { firstName: string | undefined; role: 'worker' | 'employer' }) {
  const { t } = useTranslation();
  return (
    <View>
      <Logo />
      <Text variant="title" className="mt-6" testID="home-greeting">
        {firstName ? t('home.greeting', { name: firstName }) : t('home.greetingFallback')}
      </Text>
      <Text variant="caption" className="mt-1" testID="home-role">
        {t(`home.role.${role}`)}
      </Text>
    </View>
  );
}
