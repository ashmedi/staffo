import { useState, type ComponentRef, type Ref } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';
import { useTranslation } from 'react-i18next';

import { colors } from '@/theme/tokens';

import { Text } from './Text';

/** Instance type of the underlying TextInput (used for focus chaining). */
export type TextFieldHandle = ComponentRef<typeof TextInput>;

export type TextFieldProps = Omit<TextInputProps, 'secureTextEntry' | 'ref'> & {
  label: string;
  helper?: string;
  error?: string;
  /** Renders a password field with a show/hide toggle. */
  password?: boolean;
  /** Shows a live "n / max" counter (use with `maxLength` and `multiline`). */
  counter?: { max: number };
  /** Extra classes for the outer wrapper (spacing). */
  containerClassName?: string;
  ref?: Ref<TextFieldHandle>;
};

export function TextField({ label, helper, error, password = false, counter, containerClassName, testID, ref, ...rest }: TextFieldProps) {
  const { t } = useTranslation();
  const [hidden, setHidden] = useState(true);
  const hasError = Boolean(error);

  return (
    <View className={`mb-4 ${containerClassName ?? ''}`}>
      <Text className="mb-2 text-sm font-medium text-text">{label}</Text>
      <View
        className={`min-h-touch flex-row items-center rounded-control border ${
          rest.editable === false ? 'bg-surface opacity-60' : 'bg-background'
        } ${hasError ? 'border-danger' : 'border-border'}`}
      >
        <TextInput
          ref={ref}
          testID={testID}
          accessibilityLabel={label}
          accessibilityHint={error ?? helper}
          placeholderTextColor={colors['text-muted']}
          secureTextEntry={password && hidden}
          autoCorrect={password ? false : rest.autoCorrect}
          className={`flex-1 px-4 py-3 text-base text-text ${rest.multiline ? 'min-h-multiline' : ''}`}
          textAlignVertical={rest.multiline ? 'top' : undefined}
          maxLength={counter?.max}
          {...rest}
        />
        {password ? (
          <Pressable
            testID={testID ? `${testID}-toggle` : undefined}
            accessibilityRole="button"
            accessibilityLabel={hidden ? t('common.showPassword') : t('common.hidePassword')}
            onPress={() => setHidden((h) => !h)}
            hitSlop={8}
            className="min-h-touch min-w-touch items-center justify-center px-3"
          >
            <Text className="text-sm font-semibold text-text">
              {hidden ? t('common.showPassword') : t('common.hidePassword')}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {counter ? (
        <Text variant="caption" className="mt-1 text-right" testID={testID ? `${testID}-counter` : undefined}>
          {`${String(rest.value ?? '').length} / ${counter.max}`}
        </Text>
      ) : null}
      {hasError ? (
        <Text variant="error" className="mt-1" testID={testID ? `${testID}-error` : undefined}>
          {error}
        </Text>
      ) : helper ? (
        <Text variant="caption" className="mt-1">
          {helper}
        </Text>
      ) : null}
    </View>
  );
}
