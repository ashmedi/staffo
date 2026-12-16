-- Migration: register the schedule (mobile iteration 12, part 2 of 2)
-- Needs the pg_cron extension (hosted Supabase: allowed; enable it in Database > Extensions or by the line below).
-- Run it only after 20261216090000_scheduled_jobs.sql. Safe to run again.
create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'staffo-jobs') then
    perform cron.unschedule('staffo-jobs');
  end if;
  perform cron.schedule('staffo-jobs', '*/5 * * * *', 'select private.run_scheduled_jobs()');
end $$;
