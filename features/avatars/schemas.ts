import { z } from 'zod';

/** `get_worker_avatars`: worker id to Storage path. Workers without a (visible) photo are left out. */
export const avatarPathsSchema = z.record(z.string(), z.string().min(1));
export type AvatarPaths = z.infer<typeof avatarPathsSchema>;

/** `set_avatar` and `remove_avatar`: the path of the replaced file, which the app deletes. */
export const previousPathSchema = z.string().min(1).nullable();
