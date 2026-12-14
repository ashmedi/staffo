import { EmployerStart } from '@/features/employer/components/EmployerStart';
import { useMyProfile } from '@/features/profile/hooks';
import { WorkerStart } from '@/features/worker/components/WorkerStart';

/** The Start tab, in its worker or employer variant. */
export default function StartTab() {
  const profile = useMyProfile();
  const firstName = profile.data?.first_name?.trim();

  // The route guard only lets users with a role into this area.
  return profile.data?.role === 'employer' ? (
    <EmployerStart firstName={firstName} />
  ) : (
    <WorkerStart firstName={firstName} />
  );
}
