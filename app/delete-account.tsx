import { useRouter } from 'expo-router';

import { DeleteAccountForm } from '@/features/account/components/DeleteAccountForm';

export default function DeleteAccountRoute() {
  const router = useRouter();
  return <DeleteAccountForm onCancel={() => (router.canGoBack() ? router.back() : router.replace('/'))} />;
}
