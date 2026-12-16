// Supabase Edge Function `push`: sends one queued notification through the Expo push service.
// Called by a database webhook on INSERT into public.notifications.
// Deploy:  supabase functions deploy push --no-verify-jwt
// Secrets: supabase secrets set EXPO_ACCESS_TOKEN=... PUSH_WEBHOOK_SECRET=...
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform (verify in your project's function settings).
import { createClient } from 'npm:@supabase/supabase-js@2';

const EXPO_URL = 'https://exp.host/--/api/v2/push/send';
const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

type Row = { id: string; user_id: string; kind: string; data: Record<string, string | undefined> };

type Lang = 'pl' | 'en';

const REASONS: Record<Lang, Record<string, string>> = {
  pl: { sick: 'choroba', other_job: 'inna praca', personal: 'sprawy osobiste', transport: 'dojazd', other: 'inny powód', plans_changed: 'zmiana planów', no_longer_needed: 'zmiana zapotrzebowania' },
  en: { sick: 'illness', other_job: 'another job', personal: 'personal reasons', transport: 'transport', other: 'other reason', plans_changed: 'change of plans', no_longer_needed: 'no longer needed' },
};

// Polish (default) and English texts, chosen by the recipient's profiles.language (spec 12).
function render(kind: string, d: Row['data'], lang: Lang): { title: string; body: string } {
  const pl = lang === 'pl';
  const fmt = (o: Intl.DateTimeFormatOptions) =>
    d.starts_at ? new Intl.DateTimeFormat(pl ? 'pl-PL' : 'en-GB', { ...o, timeZone: 'Europe/Warsaw' }).format(new Date(d.starts_at)) : '';
  const what = [d.position, fmt({ day: 'numeric', month: 'long' })].filter(Boolean).join(', ');
  const whatAt = [d.position, fmt({ day: 'numeric', month: 'long' }), fmt({ hour: '2-digit', minute: '2-digit' })].filter(Boolean).join(', ');
  const reason = d.cancel_reason ? REASONS[lang][d.cancel_reason] : undefined;
  const why = reason ? ` ${pl ? 'Powód' : 'Reason'}: ${reason}.` : '';
  const worker = d.worker_first_name ?? (pl ? 'Pracownik' : 'The worker');
  switch (kind) {
    case 'invitation_received': return { title: pl ? 'Nowe zaproszenie' : 'New invitation', body: what };
    case 'invitation_accepted': return { title: pl ? 'Zaproszenie zaakceptowane' : 'Invitation accepted', body: pl ? `${worker} zaakceptował(a) zaproszenie: ${what}` : `${worker} accepted the invitation: ${what}` };
    case 'invitation_declined': return { title: pl ? 'Zaproszenie odrzucone' : 'Invitation declined', body: pl ? `${worker} odrzucił(a) zaproszenie: ${what}` : `${worker} declined the invitation: ${what}` };
    case 'invitation_withdrawn': return { title: pl ? 'Zaproszenie nieaktualne' : 'Invitation no longer valid', body: what };
    case 'shift_cancelled': return { title: pl ? 'Pracownik nie przyjdzie' : 'Worker will not come', body: `${what}.${why}` };
    case 'shift_removed': return { title: pl ? 'Zmiana odwołana' : 'Shift cancelled', body: `${what}.${why}` };
    case 'request_cancelled': return { title: pl ? 'Zapytanie anulowane' : 'Request cancelled', body: what };
    case 'shift_reminder_24h': return { title: pl ? 'Zmiana jutro' : 'Shift tomorrow', body: whatAt };
    case 'shift_reminder_2h': return { title: pl ? 'Zmiana za 2 godziny' : 'Shift in 2 hours', body: whatAt };
    case 'shift_missing_workers': return { title: pl ? 'Brakuje pracowników na dziś' : 'Workers missing today', body: d.missing ? `${what}. ${pl ? 'Brakuje' : 'Missing'}: ${d.missing}` : what };
    case 'invitation_expiring': return { title: pl ? 'Zaproszenie wkrótce wygaśnie' : 'Invitation expires soon', body: what };
    case 'availability_stale': return { title: pl ? 'Czy nadal jesteś dostępny(a)?' : 'Still available?', body: pl ? 'Potwierdź dostępność jednym dotknięciem.' : 'Confirm your availability with one tap.' };
    default: return { title: 'Staffo', body: '' };
  }
}

Deno.serve(async (req) => {
  if (req.headers.get('x-webhook-secret') !== Deno.env.get('PUSH_WEBHOOK_SECRET')) {
    return new Response('unauthorized', { status: 401 });
  }
  const payload = await req.json();
  const row = payload.record as Row | undefined;
  if (payload.type !== 'INSERT' || !row?.id) return new Response('ignored', { status: 200 });

  const fail = (error: string) =>
    supabase.from('notifications').update({ status: 'failed', error }).eq('id', row.id);

  const { data: tokens, error: tokensError } = await supabase.from('push_tokens').select('token').eq('user_id', row.user_id);
  if (tokensError) { await fail('tokens_query'); return new Response('ok', { status: 200 }); }
  if (!tokens?.length) { await fail('no_tokens'); return new Response('ok', { status: 200 }); }

  const { data: profile, error: langError } = await supabase.from('profiles').select('language').eq('id', row.user_id).maybeSingle();
  if (langError) console.error('language_query', langError.message);
  const lang: Lang = profile?.language === 'en' ? 'en' : 'pl';
  const { title, body } = render(row.kind, row.data, lang);
  const messages = tokens.map(({ token }) => ({
    to: token, title, body, sound: 'default', channelId: 'default', priority: 'high',
    // keep the payload small and free of contact data: only ids used for navigation
    data: { kind: row.kind, match_id: row.data.match_id, request_id: row.data.request_id },
  }));

  const headers: Record<string, string> = { 'content-type': 'application/json', accept: 'application/json' };
  const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
  if (accessToken) headers.authorization = `Bearer ${accessToken}`;

  let res: Response;
  try {
    res = await fetch(EXPO_URL, { method: 'POST', headers, body: JSON.stringify(messages) });
  } catch (_e) { await fail('expo_unreachable'); return new Response('ok', { status: 200 }); }
  if (!res.ok) { await fail(`expo_http_${res.status}`); return new Response('ok', { status: 200 }); }

  const { data: tickets } = await res.json() as { data: { status: string; id?: string; details?: { error?: string } }[] };
  // remove tokens Expo says are dead
  const dead = tickets.flatMap((t, i) => (t.status === 'error' && t.details?.error === 'DeviceNotRegistered' ? [messages[i].to] : []));
  if (dead.length) await supabase.from('push_tokens').delete().in('token', dead);

  const ok = tickets.find((t) => t.status === 'ok');
  await supabase.from('notifications').update(
    ok ? { status: 'sent', ticket_id: ok.id, sent_at: new Date().toISOString() }
       : { status: 'failed', error: tickets[0]?.details?.error ?? 'expo_error' },
  ).eq('id', row.id);
  return new Response('ok', { status: 200 });
});
