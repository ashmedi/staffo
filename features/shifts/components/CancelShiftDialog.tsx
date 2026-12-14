import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Modal, ScrollView, View } from 'react-native';

import { Button, SelectableCard, Text, TextField } from '@/components/ui';

import { mapShiftError, type ShiftErrorKey } from '../errors';
import { useCancelShift } from '../hooks';
import { isLateCancellation } from '../mappers';
import { NOTE_MAX_LENGTH, cancelReasons, cancelShiftSchema, type CancelReason, type CancelSide } from '../schemas';

export type CancelTarget = { matchId: string; startsAt: string };

type Props = {
  side: CancelSide;
  /** The shift being cancelled; null hides the dialog. */
  target: CancelTarget | null;
  onClose: () => void;
  onCancelled: () => void;
  /** The shift cannot be cancelled any more (started, already cancelled...). */
  onGone: (key: ShiftErrorKey) => void;
};

/** Reason (required), private note, warning when the shift is less than 24 hours away. */
export function CancelShiftDialog({ target, onClose, ...rest }: Props) {
  return (
    <Modal visible={target !== null} animationType="slide" transparent onRequestClose={onClose}>
      {/* Mounted only while open: every opening starts with an empty form. */}
      {target ? <Form target={target} onClose={onClose} {...rest} /> : null}
    </Modal>
  );
}

function Form({ side, target, onClose, onCancelled, onGone }: Props & { target: CancelTarget }) {
  const { t } = useTranslation();
  const cancel = useCancelShift();
  const [reason, setReason] = useState<CancelReason | null>(null);
  const [note, setNote] = useState('');

  const send = () => {
    const parsed = cancelShiftSchema(side).safeParse({ reason, note });
    if (!parsed.success || cancel.isPending) return;
    cancel.mutateAsync({ matchId: target.matchId, ...parsed.data }).then(onCancelled, (error) => {
      const info = mapShiftError(error);
      if (info.gone) onGone(info.key);
    });
  };

  return (
    <KeyboardAvoidingView className="flex-1 justify-end bg-text/50" behavior="padding">
      <View testID="cancel-dialog" className="max-h-full rounded-t-card bg-background">
        <ScrollView contentContainerClassName="p-6" keyboardShouldPersistTaps="handled">
          <Text variant="heading" className="mb-3">
            {t(`cancel.title.${side}`)}
          </Text>
          <Text className="mb-2 text-sm font-medium text-text">{t('cancel.reasonLabel')}</Text>
          <View accessibilityRole="radiogroup" className="mb-4 gap-2">
            {cancelReasons[side].map((value) => (
              <SelectableCard
                key={value}
                testID={`cancel-reason-${value}`}
                title={t(`cancel.reasons.${value}`)}
                selected={reason === value}
                onSelect={() => setReason(value)}
              />
            ))}
          </View>
          <TextField
            testID="cancel-note"
            label={t('cancel.note')}
            helper={t(`cancel.noteHelp.${side}`)}
            multiline
            counter={{ max: NOTE_MAX_LENGTH }}
            value={note}
            onChangeText={setNote}
          />
          {isLateCancellation(target.startsAt) ? (
            <View testID="cancel-warning" className="mb-4 rounded-card border border-warning bg-warning/20 p-4">
              <Text>{t(`cancel.warning.${side}`)}</Text>
            </View>
          ) : null}
          {cancel.isError ? (
            <Text variant="error" className="mb-4" testID="cancel-error">
              {t(mapShiftError(cancel.error).key)}
            </Text>
          ) : null}
          <Button
            testID="cancel-confirm"
            variant="danger"
            title={t(`cancel.confirm.${side}`)}
            disabled={reason === null}
            loading={cancel.isPending}
            onPress={send}
          />
          <Button
            testID="cancel-back"
            variant="ghost"
            title={t('common.back')}
            disabled={cancel.isPending}
            onPress={onClose}
            className="mt-2"
          />
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}
