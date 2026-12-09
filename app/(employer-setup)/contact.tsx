import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { CompanyWizardStep, companyStepRoutes } from '@/features/employer/components/CompanyWizardStep';
import { EmployerContactSection } from '@/features/employer/components/sections';
import { useSubmitCompanyForm } from '@/features/employer/components/useSubmitCompanyForm';
import { useRegisterCompany } from '@/features/employer/hooks';

export default function EmployerContactScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const register = useRegisterCompany();
  // On success the company query is refetched and the route guard moves the user on.
  const { submit, isPending, bannerKey } = useSubmitCompanyForm({
    save: register.mutateAsync,
    onErrorStep: (step) => step !== 3 && router.navigate(companyStepRoutes[step]),
  });

  return (
    <CompanyWizardStep
      step={3}
      title={t('employer.setup.contact.title')}
      finish={{ onPress: submit, loading: isPending, errorKey: bannerKey }}
    >
      <EmployerContactSection />
    </CompanyWizardStep>
  );
}
