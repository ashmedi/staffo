import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';
import { DeleteAccountLink } from '@/features/account/components/DeleteAccountLink';
import { useSignOut } from '@/features/auth/hooks';

/** Onboarding must never trap the user. */
export function SignOutButton() {
  const { t } = useTranslation();
  const signOut = useSignOut();
  return (
    <>
      <Button
        testID="onboarding-sign-out"
        variant="ghost"
        title={t('home.signOut')}
        loading={signOut.isPending}
        onPress={() => signOut.mutate()}
      />
      <DeleteAccountLink />
    </>
  );
}
