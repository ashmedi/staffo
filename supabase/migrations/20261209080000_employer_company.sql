-- Migration: employer company (mobile iteration 4)
-- Depends on: 001 schema, 20261209060000 (profiles.role), 20261209070000 (cities, private_contacts rules).

alter table public.locations add column city_id smallint references public.cities;
alter table public.locations add column created_at timestamptz not null default now();

-- ===== Company data can only be written through the functions below =====
revoke insert, update, delete on public.companies, public.company_members, public.locations from authenticated;
drop function public.create_company(text, text);

-- NIP checksum (10 digits, weights 6 5 7 2 3 4 5 6 7, modulo 11)
create function private.is_valid_nip(p text) returns boolean
language plpgsql immutable as $$
declare w int[] := array[6,5,7,2,3,4,5,6,7]; s int := 0; i int;
begin
  if p is null or p !~ '^[0-9]{10}$' then return false; end if;
  for i in 1..9 loop s := s + substr(p, i, 1)::int * w[i]; end loop;
  return s % 11 <> 10 and s % 11 = substr(p, 10, 1)::int;
end $$;

-- ===== Register the caller's company with its first venue, in one transaction =====
create function public.register_company(
  p_name text, p_tax_id text,
  p_location_name text, p_address text, p_city_id smallint,
  p_phone text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  c record;
  ind smallint;
  cid uuid;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.profiles where id = uid and role = 'employer') then
    raise exception 'not_an_employer';
  end if;
  if exists (select 1 from public.company_members where user_id = uid) then
    raise exception 'company_exists';
  end if;

  p_name := trim(p_name); p_location_name := trim(p_location_name); p_address := trim(p_address);
  if p_name is null or char_length(p_name) not between 2 and 100 then raise exception 'invalid_name'; end if;
  if not private.is_valid_nip(p_tax_id) then raise exception 'invalid_tax_id'; end if;
  if p_location_name is null or char_length(p_location_name) not between 1 and 100 then
    raise exception 'invalid_location';
  end if;
  if p_address is null or char_length(p_address) not between 3 and 200 then raise exception 'invalid_address'; end if;
  select name, location into c from public.cities where id = p_city_id and is_active;
  if not found then raise exception 'invalid_city'; end if;
  if p_phone is null or p_phone !~ '^\+[1-9][0-9]{6,14}$' then raise exception 'invalid_phone'; end if;

  select id into ind from public.industries where slug = 'gastro';

  insert into public.companies (name, tax_id, industry_id) values (p_name, p_tax_id, ind) returning id into cid;
  insert into public.company_members (company_id, user_id, role) values (cid, uid, 'owner');
  insert into public.locations (company_id, name, address, city, city_id, geo)
  values (cid, p_location_name, p_address, c.name, p_city_id, c.location);
  insert into public.private_contacts (user_id, phone) values (uid, p_phone)
  on conflict (user_id) do update set phone = excluded.phone;
  return cid;
end $$;

-- ===== Edit the caller's company. Name and NIP are locked once the company is verified =====
create function public.update_my_company(
  p_name text, p_tax_id text,
  p_location_id uuid, p_location_name text, p_address text, p_city_id smallint,
  p_phone text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  co record;
  c record;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select co2.id, co2.name, co2.tax_id, co2.verified_at into co
  from public.companies co2 join public.company_members m on m.company_id = co2.id
  where m.user_id = uid and m.role = 'owner';
  if not found then raise exception 'no_company'; end if;

  p_name := trim(p_name); p_location_name := trim(p_location_name); p_address := trim(p_address);
  if p_name is null or char_length(p_name) not between 2 and 100 then raise exception 'invalid_name'; end if;
  if not private.is_valid_nip(p_tax_id) then raise exception 'invalid_tax_id'; end if;
  if co.verified_at is not null and (p_name <> co.name or p_tax_id is distinct from co.tax_id) then
    raise exception 'company_locked';
  end if;
  if p_location_name is null or char_length(p_location_name) not between 1 and 100 then
    raise exception 'invalid_location';
  end if;
  if p_address is null or char_length(p_address) not between 3 and 200 then raise exception 'invalid_address'; end if;
  select name, location into c from public.cities where id = p_city_id and is_active;
  if not found then raise exception 'invalid_city'; end if;
  if p_phone is null or p_phone !~ '^\+[1-9][0-9]{6,14}$' then raise exception 'invalid_phone'; end if;
  if not exists (select 1 from public.locations where id = p_location_id and company_id = co.id) then
    raise exception 'invalid_location_id';
  end if;

  update public.companies set name = p_name, tax_id = p_tax_id where id = co.id;
  update public.locations set name = p_location_name, address = p_address,
         city = c.name, city_id = p_city_id, geo = c.location
   where id = p_location_id;
  insert into public.private_contacts (user_id, phone) values (uid, p_phone)
  on conflict (user_id) do update set phone = excluded.phone;
end $$;

-- ===== The caller's company as one JSON object, or NULL when none exists yet =====
create function public.get_my_company() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'company_id', c.id,
    'name', c.name,
    'tax_id', c.tax_id,
    'is_verified', c.verified_at is not null,
    'verified_at', c.verified_at,
    'phone', (select pc.phone from public.private_contacts pc where pc.user_id = auth.uid()),
    'locations', coalesce((select jsonb_agg(jsonb_build_object(
        'id', l.id, 'name', l.name, 'address', l.address, 'city_id', l.city_id, 'city', l.city)
        order by l.created_at, l.id)
      from public.locations l where l.company_id = c.id), '[]'::jsonb)
  )
  from public.companies c
  join public.company_members m on m.company_id = c.id
  where m.user_id = auth.uid() and m.role = 'owner' $$;

revoke execute on function public.register_company(text, text, text, text, smallint, text),
  public.update_my_company(text, text, uuid, text, text, smallint, text),
  public.get_my_company() from public, anon;
grant execute on function public.register_company(text, text, text, text, smallint, text),
  public.update_my_company(text, text, uuid, text, text, smallint, text),
  public.get_my_company() to authenticated;
