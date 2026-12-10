-- Migration: invitation responses and contacts (mobile iteration 7)
-- Depends on: 001 schema and migrations 20261209060000 ... 20261209100000.

-- ===== Answer an invitation (or, later, an application). Accepting is checked and may fill the request =====
create or replace function public.respond_match(p_match uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  m public.matches;
  req record;
  accepted int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_accept is null then raise exception 'invalid_answer'; end if;

  select * into m from public.matches where id = p_match for update;
  -- do not reveal whether a match exists to someone who is not the responding side
  if m.id is null or not coalesce(
       (m.initiated_by = 'company' and m.worker_id = auth.uid())
       or (m.initiated_by = 'worker' and private.owns_request(m.request_id)), false) then
    raise exception 'match_not_found';
  end if;
  if m.status <> 'pending' then raise exception 'not_pending'; end if;
  if m.expires_at < now() then raise exception 'invitation_expired'; end if;

  if not p_accept then
    update public.matches set status = 'declined', responded_at = now() where id = p_match;
    return;
  end if;

  -- lock the request so that two simultaneous acceptances cannot take the same place
  select r.id, r.status, r.starts_at, r.headcount, c.verified_at into req
  from public.requests r join public.companies c on c.id = r.company_id
  where r.id = m.request_id for update of r;
  if req.status <> 'open' or req.starts_at <= now() then raise exception 'request_not_open'; end if;
  if req.verified_at is null then raise exception 'company_not_verified'; end if;

  if exists (
    select 1 from public.matches m2 join public.requests r2 on r2.id = m2.request_id
    join public.requests r1 on r1.id = m.request_id
    where m2.worker_id = m.worker_id and m2.status = 'accepted'
      and r2.id <> r1.id and r2.status in ('open', 'filled')
      and tstzrange(r2.starts_at, coalesce(r2.ends_at, r2.starts_at), '[]')
          && tstzrange(r1.starts_at, coalesce(r1.ends_at, r1.starts_at), '[]')
  ) then raise exception 'overlap'; end if;

  select count(*) into accepted from public.matches where request_id = m.request_id and status = 'accepted';
  if accepted >= req.headcount then raise exception 'request_full'; end if;

  update public.matches set status = 'accepted', responded_at = now() where id = p_match;

  -- last place taken: the request is filled and the remaining pending invitations are withdrawn
  if accepted + 1 >= req.headcount then
    update public.requests set status = 'filled' where id = req.id;
    update public.matches set status = 'withdrawn', responded_at = now()
    where request_id = req.id and status = 'pending';
  end if;
end $$;

-- ===== The worker's invitations (sent by companies) =====
-- Effective status: pending past expires_at is 'expired'; accepted on a cancelled request is 'cancelled'.
create function private.invitation_json(p_match uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'match_id', m.id,
    'status', case
        when m.status = 'accepted' and r.status = 'cancelled' then 'cancelled'
        when m.status = 'pending' and m.expires_at < now() then 'expired'
        else m.status::text end,
    'expires_at', m.expires_at,
    'created_at', m.created_at,
    'responded_at', m.responded_at,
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
  where m.id = p_match $$;

create function public.list_my_invitations() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.invitation_json(x.id) order by x.created_at desc), '[]'::jsonb)
  from (
    select m.id, m.created_at from public.matches m
    where m.worker_id = auth.uid() and m.initiated_by = 'company'
    order by m.created_at desc limit 100
  ) x $$;

-- NULL when it does not exist or is not the caller's invitation
create function public.get_my_invitation(p_match uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.invitation_json(m.id) from public.matches m
  where m.id = p_match and m.worker_id = auth.uid() and m.initiated_by = 'company' $$;

-- ===== Contacts of an accepted match =====
-- Worker gets the company's contact people; a member of the company gets the worker.
-- Not available when the match is not accepted or the request was cancelled.
drop function public.get_match_contacts(uuid);
create function public.get_match_contacts(p_match uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m record; res jsonb;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select mm.id, mm.status, mm.worker_id, r.company_id, r.status as request_status into m
  from public.matches mm join public.requests r on r.id = mm.request_id
  where mm.id = p_match;
  if not found or not (m.worker_id = auth.uid() or private.is_member(m.company_id)) then
    raise exception 'match_not_found';
  end if;
  if m.status <> 'accepted' or m.request_status = 'cancelled' then raise exception 'contact_unavailable'; end if;

  if m.worker_id = auth.uid() then
    select coalesce(jsonb_agg(jsonb_build_object('role', 'employer', 'first_name', p.first_name, 'phone', pc.phone)
                              order by cm.role, p.first_name), '[]'::jsonb) into res
    from public.company_members cm
    join public.profiles p on p.id = cm.user_id
    join public.private_contacts pc on pc.user_id = cm.user_id
    where cm.company_id = m.company_id;
  else
    select coalesce(jsonb_agg(jsonb_build_object('role', 'worker', 'first_name', p.first_name, 'phone', pc.phone)), '[]'::jsonb) into res
    from public.profiles p join public.private_contacts pc on pc.user_id = p.id
    where p.id = m.worker_id;
  end if;
  return res;
end $$;

-- All contacts of the accepted workers of one request, for the employer
create function public.list_request_contacts(p_request uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare rs text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select r.status::text into rs from public.requests r where r.id = p_request and private.is_member(r.company_id);
  if not found then raise exception 'request_not_found'; end if;
  if rs = 'cancelled' then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('match_id', m.id, 'worker_id', m.worker_id,
                                        'first_name', p.first_name, 'phone', pc.phone) order by m.responded_at)
    from public.matches m
    join public.profiles p on p.id = m.worker_id
    join public.private_contacts pc on pc.user_id = m.worker_id
    where m.request_id = p_request and m.status = 'accepted'
  ), '[]'::jsonb);
end $$;

revoke execute on function public.respond_match(uuid, boolean), public.list_my_invitations(),
  public.get_my_invitation(uuid), public.get_match_contacts(uuid), public.list_request_contacts(uuid)
  from public, anon;
grant execute on function public.respond_match(uuid, boolean), public.list_my_invitations(),
  public.get_my_invitation(uuid), public.get_match_contacts(uuid), public.list_request_contacts(uuid)
  to authenticated;
