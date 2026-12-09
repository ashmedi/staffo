import { EmployerHome } from '@/features/employer/components/EmployerHome';
import { useMyProfile } from '@/features/profile/hooks';
import { WorkerHome } from '@/features/worker/components/WorkerHome';

/** Role-specific home: workers get the profile summary (spec 03), employers the company card (spec 04). */
export default function HomeScreen() {
  const profile = useMyProfile();
  const firstName = profile.data?.first_name?.trim();
  const role = profile.data?.role;

  // The route guard only lets users with a role into this area.
  return role === 'employer' ? (
    <EmployerHome firstName={firstName} role={role} />
  ) : (
    <WorkerHome firstName={firstName} role="worker" />
  );
}
