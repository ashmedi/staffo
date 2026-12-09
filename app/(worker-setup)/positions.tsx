import { useTranslation } from 'react-i18next';

import { PositionsSection } from '@/features/worker/components/PositionsSection';
import { WizardStep } from '@/features/worker/components/WizardStep';

export default function PositionsScreen() {
  const { t } = useTranslation();
  return (
    <WizardStep step={1} title={t('worker.setup.positions.title')}>
      <PositionsSection />
    </WizardStep>
  );
}
