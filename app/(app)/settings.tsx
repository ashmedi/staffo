import { AccountSections } from '@/features/account/components/AccountSections';
import { SettingsScreen } from '@/features/push/components/SettingsScreen';

export default function SettingsRoute() {
  return (
    <SettingsScreen>
      <AccountSections />
    </SettingsScreen>
  );
}
