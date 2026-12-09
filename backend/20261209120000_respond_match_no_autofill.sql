-- Migration: accepting an invitation no longer fills the request (mobile iteration 7, change)
-- Depends on: 20261209110000_invitation_responses.sql.
--
-- A match is consent to contact, not a hire. The employer may talk to more people than the headcount
-- and decides who to take, so the headcount is a target, not a limit:
--   * no `request_full` error: workers can keep accepting after the headcount is reached,
--   * accepting never sets the request to 'filled' and never withdraws other pending invitations.
-- Only the employer closes a request (mark_request_filled or cancel_request).
-- Everything else is unchanged: expiry, open and not started, verified company, no overlapping accepted shift.
create or replace function public.respond_match(p_match uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  m public.matches;
  req record;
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

  -- lock the request so that it cannot be closed while the answer is being checked
  select r.id, r.status, r.starts_at, c.verified_at into req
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

  update public.matches set status = 'accepted', responded_at = now() where id = p_match;
end $$;

revoke execute on function public.respond_match(uuid, boolean) from public, anon;
grant execute on function public.respond_match(uuid, boolean) to authenticated;
