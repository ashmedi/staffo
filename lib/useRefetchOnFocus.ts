import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

/** Refetches when the screen regains focus. The first focus is skipped: the query has just loaded. */
export function useRefetchOnFocus(refetch: () => unknown) {
  const skipFirst = useRef(true);
  const latest = useRef(refetch);
  latest.current = refetch;

  useFocusEffect(
    useCallback(() => {
      if (skipFirst.current) skipFirst.current = false;
      else void latest.current();
    }, []),
  );
}
