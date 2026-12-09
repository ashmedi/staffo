-- Migration: employer requests (mobile iteration 5)
-- Depends on: 001 schema and the migrations 20261209060000, 20261209070000, 20261209080000.

-- ===== Requests can only be written through the functions below =====
revoke insert, update, delete on public.requests from authenticated;
alter table public.requests add constraint requests_headcount_max check (headcount <= 20);

-- JSON shape shared by the read functions. `status` is the effective status:
-- an open request whose start time has passed is reported as 'expired'.
create function private.request_json(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', r.id,
    'position_id', r.position_id,
    'cooperation', r.cooperation,
    'starts_at', r.starts_at,
    'ends_at', r.ends_at,
    'rate', r.rate,
    'headcount', r.headcount,
    'min_experience_months', r.min_experience_months,
    'status', case when r.status = 'open' and r.starts_at <= now() then 'expired' else r.status::text end,
    'created_at', r.created_at,
    'location', jsonb_build_object('id', l.id, 'name', l.name, 'address', l.address, 'city', l.city)
  )
  from public.requests r join public.locations l on l.id = r.location_id
  where r.id = p_id $$;

-- ===== Create a request for the caller's (verified) company =====
create function public.create_request(
  p_position_id int,
  p_cooperation public.cooperation_type,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_rate numeric,
  p_headcount smallint,
  p_min_experience_months smallint
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  co record;
  loc uuid;
  rid uuid;
begin
  if uid is null then raise exception 'not_authenticated'; end if;

  select c.id, c.verified_at into co
  from public.companies c join public.company_members m on m.company_id = c.id
  where m.user_id = uid order by m.role limit 1;
  if not found then raise exception 'no_company'; end if;
  if co.verified_at is null then raise exception 'company_not_verified'; end if;

  select id into loc from public.locations where company_id = co.id order by created_at, id limit 1;
  if loc is null then raise exception 'no_location'; end if;

  if p_position_id is null or not exists (
    select 1 from public.positions p join public.industries i on i.id = p.industry_id
    where p.id = p_position_id and i.is_active
  ) then raise exception 'invalid_position'; end if;
  if p_cooperation is null then raise exception 'invalid_cooperation'; end if;

  if p_starts_at is null or p_starts_at <= now() then raise exception 'start_in_past'; end if;
  if p_starts_at > now() + interval '90 days' then raise exception 'start_too_far'; end if;
  if p_ends_at is null and p_cooperation in ('single_shift', 'casual') then raise exception 'end_required'; end if;
  if p_ends_at is not null and p_ends_at <= p_starts_at then raise exception 'invalid_end'; end if;

  if p_rate is null or p_rate <= 0 or p_rate > 9999 then raise exception 'invalid_rate'; end if;
  if p_headcount is null or p_headcount not between 1 and 20 then raise exception 'invalid_headcount'; end if;
  if p_min_experience_months is null or p_min_experience_months not between 0 and 1200 then
    raise exception 'invalid_experience';
  end if;

  insert into public.requests
    (company_id, location_id, position_id, cooperation, starts_at, ends_at, rate, headcount, min_experience_months)
  values
    (co.id, loc, p_position_id, p_cooperation, p_starts_at, p_ends_at, p_rate, p_headcount, p_min_experience_months)
  returning id into rid;
  return rid;
end $$;

-- ===== Close a request: cancelled or filled. Pending invitations are withdrawn =====
create function private.close_request(p_request uuid, p_new public.request_status) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select id, status, starts_at into r from public.requests
  where id = p_request and private.is_member(company_id) for update;
  if not found then raise exception 'request_not_found'; end if;
  if r.status <> 'open' or r.starts_at <= now() then raise exception 'not_open'; end if;
  update public.requests set status = p_new where id = p_request;
  update public.matches set status = 'withdrawn', responded_at = now()
  where request_id = p_request and status = 'pending';
end $$;

create function public.cancel_request(p_request uuid) returns void
language sql security definer set search_path = '' as $$
  select private.close_request(p_request, 'cancelled') $$;

create function public.mark_request_filled(p_request uuid) returns void
language sql security definer set search_path = '' as $$
  select private.close_request(p_request, 'filled') $$;

-- ===== Reads (the 200 most recent requests of the caller's company) =====
create function public.list_my_requests() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.request_json(x.id) order by x.created_at desc), '[]'::jsonb)
  from (
    select r.id, r.created_at from public.requests r
    where private.is_member(r.company_id)
    order by r.created_at desc limit 200
  ) x $$;

-- NULL when the request does not exist or belongs to another company
create function public.get_my_request(p_request uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.request_json(r.id) from public.requests r
  where r.id = p_request and private.is_member(r.company_id) $$;

revoke execute on function public.create_request(int, public.cooperation_type, timestamptz, timestamptz, numeric, smallint, smallint),
  public.cancel_request(uuid), public.mark_request_filled(uuid),
  public.list_my_requests(), public.get_my_request(uuid) from public, anon;
grant execute on function public.create_request(int, public.cooperation_type, timestamptz, timestamptz, numeric, smallint, smallint),
  public.cancel_request(uuid), public.mark_request_filled(uuid),
  public.list_my_requests(), public.get_my_request(uuid) to authenticated;
