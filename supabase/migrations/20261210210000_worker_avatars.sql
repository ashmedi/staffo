-- Migration: worker profile photo (mobile iteration 9)
-- Depends on: 001 schema and migrations 20261209060000 ... 20261209120000.
-- Photos live in the private Storage bucket `avatars` as `<user id>/<file>.jpg`.

alter table public.worker_profiles add column avatar_path text;
-- (direct client writes stay revoked: only column is_visible is writable, see the worker profile migration)

-- ===== Storage bucket: private, JPEG only, max 1 MB =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 1048576, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];

-- A user writes and deletes only inside their own folder
create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Reading follows the same rule as the worker's other data: the worker, a verified employer
-- (for visible workers), or a company that has a match with the worker
create policy avatars_select_visible on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and case
    when (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then private.can_see_worker(((storage.foldername(name))[1])::uuid)
    else false end);

-- ===== Set the photo (the file must already be uploaded). Returns the previous path to delete =====
create function public.set_avatar(p_path text) returns text
language plpgsql security definer set search_path = '' as $$
declare old text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_path is null or p_path !~ ('^' || auth.uid()::text || '/[A-Za-z0-9_.-]{1,80}\.jpg$') then
    raise exception 'invalid_path';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'avatars' and name = p_path) then
    raise exception 'file_not_found';
  end if;
  select avatar_path into old from public.worker_profiles where user_id = auth.uid() for update;
  if not found then raise exception 'profile_not_found'; end if;
  update public.worker_profiles set avatar_path = p_path where user_id = auth.uid();
  return case when old = p_path then null else old end;
end $$;

-- ===== Remove the photo. Returns the previous path to delete =====
create function public.remove_avatar() returns text
language plpgsql security definer set search_path = '' as $$
declare old text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select avatar_path into old from public.worker_profiles where user_id = auth.uid() for update;
  if not found then raise exception 'profile_not_found'; end if;
  update public.worker_profiles set avatar_path = null where user_id = auth.uid();
  return old;
end $$;

-- ===== Photo paths of up to 100 workers the caller may see: {"<worker id>": "<path>"} =====
-- Workers without a photo, or not visible to the caller, are left out.
create function public.get_worker_avatars(p_worker_ids uuid[]) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if coalesce(array_length(p_worker_ids, 1), 0) > 100 then raise exception 'too_many'; end if;
  return coalesce((
    select jsonb_object_agg(w.user_id::text, w.avatar_path)
    from public.worker_profiles w
    where w.user_id = any(p_worker_ids) and w.avatar_path is not null and private.can_see_worker(w.user_id)
  ), '{}'::jsonb);
end $$;

revoke execute on function public.set_avatar(text), public.remove_avatar(), public.get_worker_avatars(uuid[])
  from public, anon;
grant execute on function public.set_avatar(text), public.remove_avatar(), public.get_worker_avatars(uuid[])
  to authenticated;
