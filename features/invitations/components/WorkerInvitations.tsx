import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Badge, Button, SegmentedSwitch, Text } from '@/components/ui';
import { colors } from '@/theme/tokens';

import { mapInvitationError } from '../errors';
import { useMyInvitations } from '../hooks';
import { splitInvitations } from '../mappers';
import { InvitationRow } from './InvitationRow';

type Tab = 'pending' | 'history';

/** "Invitations" on the worker home: Pending / History. Pull-to-refresh is done by the screen. */
export function WorkerInvitations() {
  const { t } = useTranslation();
  const invitations = useMyInvitations();
  const [tab, setTab] = useState<Tab>('pending');
  const groups = useMemo(() => splitInvitations(invitations.data ?? []), [invitations.data]);
  const list = groups[tab];

  // Refetch when the screen regains focus (for example after answering an invitation).
  // The first focus is skipped: the query has just loaded.
  const skipFirst = useRef(true);
  const { refetch } = invitations;
  useFocusEffect(
    useCallback(() => {
      if (skipFirst.current) skipFirst.current = false;
      else void refetch();
    }, [refetch]),
  );

  return (
    <View testID="worker-invitations">
      <View className="mb-3 flex-row items-center">
        <Text variant="heading" className="mr-2">
          {t('invitations.title')}
        </Text>
        {groups.pending.length > 0 ? (
          <Badge
            testID="invitations-count"
            tone="primary"
            label={String(groups.pending.length)}
          />
        ) : null}
      </View>
      <SegmentedSwitch
        options={[
          { value: 'pending', label: t('invitations.segment.pending'), testID: 'invitations-segment-pending' },
          { value: 'history', label: t('invitations.segment.history'), testID: 'invitations-segment-history' },
        ]}
        value={tab}
        onChange={setTab}
      />
      <View className="mt-4">
        {invitations.isPending ? (
          <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
        ) : invitations.isError ? (
          <View testID="invitations-error">
            <Text variant="error">{t(mapInvitationError(invitations.error).key)}</Text>
            <Button
              testID="invitations-retry"
              variant="ghost"
              title={t('common.retry')}
              onPress={() => void invitations.refetch()}
              className="self-start"
            />
          </View>
        ) : list.length === 0 ? (
          <Text variant="caption" testID={`invitations-empty-${tab}`}>
            {t(tab === 'pending' ? 'invitations.emptyPending' : 'invitations.emptyHistory')}
          </Text>
        ) : (
          list.map((invitation) => <InvitationRow key={invitation.match_id} invitation={invitation} />)
        )}
      </View>
    </View>
  );
}
