import { useLocalSearchParams } from 'expo-router';

import { WorkersList } from '@/features/matching/components/WorkersList';

export default function MatchingWorkersScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <WorkersList id={id} />;
}
