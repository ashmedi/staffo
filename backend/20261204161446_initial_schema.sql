-- Migracja 001: schemat MVP (Supabase / Postgres)
create extension if not exists postgis with schema extensions;
create schema if not exists private;

create type availability_status as enum ('now','from_date','side_jobs','unavailable');
create type cooperation_type    as enum ('single_shift','casual','permanent');
create type request_status      as enum ('open','filled','cancelled','expired');
create type match_status        as enum ('pending','accepted','declined','withdrawn','expired');
create type match_side          as enum ('company','worker');
create type member_role         as enum ('owner','manager');

-- ===== Konta =====
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  first_name text not null,
  avatar_path text,
  created_at timestamptz not null default now()
);
-- dane kontaktowe osobno: widoczne dopiero po dopasowaniu
create table private_contacts (
  user_id uuid primary key references profiles on delete cascade,
  phone text not null
);
create table consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references profiles on delete cascade,
  kind text not null,              -- 'terms', 'privacy', 'share_phone', 'adult'
  version text not null,
  accepted_at timestamptz not null default now()
);
create table push_tokens (
  token text primary key,
  user_id uuid not null references profiles on delete cascade,
  platform text not null check (platform in ('ios','android','web'))
);

-- ===== Słowniki: nowa branża = nowe wiersze, bez zmian schematu =====
create table industries (
  id smallint generated always as identity primary key,
  slug text unique not null, name text not null,
  is_active boolean not null default false
);
create table positions (
  id int generated always as identity primary key,
  industry_id smallint not null references industries,
  slug text unique not null, name text not null
);

-- ===== Pracownik =====
create table worker_profiles (
  user_id uuid primary key references profiles on delete cascade,
  city text not null,
  location extensions.geography(point,4326),
  max_distance_km smallint not null default 15 check (max_distance_km between 1 and 200),
  status availability_status not null default 'unavailable',
  available_from date,
  is_visible boolean not null default true,
  rate_min numeric(7,2) check (rate_min >= 0),
  bio text,
  attributes jsonb not null default '{}',   -- języki, prawo jazdy, pola branżowe
  availability_confirmed_at timestamptz not null default now(),
  check (status <> 'from_date' or available_from is not null)
);
create table worker_positions (
  worker_id uuid references worker_profiles on delete cascade,
  position_id int references positions,
  experience_months smallint not null default 0 check (experience_months >= 0),
  primary key (worker_id, position_id)
);
create table worker_weekly_availability (
  worker_id uuid references worker_profiles on delete cascade,
  weekday smallint check (weekday between 1 and 7),   -- 1 = poniedziałek
  primary key (worker_id, weekday)
);

-- ===== Firma (od razu wiele lokali i wielu managerów) =====
create table companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tax_id text,
  industry_id smallint references industries,
  verified_at timestamptz,        -- ustawiane tylko przez administratora
  created_at timestamptz not null default now()
);
create table company_members (
  company_id uuid references companies on delete cascade,
  user_id uuid references profiles on delete cascade,
  role member_role not null default 'manager',
  primary key (company_id, user_id)
);
create table locations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  name text not null, address text not null, city text not null,
  geo extensions.geography(point,4326),
  unique (id, company_id)
);

-- ===== Zapotrzebowanie i dopasowanie =====
create table requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  location_id uuid not null,
  position_id int not null references positions,
  cooperation cooperation_type not null default 'single_shift',
  starts_at timestamptz not null,
  ends_at timestamptz,
  rate numeric(7,2) not null check (rate > 0),
  headcount smallint not null default 1 check (headcount > 0),
  min_experience_months smallint not null default 0,
  is_urgent boolean not null default false,
  status request_status not null default 'open',
  created_at timestamptz not null default now(),
  foreign key (location_id, company_id) references locations (id, company_id),
  check (ends_at is null or ends_at > starts_at)
);
-- jedna tabela dla zaproszeń firmy i zgłoszeń pracownika
create table matches (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references requests on delete cascade,
  worker_id uuid not null references worker_profiles on delete cascade,
  initiated_by match_side not null,
  status match_status not null default 'pending',
  expires_at timestamptz not null default now() + interval '24 hours',
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (request_id, worker_id)
);
-- odrzucenie dotyczy konkretnego zapytania, nie całej relacji
create table request_dismissals (
  request_id uuid references requests on delete cascade,
  worker_id uuid references worker_profiles on delete cascade,
  primary key (request_id, worker_id)
);

create index on worker_profiles using gist (location);
create index on worker_profiles (status) where is_visible;
create index on worker_positions (position_id);
create index on company_members (user_id);
create index on requests (company_id);
create index on requests (position_id, starts_at) where status = 'open';
create index on matches (worker_id, status);

-- ===== Funkcje pomocnicze (bez rekurencji w RLS) =====
create function private.is_member(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.company_members where company_id = c and user_id = auth.uid()) $$;

create function private.is_verified_employer() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.company_members m join public.companies c on c.id = m.company_id
                 where m.user_id = auth.uid() and c.verified_at is not null) $$;

create function private.owns_request(r uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.requests q where q.id = r and private.is_member(q.company_id)) $$;

create function private.has_match_with_request(r uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.matches where request_id = r and worker_id = auth.uid()) $$;

create function private.can_see_worker(w uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select w = auth.uid()
    or (private.is_verified_employer() and exists (
          select 1 from public.worker_profiles where user_id = w and is_visible and status <> 'unavailable'))
    or exists (select 1 from public.matches m where m.worker_id = w and private.owns_request(m.request_id)) $$;

-- ===== Operacje (RPC) =====
create function create_company(p_name text, p_tax_id text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into public.companies(name, tax_id) values (p_name, p_tax_id) returning id into cid;
  insert into public.company_members values (cid, auth.uid(), 'owner');
  return cid;
end $$;

create function invite_worker(p_request uuid, p_worker uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare mid uuid;
begin
  if not exists (select 1 from public.requests r join public.companies c on c.id = r.company_id
      where r.id = p_request and r.status = 'open' and c.verified_at is not null and private.is_member(c.id))
  then raise exception 'request not available'; end if;
  if not exists (select 1 from public.worker_profiles where user_id = p_worker and is_visible and status <> 'unavailable')
  then raise exception 'worker not available'; end if;
  insert into public.matches(request_id, worker_id, initiated_by)
  values (p_request, p_worker, 'company') returning id into mid;
  return mid;
end $$;

create or replace function public.apply_to_request(p_request uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare mid uuid;
begin
  if not exists (
    select 1
    from public.requests r
    join public.companies c
      on c.id = r.company_id and c.verified_at is not null
    join public.worker_positions wp
      on wp.position_id = r.position_id
     and wp.worker_id = auth.uid()
     and wp.experience_months >= r.min_experience_months
    where r.id = p_request
      and r.status = 'open'
      and r.starts_at > now()
  ) then
    raise exception 'request not available';
  end if;

  insert into public.matches(request_id, worker_id, initiated_by)
  values (p_request, auth.uid(), 'worker')
  returning id into mid;

  return mid;
end $$;

-- odpowiada zawsze druga strona
create function respond_match(p_match uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.matches;
begin
  select * into m from public.matches where id = p_match for update;
  if m.id is null or m.status <> 'pending' or m.expires_at < now() then raise exception 'match not pending'; end if;
  if not coalesce((m.initiated_by = 'company' and m.worker_id = auth.uid())
       or (m.initiated_by = 'worker' and private.owns_request(m.request_id)), false)
  then raise exception 'not allowed'; end if;
  update public.matches set status = case when p_accept then 'accepted'::public.match_status else 'declined' end,
         responded_at = now() where id = p_match;
end $$;

create function get_match_contacts(p_match uuid) returns table (user_id uuid, first_name text, phone text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.first_name, c.phone
  from public.matches m
  join public.requests r on r.id = m.request_id
  join public.profiles p on p.id = m.worker_id
    or p.id in (select cm.user_id from public.company_members cm where cm.company_id = r.company_id)
  join public.private_contacts c on c.user_id = p.id
  where m.id = p_match and m.status = 'accepted'
    and (m.worker_id = auth.uid() or private.is_member(r.company_id))
    and p.id <> auth.uid() $$;

create function search_workers(p_request uuid)
returns table (worker_id uuid, first_name text, experience_months smallint, rate_min numeric,
               distance_km numeric, confirmed_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select w.user_id, p.first_name, wp.experience_months, w.rate_min,
         round((extensions.st_distance(w.location, l.geo) / 1000)::numeric, 1),
         w.availability_confirmed_at
  from public.requests r
  join public.companies c on c.id = r.company_id and c.verified_at is not null
  join public.locations l on l.id = r.location_id
  join public.worker_positions wp on wp.position_id = r.position_id
       and wp.experience_months >= r.min_experience_months
  join public.worker_profiles w on w.user_id = wp.worker_id
  join public.profiles p on p.id = w.user_id
  where r.id = p_request and private.is_member(r.company_id)
    and w.is_visible and w.status <> 'unavailable'
    and (w.status <> 'from_date' or w.available_from <= (r.starts_at at time zone 'Europe/Warsaw')::date)
    and (w.status <> 'side_jobs' or exists (select 1 from public.worker_weekly_availability a
         where a.worker_id = w.user_id
           and a.weekday = extract(isodow from r.starts_at at time zone 'Europe/Warsaw')))
    and (w.rate_min is null or w.rate_min <= r.rate)
    and extensions.st_dwithin(w.location, l.geo, w.max_distance_km * 1000)
    and not exists (select 1 from public.request_dismissals d where d.request_id = r.id and d.worker_id = w.user_id)
    and not exists (select 1 from public.matches m where m.request_id = r.id and m.worker_id = w.user_id)
  order by 5, w.availability_confirmed_at desc $$;

-- ===== Uprawnienia =====
do $$ declare t text; begin
  foreach t in array array['profiles','private_contacts','consents','push_tokens','industries','positions',
    'worker_profiles','worker_positions','worker_weekly_availability','companies','company_members',
    'locations','requests','matches','request_dismissals'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
grant insert, update, delete on private_contacts, push_tokens, worker_profiles, worker_positions,
  worker_weekly_availability, locations, request_dismissals to authenticated;
grant insert, update on profiles, requests to authenticated;
grant insert on consents to authenticated;
grant update (name, tax_id, industry_id) on companies to authenticated;

create policy read on industries for select to authenticated using (true);
create policy read on positions  for select to authenticated using (true);

create policy read on profiles for select to authenticated using (id = auth.uid() or private.can_see_worker(id));
create policy ins on profiles for insert to authenticated with check (id = auth.uid());
create policy upd on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy own on private_contacts to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on push_tokens      to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on consents         to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy read on worker_profiles for select to authenticated using (user_id = auth.uid() or private.can_see_worker(user_id));
create policy own  on worker_profiles to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy read on worker_positions for select to authenticated using (private.can_see_worker(worker_id));
create policy own  on worker_positions to authenticated using (worker_id = auth.uid()) with check (worker_id = auth.uid());
create policy read on worker_weekly_availability for select to authenticated using (private.can_see_worker(worker_id));
create policy own  on worker_weekly_availability to authenticated using (worker_id = auth.uid()) with check (worker_id = auth.uid());

create policy read on companies for select to authenticated using (verified_at is not null or private.is_member(id));
create policy upd  on companies for update to authenticated using (private.is_member(id)) with check (private.is_member(id));
create policy read on company_members for select to authenticated using (private.is_member(company_id));

create policy read on locations for select to authenticated using (
  private.is_member(company_id) or exists (select 1 from companies c where c.id = company_id and c.verified_at is not null));
create policy own  on locations to authenticated using (private.is_member(company_id)) with check (private.is_member(company_id));

create policy read on requests for select to authenticated using (
  private.is_member(company_id) or private.has_match_with_request(id)
  or (status = 'open'
      and exists (select 1 from companies c where c.id = company_id and c.verified_at is not null)
      and exists (select 1 from worker_positions wp where wp.worker_id = auth.uid() and wp.position_id = requests.position_id)));
create policy ins on requests for insert to authenticated with check (private.is_member(company_id));
create policy upd on requests for update to authenticated using (private.is_member(company_id)) with check (private.is_member(company_id));

create policy read on matches for select to authenticated using (worker_id = auth.uid() or private.owns_request(request_id));
create policy own on request_dismissals to authenticated using (private.owns_request(request_id)) with check (private.owns_request(request_id));

grant usage on schema private to authenticated;
revoke execute on function create_company, invite_worker, apply_to_request, respond_match,
  get_match_contacts, search_workers from public, anon;
grant execute on function create_company, invite_worker, apply_to_request, respond_match,
  get_match_contacts, search_workers to authenticated;

-- ===== Dane startowe =====
insert into industries(slug,name,is_active) values ('gastro','Gastronomia',true),('beauty','Beauty',false),
 ('hotel','Hotelarstwo',false),('cleaning','Sprzątanie',false),('events','Eventy i catering',false),('retail','Handel',false);
insert into positions(industry_id,slug,name)
select id, s, n from industries, (values ('waiter','Kelner'),('cook','Kucharz'),('barman','Barman'),('kitchen_help','Pomoc kuchenna')) v(s,n)
where slug = 'gastro';
