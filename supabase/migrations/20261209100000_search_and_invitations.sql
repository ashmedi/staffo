-- Migration: worker search and invitations (mobile iteration 6)
-- Depends on: 001 schema and migrations 20261209060000 ... 20261209090000.

-- Dismissals can only be written through dismiss_worker()
revoke insert, update, delete on public.request_dismissals from authenticated;

-- ===== The matching rules, shared by the search and by invite_worker =====
-- Callers must already have checked that the request belongs to the caller's verified company
-- and is open. Excludes: hidden or unavailable workers, wrong position or too little experience,
-- availability that does not fit the start date, rate above the offer, outside the worker's range,
-- already dismissed or already in contact for this request, and workers with an accepted
-- shift that overlaps this request (a request without an end counts as an instant at its start).
create function private.matching_workers(p_request uuid)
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
    and not exists (
          select 1 from public.matches m2 join public.requests r2 on r2.id = m2.request_id
          where m2.worker_id = w.user_id and m2.status = 'accepted'
            and r2.id <> r.id and r2.status in ('open', 'filled')
            and tstzrange(r2.starts_at, coalesce(r2.ends_at, r2.starts_at), '[]')
                && tstzrange(r.starts_at, coalesce(r.ends_at, r.starts_at), '[]')) $$;
revoke execute on function private.matching_workers(uuid) from public, anon, authenticated;

-- ===== Search: up to 50 workers, freshest availability first, then most experience =====
drop function public.search_workers(uuid);
create function public.search_workers(p_request uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare req record;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select r.status, r.starts_at, c.verified_at into req
  from public.requests r join public.companies c on c.id = r.company_id
  where r.id = p_request and private.is_member(r.company_id);
  if not found then raise exception 'request_not_found'; end if;
  if req.verified_at is null then raise exception 'company_not_verified'; end if;
  if req.status <> 'open' or req.starts_at <= now() then raise exception 'not_open'; end if;

  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.confirmed_at desc, x.experience_months desc, x.worker_id)
    from (
      select * from private.matching_workers(p_request)
      order by confirmed_at desc, experience_months desc, worker_id limit 50
    ) x
  ), '[]'::jsonb);
end $$;

-- ===== Invite: only a worker the search would return; 30 invitations per request =====
create or replace function public.invite_worker(p_request uuid, p_worker uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare req record; mid uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select r.status, r.starts_at, c.verified_at into req
  from public.requests r join public.companies c on c.id = r.company_id
  where r.id = p_request and private.is_member(r.company_id);
  if not found then raise exception 'request_not_found'; end if;
  if req.verified_at is null then raise exception 'company_not_verified'; end if;
  if req.status <> 'open' or req.starts_at <= now() then raise exception 'not_open'; end if;

  if exists (select 1 from public.matches where request_id = p_request and worker_id = p_worker) then
    raise exception 'already_invited';
  end if;
  if (select count(*) from public.matches where request_id = p_request and initiated_by = 'company') >= 30 then
    raise exception 'invitation_limit';
  end if;
  if not exists (select 1 from private.matching_workers(p_request) m where m.worker_id = p_worker) then
    raise exception 'worker_not_available';
  end if;

  begin
    insert into public.matches (request_id, worker_id, initiated_by, expires_at)
    values (p_request, p_worker, 'company', least(now() + interval '24 hours', req.starts_at))
    returning id into mid;
  exception when unique_violation then
    raise exception 'already_invited';
  end;
  return mid;
end $$;

-- ===== Dismiss a worker for this request only =====
create function public.dismiss_worker(p_request uuid, p_worker uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.requests where id = p_request and private.is_member(company_id)) then
    raise exception 'request_not_found';
  end if;
  if not exists (select 1 from public.worker_profiles where user_id = p_worker) then
    raise exception 'worker_not_available';
  end if;
  insert into public.request_dismissals (request_id, worker_id) values (p_request, p_worker)
  on conflict do nothing;
end $$;

-- ===== Withdraw a pending invitation sent by the company =====
create function public.withdraw_invitation(p_match uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  update public.matches set status = 'withdrawn', responded_at = now()
  where id = p_match and initiated_by = 'company' and status = 'pending' and expires_at >= now()
    and private.owns_request(request_id);
  if not found then
    if exists (select 1 from public.matches where id = p_match and private.owns_request(request_id)) then
      raise exception 'not_pending';
    end if;
    raise exception 'match_not_found';
  end if;
end $$;

-- ===== Invitations of one request. `status` is effective: an old pending one is 'expired' =====
create function public.list_request_invitations(p_request uuid) returns jsonb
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
      'status', case when m.status = 'pending' and m.expires_at < now() then 'expired' else m.status::text end,
      'expires_at', m.expires_at,
      'created_at', m.created_at,
      'responded_at', m.responded_at
    ) order by m.created_at desc)
    from public.matches m join public.profiles p on p.id = m.worker_id
    where m.request_id = p_request
  ), '[]'::jsonb);
end $$;

revoke execute on function public.search_workers(uuid), public.invite_worker(uuid, uuid),
  public.dismiss_worker(uuid, uuid), public.withdraw_invitation(uuid),
  public.list_request_invitations(uuid) from public, anon;
grant execute on function public.search_workers(uuid), public.invite_worker(uuid, uuid),
  public.dismiss_worker(uuid, uuid), public.withdraw_invitation(uuid),
  public.list_request_invitations(uuid) to authenticated;
