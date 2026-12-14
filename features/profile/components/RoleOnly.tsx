import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { useMyProfile } from '../hooks';

/** Guards a tab screen: the other role is sent to Start. */
export function RoleOnly({ role, children }: { role: 'worker' | 'employer'; children: ReactNode }) {
  return useMyProfile().data?.role === role ? children : <Redirect href="/" />;
}
