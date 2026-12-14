import { RequestsTab } from '@/features/requests/components/RequestsTab';
import { RoleOnly } from '@/features/profile/components/RoleOnly';

export default function RequestsTabRoute() {
  return (
    <RoleOnly role="employer">
      <RequestsTab />
    </RoleOnly>
  );
}
