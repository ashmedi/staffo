import { supabase } from '@/lib/supabase';

import { logPhotoFailure } from './log';
import type { PreparedAvatar } from './processing';
import { avatarPathsSchema, previousPathSchema, type AvatarPaths } from './schemas';

// All Storage calls of the app live here. Never log photo paths or signed URLs.

const BUCKET = 'avatars';
const SIGNED_URL_SECONDS = 60 * 60;

export async function getWorkerAvatars(ids: string[]): Promise<AvatarPaths> {
  const { data, error } = await supabase.rpc('get_worker_avatars', { p_worker_ids: ids });
  if (error) throw error;
  return avatarPathsSchema.parse(data);
}

/** Signed URLs (valid one hour) by path. Paths the caller may not read are left out. */
export async function signAvatarUrls(paths: string[]): Promise<Record<string, string>> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
  if (error) throw error;
  const urls: Record<string, string> = {};
  for (const item of data) {
    if (item.error) logPhotoFailure('sign', { message: item.error });
    if (item.path && item.signedUrl && !item.error) urls[item.path] = item.signedUrl;
  }
  return urls;
}

/** Uploads into the user's own folder and returns the path. */
export async function uploadAvatar(userId: string, file: PreparedAvatar): Promise<string> {
  const path = `${userId}/avatar-${Date.now()}.jpg`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file.data, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return path;
}

/** Makes an uploaded file the profile photo. Returns the previous path, or null. */
export async function setAvatar(path: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('set_avatar', { p_path: path });
  if (error) throw error;
  return previousPathSchema.parse(data);
}

/** Clears the profile photo. Returns the previous path, or null. */
export async function removeAvatar(): Promise<string | null> {
  const { data, error } = await supabase.rpc('remove_avatar');
  if (error) throw error;
  return previousPathSchema.parse(data);
}

export async function deleteAvatarFile(path: string): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw error;
}
