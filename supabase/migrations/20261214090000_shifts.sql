-- Migration: my shifts and cancelling an accepted shift (mobile iteration 11, part 2 of 2)
-- Depends on: 20261214080000_match_status_cancelled.sql and all earlier migrations.
-- Also requires the updated Edge Function `push` (new kind `shift_removed`, cancellation reasons).

-- ===== Cancellation details (never readable by clients: the note is private) =====
create table public.match_cancellations (
  match_id uuid primary key references public.matches on delete cascade,
  cancelled_by text not null check (cancelled_by in ('worker', 'company')),
  reason text not null,
  note text check (note is null or length(note) <= 300),
  cancelled_at timestamptz not null default now(),
  late boolean not null,                  -- cancelled less than 24 hours before the start
  cancelled_user uuid references public.profiles on delete set null
);
create index match_cancellations_user_idx on public.match_cancellations(cancelled_user, cancelled_at);
alter table public.match_cancellations enable row level security;
revoke all on public.match_cancellations from anon, authenticated;

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'invitation_received', 'invitation_accepted', 'invitation_declined', 'invitation_withdrawn',
  'request_cancelled', 'shift_cancelled', 'shift_removed'));

-- ===== JSON used by several screens (replaced with additive changes) =====
-- request_json: adds accepted_count
create or replace function private.request_json(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', r.id,
    'position_id', r.position_id,
    'cooperation', r.cooperation,
    'starts_at', r.starts_at,
    'ends_at', r.ends_at,
    'rate', r.rate,
    'headcount', r.headcount,
    'accepted_count', (select count(*) from public.matches mm where mm.request_id = r.id and mm.status = 'accepted'),
    'min_experience_months', r.min_experience_months,
    'status', case when r.status = 'open' and r.starts_at <= now() then 'expired' else r.status::text end,
    'created_at', r.created_at,
    'location', jsonb_build_object('id', l.id, 'name', l.name, 'address', l.address, 'city', l.city)
  )
  from public.requests r join public.locations l on l.id = r.location_id
  where r.id = p_id $$;

-- invitation_json: new effective statuses worker_cancelled and company_cancelled, plus cancel_reason and cancelled_at
-- (the existing status 'cancelled' still means: the employer cancelled the whole request)
create or replace function private.invitation_json(p_match uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'match_id', m.id,
    'status', case
        when m.status = 'cancelled' then (case mc.cancelled_by when 'worker' then 'worker_cancelled' else 'company_cancelled' end)
        when m.status = 'accepted' and r.status = 'cancelled' then 'cancelled'
        when m.status = 'pending' and m.expires_at < now() then 'expired'
        else m.status::text end,
    'expires_at', m.expires_at,
    'created_at', m.created_at,
    'responded_at', m.responded_at,
    'cancel_reason', mc.reason,
    'cancelled_at', mc.cancelled_at,
    'request', jsonb_build_object(
        'id', r.id, 'position_id', r.position_id, 'cooperation', r.cooperation,
        'starts_at', r.starts_at, 'ends_at', r.ends_at, 'rate', r.rate),
    'company', jsonb_build_object('name', c.name),
    'location', jsonb_build_object('name', l.name, 'address', l.address, 'city', l.city)
  )
  from public.matches m
  join public.requests r on r.id = m.request_id
  join public.companies c on c.id = r.company_id
  join public.locations l on l.id = r.location_id
  left join public.match_cancellations mc on mc.match_id = m.id
  where m.id = p_match $$;

-- list_request_invitations: the same new statuses and cancel_reason
create or replace function public.list_request_invitations(p_request uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.requests where id = p_request and private.is_member(company_id)) then
    raise exception 'request_not_found';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'match_id', m.id,
      'worker_id', m.worker_id,
      'first_name', p.first_name,
      'initiated_by', m.initiated_by,
      'status', case when m.status = 'cancelled' then (case mc.cancelled_by when 'worker' then 'worker_cancelled' else 'company_cancelled' end)
                     when m.status = 'pending' and m.expires_at < now() then 'expired' else m.status::text end,
      'cancel_reason', mc.reason,
      'expires_at', m.expires_at,
      'created_at', m.created_at,
      'responded_at', m.responded_at
    ) order by m.created_at desc)
    from public.matches m join public.profiles p on p.id = m.worker_id
    left join public.match_cancellations mc on mc.match_id = m.id
    where m.request_id = p_request
  ), '[]'::jsonb);
end $$;

-- notification data: adds the cancellation reason for the push text
create or replace function private.notification_data(p_match uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('match_id', m.id, 'request_id', r.id, 'position', p.name, 'starts_at', r.starts_at,
                            'worker_first_name', w.first_name, 'cancel_reason', mc.reason, 'cancelled_by', mc.cancelled_by)
  from public.matches m
  join public.requests r on r.id = m.request_id
  join public.positions p on p.id = r.position_id
  join public.profiles w on w.id = m.worker_id
  left join public.match_cancellations mc on mc.match_id = m.id
  where m.id = p_match $$;

-- Who is told about a status change: the new branch handles a cancelled accepted shift
create or replace function private.on_match_status_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cm record;
begin
  if old.status = 'accepted' and new.status = 'cancelled' then
    if exists (select 1 from public.match_cancellations where match_id = new.id and cancelled_by = 'worker') then
      for cm in select cmm.user_id from public.company_members cmm
                join public.requests r on r.company_id = cmm.company_id where r.id = new.request_id loop
        perform private.enqueue_notification(cm.user_id, 'shift_cancelled', private.notification_data(new.id));
      end loop;
    else
      perform private.enqueue_notification(new.worker_id, 'shift_removed', private.notification_data(new.id));
    end if;
    return null;
  end if;
  if old.status <> 'pending' or new.initiated_by <> 'company' then return null; end if;
  if new.status in ('accepted', 'declined') then
    for cm in select cmm.user_id from public.company_members cmm
              join public.requests r on r.company_id = cmm.company_id where r.id = new.request_id loop
      perform private.enqueue_notification(cm.user_id, 'invitation_' || new.status::text, private.notification_data(new.id));
    end loop;
  elsif new.status = 'withdrawn' then
    perform private.enqueue_notification(new.worker_id, 'invitation_withdrawn', private.notification_data(new.id));
  end if;
  return null;
end $$;

-- ===== Cancel an accepted shift (the worker, or a member of the company) =====
-- Worker reasons:  sick, other_job, personal, transport, other
-- Company reasons: plans_changed, no_longer_needed, other
-- A request that was full reopens (it had every place taken). One that the employer marked filled early stays filled.
create function public.cancel_shift(p_match uuid, p_reason text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.matches; req public.requests; side text; n text := nullif(trim(p_note), ''); accepted_before int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into m from public.matches where id = p_match for update;
  if m.id is null then raise exception 'match_not_found'; end if;
  select * into req from public.requests where id = m.request_id for update;
  if m.worker_id = auth.uid() then side := 'worker';
  elsif private.is_member(req.company_id) then side := 'company';
  else raise exception 'match_not_found'; end if;

  if m.status <> 'accepted' then raise exception 'not_accepted'; end if;
  if req.status = 'cancelled' or req.starts_at <= now() then raise exception 'shift_not_active'; end if;
  if p_reason is null
     or (side = 'worker' and p_reason <> all (array['sick', 'other_job', 'personal', 'transport', 'other']))
     or (side = 'company' and p_reason <> all (array['plans_changed', 'no_longer_needed', 'other'])) then
    raise exception 'invalid_reason';
  end if;
  if n is not null and length(n) > 300 then raise exception 'note_too_long'; end if;

  select count(*) into accepted_before from public.matches where request_id = req.id and status = 'accepted';
  insert into public.match_cancellations (match_id, cancelled_by, reason, note, late, cancelled_user)
  values (m.id, side, p_reason, n, req.starts_at - now() < interval '24 hours', auth.uid());
  update public.matches set status = 'cancelled' where id = m.id;
  if req.status = 'filled' and accepted_before >= req.headcount then
    update public.requests set status = 'open' where id = req.id;
  end if;
end $$;

-- ===== Worker: my shifts. p_scope = 'upcoming' (soonest first) or 'past' (cancelled and finished, newest first) =====
-- Each item is an invitation object (see get_my_invitation) plus "phase": upcoming | in_progress | ended
create function public.list_my_shifts(p_scope text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_scope is null or p_scope not in ('upcoming', 'past') then raise exception 'invalid_scope'; end if;
  return coalesce((
    select jsonb_agg(private.invitation_json(x.id) || jsonb_build_object('phase', x.phase)
                     order by case when p_scope = 'upcoming' then x.starts_at end asc,
                              case when p_scope = 'past' then x.starts_at end desc)
    from (
      select * from (
        select m.id, m.status, r.status as rstatus, r.starts_at,
               case when r.starts_at > now() then 'upcoming'
                    when coalesce(r.ends_at, r.starts_at + interval '12 hours') >= now() then 'in_progress'
                    else 'ended' end as phase
        from public.matches m join public.requests r on r.id = m.request_id
        where m.worker_id = auth.uid() and m.status in ('accepted', 'cancelled')
      ) s
      where case when p_scope = 'upcoming'
                 then s.status = 'accepted' and s.rstatus in ('open', 'filled') and s.phase in ('upcoming', 'in_progress')
                 else s.status = 'cancelled' or (s.status = 'accepted' and (s.rstatus = 'cancelled' or s.phase = 'ended')) end
      order by case when p_scope = 'upcoming' then s.starts_at end asc,
               case when p_scope = 'past' then s.starts_at end desc
      limit 100
    ) x
  ), '[]'::jsonb);
end $$;

-- ===== Employer: shifts in the next 7 days (and those in progress) with accepted workers, no phone numbers =====
-- [{request: <request object>, phase, accepted: [{match_id, worker_id, first_name}], missing: n}]
create function public.list_upcoming_shifts() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'request', private.request_json(x.id),
        'phase', case when x.starts_at > now() then 'upcoming' else 'in_progress' end,
        'accepted', (select coalesce(jsonb_agg(jsonb_build_object('match_id', m.id, 'worker_id', m.worker_id, 'first_name', p.first_name)
                                               order by m.responded_at), '[]'::jsonb)
                     from public.matches m join public.profiles p on p.id = m.worker_id
                     where m.request_id = x.id and m.status = 'accepted'),
        'missing', greatest(x.headcount - (select count(*) from public.matches m where m.request_id = x.id and m.status = 'accepted'), 0)
      ) order by x.starts_at)
    from (
      select r.id, r.starts_at, r.headcount from public.requests r
      where private.is_member(r.company_id) and r.status in ('open', 'filled')
        and r.starts_at <= now() + interval '7 days'
        and coalesce(r.ends_at, r.starts_at + interval '12 hours') >= now()
      order by r.starts_at limit 50
    ) x
  ), '[]'::jsonb);
end $$;

revoke execute on function public.cancel_shift(uuid, text, text), public.list_my_shifts(text), public.list_upcoming_shifts()
  from public, anon;
grant execute on function public.cancel_shift(uuid, text, text), public.list_my_shifts(text), public.list_upcoming_shifts()
  to authenticated;
