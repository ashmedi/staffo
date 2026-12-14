import { MyShifts } from '@/features/shifts/components/MyShifts';
import { RoleOnly } from '@/features/profile/components/RoleOnly';

export default function ShiftsTabRoute() {
  return (
    <RoleOnly role="worker">
      <MyShifts />
    </RoleOnly>
  );
}
