import { useTranslation } from 'react-i18next';

import { AreaSection } from '@/features/worker/components/AreaSection';
import { WizardStep } from '@/features/worker/components/WizardStep';

export default function AreaScreen() {
  const { t } = useTranslation();
  return (
    <WizardStep step={2} title={t('worker.setup.area.title')}>
      <AreaSection />
    </WizardStep>
  );
}
