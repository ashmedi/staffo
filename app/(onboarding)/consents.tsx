import { Redirect, useLocalSearchParams } from 'expo-router';

import { ConsentsStep } from '@/features/onboarding/components/ConsentsStep';
import { consentsParamsSchema } from '@/features/onboarding/schemas';

export default function ConsentsScreen() {
  const params = useLocalSearchParams();
  const parsed = consentsParamsSchema.safeParse(params);
  // Missing or invalid role (for example a hand-typed link): back to step 1.
  if (!parsed.success) return <Redirect href="/role" />;
  return <ConsentsStep role={parsed.data.role} />;
}
