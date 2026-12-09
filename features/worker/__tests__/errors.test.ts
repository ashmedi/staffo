import { mapWorkerError } from '../errors';

describe('mapWorkerError', () => {
  it.each([
    ['invalid_phone', 'worker.errors.invalidPhone', 'phone', 4],
    ['weekdays_required', 'worker.errors.weekdaysRequired', 'weekdays', 3],
    ['date_required', 'worker.errors.dateRequired', 'availableFrom', 3],
    ['invalid_positions', 'worker.errors.invalidPositions', 'positions', 1],
  ])('%s -> field error', (message, key, field, step) => {
    expect(mapWorkerError({ message })).toMatchObject({ key, field, step });
  });

  it.each(['invalid_city', 'invalid_distance', 'invalid_rate', 'invalid_weekdays', 'invalid_status', 'bio_too_long'])(
    '%s -> generic banner',
    (message) => {
      expect(mapWorkerError({ message })).toEqual({ key: 'worker.errors.generic' });
    },
  );

  it('not_a_worker -> not a worker message', () => {
    expect(mapWorkerError({ message: 'not_a_worker' }).key).toBe('worker.errors.notWorker');
  });
  it('not_authenticated or 401 -> sign out', () => {
    expect(mapWorkerError({ message: 'not_authenticated' }).signOut).toBe(true);
    expect(mapWorkerError({ status: 401, message: 'x' }).signOut).toBe(true);
  });
  it('network failure and anything else', () => {
    expect(mapWorkerError({ message: 'TypeError: Network request failed' }).key).toBe('common.errors.network');
    expect(mapWorkerError({ message: 'boom' }).key).toBe('common.errors.unknown');
    expect(mapWorkerError(null).key).toBe('common.errors.unknown');
  });
});
