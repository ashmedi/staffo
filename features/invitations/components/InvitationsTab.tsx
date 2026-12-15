import { RefreshControl } from 'react-native';

import { Screen } from '@/components/ui';

import { useMyInvitations } from '../hooks';
import { WorkerInvitations } from './WorkerInvitations';

/** The worker's Zaproszenia tab: the inbox from spec 07. */
export function InvitationsTab() {
  const invitations = useMyInvitations();
  return (
    <Screen
      tab
      logo
      refreshControl={
        <RefreshControl refreshing={invitations.isRefetching} onRefresh={() => void invitations.refetch()} />
      }
    >
      <WorkerInvitations />
    </Screen>
  );
}
