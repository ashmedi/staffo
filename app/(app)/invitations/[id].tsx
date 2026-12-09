import { useLocalSearchParams } from 'expo-router';

import { InvitationDetails } from '@/features/invitations/components/InvitationDetails';

export default function InvitationDetailsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <InvitationDetails id={id} />;
}
