import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, RefreshControl, View } from 'react-native';

import { Badge, Button, Screen, Text, Toast } from '@/components/ui';
import { usePositionLabel } from '@/features/catalog/usePositionLabel';
import { formatDateTime } from '@/features/matching/format';
import { formatSchedule } from '@/features/requests/format';
import { SafetyMenu } from '@/features/safety/components/SafetyMenu';
import { CancelShiftDialog } from '@/features/shifts/components/CancelShiftDialog';
import { ShiftActions } from '@/features/shifts/components/ShiftActions';
import type { ShiftErrorKey } from '@/features/shifts/errors';
import { hasNotStarted } from '@/features/shifts/mappers';
import { colors } from '@/theme/tokens';

import { mapInvitationError, type InvitationErrorKey } from '../errors';
import { useInvitation, useMatchContacts, useRespondMatch } from '../hooks';
import { effectiveStatus, statusView } from '../mappers';
import { matchIdSchema, type MyInvitation } from '../schemas';
import { ContactCard } from './ContactCard';

function Row({ label, value, testID }: { label: string; value: string; testID?: string }) {
  return (
    <View className="mb-4">
      <Text variant="caption">{label}</Text>
      <Text testID={testID}>{value}</Text>
    </View>
  );
}

export function InvitationDetails({ id }: { id: string | undefined }) {
  const { t } = useTranslation();
  const router = useRouter();
  const validId = matchIdSchema.safeParse(id).success ? id : undefined;
  const invitation = useInvitation(validId);

  const goHome = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router]);

  if (validId && invitation.isPending) {
    return (
      <Screen scroll={false} centered>
        <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
      </Screen>
    );
  }
  if (validId && invitation.isError) {
    return (
      <Screen scroll={false} centered>
        <View testID="invitation-error">
          <Text variant="error" className="mb-4">
            {t(mapInvitationError(invitation.error).key)}
          </Text>
          <Button testID="invitation-retry" title={t('common.retry')} onPress={() => void invitation.refetch()} />
          <Button testID="invitation-back" variant="ghost" title={t('common.back')} onPress={goHome} className="mt-2" />
        </View>
      </Screen>
    );
  }
  // `null` (it does not exist or is not the caller's) or an invalid id.
  if (!validId || !invitation.data) {
    return (
      <Screen scroll={false} centered>
        <View testID="invitation-not-found">
          <Text variant="title">{t('invitations.details.notFound')}</Text>
          <Text variant="caption" className="mb-6 mt-2">
            {t('invitations.details.notFoundBody')}
          </Text>
          <Button testID="invitation-back" title={t('common.back')} onPress={goHome} />
        </View>
      </Screen>
    );
  }
  return (
    <Details
      invitation={invitation.data}
      onRefresh={() => void invitation.refetch()}
      refreshing={invitation.isRefetching}
      goHome={goHome}
    />
  );
}

function Details({
  invitation,
  onRefresh,
  refreshing,
  goHome,
}: {
  invitation: MyInvitation;
  onRefresh: () => void;
  refreshing: boolean;
  goHome: () => void;
}) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const positionLabel = usePositionLabel();
  const respond = useRespondMatch();
  const [errorKey, setErrorKey] = useState<InvitationErrorKey | ShiftErrorKey | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const hideToast = useCallback(() => setToast(null), []);

  const status = effectiveStatus(invitation);
  const view = statusView(status);
  const contacts = useMatchContacts(invitation.match_id, view.showContact);
  const id = invitation.match_id;
  const position = positionLabel(invitation.request.position_id);
  const address = `${invitation.location.address}, ${invitation.location.city}`;
  const isActiveShift = status === 'accepted' && hasNotStarted(invitation.request.starts_at);

  // Contact details are gone (the server said so): show what the invitation really is now.
  const contactsGone = contacts.isError && mapInvitationError(contacts.error).hideContact;
  const contactsFailed = contacts.isError && !contactsGone;

  const answer = (accept: boolean) => {
    setErrorKey(null);
    respond.mutateAsync({ id, accept }).then(
      () => {
        if (accept) setToast(t('invitations.accepted'));
        else goHome();
      },
      (error) => {
        const info = mapInvitationError(error);
        if (info.notFound) router.replace('/');
        else setErrorKey(info.key);
      },
    );
  };

  const confirmAccept = () =>
    Alert.alert(t('invitations.confirmAccept'), undefined, [
      { text: t('invitations.cancel'), style: 'cancel' },
      { text: t('invitations.confirm'), onPress: () => answer(true) },
    ]);

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <View className="mb-4 flex-row items-center justify-between">
        <Button testID="invitation-back" variant="ghost" title={t('common.back')} onPress={goHome} />
        <View className="flex-row items-center">
          <Badge testID="invitation-status" tone={view.tone} label={t(`invitations.status.${status}`)} />
          <SafetyMenu
            testID="invitation-menu"
            target={{ type: 'company', matchId: invitation.match_id, name: invitation.company.name }}
            onBlocked={goHome}
          />
        </View>
      </View>
      <Text variant="title" className="mb-1" testID="invitation-company">
        {invitation.company.name}
      </Text>
      <Text className="mb-6" testID="invitation-position">
        {positionLabel(invitation.request.position_id)}
      </Text>

      {toast ? (
        <View className="mb-4">
          <Toast testID="invitation-toast" message={toast} onHide={hideToast} />
        </View>
      ) : null}

      {view.banner ? (
        <View testID="invitation-banner" className="mb-4 rounded-card border border-border bg-surface p-4">
          <Text className="font-semibold">{t(`invitations.banner.${view.banner}`)}</Text>
          {invitation.cancel_reason ? (
            <Text className="mt-1" testID="invitation-cancel-reason">
              {t('cancel.reasonShown', { reason: t(`cancel.reasons.${invitation.cancel_reason}`) })}
            </Text>
          ) : null}
        </View>
      ) : null}

      <Row label={t('requests.form.cooperation')} value={t(`requests.cooperation.${invitation.request.cooperation}`)} />
      <Row
        label={t('requests.details.when')}
        value={formatSchedule(invitation.request, i18n.language, t('requests.format.from'))}
        testID="invitation-schedule"
      />
      <Row label={t('requests.form.rate')} value={t('requests.format.rate', { rate: invitation.request.rate })} />
      <Row
        label={t('requests.form.venue')}
        value={`${invitation.location.name}, ${invitation.location.address}, ${invitation.location.city}`}
      />
      {status === 'pending' ? (
        <Row
          label={t('invitations.details.expiresLabel')}
          value={formatDateTime(invitation.expires_at, i18n.language)}
          testID="invitation-expires"
        />
      ) : null}

      {errorKey ? (
        <Text variant="error" className="mb-4" testID="invitation-action-error">
          {t(errorKey)}
        </Text>
      ) : null}

      {view.canRespond ? (
        <View className="mt-2">
          <Button
            testID="invitation-accept"
            title={t('invitations.accept')}
            disabled={respond.isPending}
            loading={respond.isPending && respond.variables?.accept === true}
            onPress={confirmAccept}
            className="mb-2"
          />
          <Button
            testID="invitation-decline"
            variant="ghost"
            title={t('invitations.decline')}
            disabled={respond.isPending}
            loading={respond.isPending && respond.variables?.accept === false}
            onPress={() => answer(false)}
          />
        </View>
      ) : null}

      {view.showContact && !contactsGone ? (
        <View className="mt-2" testID="invitation-contacts">
          <Text variant="heading" className="mb-3">
            {t('invitations.contact.title')}
          </Text>
          {contacts.isPending ? (
            <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
          ) : contactsFailed ? (
            <View testID="contacts-error">
              <Text variant="error">{t(mapInvitationError(contacts.error).key)}</Text>
              <Button variant="ghost" title={t('common.retry')} onPress={() => void contacts.refetch()} className="self-start" />
            </View>
          ) : contacts.data && contacts.data.length > 0 ? (
            contacts.data.map((contact, index) => (
              <ContactCard key={index} id={index} firstName={contact.first_name} phone={contact.phone} />
            ))
          ) : (
            <Text variant="caption" testID="contacts-empty">
              {t('invitations.contact.none')}
            </Text>
          )}
        </View>
      ) : null}

      {isActiveShift ? (
        <ShiftActions
          event={{
            title: `${position} · ${invitation.company.name}`,
            startsAt: invitation.request.starts_at,
            endsAt: invitation.request.ends_at,
            location: address,
            notes: t('shifts.calendarNote', { venue: invitation.location.name }),
          }}
          address={address}
          onCancel={() => {
            setErrorKey(null);
            setCancelling(true);
          }}
        />
      ) : null}

      <CancelShiftDialog
        side="worker"
        target={cancelling ? { matchId: id, startsAt: invitation.request.starts_at } : null}
        onClose={() => setCancelling(false)}
        onCancelled={() => {
          setCancelling(false);
          goHome();
          Alert.alert(t('cancel.done.worker'));
        }}
        onGone={(key) => {
          setCancelling(false);
          setErrorKey(key);
        }}
      />
    </Screen>
  );
}
