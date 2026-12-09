import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Badge, Text } from '@/components/ui';
import { usePositionLabel } from '@/features/catalog/usePositionLabel';
import { formatDateTime } from '@/features/matching/format';
import { formatSchedule } from '@/features/requests/format';

import { effectiveStatus, statusView } from '../mappers';
import type { MyInvitation } from '../schemas';

/** One invitation in the list: company, position, time, venue; expiry (pending) or status (history). */
export function InvitationRow({ invitation }: { invitation: MyInvitation }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const positionLabel = usePositionLabel();
  const status = effectiveStatus(invitation);
  const view = statusView(status);
  const summary = `${invitation.company.name}, ${positionLabel(invitation.request.position_id)}`;

  return (
    <Pressable
      testID={`invitation-row-${invitation.match_id}`}
      accessibilityRole="button"
      accessibilityLabel={summary}
      onPress={() => router.push({ pathname: '/invitations/[id]', params: { id: invitation.match_id } })}
      className="mb-3 min-h-touch rounded-card border border-border bg-background p-4 active:opacity-80"
    >
      <View className="flex-row items-center justify-between">
        <Text variant="heading" className="mr-3 flex-1">
          {invitation.company.name}
        </Text>
        {status !== 'pending' ? <Badge tone={view.tone} label={t(`invitations.status.${status}`)} /> : null}
      </View>
      <Text className="mt-1">{positionLabel(invitation.request.position_id)}</Text>
      <Text variant="caption" className="mt-1">
        {formatSchedule(invitation.request, i18n.language, t('requests.format.from'))}
      </Text>
      <Text variant="caption">{invitation.location.name}</Text>
      {status === 'pending' ? (
        <Text variant="caption" className="mt-1 font-semibold" testID={`invitation-expires-${invitation.match_id}`}>
          {t('invitations.expires', { date: formatDateTime(invitation.expires_at, i18n.language) })}
        </Text>
      ) : null}
    </Pressable>
  );
}
