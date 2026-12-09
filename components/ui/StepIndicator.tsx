import { useTranslation } from 'react-i18next';

import { Text } from './Text';

export function StepIndicator({ current, total }: { current: number; total: number }) {
  const { t } = useTranslation();
  const label = t('onboarding.step', { current, total });
  return (
    <Text variant="caption" accessibilityLabel={label} testID="step-indicator">
      {label}
    </Text>
  );
}
