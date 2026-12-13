import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Alert } from 'react-native';

import * as api from '../api';
import { BlockedList } from '../components/BlockedList';
import { SafetyMenu } from '../components/SafetyMenu';
import { mapSafetyError } from '../errors';
import { blocksSchema, reportSchema } from '../schemas';

jest.mock('../api');
const report = jest.mocked(api.reportWorker);
const block = jest.mocked(api.blockCompany);
const list = jest.mocked(api.listMyBlocks);
const unblock = jest.mocked(api.unblockWorker);

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@/features/auth/hooks', () => ({ useSignOut: () => ({ mutate: jest.fn() }) }));

const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((c) => c.clear()));
function Wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

const confirmAlert = () => jest.mocked(Alert.alert).mock.calls.at(-1)?.[2]?.[1]?.onPress?.();

describe('safety rules', () => {
  it('requires a known reason and limits the details', () => {
    expect(reportSchema.safeParse({ reason: null, details: '' }).success).toBe(false);
    expect(reportSchema.safeParse({ reason: 'spam', details: 'x'.repeat(1001) }).success).toBe(false);
    expect(reportSchema.parse({ reason: 'scam', details: '  text ' }).details).toBe('text');
  });

  it('reads both shapes of the block list', () => {
    const parsed = blocksSchema.parse([
      { company_id: 'c1', name: 'Bar', created_at: 'x' },
      { worker_id: 'w1', first_name: 'Ola', created_at: 'x' },
    ]);
    expect(parsed).toEqual([
      { kind: 'company', id: 'c1', name: 'Bar' },
      { kind: 'worker', id: 'w1', name: 'Ola' },
    ]);
  });

  it.each([
    ['report_limit', 'safety.errors.reportLimit'],
    ['invalid_reason', 'safety.errors.invalid'],
    ['details_too_long', 'safety.errors.invalid'],
    ['worker_not_found', 'safety.errors.notFound'],
    ['match_not_found', 'safety.errors.notFound'],
  ])('maps %s', (message, key) => {
    expect(mapSafetyError({ message }).key).toBe(key);
  });
});

describe('SafetyMenu', () => {
  it('sends a report with the chosen reason', async () => {
    report.mockResolvedValue(undefined);
    await render(<SafetyMenu testID="menu" target={{ type: 'worker', id: 'w1', name: 'Ola' }} />, { wrapper: Wrapper });
    await fireEvent.press(screen.getByTestId('menu'));
    await fireEvent.press(screen.getByTestId('safety-report'));
    expect(screen.getByTestId('report-send')).toBeDisabled();
    await fireEvent.press(screen.getByTestId('report-reason-spam'));
    await fireEvent.changeText(screen.getByTestId('report-details'), ' too many ');
    await fireEvent.press(screen.getByTestId('report-send'));
    await waitFor(() => expect(screen.getByTestId('report-thanks')).toBeOnTheScreen());
    expect(report).toHaveBeenCalledWith('w1', 'spam', 'too many');
  });

  it('blocks a company only after confirmation', async () => {
    const onBlocked = jest.fn();
    block.mockResolvedValue(undefined);
    await render(
      <SafetyMenu testID="menu" target={{ type: 'company', matchId: 'm1', name: 'Bar' }} onBlocked={onBlocked} />,
      { wrapper: Wrapper },
    );
    await fireEvent.press(screen.getByTestId('menu'));
    await fireEvent.press(screen.getByTestId('safety-block'));
    expect(block).not.toHaveBeenCalled();
    confirmAlert();
    await waitFor(() => expect(onBlocked).toHaveBeenCalledTimes(1));
    expect(block).toHaveBeenCalledWith('m1');
  });
});

describe('BlockedList', () => {
  it('shows the empty state', async () => {
    list.mockResolvedValue([]);
    await render(<BlockedList />, { wrapper: Wrapper });
    await waitFor(() => expect(screen.getByTestId('blocked-empty')).toBeOnTheScreen());
  });

  it('unblocks and reloads the list', async () => {
    list.mockResolvedValueOnce([{ kind: 'worker', id: 'w1', name: 'Ola' }]).mockResolvedValue([]);
    unblock.mockResolvedValue(undefined);
    await render(<BlockedList />, { wrapper: Wrapper });
    await waitFor(() => expect(screen.getByTestId('unblock-w1')).toBeOnTheScreen());
    await fireEvent.press(screen.getByTestId('unblock-w1'));
    await waitFor(() => expect(screen.getByTestId('blocked-empty')).toBeOnTheScreen());
    expect(unblock).toHaveBeenCalledWith('w1');
  });
});
