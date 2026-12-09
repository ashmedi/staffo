import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { Button, Text } from '@/components/ui';

type Props = {
  firstName: string;
  phone: string;
  /** Makes the testIDs unique: `contact-phone-<id>`, `contact-call-<id>`, `contact-copy-<id>`. */
  id: string | number;
};

/** A person to contact: name, phone, "Call" (opens the dialer) and "Copy". The number is never logged. */
export function ContactCard({ firstName, phone, id }: Props) {
  const { t } = useTranslation();
  const [message, setMessage] = useState<'copied' | 'callFailed' | null>(null);

  const call = async () => {
    setMessage(null);
    try {
      await Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`);
    } catch {
      setMessage('callFailed');
    }
  };
  const copy = async () => {
    setMessage(null);
    try {
      await Clipboard.setStringAsync(phone);
      setMessage('copied');
    } catch {
      setMessage('callFailed');
    }
  };

  return (
    <View testID={`contact-card-${id}`} className="mb-3 rounded-card border border-border bg-surface p-4">
      <Text variant="heading">{firstName}</Text>
      <Text testID={`contact-phone-${id}`} selectable className="mt-1">
        {phone}
      </Text>
      <View className="mt-3 flex-row gap-2">
        <Button
          testID={`contact-call-${id}`}
          className="flex-1"
          title={t('invitations.contact.call')}
          accessibilityLabel={t('invitations.contact.callLabel', { name: firstName })}
          onPress={() => void call()}
        />
        <Button
          testID={`contact-copy-${id}`}
          className="flex-1"
          variant="secondary"
          title={t('invitations.contact.copy')}
          accessibilityLabel={t('invitations.contact.copyLabel', { name: firstName })}
          onPress={() => void copy()}
        />
      </View>
      {message ? (
        <Text
          variant={message === 'copied' ? 'caption' : 'error'}
          className="mt-2"
          accessibilityLiveRegion="polite"
          testID={`contact-message-${id}`}
        >
          {t(`invitations.contact.${message}`)}
        </Text>
      ) : null}
    </View>
  );
}
