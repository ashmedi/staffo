import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, View } from 'react-native';

import { Badge, Button, Text } from '@/components/ui';
import { colors } from '@/theme/tokens';

import { mapMatchingError, type MatchingErrorKey } from '../errors';
import { formatDateTime } from '../format';
import { useRequestInvitations, useWithdrawInvitation } from '../hooks';
import { invitationView } from '../mappers';
import type { Invitation } from '../schemas';

/** "Invitations" on the request details: every invitation with its status; pending ones can be withdrawn. */
export function InvitationsSection({ requestId }: { requestId: string }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const invitations = useRequestInvitations(requestId);
  const withdraw = useWithdrawInvitation(requestId);
  const [errorKey, setErrorKey] = useState<MatchingErrorKey | null>(null);

  // Refetch when the screen regains focus (for example when coming back from the workers screen).
  // The first focus is skipped: the query has just loaded.
  const skipFirst = useRef(true);
  const { refetch } = invitations;
  useFocusEffect(
    useCallback(() => {
      if (skipFirst.current) skipFirst.current = false;
      else void refetch();
    }, [refetch]),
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
      <Text variant="heading" className="mb-3">
        {t('matching.invitations.title')}
      </Text>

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
                <Text variant="heading" className="mr-3 flex-1">
                  {invitation.first_name}
                </Text>
                <Badge
                  testID={`invitation-status-${invitation.match_id}`}
                  tone={view.tone}
                  label={t(`matching.invitations.status.${invitation.status}`)}
                />
              </View>
              {view.showExpires ? (
                <Text variant="caption" className="mt-1">
                  {t('matching.invitations.expires', { date: formatDateTime(invitation.expires_at, i18n.language) })}
                </Text>
              ) : null}
              {view.showContactSoon ? (
                <Text variant="caption" className="mt-1">
                  {t('matching.invitations.contactSoon')}
                </Text>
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
