import { Image } from 'react-native';
import { useTranslation } from 'react-i18next';

// The image is 2:1 with built-in white margins; the height sets the displayed size.
const LOGO_HEIGHT = 80;

export function Logo() {
  const { t } = useTranslation();
  return (
    <Image
      source={require('@/assets/images/logo.png')}
      accessibilityRole="image"
      accessibilityLabel={t('common.appName')}
      resizeMode="contain"
      style={{ height: LOGO_HEIGHT, aspectRatio: 2, alignSelf: 'flex-start' }}
    />
  );
}
