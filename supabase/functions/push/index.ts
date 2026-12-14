// Supabase Edge Function `push`: sends one queued notification through the Expo push service.
// Called by a database webhook on INSERT into public.notifications.
// Deploy:  supabase functions deploy push --no-verify-jwt
// Secrets: supabase secrets set EXPO_ACCESS_TOKEN=... PUSH_WEBHOOK_SECRET=...
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the platform (verify in your project's function settings).
import { createClient } from 'npm:@supabase/supabase-js@2';

const EXPO_URL = 'https://exp.host/--/api/v2/push/send';
const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

type Row = { id: string; user_id: string; kind: string; data: Record<string, string | undefined> };

// Polish only for now (see spec 08, decisions). Add locales here when profiles get a language.
function render(kind: string, d: Row['data']): { title: string; body: string } {
  const when = d.starts_at
    ? new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', timeZone: 'Europe/Warsaw' }).format(new Date(d.starts_at))
    : '';
  const what = [d.position, when].filter(Boolean).join(', ');
  
  const reasons: Record<string, string> = { sick: 'choroba', other_job: 'inna praca', personal: 'sprawy osobiste', transport: 'dojazd', other: 'inny powód', plans_changed: 'zmiana planów', no_longer_needed: 'zmiana zapotrzebowania' };
  const why = d.cancel_reason && reasons[d.cancel_reason] ? ` Powód: ${reasons[d.cancel_reason]}.` : '';
  
  switch (kind) {
    case 'invitation_received': return { title: 'Nowe zaproszenie', body: what };
    case 'invitation_accepted': return { title: 'Zaproszenie zaakceptowane', body: `${d.worker_first_name ?? 'Pracownik'} zaakceptował(a) zaproszenie: ${what}` };
    case 'invitation_declined': return { title: 'Zaproszenie odrzucone', body: `${d.worker_first_name ?? 'Pracownik'} odrzucił(a) zaproszenie: ${what}` };
    case 'invitation_withdrawn': return { title: 'Zaproszenie nieaktualne', body: what };
	case 'shift_cancelled': return { title: 'Pracownik nie przyjdzie', body: `${what}.${why}` };
    case 'shift_removed': return { title: 'Zmiana odwołana', body: `${what}.${why}` };
    case 'request_cancelled': return { title: 'Zapytanie anulowane', body: what };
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

  const { title, body } = render(row.kind, row.data);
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
