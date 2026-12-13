import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Modal, Pressable, View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';

import { mapSafetyError } from '../errors';
import { useBlock } from '../hooks';
import type { SafetyTarget } from '../schemas';
import { ReportSheet } from './ReportSheet';

type Props = { target: SafetyTarget; testID: string; onBlocked?: () => void };

/** The "⋯" button with "Report" and "Block". The hooks run only while the menu is open. */
export function SafetyMenu({ target, testID, onBlocked }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={t('safety.more', { name: target.name })}
        onPress={() => setOpen(true)}
        className="min-h-touch min-w-touch items-center justify-center"
      >
        <Text className="text-xl font-bold text-text">⋯</Text>
      </Pressable>
      {open ? <SafetySheet target={target} onBlocked={onBlocked} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function SafetySheet({
  target,
  onBlocked,
  onClose,
}: {
  target: SafetyTarget;
  onBlocked?: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const block = useBlock();
  const [reporting, setReporting] = useState(false);
  const company = target.type === 'company';

  const confirmBlock = () =>
    Alert.alert(
      t(company ? 'safety.confirmBlockCompany' : 'safety.confirmBlockWorker', { name: target.name }),
      t(company ? 'safety.blockCompanyBody' : 'safety.blockWorkerBody'),
      [
        { text: t('safety.cancel'), style: 'cancel' },
        {
          text: t('safety.block'),
          style: 'destructive',
          onPress: () =>
            block.mutate(target, {
              onSuccess: () => {
                onClose();
                onBlocked?.();
              },
            }),
        },
      ],
    );

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <Screen>
        {reporting ? (
          <ReportSheet target={target} onClose={onClose} />
        ) : (
          <View testID="safety-menu">
            <Text variant="title" className="mb-6">
              {target.name}
            </Text>
            <Button
              testID="safety-report"
              variant="secondary"
              title={t(company ? 'safety.reportCompany' : 'safety.report')}
              onPress={() => setReporting(true)}
              className="mb-2"
            />
            <Button
              testID="safety-block"
              variant="secondary"
              title={t(company ? 'safety.blockCompany' : 'safety.block')}
              loading={block.isPending}
              onPress={confirmBlock}
              className="mb-2"
            />
            {block.isError ? (
              <Text variant="error" className="mb-2" testID="safety-error">
                {t(mapSafetyError(block.error).key)}
              </Text>
            ) : null}
            <Button testID="safety-close" variant="ghost" title={t('safety.cancel')} onPress={onClose} />
          </View>
        )}
      </Screen>
    </Modal>
  );
}
