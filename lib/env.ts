// The only place that reads environment variables.
// Expo inlines EXPO_PUBLIC_* at build time only for static `process.env.NAME` access.
function required(name: string, value: string | undefined): string {
  if (!value || value.trim() === '') {
    throw new Error(
      `Missing environment variable ${name}. Copy .env.example to .env.local, fill it in and restart Expo.`,
    );
  }
  return value.trim();
}

// Publishable key only. Never put a secret or service_role key in the app.
function publishableKey(value: string): string {
  if (value.startsWith('sb_secret_')) {
    throw new Error('EXPO_PUBLIC_SUPABASE_KEY is a secret key. Use the publishable key (sb_publishable_…).');
  }
  return value;
}

export const env = {
  supabaseUrl: required('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabaseKey: publishableKey(required('EXPO_PUBLIC_SUPABASE_KEY', process.env.EXPO_PUBLIC_SUPABASE_KEY)),
} as const;
