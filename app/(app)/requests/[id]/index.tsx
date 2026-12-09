import { useLocalSearchParams } from 'expo-router';

import { RequestDetails } from '@/features/requests/components/RequestDetails';

export default function RequestDetailsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <RequestDetails id={id} />;
}
