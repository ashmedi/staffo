import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, SelectableCard, Text, TextField } from '@/components/ui';

import { mapSafetyError } from '../errors';
import { useReport } from '../hooks';
import { DETAILS_MAX_LENGTH, reportReasons, reportSchema, type ReportReason, type SafetyTarget } from '../schemas';

/** Reasons, an optional description and a short thank-you. Reports are reviewed by hand. */
export function ReportSheet({ target, onClose }: { target: SafetyTarget; onClose: () => void }) {
  const { t } = useTranslation();
  const report = useReport();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');

  if (report.isSuccess) {
    return (
      <View testID="report-thanks">
        <Text className="mb-6">{t('safety.reported')}</Text>
        <Button testID="report-done" title={t('safety.close')} onPress={onClose} />
      </View>
    );
  }

  const send = () => {
    const parsed = reportSchema.safeParse({ reason, details });
    if (!parsed.success || report.isPending) return;
    report.mutate({ target, ...parsed.data });
  };

  return (
    <View testID="report-sheet">
      <Text variant="heading" className="mb-3">
        {t('safety.reportTitle', { name: target.name })}
      </Text>
      <View accessibilityRole="radiogroup" className="mb-4 gap-2">
        {reportReasons.map((value) => (
          <SelectableCard
            key={value}
            testID={`report-reason-${value}`}
            title={t(`safety.reasons.${value}`)}
            selected={reason === value}
            onSelect={() => setReason(value)}
          />
        ))}
      </View>
      <TextField
        testID="report-details"
        label={t('safety.details')}
        multiline
        counter={{ max: DETAILS_MAX_LENGTH }}
        value={details}
        onChangeText={setDetails}
      />
      {report.isError ? (
        <Text variant="error" className="mb-4" testID="report-error">
          {t(mapSafetyError(report.error).key)}
        </Text>
      ) : null}
      <Button
        testID="report-send"
        title={t('safety.send')}
        disabled={reason === null}
        loading={report.isPending}
        onPress={send}
      />
      <Button testID="report-cancel" variant="ghost" title={t('safety.cancel')} onPress={onClose} className="mt-2" />
    </View>
  );
}
