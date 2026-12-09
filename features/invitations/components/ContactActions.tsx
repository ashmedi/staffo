import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { Button, Text } from '@/components/ui';

import { smsUrl, telUrl, whatsappUrl } from '../contactLinks';

type Props = {
  firstName: string;
  phone: string;
  /** Makes the testIDs unique: `contact-call-<id>`, `contact-whatsapp-<id>`, `contact-sms-<id>`, `contact-copy-<id>`. */
  id: string | number;
};

type Message = 'copied' | 'copyFailed' | 'openFailed';

/**
 * Call, WhatsApp, SMS and Copy for one contact. The app only opens the right app with the number;
 * links are built at press time and the number is never logged. A malformed number keeps only Copy.
 */
export function ContactActions({ firstName, phone, id }: Props) {
  const { t } = useTranslation();
  const [message, setMessage] = useState<Message | null>(null);

  const open = async (url: string | null) => {
    if (url === null) return;
    setMessage(null);
    try {
      await Linking.openURL(url);
    } catch {
      setMessage('openFailed');
    }
  };
  const copy = async () => {
    setMessage(null);
    try {
      await Clipboard.setStringAsync(phone);
      setMessage('copied');
    } catch {
      setMessage('copyFailed');
    }
  };

  // Two per row (a small phone has no room for four), each with a 44x44 pt touch target (Button).
  const cell = 'min-w-[40%] flex-grow';
  const call = telUrl(phone);
  const whatsapp = whatsappUrl(phone);
  const sms = smsUrl(phone);

  return (
    <View>
      <View className="flex-row flex-wrap gap-2">
        {call ? (
          <Button
            testID={`contact-call-${id}`}
            className={cell}
            title={t('invitations.contact.call')}
            accessibilityLabel={t('invitations.contact.callLabel', { name: firstName })}
            onPress={() => void open(call)}
          />
        ) : null}
        {whatsapp ? (
          <Button
            testID={`contact-whatsapp-${id}`}
            className={cell}
            variant="secondary"
            title={t('invitations.contact.whatsapp')}
            accessibilityLabel={t('invitations.contact.whatsappLabel', { name: firstName })}
            onPress={() => void open(whatsapp)}
          />
        ) : null}
        {sms ? (
          <Button
            testID={`contact-sms-${id}`}
            className={cell}
            variant="secondary"
            title={t('invitations.contact.sms')}
            accessibilityLabel={t('invitations.contact.smsLabel', { name: firstName })}
            onPress={() => void open(sms)}
          />
        ) : null}
        <Button
          testID={`contact-copy-${id}`}
          className={cell}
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
