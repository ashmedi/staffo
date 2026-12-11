import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, RefreshControl, View } from 'react-native';

import { Button, Screen, Text, Toast } from '@/components/ui';
import { useAvatarUrls, useRefreshAvatars } from '@/features/avatars/hooks';
import { usePositionLabel } from '@/features/catalog/usePositionLabel';
import { formatSchedule } from '@/features/requests/format';
import { useMyRequest } from '@/features/requests/hooks';
import { requestIdSchema } from '@/features/requests/schemas';
import { colors } from '@/theme/tokens';

import { mapMatchingError, type MatchingErrorKey } from '../errors';
import { useDismissWorker, useInviteWorker, useSearchWorkers } from '../hooks';
import { SEARCH_LIMIT } from '../schemas';
import { WorkerCard } from './WorkerCard';

type Pending = Record<string, 'invite' | 'dismiss'>;

/** "Matching workers" of an open request, with Invite and Dismiss on every card. */
export function WorkersList({ id }: { id: string | undefined }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const requestId = requestIdSchema.safeParse(id).success ? id : undefined;
  const request = useMyRequest(requestId);
  const positionLabel = usePositionLabel();
  const search = useSearchWorkers(requestId);
  const avatars = useAvatarUrls(search.data?.map((w) => w.worker_id) ?? []);
  const refreshAvatars = useRefreshAvatars();
  const invite = useInviteWorker(requestId ?? '');
  const dismiss = useDismissWorker(requestId ?? '');

  const [pending, setPending] = useState<Pending>({});
  // Synchronous lock, so a double tap cannot send two requests for one worker.
  const inFlight = useRef(new Set<string>());
  const [toast, setToast] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<MatchingErrorKey | null>(null);
  const hideToast = useCallback(() => setToast(null), []);

  const searchError = search.isError ? mapMatchingError(search.error) : null;
  const notFound = !requestId || searchError?.notFound === true;
  useEffect(() => {
    // The request or invitation does not exist (any more): back to the requests list.
    if (notFound) router.replace('/');
  }, [notFound, router]);

  const run = async (workerId: string, action: 'invite' | 'dismiss', name: string) => {
    if (inFlight.current.has(workerId)) return;
    inFlight.current.add(workerId);
    setErrorKey(null);
    setPending((p) => ({ ...p, [workerId]: action }));
    try {
      if (action === 'invite') {
        await invite.mutateAsync(workerId);
        setToast(t('matching.workers.invited', { name }));
      } else {
        await dismiss.mutateAsync(workerId);
      }
    } catch (error) {
      const info = mapMatchingError(error);
      if (info.notFound) router.replace('/');
      else setErrorKey(info.key);
    } finally {
      inFlight.current.delete(workerId);
      setPending(({ [workerId]: _done, ...rest }) => rest);
    }
  };

  const workers = search.data ?? [];
  const nameOf = (workerId: string) => workers.find((w) => w.worker_id === workerId)?.first_name ?? '';
  const backToDetails = () => router.replace({ pathname: '/requests/[id]', params: { id: requestId as string } });

  const header = (
    <View className="mb-4">
      <View className="mb-2 flex-row items-center">
        <Button testID="workers-back" variant="ghost" title={t('common.back')} onPress={() => router.back()} />
      </View>
      <Text variant="title">{t('matching.workers.title')}</Text>
      {request.data ? (
        <Text variant="caption" className="mt-1" testID="workers-summary">
          {`${positionLabel(request.data.position_id)} · ${formatSchedule(request.data, i18n.language, t('requests.format.from'))} · ${t(
            'requests.format.rate',
            { rate: request.data.rate },
          )}`}
        </Text>
      ) : null}
    </View>
  );

  if (notFound) return null;

  if (search.isPending) {
    return (
      <Screen>
        {header}
        <ActivityIndicator color={colors.text} className="mt-8" accessibilityLabel={t('common.loading')} />
      </Screen>
    );
  }

  if (searchError?.notOpen) {
    return (
      <Screen>
        {header}
        <View testID="workers-not-open" className="mt-4">
          <Text variant="heading">{t('matching.workers.notOpen')}</Text>
          <Text variant="caption" className="mb-4 mt-2">
            {t('matching.workers.notOpenBody')}
          </Text>
          <Button testID="workers-to-details" title={t('matching.workers.toDetails')} onPress={backToDetails} />
        </View>
      </Screen>
    );
  }

  // A failed refresh keeps the list that is already on screen (the message is shown above it).
  if (search.isError && !search.data) {
    return (
      <Screen>
        {header}
        <View testID="workers-error" className="mt-4">
          <Text variant="error">{t(searchError?.key ?? 'common.errors.unknown')}</Text>
          <Button
            testID="workers-retry"
            variant="ghost"
            title={t('common.retry')}
            onPress={() => void search.refetch()}
            className="self-start"
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={search.isRefetching}
          onRefresh={() => {
            void search.refetch();
            void refreshAvatars();
          }}
        />
      }
    >
      {header}
      {toast ? (
        <View className="mb-4">
          <Toast testID="workers-toast" message={toast} onHide={hideToast} />
        </View>
      ) : null}
      {searchError ? (
        <Text variant="error" className="mb-4" testID="workers-refresh-error">
          {t(searchError.key)}
        </Text>
      ) : null}
      {errorKey ? (
        <Text variant="error" className="mb-4" testID="workers-action-error">
          {t(errorKey)}
        </Text>
      ) : null}

      {workers.length === 0 ? (
        <View testID="workers-empty" className="mt-4">
          <Text variant="heading">{t('matching.workers.empty')}</Text>
          <Text variant="caption" className="mt-2">
            {t('matching.workers.emptyHint')}
          </Text>
        </View>
      ) : (
        <>
          {workers.length >= SEARCH_LIMIT ? (
            <Text variant="caption" className="mb-4" testID="workers-limit-note">
              {t('matching.workers.limitNote')}
            </Text>
          ) : null}
          {workers.map((worker) => (
            <WorkerCard
              key={worker.worker_id}
              worker={worker}
              avatarUrl={avatars[worker.worker_id]}
              pending={pending[worker.worker_id] ?? null}
              onInvite={(workerId) => void run(workerId, 'invite', nameOf(workerId))}
              onDismiss={(workerId) => void run(workerId, 'dismiss', nameOf(workerId))}
            />
          ))}
        </>
      )}
    </Screen>
  );
}
