import { useTranslation } from 'react-i18next';

import { AvailabilitySection } from '@/features/worker/components/AvailabilitySection';
import { WizardStep } from '@/features/worker/components/WizardStep';

export default function AvailabilityScreen() {
  const { t } = useTranslation();
  return (
    <WizardStep step={3} title={t('worker.setup.availability.title')}>
      <AvailabilitySection />
    </WizardStep>
  );
}
