import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { avatarSize } from '@/theme/tokens';

import { Text } from './Text';

export type AvatarProps = {
  /** Signed URL of the photo. Without it (or when it fails to load) the initial is shown. */
  uri?: string;
  /** First name of the person. */
  name: string;
  size?: keyof typeof avatarSize;
  testID?: string;
};

const initialClass = { sm: 'text-base', md: 'text-lg', lg: 'text-xl' } as const;

/** A round profile photo of a fixed size, so lists do not jump while it loads. */
export function Avatar({ uri, name, size = 'md', testID }: AvatarProps) {
  const { t } = useTranslation();
  const [failedUri, setFailedUri] = useState<string>();
  const side = avatarSize[size];
  const box = { width: side, height: side, borderRadius: side / 2 };

  if (uri && uri !== failedUri) {
    return (
      <View testID={testID} style={box} className="overflow-hidden bg-surface">
        <Image
          testID={testID ? `${testID}-image` : undefined}
          // A new signature must not download the same file again.
          source={{ uri, cacheKey: uri.split('?')[0] }}
          style={box}
          contentFit="cover"
          transition={200}
          cachePolicy="memory-disk"
          accessible
          accessibilityRole="image"
          accessibilityLabel={t('photo.label', { name })}
          onError={() => setFailedUri(uri)}
        />
      </View>
    );
  }

  // Decorative: the name is always shown next to it.
  return (
    <View
      testID={testID}
      style={box}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="items-center justify-center border border-border bg-surface"
    >
      <Text testID={testID ? `${testID}-initial` : undefined} className={`font-semibold ${initialClass[size]}`}>
        {Array.from(name.trim())[0]?.toLocaleUpperCase() ?? ''}
      </Text>
    </View>
  );
}
