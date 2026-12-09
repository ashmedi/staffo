-- Migration: user role and onboarding (mobile iteration 2)
-- Depends on: 001 schema (profiles, consents) and the profile trigger (handle_new_user).

create type public.app_role as enum ('worker', 'employer');

-- Chosen once during onboarding. NULL means onboarding is not finished.
alter table public.profiles add column role public.app_role;

-- A user cannot give the same consent (kind + version) twice.
alter table public.consents
  add constraint consents_user_kind_version_key unique (user_id, kind, version);

-- The client may no longer write `role` directly; it is set only by complete_onboarding().
revoke insert, update on public.profiles from authenticated;
grant insert (id, first_name, avatar_path), update (first_name, avatar_path)
  on public.profiles to authenticated;

-- Sets the role and records the three required consents in one transaction.
create function public.complete_onboarding(p_role public.app_role, p_legal_version text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_legal_version is null or length(trim(p_legal_version)) = 0 then
    raise exception 'legal version required';
  end if;

  update public.profiles set role = p_role where id = auth.uid() and role is null;
  if not found then
    raise exception 'profile missing or role already set';
  end if;

  insert into public.consents (user_id, kind, version)
  select auth.uid(), k, p_legal_version from unnest(array['terms', 'privacy', 'adult']) as k
  on conflict do nothing;
end $$;

revoke execute on function public.complete_onboarding(public.app_role, text) from public, anon;
grant execute on function public.complete_onboarding(public.app_role, text) to authenticated;
