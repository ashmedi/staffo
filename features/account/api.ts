import { supabase } from '@/lib/supabase';

/** Confirms the address with the emailed code. On success the auth listener receives the session. */
export async function verifySignupCode({ email, code }: { email: string; code: string }) {
  // Type `signup` is deprecated for verification in the installed auth-js; `email` replaces it.
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
  if (error) throw error;
}

export async function resendSignupCode(email: string) {
  const { error } = await supabase.auth.resend({ type: 'signup', email });
  if (error) throw error;
}

export async function sendResetCode(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) throw error;
}

/** On success a session exists; the caller must have set the recovery flag first. */
export async function verifyRecoveryCode({ email, code }: { email: string; code: string }) {
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'recovery' });
  if (error) throw error;
}

export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

/** Deletes the account and personal data. Safe to call again after a failure. */
export async function deleteAccount() {
  const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
  if (error) throw error;
}
