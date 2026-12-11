import { fireEvent, render, screen } from '@testing-library/react-native';

import { WorkerCard } from '../components/WorkerCard';
import { worker } from '../__fixtures__';

const noop = () => {};

describe('WorkerCard', () => {
  it('shows name, experience range, availability, rate and the confirmation date', async () => {
    await render(<WorkerCard worker={worker()} pending={null} onInvite={noop} onDismiss={noop} />);
    expect(screen.getByTestId('worker-name-w1')).toHaveTextContent(/Michał/);
    expect(screen.getByText(/Doświadczenie: 2-5 lat/)).toBeOnTheScreen();
    expect(screen.getByTestId('worker-availability-w1')).toHaveTextContent(/Dostępny teraz/);
    expect(screen.getByTestId('worker-rate-w1')).toHaveTextContent(/od 30 zł\/h/);
    expect(screen.getByTestId('worker-confirmed-w1')).toHaveTextContent(/Ostatnio potwierdzono:.*2026/);
  });

  it('shows the photo when there is one, and initials otherwise', async () => {
    const { rerender } = await render(<WorkerCard worker={worker()} pending={null} onInvite={noop} onDismiss={noop} />);
    expect(screen.getByTestId('worker-avatar-w1-initial', { includeHiddenElements: true })).toHaveTextContent('M');
    await rerender(
      <WorkerCard worker={worker()} avatarUrl="https://signed/w1" pending={null} onInvite={noop} onDismiss={noop} />,
    );
    expect(screen.getByLabelText('Zdjęcie: Michał')).toBeOnTheScreen();
  });

  it('shows "Rate not specified" without a minimum rate', async () => {
    await render(<WorkerCard worker={worker({ rate_min: null })} pending={null} onInvite={noop} onDismiss={noop} />);
    expect(screen.getByTestId('worker-rate-w1')).toHaveTextContent(/Stawka do ustalenia/);
  });

  it('shows the weekdays of a side-jobs worker and the date of a from-date worker', async () => {
    const { unmount } = await render(
      <WorkerCard worker={worker({ status: 'side_jobs', weekdays: [5, 6] })} pending={null} onInvite={noop} onDismiss={noop} />,
    );
    expect(screen.getByTestId('worker-availability-w1')).toHaveTextContent(/Pt, So/);
    await unmount();
    await render(
      <WorkerCard worker={worker({ status: 'from_date', available_from: '2026-12-20' })} pending={null} onInvite={noop} onDismiss={noop} />,
    );
    expect(screen.getByTestId('worker-availability-w1')).toHaveTextContent(/^Od .*20/);
  });

  it('never shows a phone number, distance or match percentage', async () => {
    await render(
      <WorkerCard
        worker={{ ...worker(), phone: '+48500100200', distance_km: 3, score: 93 } as never}
        pending={null}
        onInvite={noop}
        onDismiss={noop}
      />,
    );
    expect(screen.queryByText(/\+48|km|%/)).toBeNull();
  });

  it('calls the handlers with the worker id', async () => {
    const onInvite = jest.fn();
    const onDismiss = jest.fn();
    await render(<WorkerCard worker={worker()} pending={null} onInvite={onInvite} onDismiss={onDismiss} />);
    await fireEvent.press(screen.getByTestId('worker-invite-w1'));
    await fireEvent.press(screen.getByTestId('worker-dismiss-w1'));
    expect(onInvite).toHaveBeenCalledWith('w1');
    expect(onDismiss).toHaveBeenCalledWith('w1');
  });

  it.each(['invite', 'dismiss'] as const)('disables both buttons while "%s" runs', async (pending) => {
    const onInvite = jest.fn();
    const onDismiss = jest.fn();
    await render(<WorkerCard worker={worker()} pending={pending} onInvite={onInvite} onDismiss={onDismiss} />);
    expect(screen.getByTestId('worker-invite-w1').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId('worker-dismiss-w1').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('worker-invite-w1'));
    await fireEvent.press(screen.getByTestId('worker-dismiss-w1'));
    expect(onInvite).not.toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('has accessible button labels with the worker name', async () => {
    await render(<WorkerCard worker={worker()} pending={null} onInvite={noop} onDismiss={noop} />);
    expect(screen.getByLabelText('Zaproś: Michał')).toBeOnTheScreen();
    expect(screen.getByLabelText('Odrzuć: Michał')).toBeOnTheScreen();
  });

  describe('description', () => {
    const lines = (n: number) => ({ nativeEvent: { lines: Array.from({ length: n }, () => ({})) } });

    it('is not shown without a bio', async () => {
      await render(<WorkerCard worker={worker()} pending={null} onInvite={noop} onDismiss={noop} />);
      expect(screen.queryByTestId('worker-bio-w1')).toBeNull();
    });

    it('has no "More" toggle when it fits in three lines', async () => {
      await render(<WorkerCard worker={worker({ bio: 'Krótki opis' })} pending={null} onInvite={noop} onDismiss={noop} />);
      await fireEvent(screen.getByTestId('worker-bio-w1'), 'textLayout', lines(2));
      expect(screen.queryByTestId('worker-bio-w1-toggle')).toBeNull();
      expect(screen.getByTestId('worker-bio-w1').props.numberOfLines).toBe(3);
    });

    it('clamps a long description to three lines and expands it with "More"', async () => {
      await render(<WorkerCard worker={worker({ bio: 'Długi opis '.repeat(60) })} pending={null} onInvite={noop} onDismiss={noop} />);
      await fireEvent(screen.getByTestId('worker-bio-w1'), 'textLayout', lines(7));
      expect(screen.getByTestId('worker-bio-w1').props.numberOfLines).toBe(3);
      expect(screen.getByTestId('worker-bio-w1-toggle')).toHaveTextContent(/Więcej/);

      await fireEvent.press(screen.getByTestId('worker-bio-w1-toggle'));
      expect(screen.getByTestId('worker-bio-w1').props.numberOfLines).toBeUndefined();
      expect(screen.getByTestId('worker-bio-w1-toggle')).toHaveTextContent(/Mniej/);

      await fireEvent.press(screen.getByTestId('worker-bio-w1-toggle'));
      expect(screen.getByTestId('worker-bio-w1').props.numberOfLines).toBe(3);
    });
  });
});
