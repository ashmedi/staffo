import { supabase } from '@/lib/supabase';

export type PushPlatform = 'android' | 'ios';

/** Tokens are written only through these RPCs; the client has no direct access to `push_tokens`. */
export async function registerPushToken(token: string, platform: PushPlatform) {
  const { error } = await supabase.rpc('register_push_token', {
    p_token: token,
    p_platform: platform,
  });
  if (error) throw error;
}

export async function unregisterPushToken(token: string) {
  const { error } = await supabase.rpc('unregister_push_token', {
    p_token: token,
  });
  if (error) throw error;
}

export async function setPushEnabled(enabled: boolean) {
  const { error } = await supabase.rpc('set_push_enabled', {
    p_enabled: enabled,
  });
  if (error) throw error;
}

/** The switch of the signed-in user (their own profile row). */
export async function getPushEnabled(userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('profiles').select('push_enabled').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data?.push_enabled ?? true;
}
