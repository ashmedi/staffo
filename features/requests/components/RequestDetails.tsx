import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, RefreshControl, View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { useRefreshAvatars } from '@/features/avatars/hooks';
import { usePositionLabel } from '@/features/catalog/usePositionLabel';
import { InvitationsSection } from '@/features/matching/components/InvitationsSection';
import { contactsKey, invitationsKey } from '@/features/matching/hooks';
import { hasNotStarted, missingCount } from '@/features/shifts/mappers';
import { colors } from '@/theme/tokens';

import { mapRequestError, type RequestErrorKey } from '../errors';
import { formatSchedule } from '../format';
import { useCancelRequest, useMarkRequestFilled, useMyRequest } from '../hooks';
import { experienceKeyForMonths } from '../mappers';
import { requestIdSchema, type MyRequest } from '../schemas';
import { StatusBadge } from './StatusBadge';

export function RequestDetails({ id }: { id: string | undefined }) {
  const { t } = useTranslation();
  const router = useRouter();
  const validId = requestIdSchema.safeParse(id).success ? id : undefined;
  const request = useMyRequest(validId);

  if (validId && request.isPending) {
    return (
      <Screen scroll={false} centered>
        <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
      </Screen>
    );
  }
  const loadError = request.isError ? mapRequestError(request.error) : null;

  // The request could not be loaded (for example offline): say why and offer a retry.
  if (validId && !request.data && loadError && !loadError.notFound) {
    return (
      <Screen scroll={false} centered>
        <View testID="request-load-error">
          <Text variant="error" className="mb-6">
            {t(loadError.key)}
          </Text>
          <Button testID="request-retry" title={t('common.retry')} onPress={() => void request.refetch()} />
          <Button
            testID="request-back"
            variant="ghost"
            title={t('common.back')}
            onPress={() => router.back()}
            className="mt-2"
          />
        </View>
      </Screen>
    );
  }
  // `null` or an invalid id: "Request not found" with a way back.
  if (!validId || !request.data) {
    return (
      <Screen scroll={false} centered>
        <View testID="request-not-found">
          <Text variant="title">{t('requests.details.notFound')}</Text>
          <Text variant="caption" className="mb-6 mt-2">
            {t('requests.details.notFoundBody')}
          </Text>
          <Button testID="request-back" title={t('common.back')} onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }
  return (
    <Details
      request={request.data}
      onRefresh={() => request.refetch()}
      refreshing={request.isRefetching}
      // A failed refresh keeps the request on screen, with a message.
      refreshErrorKey={loadError?.key ?? null}
    />
  );
}

function Row({ label, value, testID }: { label: string; value: string; testID?: string }) {
  return (
    <View className="mb-4">
      <Text variant="caption">{label}</Text>
      <Text testID={testID}>{value}</Text>
    </View>
  );
}

function Details({
  request,
  onRefresh,
  refreshing,
  refreshErrorKey,
}: {
  request: MyRequest;
  onRefresh: () => unknown;
  refreshing: boolean;
  refreshErrorKey: RequestErrorKey | null;
}) {
  const queryClient = useQueryClient();
  const refreshAvatars = useRefreshAvatars();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const positionLabel = usePositionLabel();
  const cancel = useCancelRequest();
  const markFilled = useMarkRequestFilled();
  const [errorKey, setErrorKey] = useState<RequestErrorKey | null>(null);
  const busy = cancel.isPending || markFilled.isPending;

  const confirm = (message: string, confirmLabel: string, destructive: boolean, run: () => Promise<unknown>) => {
    Alert.alert(message, undefined, [
      { text: t('requests.details.confirmNo'), style: 'cancel' },
      {
        text: confirmLabel,
        style: destructive ? 'destructive' : 'default',
        onPress: () => {
          setErrorKey(null);
          // On `not_open` the hooks refetch the request; the screen shows its current status and a message.
          run().catch((error) => setErrorKey(mapRequestError(error).key));
        },
      },
    ]);
  };

  const isOpen = request.status === 'open';
  const venue = request.location;

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            void onRefresh();
            void queryClient.invalidateQueries({ queryKey: invitationsKey(request.id) });
            void queryClient.invalidateQueries({ queryKey: contactsKey(request.id) });
            void refreshAvatars();
          }}
        />
      }
    >
      <View className="mb-4 flex-row items-center justify-between">
        <Button testID="request-back" variant="ghost" title={t('common.back')} onPress={() => router.back()} />
        <StatusBadge status={request.status} testID="request-status" />
      </View>
      {refreshErrorKey ? (
        <Text variant="error" className="mb-4" testID="request-refresh-error">
          {t(refreshErrorKey)}
        </Text>
      ) : null}
      <Text variant="title" className="mb-6" testID="request-position">
        {positionLabel(request.position_id)}
      </Text>

      <Row label={t('requests.form.cooperation')} value={t(`requests.cooperation.${request.cooperation}`)} />
      <Row
        label={t('requests.details.when')}
        value={formatSchedule(request, i18n.language, t('requests.format.from'))}
        testID="request-schedule"
      />
      <Row label={t('requests.form.venue')} value={`${venue.name}, ${venue.address}, ${venue.city}`} />
      <Row label={t('requests.form.rate')} value={t('requests.format.rate', { rate: request.rate })} />
      <Row label={t('requests.form.headcount')} value={String(request.headcount)} />
      {missingCount(request) > 0 ? (
        <Text className="mb-4 font-semibold" testID="request-missing">
          {t('shifts.missing', { count: missingCount(request) })}
        </Text>
      ) : null}
      <Row
        label={t('requests.form.experience')}
        value={t(`requests.experience.${experienceKeyForMonths(request.min_experience_months)}`)}
      />

      {errorKey ? (
        <Text variant="error" className="mb-4" testID="request-action-error">
          {t(errorKey)}
        </Text>
      ) : null}

      {isOpen ? (
        <View className="mb-2">
          <Button
            testID="request-mark-filled"
            title={t('requests.details.markFilled')}
            loading={markFilled.isPending}
            disabled={busy}
            onPress={() =>
              confirm(t('requests.details.confirmFilled'), t('requests.details.confirmYes'), false, () =>
                markFilled.mutateAsync(request.id),
              )
            }
            className="mb-2"
          />
          <Button
            testID="request-cancel"
            variant="secondary"
            title={t('requests.details.cancel')}
            loading={cancel.isPending}
            disabled={busy}
            onPress={() =>
              confirm(t('requests.details.confirmCancel'), t('requests.details.confirmYes'), true, () =>
                cancel.mutateAsync(request.id),
              )
            }
          />
        </View>
      ) : null}

      <Button
        testID="request-similar"
        variant="secondary"
        title={t('requests.details.similar')}
        onPress={() => router.push({ pathname: '/requests/new', params: { from: request.id } })}
        className="mt-2"
      />
      <Button
        testID="request-find"
        title={t('requests.details.find')}
        disabled={!isOpen}
        onPress={() => router.push({ pathname: '/requests/[id]/workers', params: { id: request.id } })}
        className="mt-2"
      />

      <InvitationsSection
        requestId={request.id}
        headcount={request.headcount}
        startsAt={request.starts_at}
        canRemove={request.status !== 'cancelled' && hasNotStarted(request.starts_at)}
      />
    </Screen>
  );
}
