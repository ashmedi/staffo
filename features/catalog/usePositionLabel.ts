import { useTranslation } from 'react-i18next';

import { usePositions } from './hooks';

/** Translated position name for an id (database name as fallback, '…' while loading). */
export function usePositionLabel() {
  const { t } = useTranslation();
  const positions = usePositions();
  return (id: number): string => {
    const position = positions.data?.find((p) => p.id === id);
    return position ? t(`positions.${position.slug}`, { defaultValue: position.name }) : '…';
  };
}
