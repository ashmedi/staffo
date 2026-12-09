import { useQuery } from '@tanstack/react-query';

import { getCities, getPositions } from './api';

const ONE_DAY = 24 * 60 * 60 * 1000;

export function useCities() {
  return useQuery({ queryKey: ['cities'], queryFn: getCities, staleTime: ONE_DAY });
}

export function usePositions() {
  return useQuery({ queryKey: ['positions'], queryFn: getPositions, staleTime: ONE_DAY });
}
