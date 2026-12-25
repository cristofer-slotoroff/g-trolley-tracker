-- A look for riders' stops every 20 seconds while a trolley is out. Added 2026-12-25.
-- Run once in the Supabase SQL Editor. Safe to run again. Turns on two of Supabase's own
-- extensions and adds two timers. It changes no table of ours.
-- To stop it: select cron.unschedule('stop-alerts-now');

create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;
create extension if not exists pg_net with schema extensions;

-- Asks the website to look, only when the tracker saw a trolley in the last 11 minutes.
select cron.schedule('stop-alerts-now', '20 seconds', $$
    select net.http_post(
        url := 'https://septa-g-trolley-tracker.netlify.app/.netlify/functions/stop-alerts-now',
        timeout_milliseconds := 10000
    )
    where exists (
        select 1 from public.pcc_samples
        where sampled_at > now() - interval '11 minutes' and pcc_count > 0
    )
$$);

-- The timer writes a line about every run. Keep two days of them.
select cron.schedule('stop-alerts-tidy', '15 8 * * *', $$
    delete from cron.job_run_details where end_time < now() - interval '2 days'
$$);
