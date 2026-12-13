-- Migration: account and trust basics (mobile iteration 10)
-- Depends on: 001 schema and migrations 20261209060000 ... 20261210210000.
-- Also requires a small change in the Edge Function `push` (new notification kind `shift_cancelled`)
-- and the new Edge Function `delete-account` (backend/functions/delete-account/index.ts).

-- ===== Legal re-acceptance =====
-- Consents are written only through RPCs (complete_onboarding and accept_legal).
revoke insert on public.consents from authenticated;

-- Records the terms and privacy consent for a new legal version (the 18+ consent is given once)
create function public.accept_legal(p_legal_version text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_legal_version is null or length(trim(p_legal_version)) = 0 or length(p_legal_version) > 40 then
    raise exception 'invalid_version';
  end if;
  insert into public.consents (user_id, kind, version)
  select auth.uid(), k, p_legal_version from unnest(array['terms', 'privacy']) as k
  on conflict do nothing;
end $$;

-- ===== Blocking =====
-- An employer company blocks a worker (the worker never appears in its search);
-- a worker blocks a company (the company can no longer find or invite the worker).
create table public.company_blocked_workers (
  company_id uuid not null references public.companies on delete cascade,
  worker_id uuid not null references public.worker_profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (company_id, worker_id)
);
create table public.worker_blocked_companies (
  worker_id uuid not null references public.worker_profiles on delete cascade,
  company_id uuid not null references public.companies on delete cascade,
  created_at timestamptz not null default now(),
  primary key (worker_id, company_id)
);
alter table public.company_blocked_workers enable row level security;
alter table public.worker_blocked_companies enable row level security;
revoke all on public.company_blocked_workers, public.worker_blocked_companies from anon, authenticated;

-- The search rules now also skip blocked pairs (invite_worker uses the same rules)
create or replace function private.matching_workers(p_request uuid)
returns table (
  worker_id uuid, first_name text, experience_months smallint,
  status public.availability_status, available_from date, weekdays smallint[],
  rate_min numeric, bio text, confirmed_at timestamptz, city text
)
language sql stable security definer set search_path = '' as $$
  select w.user_id, p.first_name, wp.experience_months, w.status, w.available_from,
         coalesce((select array_agg(a.weekday order by a.weekday)
                   from public.worker_weekly_availability a where a.worker_id = w.user_id), '{}'::smallint[]),
         w.rate_min, w.bio, w.availability_confirmed_at, w.city
  from public.requests r
  join public.locations l on l.id = r.location_id
  join public.worker_positions wp on wp.position_id = r.position_id
       and wp.experience_months >= r.min_experience_months
  join public.worker_profiles w on w.user_id = wp.worker_id
  join public.profiles p on p.id = w.user_id
  where r.id = p_request
    and w.is_visible and w.status <> 'unavailable'
    and (w.status <> 'from_date' or w.available_from <= (r.starts_at at time zone 'Europe/Warsaw')::date)
    and (w.status <> 'side_jobs' or exists (
          select 1 from public.worker_weekly_availability a
          where a.worker_id = w.user_id
            and a.weekday = extract(isodow from r.starts_at at time zone 'Europe/Warsaw')))
    and (w.rate_min is null or w.rate_min <= r.rate)
    and extensions.st_dwithin(w.location, l.geo, w.max_distance_km * 1000)
    and not exists (select 1 from public.request_dismissals d where d.request_id = r.id and d.worker_id = w.user_id)
    and not exists (select 1 from public.matches m where m.request_id = r.id and m.worker_id = w.user_id)
    and not exists (select 1 from public.company_blocked_workers b where b.company_id = r.company_id and b.worker_id = w.user_id)
    and not exists (select 1 from public.worker_blocked_companies b where b.worker_id = w.user_id and b.company_id = r.company_id)
    and not exists (
          select 1 from public.matches m2 join public.requests r2 on r2.id = m2.request_id
          where m2.worker_id = w.user_id and m2.status = 'accepted'
            and r2.id <> r.id and r2.status in ('open', 'filled')
            and tstzrange(r2.starts_at, coalesce(r2.ends_at, r2.starts_at), '[]')
                && tstzrange(r.starts_at, coalesce(r.ends_at, r.starts_at), '[]')) $$;

-- Employer: block a worker you can see. Pending invitations to that worker are withdrawn.
create function public.block_worker(p_worker uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select cm.company_id into cid from public.company_members cm where cm.user_id = auth.uid() limit 1;
  if cid is null then raise exception 'company_not_found'; end if;
  if p_worker is null or p_worker = auth.uid() or not private.can_see_worker(p_worker) then
    raise exception 'worker_not_found';
  end if;
  insert into public.company_blocked_workers (company_id, worker_id) values (cid, p_worker) on conflict do nothing;
  update public.matches set status = 'withdrawn', responded_at = now()
  where worker_id = p_worker and status = 'pending'
    and request_id in (select id from public.requests where company_id = cid);
end $$;

create function public.unblock_worker(p_worker uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from public.company_blocked_workers
  where worker_id = p_worker and company_id in (select company_id from public.company_members where user_id = auth.uid());
end $$;

-- Worker: block the company behind an invitation. Pending invitations from it are declined.
create function public.block_company(p_match uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.worker_profiles where user_id = auth.uid()) then
    raise exception 'profile_not_found';
  end if;
  select r.company_id into cid from public.matches m join public.requests r on r.id = m.request_id
  where m.id = p_match and m.worker_id = auth.uid() and m.initiated_by = 'company';
  if cid is null then raise exception 'match_not_found'; end if;
  insert into public.worker_blocked_companies (worker_id, company_id) values (auth.uid(), cid) on conflict do nothing;
  update public.matches set status = 'declined', responded_at = now()
  where worker_id = auth.uid() and status = 'pending'
    and request_id in (select id from public.requests where company_id = cid);
end $$;

create function public.unblock_company(p_company uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from public.worker_blocked_companies where worker_id = auth.uid() and company_id = p_company;
end $$;

-- The caller's blocks: a worker gets companies [{company_id, name, created_at}],
-- an employer gets workers [{worker_id, first_name, created_at}]
create function public.list_my_blocks() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from public.worker_profiles where user_id = auth.uid()) then
    return coalesce((select jsonb_agg(jsonb_build_object('company_id', b.company_id, 'name', c.name, 'created_at', b.created_at)
                                      order by b.created_at desc)
                     from public.worker_blocked_companies b join public.companies c on c.id = b.company_id
                     where b.worker_id = auth.uid()), '[]'::jsonb);
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('worker_id', b.worker_id, 'first_name', p.first_name, 'created_at', b.created_at)
                                    order by b.created_at desc)
                   from public.company_blocked_workers b join public.profiles p on p.id = b.worker_id
                   where b.company_id in (select company_id from public.company_members where user_id = auth.uid())), '[]'::jsonb);
end $$;

-- ===== Reports (reviewed manually in Supabase Studio) =====
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles on delete set null,
  target_type text not null check (target_type in ('worker', 'company')),
  target_id uuid not null,           -- worker user id or company id (no foreign key: kept as evidence)
  match_id uuid,                     -- the invitation the report came from, if any
  reason text not null check (reason in ('spam', 'fake_profile', 'inappropriate_photo', 'harassment', 'scam', 'other')),
  details text check (details is null or length(details) <= 1000),
  status text not null default 'new' check (status in ('new', 'reviewed', 'dismissed')),
  created_at timestamptz not null default now()
);
create index reports_status_idx on public.reports(status, created_at);
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;

create function private.check_report(p_reason text, p_details text) returns text
language plpgsql security definer set search_path = '' as $$
declare d text := nullif(trim(p_details), '');
begin
  if p_reason is null or p_reason not in ('spam', 'fake_profile', 'inappropriate_photo', 'harassment', 'scam', 'other') then
    raise exception 'invalid_reason';
  end if;
  if d is not null and length(d) > 1000 then raise exception 'details_too_long'; end if;
  if (select count(*) from public.reports where reporter_id = auth.uid() and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'report_limit';
  end if;
  return d;
end $$;

-- Employer reports a worker they can see
create function public.report_worker(p_worker uuid, p_reason text, p_details text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare d text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.company_members where user_id = auth.uid()) then raise exception 'company_not_found'; end if;
  if p_worker is null or p_worker = auth.uid() or not private.can_see_worker(p_worker) then raise exception 'worker_not_found'; end if;
  d := private.check_report(p_reason, p_details);
  insert into public.reports (reporter_id, target_type, target_id, reason, details)
  values (auth.uid(), 'worker', p_worker, p_reason, d);
end $$;

-- Worker reports the company behind one of their invitations
create function public.report_company(p_match uuid, p_reason text, p_details text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare cid uuid; d text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select r.company_id into cid from public.matches m join public.requests r on r.id = m.request_id
  where m.id = p_match and m.worker_id = auth.uid() and m.initiated_by = 'company';
  if cid is null then raise exception 'match_not_found'; end if;
  d := private.check_report(p_reason, p_details);
  insert into public.reports (reporter_id, target_type, target_id, match_id, reason, details)
  values (auth.uid(), 'company', cid, p_match, p_reason, d);
end $$;

-- ===== Account deletion (step 1 of 2; the Edge Function `delete-account` then removes photos and the auth user) =====
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'invitation_received', 'invitation_accepted', 'invitation_declined', 'invitation_withdrawn',
  'request_cancelled', 'shift_cancelled'));

-- Called only by the Edge Function (service role). Idempotent.
--  * Worker: other parties are told about future accepted shifts, the places are freed (a filled request reopens).
--  * Company members: if the user is the only member, future open or filled requests are cancelled
--    (workers are notified) and the company is deleted; otherwise only the membership goes away.
-- The rows of the user are removed afterwards by the cascade from auth.users.
create function public.prepare_account_deletion(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m record; cid uuid; rid uuid; filled_ids uuid[]; reopen uuid[];
begin
  -- ---- as a worker
  select coalesce(array_agg(distinct m2.request_id), '{}') into reopen
  from public.matches m2 join public.requests r on r.id = m2.request_id
  where m2.worker_id = p_user and m2.status = 'accepted' and r.status = 'filled' and r.starts_at > now();

  for m in select m2.id, r.company_id from public.matches m2 join public.requests r on r.id = m2.request_id
           where m2.worker_id = p_user and m2.status = 'accepted' and r.status in ('open', 'filled') and r.starts_at > now() loop
    perform private.enqueue_notification(cm.user_id, 'shift_cancelled', private.notification_data(m.id))
    from public.company_members cm where cm.company_id = m.company_id;
  end loop;

  delete from public.matches where worker_id = p_user;

  foreach rid in array reopen loop
    update public.requests set status = 'open'
    where id = rid and status = 'filled'
      and (select count(*) from public.matches where request_id = rid and status = 'accepted') < headcount;
  end loop;

  -- ---- as a company member
  for cid in select cm.company_id from public.company_members cm where cm.user_id = p_user loop
    if exists (select 1 from public.company_members where company_id = cid and user_id <> p_user) then
      continue;  -- other members remain: the company stays
    end if;
    select coalesce(array_agg(id), '{}') into filled_ids from public.requests
    where company_id = cid and status = 'filled' and starts_at > now();
    -- open requests: the triggers notify accepted workers and withdraw pending invitations
    update public.requests set status = 'cancelled' where company_id = cid and status = 'open' and starts_at > now();
    update public.requests set status = 'cancelled' where id = any(filled_ids);
    for m in select id, worker_id from public.matches where request_id = any(filled_ids) and status = 'accepted' loop
      perform private.enqueue_notification(m.worker_id, 'request_cancelled', private.notification_data(m.id));
    end loop;
    delete from public.companies where id = cid;
  end loop;
end $$;

revoke execute on function public.accept_legal(text),
  public.block_worker(uuid), public.unblock_worker(uuid), public.block_company(uuid), public.unblock_company(uuid),
  public.list_my_blocks(), public.report_worker(uuid, text, text), public.report_company(uuid, text, text),
  public.prepare_account_deletion(uuid) from public, anon;
revoke execute on function public.prepare_account_deletion(uuid) from authenticated;
revoke execute on function private.check_report(text, text) from public, anon, authenticated;
grant execute on function public.accept_legal(text),
  public.block_worker(uuid), public.unblock_worker(uuid), public.block_company(uuid), public.unblock_company(uuid),
  public.list_my_blocks(), public.report_worker(uuid, text, text), public.report_company(uuid, text, text)
  to authenticated;
grant execute on function public.prepare_account_deletion(uuid) to service_role;
