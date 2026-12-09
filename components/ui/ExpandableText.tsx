import { useState } from 'react';
import { Pressable, type TextLayoutEvent } from 'react-native';

import { Text } from './Text';

export type ExpandableTextProps = {
  children: string;
  /** Lines shown while collapsed. */
  lines?: number;
  moreLabel: string;
  lessLabel: string;
  testID?: string;
};

/** Text clamped to a few lines with a "More" toggle; the toggle shows only when the text is longer. */
export function ExpandableText({ children, lines = 3, moreLabel, lessLabel, testID }: ExpandableTextProps) {
  const [expanded, setExpanded] = useState(false);
  // Number of lines of the full text, measured on the first layout (undefined until then).
  const [lineCount, setLineCount] = useState<number | undefined>(undefined);
  const truncatable = (lineCount ?? 0) > lines;

  const onTextLayout = (e: TextLayoutEvent) => {
    // Only the first measurement counts: it is taken without a line limit.
    setLineCount((current) => current ?? e.nativeEvent.lines.length);
  };

  return (
    <>
      <Text
        testID={testID}
        numberOfLines={lineCount === undefined || expanded ? undefined : lines}
        onTextLayout={onTextLayout}
      >
        {children}
      </Text>
      {truncatable ? (
        <Pressable
          testID={testID ? `${testID}-toggle` : undefined}
          accessibilityRole="button"
          accessibilityLabel={expanded ? lessLabel : moreLabel}
          accessibilityState={{ expanded }}
          onPress={() => setExpanded((v) => !v)}
          className="min-h-touch justify-center self-start"
        >
          <Text variant="caption" className="font-semibold text-text underline">
            {expanded ? lessLabel : moreLabel}
          </Text>
        </Pressable>
      ) : null}
    </>
  );
}
