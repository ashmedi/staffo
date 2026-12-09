import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Badge, Text } from '@/components/ui';

import type { CompanyResponse } from '../schemas';

/** Company data card. The phone number is deliberately not shown. */
export function CompanySummary({
  company,
  testID,
  showVerifiedBadge = false,
}: {
  company: CompanyResponse;
  testID: string;
  showVerifiedBadge?: boolean;
}) {
  const { t } = useTranslation();
  const venue = company.locations[0];

  return (
    <View testID={testID} className="rounded-card border border-border bg-surface p-4">
      {showVerifiedBadge && company.is_verified ? (
        <View className="mb-3">
          <Badge testID="verified-badge" label={t('employer.home.verified')} />
        </View>
      ) : null}
      <Text variant="heading" testID="company-summary-name">
        {company.name}
      </Text>
      <Text variant="caption">
        {t('employer.setup.company.taxId')}: {company.tax_id}
      </Text>
      {venue ? (
        <View className="mt-3">
          <Text className="font-semibold">{venue.name}</Text>
          <Text variant="caption">
            {venue.address}, {venue.city}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
