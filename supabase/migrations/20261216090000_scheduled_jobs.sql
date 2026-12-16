-- Migration: scheduled jobs, reminders, notification language (mobile iteration 12, part 1 of 2)
-- Depends on all earlier migrations (the latest is 20261214090000_shifts.sql).
-- The schedule itself is registered by 20261216100000_schedule_cron.sql (needs pg_cron).
-- Requires the updated Edge Function `push` (English texts, new kinds).

-- ===== Language used for notification texts =====
alter table public.profiles add column language text not null default 'pl' check (language in ('pl', 'en'));

create function public.set_language(p_language text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_language is null or p_language not in ('pl', 'en') then raise exception 'invalid_language'; end if;
  update public.profiles set language = p_language where id = auth.uid();
end $$;
revoke execute on function public.set_language(text) from public, anon;
grant execute on function public.set_language(text) to authenticated;

-- ===== New notification kinds =====
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'invitation_received', 'invitation_accepted', 'invitation_declined', 'invitation_withdrawn',
  'request_cancelled', 'shift_cancelled', 'shift_removed',
  'shift_reminder_24h', 'shift_reminder_2h', 'shift_missing_workers', 'invitation_expiring', 'availability_stale'));

-- ===== Ledger: every reminder is sent at most once per (kind, subject, user) =====
-- subject = match id (shift and invitation reminders), request id (employer), user id (availability)
create table public.reminder_log (
  kind text not null,
  subject uuid not null,
  user_id uuid not null references public.profiles on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (kind, subject, user_id)
);
alter table public.reminder_log enable row level security;
revoke all on public.reminder_log from anon, authenticated;

-- ===== Quiet hours (Europe/Warsaw, 21:00 to 07:00): reminders wait, instant events do not =====
create function private.in_quiet_hours(p_now timestamptz) returns boolean
language sql immutable set search_path = '' as $$
  select extract(hour from p_now at time zone 'Europe/Warsaw') >= 21
      or extract(hour from p_now at time zone 'Europe/Warsaw') < 7 $$;

-- Queue a reminder once. Returns true when it was queued now.
create function private.enqueue_reminder(p_user uuid, p_kind text, p_subject uuid, p_data jsonb, p_at timestamptz default now()) returns boolean
language plpgsql security definer set search_path = '' as $$
declare fresh int;
begin
  -- no push enabled or no token: nothing is queued and nothing is logged, so it may still be queued later
  if not (exists (select 1 from public.profiles where id = p_user and push_enabled)
          and exists (select 1 from public.push_tokens where user_id = p_user)) then
    return false;
  end if;
  insert into public.reminder_log(kind, subject, user_id, sent_at) values (p_kind, p_subject, p_user, p_at)
  on conflict do nothing;
  get diagnostics fresh = row_count;
  if fresh = 0 then return false; end if;
  perform private.enqueue_notification(p_user, p_kind, p_data);
  return true;
end $$;

-- ===== Job 1: store the statuses that are otherwise computed on read =====
create function private.expire_stale() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare n_matches int; n_requests int;
begin
  update public.matches set status = 'expired' where status = 'pending' and expires_at < now();
  get diagnostics n_matches = row_count;
  update public.requests set status = 'expired' where status = 'open' and starts_at <= now();
  get diagnostics n_requests = row_count;
  return jsonb_build_object('matches', n_matches, 'requests', n_requests);
end $$;

-- ===== Job 2: reminders. p_now is a parameter only so that it can be tested =====
create function private.queue_reminders(p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r record; counts jsonb := '{}'; n int;
begin
  if private.in_quiet_hours(p_now) then return jsonb_build_object('quiet_hours', true); end if;

  -- worker: 24 hours before (only when the shift was accepted before that point)
  n := 0;
  for r in
    select m.id as match_id, m.worker_id from public.matches m join public.requests q on q.id = m.request_id
    where m.status = 'accepted' and q.status in ('open', 'filled')
      and q.starts_at > p_now + interval '2 hours' and q.starts_at <= p_now + interval '24 hours'
      and m.responded_at <= q.starts_at - interval '24 hours'
    order by q.starts_at limit 500 loop
    if private.enqueue_reminder(r.worker_id, 'shift_reminder_24h', r.match_id, private.notification_data(r.match_id), p_now) then n := n + 1; end if;
  end loop;
  counts := counts || jsonb_build_object('shift_reminder_24h', n);

  -- worker: 2 hours before
  n := 0;
  for r in
    select m.id as match_id, m.worker_id from public.matches m join public.requests q on q.id = m.request_id
    where m.status = 'accepted' and q.status in ('open', 'filled')
      and q.starts_at > p_now and q.starts_at <= p_now + interval '2 hours'
    order by q.starts_at limit 500 loop
    if private.enqueue_reminder(r.worker_id, 'shift_reminder_2h', r.match_id, private.notification_data(r.match_id), p_now) then n := n + 1; end if;
  end loop;
  counts := counts || jsonb_build_object('shift_reminder_2h', n);

  -- employer: from 08:00 on the day of the shift, when places are still missing
  n := 0;
  for r in
    select q.id as request_id, cm.user_id,
           (q.headcount - (select count(*) from public.matches a where a.request_id = q.id and a.status = 'accepted'))::int as missing
    from public.requests q
    join public.company_members cm on cm.company_id = q.company_id
    where q.status = 'open' and q.starts_at > p_now
      and (q.starts_at at time zone 'Europe/Warsaw')::date = (p_now at time zone 'Europe/Warsaw')::date
      and extract(hour from p_now at time zone 'Europe/Warsaw') >= 8
    order by q.starts_at limit 500 loop
    if r.missing > 0 and private.enqueue_reminder(r.user_id, 'shift_missing_workers', r.request_id,
         (select jsonb_build_object('request_id', q.id, 'position', p.name, 'starts_at', q.starts_at, 'missing', r.missing)
          from public.requests q join public.positions p on p.id = q.position_id where q.id = r.request_id), p_now) then
      n := n + 1;
    end if;
  end loop;
  counts := counts || jsonb_build_object('shift_missing_workers', n);

  -- worker: an invitation from a company that expires within 2 hours
  n := 0;
  for r in
    select m.id as match_id, m.worker_id from public.matches m join public.requests q on q.id = m.request_id
    where m.status = 'pending' and m.initiated_by = 'company' and q.status = 'open' and q.starts_at > p_now
      and m.expires_at > p_now and m.expires_at <= p_now + interval '2 hours'
    order by m.expires_at limit 500 loop
    if private.enqueue_reminder(r.worker_id, 'invitation_expiring', r.match_id, private.notification_data(r.match_id), p_now) then n := n + 1; end if;
  end loop;
  counts := counts || jsonb_build_object('invitation_expiring', n);

  -- worker: availability not confirmed for 7 days; at most one nudge per 7 days
  n := 0;
  for r in
    select w.user_id from public.worker_profiles w
    where w.is_visible and w.status <> 'unavailable' and w.availability_confirmed_at < p_now - interval '7 days'
      and not exists (select 1 from public.reminder_log l
                      where l.kind = 'availability_stale' and l.user_id = w.user_id and l.sent_at > p_now - interval '7 days')
    order by w.availability_confirmed_at limit 500 loop
    -- the ledger row is replaced so that the next nudge is possible after 7 days
    delete from public.reminder_log where kind = 'availability_stale' and user_id = r.user_id and subject = r.user_id;
    if private.enqueue_reminder(r.user_id, 'availability_stale', r.user_id, '{}'::jsonb, p_now) then n := n + 1; end if;
  end loop;
  counts := counts || jsonb_build_object('availability_stale', n);
  return counts;
end $$;

-- ===== Job 3: cleanup =====
create function private.cleanup_old_data() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a int; b int; c int;
begin
  delete from public.notifications where created_at < now() - interval '30 days';
  get diagnostics a = row_count;
  delete from public.push_tokens where last_seen_at < now() - interval '60 days';
  get diagnostics b = row_count;
  delete from public.reminder_log where sent_at < now() - interval '60 days' and kind <> 'availability_stale';
  get diagnostics c = row_count;
  return jsonb_build_object('notifications', a, 'push_tokens', b, 'reminder_log', c);
end $$;

-- ===== Entry point called by pg_cron every 5 minutes; also run by hand for tests =====
-- p_now affects only the reminders. Expiry and cleanup always use the real time.
create function private.run_scheduled_jobs(p_now timestamptz default now()) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  return jsonb_build_object('expired', private.expire_stale(),
                            'reminders', private.queue_reminders(p_now),
                            'cleanup', private.cleanup_old_data());
end $$;

revoke execute on function private.enqueue_reminder(uuid, text, uuid, jsonb, timestamptz), private.expire_stale(),
  private.queue_reminders(timestamptz), private.cleanup_old_data(), private.run_scheduled_jobs(timestamptz),
  private.in_quiet_hours(timestamptz) from public, anon, authenticated;
