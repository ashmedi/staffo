import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, View } from 'react-native';

import { Avatar, Badge, Button, Text } from '@/components/ui';
import { useAvatarUrls } from '@/features/avatars/hooks';
import { colors } from '@/theme/tokens';

import { ContactCard } from '@/features/invitations/components/ContactCard';
import { SafetyMenu } from '@/features/safety/components/SafetyMenu';

import { mapMatchingError, type MatchingErrorKey } from '../errors';
import { formatDateTime } from '../format';
import { useRequestContacts, useRequestInvitations, useWithdrawInvitation } from '../hooks';
import { acceptedCount, invitationView } from '../mappers';
import type { Invitation, RequestContact } from '../schemas';

/** "Invitations" on the request details: every invitation with its status; pending ones can be withdrawn. */
export function InvitationsSection({ requestId, headcount }: { requestId: string; headcount: number }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const invitations = useRequestInvitations(requestId);
  const contacts = useRequestContacts(requestId);
  const avatars = useAvatarUrls(invitations.data?.map((i) => i.worker_id) ?? []);
  const withdraw = useWithdrawInvitation(requestId);
  const [errorKey, setErrorKey] = useState<MatchingErrorKey | null>(null);

  // Refetch when the screen regains focus (for example when coming back from the workers screen).
  // The first focus is skipped: the query has just loaded.
  const skipFirst = useRef(true);
  const { refetch } = invitations;
  const { refetch: refetchContacts } = contacts;
  useFocusEffect(
    useCallback(() => {
      if (skipFirst.current) skipFirst.current = false;
      else {
        void refetch();
        void refetchContacts();
      }
    }, [refetch, refetchContacts]),
  );

  const confirmWithdraw = (invitation: Invitation) => {
    Alert.alert(t('matching.invitations.confirmWithdraw'), undefined, [
      { text: t('requests.details.confirmNo'), style: 'cancel' },
      {
        text: t('matching.invitations.withdraw'),
        style: 'destructive',
        onPress: () => {
          setErrorKey(null);
          withdraw.mutateAsync(invitation.match_id).catch((error) => {
            const info = mapMatchingError(error);
            if (info.notFound) router.replace('/');
            else setErrorKey(info.key);
          });
        },
      },
    ]);
  };

  return (
    <View className="mt-6" testID="invitations-section">
      <Text variant="heading" className="mb-1">
        {t('matching.invitations.title')}
      </Text>
      {invitations.data ? (
        <Text variant="caption" className="mb-3" testID="invitations-accepted-count">
          {t('invitations.employer.accepted', { count: acceptedCount(invitations.data), total: headcount })}
        </Text>
      ) : (
        <View className="mb-2" />
      )}

      {invitations.isPending ? (
        <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
      ) : invitations.isError ? (
        <View testID="invitations-error">
          <Text variant="error">{t(mapMatchingError(invitations.error).key)}</Text>
          <Button variant="ghost" title={t('common.retry')} onPress={() => void invitations.refetch()} className="self-start" />
        </View>
      ) : invitations.data.length === 0 ? (
        <Text variant="caption" testID="invitations-empty">
          {t('matching.invitations.empty')}
        </Text>
      ) : (
        invitations.data.map((invitation) => {
          const view = invitationView(invitation);
          return (
            <View
              key={invitation.match_id}
              testID={`invitation-row-${invitation.match_id}`}
              className="mb-3 rounded-card border border-border p-4"
            >
              <View className="flex-row items-center justify-between">
                <View className="mr-3">
                  <Avatar
                    testID={`invitation-avatar-${invitation.match_id}`}
                    uri={avatars[invitation.worker_id]}
                    name={invitation.first_name}
                    size="sm"
                  />
                </View>
                <Text variant="heading" className="mr-3 flex-1">
                  {invitation.first_name}
                </Text>
                <Badge
                  testID={`invitation-status-${invitation.match_id}`}
                  tone={view.tone}
                  label={t(`matching.invitations.status.${invitation.status}`)}
                />
                <SafetyMenu
                  testID={`invitation-menu-${invitation.match_id}`}
                  target={{ type: 'worker', id: invitation.worker_id, name: invitation.first_name }}
                />
              </View>
              {view.showExpires ? (
                <Text variant="caption" className="mt-1">
                  {t('matching.invitations.expires', { date: formatDateTime(invitation.expires_at, i18n.language) })}
                </Text>
              ) : null}
              {view.showContact ? (
                <AcceptedContact
                  matchId={invitation.match_id}
                  contacts={contacts.data}
                  failed={contacts.isError}
                  onRetry={() => void contacts.refetch()}
                />
              ) : null}
              {view.canWithdraw ? (
                <Button
                  testID={`invitation-withdraw-${invitation.match_id}`}
                  variant="secondary"
                  className="mt-3"
                  title={t('matching.invitations.withdraw')}
                  accessibilityLabel={t('matching.invitations.withdrawLabel', { name: invitation.first_name })}
                  loading={withdraw.isPending && withdraw.variables === invitation.match_id}
                  disabled={withdraw.isPending}
                  onPress={() => confirmWithdraw(invitation)}
                />
              ) : null}
            </View>
          );
        })
      )}

      {errorKey ? (
        <Text variant="error" className="mt-2" testID="invitations-action-error">
          {t(errorKey)}
        </Text>
      ) : null}
    </View>
  );
}

/** The worker's first name and phone on an accepted row. Nothing for a cancelled request (no contacts). */
function AcceptedContact({
  matchId,
  contacts,
  failed,
  onRetry,
}: {
  matchId: string;
  contacts: RequestContact[] | undefined;
  failed: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  if (failed) {
    return (
      <View className="mt-2" testID={`contact-error-${matchId}`}>
        <Text variant="error">{t('invitations.contact.loadError')}</Text>
        <Button variant="ghost" title={t('common.retry')} onPress={onRetry} className="self-start" />
      </View>
    );
  }
  const contact = contacts?.find((c) => c.match_id === matchId);
  if (!contact) return null;
  return (
    <View className="mt-3">
      <ContactCard id={matchId} firstName={contact.first_name} phone={contact.phone} />
    </View>
  );
}
