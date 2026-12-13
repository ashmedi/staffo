import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/components/ui';
import { legalContent } from '@/content/legal';
import { resolveLanguage } from '@/i18n';
import type { LegalDoc } from '@/lib/legal';

/** Renders the small markdown subset of the legal texts: `#`, `##` and paragraphs. */
export function LegalDocument({ doc }: { doc: LegalDoc }) {
  const { i18n } = useTranslation();
  const blocks = legalContent[resolveLanguage(i18n.language)][doc].trim().split(/\n{2,}/);

  return (
    <View>
      {blocks.map((block, index) => {
        if (block.startsWith('## ')) {
          return (
            <Text key={index} variant="heading" className="mt-4">
              {block.slice(3)}
            </Text>
          );
        }
        if (block.startsWith('# ')) {
          return (
            <Text key={index} variant="title">
              {block.slice(2)}
            </Text>
          );
        }
        return (
          <Text key={index} className="mt-1">
            {block}
          </Text>
        );
      })}
    </View>
  );
}
