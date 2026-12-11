import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useSession, useSignOut } from '@/features/auth/hooks';
import { workerProfileKey } from '@/features/worker/hooks';

import { deleteAvatarFile, getWorkerAvatars, removeAvatar, setAvatar, signAvatarUrls, uploadAvatar } from './api';
import { mapPhotoError } from './errors';
import { logPhotoFailure, step } from './log';
import { prepareAvatar } from './processing';

export const avatarsKey = ['avatars'] as const;

/** The backend accepts at most 100 ids per call. */
const MAX_IDS = 100;
/** The signed URLs live for one hour. */
const STALE_TIME = 45 * 60 * 1000;

const NONE: Record<string, string> = {};

async function fetchAvatarUrls(ids: string[]): Promise<Record<string, string>> {
  const paths = await step('list', () => getWorkerAvatars(ids));
  const entries = Object.entries(paths);
  if (entries.length === 0) return {};
  const urls = await step('sign', () => signAvatarUrls(entries.map(([, path]) => path)));
  return Object.fromEntries(entries.flatMap(([id, path]) => (urls[path] ? [[id, urls[path]]] : [])));
}

/**
 * Signed photo URLs by worker id, with one RPC call and one signing call for the whole list.
 * A worker without an entry (no photo, not visible, or a failure) gets the initials placeholder.
 */
export function useAvatarUrls(workerIds: string[]): Record<string, string> {
  const ids = [...new Set(workerIds.filter(Boolean))].sort().slice(0, MAX_IDS);
  const query = useQuery({
    queryKey: [...avatarsKey, ids],
    queryFn: () => fetchAvatarUrls(ids),
    enabled: ids.length > 0,
    staleTime: STALE_TIME,
    // The photos stay on screen while the list of workers changes (invite, dismiss).
    placeholderData: keepPreviousData,
  });
  return query.data ?? NONE;
}

/** For pull-to-refresh: a photo may have been added, replaced or removed since it was loaded. */
export function useRefreshAvatars() {
  const queryClient = useQueryClient();
  return useCallback(() => queryClient.invalidateQueries({ queryKey: avatarsKey }), [queryClient]);
}

/** Best effort: a file that stays behind is only orphaned. The path is not logged. */
function deleteQuietly(path: string) {
  deleteAvatarFile(path).catch((error) => logPhotoFailure('delete', error));
}

function usePhotoErrorHandler() {
  const queryClient = useQueryClient();
  const signOut = useSignOut();
  return (error: unknown) => {
    const info = mapPhotoError(error);
    if (info.signOut) signOut.mutate();
    else if (info.noProfile) void queryClient.invalidateQueries({ queryKey: workerProfileKey });
  };
}

/** Resizes the picked picture, uploads it, makes it the profile photo and deletes the old file. */
export function useSetAvatar() {
  const { session } = useSession();
  const refresh = useRefreshAvatars();
  const onError = usePhotoErrorHandler();
  const userId = session?.user.id ?? '';

  return useMutation({
    mutationFn: async (uri: string) => {
      const file = await step('prepare', () => prepareAvatar(uri));
      const path = await step('upload', () => uploadAvatar(userId, file));
      let previous: string | null;
      try {
        previous = await step('save', () => setAvatar(path));
      } catch (error) {
        deleteQuietly(path);
        throw error;
      }
      if (previous) deleteQuietly(previous);
    },
    onSuccess: refresh,
    onError,
  });
}

export function useRemoveAvatar() {
  const refresh = useRefreshAvatars();
  const onError = usePhotoErrorHandler();

  return useMutation({
    mutationFn: async () => {
      const previous = await removeAvatar();
      if (previous) deleteQuietly(previous);
    },
    onSuccess: refresh,
    onError,
  });
}
