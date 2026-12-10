-- Migration: push notifications (mobile iteration 8)
-- Depends on: 001 schema and migrations 20261209060000 ... 20261209110000.
-- The Edge Function `push` (backend/functions/push/index.ts) sends the queued notifications.

-- ===== Settings and tokens =====
alter table public.profiles add column push_enabled boolean not null default true;

alter table public.push_tokens
  add column created_at timestamptz not null default now(),
  add column last_seen_at timestamptz not null default now();

-- the client no longer writes tokens directly (a token can move between users on a shared phone)
revoke insert, update, delete on public.push_tokens from authenticated;

create function public.register_push_token(p_token text, p_platform text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_platform is null or p_platform not in ('ios', 'android') then raise exception 'invalid_platform'; end if;
  if p_token is null or p_token !~ '^Expo(nent)?PushToken\[[^\]]+\]$' then raise exception 'invalid_token'; end if;

  -- the same device token always belongs to the latest signed-in user
  insert into public.push_tokens(token, user_id, platform) values (p_token, auth.uid(), p_platform)
  on conflict (token) do update set user_id = auth.uid(), platform = excluded.platform, last_seen_at = now();

  -- keep at most 5 newest tokens per user
  delete from public.push_tokens
  where user_id = auth.uid() and token in (
    select token from public.push_tokens where user_id = auth.uid()
    order by last_seen_at desc offset 5);
end $$;

create function public.unregister_push_token(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
end $$;

create function public.set_push_enabled(p_enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_enabled is null then raise exception 'invalid_value'; end if;
  update public.profiles set push_enabled = p_enabled where id = auth.uid();
end $$;

-- ===== Notification queue (read and written only by the backend) =====
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('invitation_received', 'invitation_accepted', 'invitation_declined',
                                     'invitation_withdrawn', 'request_cancelled')),
  data jsonb not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  ticket_id text,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index notifications_pending_idx on public.notifications(created_at) where status = 'pending';
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;

-- Queue a notification only if the user wants pushes and has at least one token
create function private.enqueue_notification(p_user uuid, p_kind text, p_data jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications(user_id, kind, data)
  select p_user, p_kind, p_data
  where exists (select 1 from public.profiles where id = p_user and push_enabled)
    and exists (select 1 from public.push_tokens where user_id = p_user) $$;

-- data used for the notification text: position name, start, request and match ids
create function private.notification_data(p_match uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('match_id', m.id, 'request_id', r.id, 'position', p.name, 'starts_at', r.starts_at,
                            'worker_first_name', w.first_name)
  from public.matches m
  join public.requests r on r.id = m.request_id
  join public.positions p on p.id = r.position_id
  join public.profiles w on w.id = m.worker_id
  where m.id = p_match $$;

-- ===== Triggers: who gets which notification =====
create function private.on_match_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.initiated_by = 'company' and new.status = 'pending' then
    perform private.enqueue_notification(new.worker_id, 'invitation_received', private.notification_data(new.id));
  end if;
  return null;
end $$;
create trigger matches_notify_insert after insert on public.matches
  for each row execute function private.on_match_insert();

create function private.on_match_status_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cm record;
begin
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
create trigger matches_notify_update after update of status on public.matches
  for each row when (old.status is distinct from new.status) execute function private.on_match_status_change();

-- A cancelled request: workers who had accepted are told (pending ones get 'invitation_withdrawn' from the trigger above)
create function private.on_request_cancelled() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m record;
begin
  if old.status = 'open' and new.status = 'cancelled' then
    for m in select id, worker_id from public.matches where request_id = new.id and status = 'accepted' loop
      perform private.enqueue_notification(m.worker_id, 'request_cancelled', private.notification_data(m.id));
    end loop;
  end if;
  return null;
end $$;
create trigger requests_notify_cancel after update of status on public.requests
  for each row when (old.status is distinct from new.status) execute function private.on_request_cancelled();

revoke execute on function public.register_push_token(text, text), public.unregister_push_token(text),
  public.set_push_enabled(boolean) from public, anon;
grant execute on function public.register_push_token(text, text), public.unregister_push_token(text),
  public.set_push_enabled(boolean) to authenticated;
