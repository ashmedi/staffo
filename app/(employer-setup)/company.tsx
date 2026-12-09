import { useTranslation } from 'react-i18next';

import { CompanyWizardStep } from '@/features/employer/components/CompanyWizardStep';
import { CompanySection } from '@/features/employer/components/sections';

export default function CompanyStepScreen() {
  const { t } = useTranslation();
  return (
    <CompanyWizardStep step={1} title={t('employer.setup.company.title')}>
      <CompanySection />
    </CompanyWizardStep>
  );
}
