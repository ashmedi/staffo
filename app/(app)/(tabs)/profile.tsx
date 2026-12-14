import { RoleOnly } from '@/features/profile/components/RoleOnly';
import { useMyProfile } from '@/features/profile/hooks';
import { WorkerProfileTab } from '@/features/worker/components/WorkerProfileTab';

export default function ProfileTabRoute() {
  const firstName = useMyProfile().data?.first_name?.trim();
  return (
    <RoleOnly role="worker">
      <WorkerProfileTab firstName={firstName} />
    </RoleOnly>
  );
}
