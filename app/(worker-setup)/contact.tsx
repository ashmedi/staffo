import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ContactSection } from '@/features/worker/components/ContactSection';
import { useSubmitWorkerForm } from '@/features/worker/components/useSubmitWorkerForm';
import { WizardStep, stepRoutes } from '@/features/worker/components/WizardStep';

export default function ContactScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  // On success the profile query is refetched and the route guard moves the user to the app.
  const { submit, isPending, bannerKey } = useSubmitWorkerForm({
    onErrorStep: (step) => step !== 4 && router.navigate(stepRoutes[step]),
  });

  return (
    <WizardStep
      step={4}
      title={t('worker.setup.contact.title')}
      finish={{ onPress: submit, loading: isPending, errorKey: bannerKey }}
    >
      <ContactSection />
    </WizardStep>
  );
}
