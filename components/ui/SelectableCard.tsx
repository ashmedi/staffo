import { Pressable, type PressableProps } from 'react-native';

import { Text } from './Text';

export type SelectableCardProps = Omit<PressableProps, 'children' | 'onPress'> & {
  title: string;
  description?: string;
  selected: boolean;
  onSelect: () => void;
  className?: string;
};

/** One option of a single-choice group (accessibility role `radio`). */
export function SelectableCard({
  title,
  description,
  selected,
  onSelect,
  className,
  ...rest
}: SelectableCardProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={description ? `${title}. ${description}` : title}
      accessibilityState={{ selected, checked: selected }}
      onPress={onSelect}
      className={`min-h-touch rounded-card border-2 p-4 active:opacity-80 ${
        selected ? 'border-primary bg-surface' : 'border-border bg-background'
      } ${className ?? ''}`}
      {...rest}
    >
      <Text variant="heading">{title}</Text>
      {description ? (
        <Text variant="caption" className="mt-1">
          {description}
        </Text>
      ) : null}
    </Pressable>
  );
}
