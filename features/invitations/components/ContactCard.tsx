import { View } from 'react-native';

import { Text } from '@/components/ui';

import { ContactActions } from './ContactActions';

type Props = {
  firstName: string;
  phone: string;
  /** Makes the testIDs unique (see `ContactActions`); the phone is `contact-phone-<id>`. */
  id: string | number;
};

/** A person to contact: name, phone and the contact actions. The number is never logged. */
export function ContactCard({ firstName, phone, id }: Props) {
  return (
    <View testID={`contact-card-${id}`} className="mb-3 rounded-card border border-border bg-surface p-4">
      <Text variant="heading">{firstName}</Text>
      <Text testID={`contact-phone-${id}`} selectable className="mb-3 mt-1">
        {phone}
      </Text>
      <ContactActions id={id} firstName={firstName} phone={phone} />
    </View>
  );
}
