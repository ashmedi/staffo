-- Migration: table access for the `push` Edge Function
-- Newer Supabase projects do not grant service_role access to new tables automatically. Without these
-- grants the function cannot read tokens or record a result, and notifications stay 'pending'.
grant select, update on public.notifications to service_role;
grant select, delete on public.push_tokens to service_role;
