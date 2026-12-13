// Supabase Edge Function `delete-account`: deletes the signed-in user's account and personal data.
// Called by the app (supabase.functions.invoke('delete-account')) after the user re-entered the password.
// Deploy:  supabase functions deploy delete-account --no-verify-jwt
//   (--no-verify-jwt because the function checks the user's JWT itself with auth.getUser; this avoids
//    problems with the platform-level JWT check and newer signing keys)
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform (verify in your project's function settings).
import { createClient } from 'npm:@supabase/supabase-js@2';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  // 1. who is calling
  const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!jwt) return json(401, { error: 'unauthorized' });
  const { data, error } = await admin.auth.getUser(jwt);
  if (error || !data.user) return json(401, { error: 'unauthorized' });
  const userId = data.user.id;

  // 2. database side: notify other parties, free places, cancel requests, delete a sole-owner company (idempotent)
  const prep = await admin.rpc('prepare_account_deletion', { p_user: userId });
  if (prep.error) { console.error('prepare_failed', prep.error.code); return json(500, { error: 'prepare_failed' }); }

  // 3. photos (best effort: an orphaned file is less bad than a half-deleted account)
  try {
    const { data: files } = await admin.storage.from('avatars').list(userId, { limit: 100 });
    if (files?.length) await admin.storage.from('avatars').remove(files.map((f) => `${userId}/${f.name}`));
  } catch (_e) { console.error('avatar_cleanup_failed'); }

  // 4. the auth user; the cascade removes profile, worker data, tokens, consents, notifications
  const del = await admin.auth.admin.deleteUser(userId);
  if (del.error) { console.error('delete_failed'); return json(500, { error: 'delete_failed' }); }
  return json(200, { ok: true });
});
