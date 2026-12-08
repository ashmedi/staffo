import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

export type TextVariant = 'title' | 'heading' | 'body' | 'caption' | 'error';

const variantClass: Record<TextVariant, string> = {
  title: 'text-xl font-bold text-text',
  heading: 'text-lg font-semibold text-text',
  body: 'text-base text-text',
  caption: 'text-sm text-text-muted',
  error: 'text-sm text-danger',
};

export type TextProps = RNTextProps & { variant?: TextVariant; className?: string };

export function Text({ variant = 'body', className, ...rest }: TextProps) {
  return (
    <RNText
      accessibilityRole={variant === 'title' || variant === 'heading' ? 'header' : undefined}
      className={`${variantClass[variant]} ${className ?? ''}`}
      {...rest}
    />
  );
}
