import { InvitationsTab } from '@/features/invitations/components/InvitationsTab';
import { RoleOnly } from '@/features/profile/components/RoleOnly';

export default function InvitationsTabRoute() {
  return (
    <RoleOnly role="worker">
      <InvitationsTab />
    </RoleOnly>
  );
}
