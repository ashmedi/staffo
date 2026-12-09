import { useTranslation } from 'react-i18next';

import { Badge, type BadgeTone } from '@/components/ui';

import type { RequestStatus } from '../constants';

const tone: Record<RequestStatus, BadgeTone> = {
  open: 'success',
  filled: 'info',
  cancelled: 'neutral',
  expired: 'warning',
};

/** Green open, blue filled, grey cancelled, amber expired. */
export function StatusBadge({ status, testID }: { status: RequestStatus; testID?: string }) {
  const { t } = useTranslation();
  return <Badge testID={testID} tone={tone[status]} label={t(`requests.status.${status}`)} />;
}
