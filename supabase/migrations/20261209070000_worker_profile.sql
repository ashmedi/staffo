-- Migration: worker profile (mobile iteration 3)
-- Depends on: 001 schema, the profile trigger and 20261209060000_profile_role_and_onboarding.sql (profiles.role).

-- ===== Cities the app offers (the worker picks one; the city centre becomes the worker's point) =====
create table public.cities (
  id smallint generated always as identity primary key,
  name text not null unique,
  location extensions.geography(point, 4326) not null,
  is_active boolean not null default true
);
alter table public.cities enable row level security;
revoke all on public.cities from anon, authenticated;
grant select on public.cities to authenticated;
create policy read on public.cities for select to authenticated using (is_active);

insert into public.cities (name, location) values ('Kraków', 'SRID=4326;POINT(19.9450 50.0647)');

alter table public.worker_profiles add column city_id smallint references public.cities;

-- ===== Worker data can only be written through the functions below =====
revoke insert, update, delete on
  public.worker_profiles, public.worker_positions,
  public.worker_weekly_availability, public.private_contacts
from authenticated;
-- the visibility switch stays a direct update of this one column
grant update (is_visible) on public.worker_profiles to authenticated;

-- ===== Create or update the whole worker profile in one transaction =====
-- p_positions: [{"position_id": 1, "experience_months": 24}, ...]
-- Errors are stable codes in the exception message (see the mobile spec).
create function public.save_worker_profile(
  p_city_id smallint,
  p_max_distance_km smallint,
  p_rate_min numeric,
  p_status public.availability_status,
  p_available_from date,
  p_positions jsonb,
  p_weekdays smallint[],
  p_bio text,
  p_phone text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  c record;
  item jsonb;
  pid int;
  months int;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.profiles where id = uid and role = 'worker') then
    raise exception 'not_a_worker';
  end if;

  select name, location into c from public.cities where id = p_city_id and is_active;
  if not found then raise exception 'invalid_city'; end if;

  if p_max_distance_km is null or p_max_distance_km not between 1 and 200 then
    raise exception 'invalid_distance';
  end if;
  if p_status is null then raise exception 'invalid_status'; end if;
  if p_status = 'from_date' and p_available_from is null then raise exception 'date_required'; end if;
  if p_rate_min is not null and (p_rate_min < 0 or p_rate_min > 9999) then raise exception 'invalid_rate'; end if;
  if p_bio is not null and char_length(p_bio) > 500 then raise exception 'bio_too_long'; end if;
  if p_phone is null or p_phone !~ '^\+[1-9][0-9]{6,14}$' then raise exception 'invalid_phone'; end if;

  p_weekdays := coalesce(p_weekdays, '{}');
  if exists (select 1 from unnest(p_weekdays) d where d not between 1 and 7) then
    raise exception 'invalid_weekdays';
  end if;
  if p_status = 'side_jobs' and cardinality(p_weekdays) = 0 then
    raise exception 'weekdays_required';
  end if;

  if jsonb_typeof(p_positions) is distinct from 'array' or jsonb_array_length(p_positions) = 0 then
    raise exception 'invalid_positions';
  end if;
  if (select count(distinct e ->> 'position_id') from jsonb_array_elements(p_positions) e)
     <> jsonb_array_length(p_positions) then
    raise exception 'invalid_positions';
  end if;
  for item in select * from jsonb_array_elements(p_positions) loop
    begin
      pid := (item ->> 'position_id')::int;
      months := (item ->> 'experience_months')::int;
    exception when others then
      raise exception 'invalid_positions';
    end;
    if months is null or months < 0 or months > 1200 or not exists (
      select 1 from public.positions p join public.industries i on i.id = p.industry_id
      where p.id = pid and i.is_active
    ) then
      raise exception 'invalid_positions';
    end if;
  end loop;

  -- is_visible keeps its value on update (default true on first save)
  insert into public.worker_profiles
    (user_id, city, city_id, location, max_distance_km, status, available_from, rate_min, bio, availability_confirmed_at)
  values
    (uid, c.name, p_city_id, c.location, p_max_distance_km, p_status,
     case when p_status = 'from_date' then p_available_from end,
     p_rate_min, nullif(trim(p_bio), ''), now())
  on conflict (user_id) do update set
    city = excluded.city, city_id = excluded.city_id, location = excluded.location,
    max_distance_km = excluded.max_distance_km, status = excluded.status,
    available_from = excluded.available_from, rate_min = excluded.rate_min,
    bio = excluded.bio, availability_confirmed_at = now();

  delete from public.worker_positions where worker_id = uid;
  insert into public.worker_positions (worker_id, position_id, experience_months)
  select uid, (e ->> 'position_id')::int, (e ->> 'experience_months')::smallint
  from jsonb_array_elements(p_positions) e;

  delete from public.worker_weekly_availability where worker_id = uid;
  insert into public.worker_weekly_availability (worker_id, weekday)
  select distinct uid, d from unnest(p_weekdays) d;

  insert into public.private_contacts (user_id, phone) values (uid, p_phone)
  on conflict (user_id) do update set phone = excluded.phone;
end $$;

-- "I'm still available": refreshes the confirmation time
create function public.confirm_availability() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  update public.worker_profiles set availability_confirmed_at = now() where user_id = auth.uid();
  if not found then raise exception 'no_worker_profile'; end if;
end $$;

-- The caller's own worker profile as one JSON object, or NULL when none exists yet.
create function public.get_my_worker_profile() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'city_id', w.city_id,
    'city', w.city,
    'max_distance_km', w.max_distance_km,
    'rate_min', w.rate_min,
    'status', w.status,
    'available_from', w.available_from,
    'is_visible', w.is_visible,
    'bio', w.bio,
    'availability_confirmed_at', w.availability_confirmed_at,
    'phone', c.phone,
    'positions', coalesce((select jsonb_agg(jsonb_build_object(
        'position_id', wp.position_id, 'experience_months', wp.experience_months) order by wp.position_id)
      from public.worker_positions wp where wp.worker_id = w.user_id), '[]'::jsonb),
    'weekdays', coalesce((select jsonb_agg(a.weekday order by a.weekday)
      from public.worker_weekly_availability a where a.worker_id = w.user_id), '[]'::jsonb)
  )
  from public.worker_profiles w
  left join public.private_contacts c on c.user_id = w.user_id
  where w.user_id = auth.uid() $$;

revoke execute on function public.save_worker_profile(smallint, smallint, numeric, public.availability_status, date, jsonb, smallint[], text, text),
  public.confirm_availability(), public.get_my_worker_profile() from public, anon;
grant execute on function public.save_worker_profile(smallint, smallint, numeric, public.availability_status, date, jsonb, smallint[], text, text),
  public.confirm_availability(), public.get_my_worker_profile() to authenticated;
