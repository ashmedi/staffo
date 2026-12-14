import { CompanyTab } from '@/features/employer/components/CompanyTab';
import { RoleOnly } from '@/features/profile/components/RoleOnly';

export default function CompanyTabRoute() {
  return (
    <RoleOnly role="employer">
      <CompanyTab />
    </RoleOnly>
  );
}
