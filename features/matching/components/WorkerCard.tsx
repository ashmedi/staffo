import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Avatar, Button, ExpandableText, Text } from '@/components/ui';
import { SafetyMenu } from '@/features/safety/components/SafetyMenu';
import { experienceMonthsToKey } from '@/features/worker/mappers';
import { colors } from '@/theme/tokens';

import { availabilityText, formatTimestampDate } from '../format';
import { rateFrom } from '../mappers';
import type { SearchWorker } from '../schemas';

const statusColor = {
  now: colors.success,
  from_date: colors.info,
  side_jobs: colors.warning,
  unavailable: colors['text-muted'],
} as const;

export type WorkerCardProps = {
  worker: SearchWorker;
  /** Signed URL of the worker's photo, when there is one. */
  avatarUrl?: string;
  /** The action that is running for this worker; both buttons are disabled while it runs. */
  pending: 'invite' | 'dismiss' | null;
  onInvite: (workerId: string) => void;
  onDismiss: (workerId: string) => void;
};

/** A matching worker: no phone number, surname, distance or match percentage. */
export function WorkerCard({ worker, avatarUrl, pending, onInvite, onDismiss }: WorkerCardProps) {
  const { t, i18n } = useTranslation();
  const rate = rateFrom(worker);
  const id = worker.worker_id;

  return (
    <View testID={`worker-card-${id}`} className="mb-4 rounded-card border border-border bg-background p-4">
      <View className="flex-row items-center">
        <Avatar testID={`worker-avatar-${id}`} uri={avatarUrl} name={worker.first_name} size="md" />
        <View className="ml-3 flex-1">
          <Text variant="heading" testID={`worker-name-${id}`}>
            {worker.first_name}
          </Text>
          <Text variant="caption" className="mt-1">
            {t('matching.card.experience', {
              range: t(`worker.experience.${experienceMonthsToKey(worker.experience_months)}`),
            })}
          </Text>
        </View>
        <SafetyMenu testID={`worker-menu-${id}`} target={{ type: 'worker', id, name: worker.first_name }} />
      </View>

      <View className="mt-3 flex-row items-center">
        <View
          testID={`worker-status-dot-${worker.status}`}
          style={{ backgroundColor: statusColor[worker.status] }}
          className="mr-2 h-3 w-3 rounded-full"
        />
        <Text className="flex-1" testID={`worker-availability-${id}`}>
          {availabilityText(worker, (key, options) => t(key, options as Record<string, string>), i18n.language)}
        </Text>
      </View>

      <Text className="mt-2" testID={`worker-rate-${id}`}>
        {rate === null ? t('matching.card.rateNone') : t('matching.card.rateFrom', { rate })}
      </Text>

      {worker.bio ? (
        <View className="mt-2">
          <ExpandableText
            testID={`worker-bio-${id}`}
            moreLabel={t('matching.card.more')}
            lessLabel={t('matching.card.less')}
          >
            {worker.bio}
          </ExpandableText>
        </View>
      ) : null}

      <Text variant="caption" className="mt-2" testID={`worker-confirmed-${id}`}>
        {t('matching.card.confirmed', { date: formatTimestampDate(worker.confirmed_at, i18n.language) })}
      </Text>

      <View className="mt-4 flex-row gap-2">
        <Button
          testID={`worker-invite-${id}`}
          className="flex-1"
          title={t('matching.workers.invite')}
          accessibilityLabel={t('matching.workers.inviteLabel', { name: worker.first_name })}
          loading={pending === 'invite'}
          disabled={pending !== null}
          onPress={() => onInvite(id)}
        />
        <Button
          testID={`worker-dismiss-${id}`}
          className="flex-1"
          variant="ghost"
          title={t('matching.workers.dismiss')}
          accessibilityLabel={t('matching.workers.dismissLabel', { name: worker.first_name })}
          loading={pending === 'dismiss'}
          disabled={pending !== null}
          onPress={() => onDismiss(id)}
        />
      </View>
    </View>
  );
}
