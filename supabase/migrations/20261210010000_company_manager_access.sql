-- Migration: company managers can view and edit the company
-- Depends on: 20261209080000_employer_company.sql.
-- Before: both functions accepted only the owner, so a manager was sent to company setup.
-- Now any member is accepted; a company the caller owns wins over one they only manage.
-- Same signatures, so the existing grants stay. Name and NIP stay locked once the company is verified.

-- ===== Edit the caller's company. Name and NIP are locked once the company is verified =====
create or replace function public.update_my_company(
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
  where m.user_id = uid
  order by (m.role = 'owner') desc, co2.created_at, co2.id
  limit 1;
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
create or replace function public.get_my_company() returns jsonb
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
  where m.user_id = auth.uid()
  order by (m.role = 'owner') desc, c.created_at, c.id
  limit 1 $$;
