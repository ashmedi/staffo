-- Migration: let the `push` Edge Function read the recipient's language (mobile iteration 12).
-- Newer Supabase projects do not grant service_role access to tables automatically (see
-- 20261210000000_push_service_role_grants.sql). Column-level: the function needs nothing else.
-- Depends on 20261216090000_scheduled_jobs.sql (adds profiles.language).
grant select (language) on public.profiles to service_role;
