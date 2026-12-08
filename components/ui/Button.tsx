import { ActivityIndicator, Pressable, type PressableProps } from 'react-native';

import { colors } from '@/theme/tokens';

import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

const containerClass: Record<ButtonVariant, string> = {
  primary: 'bg-primary',
  secondary: 'bg-surface border border-border',
  ghost: 'bg-transparent',
};

const labelClass: Record<ButtonVariant, string> = {
  primary: 'text-primary-foreground',
  secondary: 'text-text',
  ghost: 'text-primary',
};

export type ButtonProps = Omit<PressableProps, 'children'> & {
  title: string;
  variant?: ButtonVariant;
  loading?: boolean;
  className?: string;
};

export function Button({
  title,
  variant = 'primary',
  loading = false,
  disabled,
  onPress,
  className,
  ...rest
}: ButtonProps) {
  const isDisabled = Boolean(disabled) || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      // Ignore presses while loading so a form cannot be submitted twice.
      onPress={isDisabled ? undefined : onPress}
      className={`min-h-touch flex-row items-center justify-center rounded-control px-4 py-3 active:opacity-80 ${
        containerClass[variant]
      } ${isDisabled ? 'opacity-60' : ''} ${className ?? ''}`}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator
          testID={rest.testID ? `${rest.testID}-loading` : undefined}
          color={variant === 'primary' ? colors['primary-foreground'] : colors.primary}
        />
      ) : (
        <Text className={`font-semibold ${labelClass[variant]}`}>{title}</Text>
      )}
    </Pressable>
  );
}
