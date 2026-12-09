import { useTranslation } from 'react-i18next';

import { CompanyWizardStep } from '@/features/employer/components/CompanyWizardStep';
import { VenueSection } from '@/features/employer/components/sections';

export default function LocationStepScreen() {
  const { t } = useTranslation();
  return (
    <CompanyWizardStep step={2} title={t('employer.setup.location.title')}>
      <VenueSection />
    </CompanyWizardStep>
  );
}
