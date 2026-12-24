-- Analytics views for the trolley stats dashboard.
-- Run this whole file in the Supabase SQL Editor. Safe to re-run (CREATE OR REPLACE).
-- All views use security_invoker so they don't trigger SECURITY DEFINER advisor
-- warnings. The Netlify functions read them as service role (bypasses RLS);
-- anon users get nothing because the underlying tables have RLS with no policies.

-- ============================================================
-- Index on the trolley rows alone (51,000 of 546,000 rows), for views 1 and 2.
-- Finding those rows took 1.5 s without it and 0.06 s with it. (2026-12-23)
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_pcc_obs_trolleys
    ON public.pcc_observations (vehicle_id, observed_at) INCLUDE (direction, lng)
    WHERE vehicle_type = 'pcc' OR vehicle_type IS NULL;

-- ============================================================
-- View 1: vehicle_alltime_stats — per-vehicle all-time stats.
-- A "trip" = one run in one direction by one vehicle on one day: seen at least
-- twice in a row, moved at least 0.01 degrees of longitude (half a mile), after a
-- change of direction or more than 30 minutes unseen. Moments when SEPTA lists the
-- car under both directions keep the clock going and count for neither.
-- netlify/lib/trips.js counts today and any single day by the same rule: change
-- both or neither. (2026-12-23. The old rule ordered tied rows at random, so the
-- total changed on every request and ran about 18% high.)
-- ============================================================
CREATE OR REPLACE VIEW public.vehicle_alltime_stats
WITH (security_invoker = true) AS
WITH pcc_obs AS (
    SELECT vehicle_id, direction, observed_at,
           (observed_at AT TIME ZONE 'America/New_York')::date AS obs_date,
           NULLIF(lng::float8, 0) AS lng
    FROM public.pcc_observations
    WHERE vehicle_type = 'pcc' OR vehicle_type IS NULL
),
readings AS (
    SELECT vehicle_id, obs_date, observed_at, MIN(lng) AS lng,
           CASE WHEN MIN(direction) = MAX(direction)
                 AND MIN(direction) IN ('Eastbound', 'Westbound')
                THEN MIN(direction) END AS direction
    FROM pcc_obs
    GROUP BY vehicle_id, obs_date, observed_at
),
gaps AS (
    SELECT *, LAG(observed_at) OVER (PARTITION BY vehicle_id, obs_date ORDER BY observed_at) AS prev_time
    FROM readings
),
stints AS (
    SELECT *, COUNT(*) FILTER (WHERE observed_at - prev_time > INTERVAL '30 minutes')
                  OVER (PARTITION BY vehicle_id, obs_date ORDER BY observed_at) AS stint
    FROM gaps
),
changes AS (
    SELECT *, (LAG(direction) OVER w IS DISTINCT FROM direction
            OR LAG(stint) OVER w IS DISTINCT FROM stint) AS is_change
    FROM stints
    WHERE direction IS NOT NULL
    WINDOW w AS (PARTITION BY vehicle_id, obs_date ORDER BY observed_at)
),
numbered AS (
    SELECT *, COUNT(*) FILTER (WHERE is_change)
                  OVER (PARTITION BY vehicle_id, obs_date ORDER BY observed_at) AS run_no
    FROM changes
),
runs AS (
    SELECT vehicle_id, obs_date, run_no, stint,
           MIN(direction) AS direction, MIN(observed_at) AS started_at
    FROM numbered
    GROUP BY vehicle_id, obs_date, run_no, stint
    HAVING COUNT(*) >= 2 AND MAX(lng) - MIN(lng) >= 0.01
),
trip_starts AS (
    SELECT vehicle_id, obs_date, direction
    FROM (SELECT *, LAG(direction) OVER w AS prev_dir, LAG(stint) OVER w AS prev_stint
          FROM runs
          WINDOW w AS (PARTITION BY vehicle_id, obs_date ORDER BY started_at)) r
    WHERE prev_dir IS DISTINCT FROM direction OR prev_stint IS DISTINCT FROM stint
),
trip_counts AS (
    SELECT vehicle_id, COUNT(*) AS total_trips
    FROM trip_starts
    GROUP BY vehicle_id
)
SELECT p.vehicle_id,
       COUNT(DISTINCT p.obs_date)      AS days_active,
       MIN(p.obs_date)                 AS first_seen_date,
       MAX(p.obs_date)                 AS last_seen_date,
       COALESCE(t.total_trips, 0)      AS total_trips
FROM pcc_obs p
LEFT JOIN trip_counts t USING (vehicle_id)
GROUP BY p.vehicle_id, t.total_trips;

-- ============================================================
-- View 2: daily_trip_stats — per-day exact trips and vehicles.
-- ============================================================
CREATE OR REPLACE VIEW public.daily_trip_stats
WITH (security_invoker = true) AS
WITH pcc_obs AS (
    SELECT vehicle_id, direction, observed_at,
           (observed_at AT TIME ZONE 'America/New_York')::date AS obs_date,
           NULLIF(lng::float8, 0) AS lng
    FROM public.pcc_observations
    WHERE vehicle_type = 'pcc' OR vehicle_type IS NULL
),
readings AS (
    SELECT vehicle_id, obs_date, observed_at, MIN(lng) AS lng,
           CASE WHEN MIN(direction) = MAX(direction)
                 AND MIN(direction) IN ('Eastbound', 'Westbound')
                THEN MIN(direction) END AS direction
    FROM pcc_obs
    GROUP BY vehicle_id, obs_date, observed_at
),
gaps AS (
    SELECT *, LAG(observed_at) OVER (PARTITION BY vehicle_id, obs_date ORDER BY observed_at) AS prev_time
    FROM readings
),
stints AS (
    SELECT *, COUNT(*) FILTER (WHERE observed_at - prev_time > INTERVAL '30 minutes')
                  OVER (PARTITION BY vehicle_id, obs_date ORDER BY observed_at) AS stint
    FROM gaps
),
changes AS (
    SELECT *, (LAG(direction) OVER w IS DISTINCT FROM direction
            OR LAG(stint) OVER w IS DISTINCT FROM stint) AS is_change
    FROM stints
    WHERE direction IS NOT NULL
    WINDOW w AS (PARTITION BY vehicle_id, obs_date ORDER BY observed_at)
),
numbered AS (
    SELECT *, COUNT(*) FILTER (WHERE is_change)
                  OVER (PARTITION BY vehicle_id, obs_date ORDER BY observed_at) AS run_no
    FROM changes
),
runs AS (
    SELECT vehicle_id, obs_date, run_no, stint,
           MIN(direction) AS direction, MIN(observed_at) AS started_at
    FROM numbered
    GROUP BY vehicle_id, obs_date, run_no, stint
    HAVING COUNT(*) >= 2 AND MAX(lng) - MIN(lng) >= 0.01
),
trip_starts AS (
    SELECT vehicle_id, obs_date, direction
    FROM (SELECT *, LAG(direction) OVER w AS prev_dir, LAG(stint) OVER w AS prev_stint
          FROM runs
          WINDOW w AS (PARTITION BY vehicle_id, obs_date ORDER BY started_at)) r
    WHERE prev_dir IS DISTINCT FROM direction OR prev_stint IS DISTINCT FROM stint
),
day_trips AS (
    SELECT obs_date,
           COUNT(*) FILTER (WHERE direction = 'Eastbound') AS eb_trips,
           COUNT(*) FILTER (WHERE direction = 'Westbound') AS wb_trips,
           COUNT(*) AS total_trips
    FROM trip_starts
    GROUP BY obs_date
)
SELECT p.obs_date                          AS service_date,
       COUNT(DISTINCT p.vehicle_id)        AS vehicle_count,
       ARRAY_AGG(DISTINCT p.vehicle_id)    AS vehicle_ids,
       COALESCE(d.eb_trips, 0)             AS eb_trips,
       COALESCE(d.wb_trips, 0)             AS wb_trips,
       COALESCE(d.total_trips, 0)          AS total_trips
FROM pcc_obs p
LEFT JOIN day_trips d ON d.obs_date = p.obs_date
GROUP BY p.obs_date, d.eb_trips, d.wb_trips, d.total_trips;

-- ============================================================
-- View 3: daily_trolley_share — share of daytime service samples
-- (7am-10pm ET) where a PCC was running vs bus-only.
-- Only meaningful from Feb 2026 (bus_count collection start);
-- the API filters on service_date accordingly.
-- ============================================================
CREATE OR REPLACE VIEW public.daily_trolley_share
WITH (security_invoker = true) AS
SELECT (sampled_at AT TIME ZONE 'America/New_York')::date AS service_date,
       COUNT(*)                                    AS service_samples,
       COUNT(*) FILTER (WHERE pcc_count > 0)       AS pcc_samples,
       ROUND(100.0 * COUNT(*) FILTER (WHERE pcc_count > 0) / COUNT(*), 1)
                                                   AS pcc_share_pct,
       (COUNT(*) FILTER (WHERE pcc_count > 0) > COUNT(*) / 2.0)
                                                   AS is_true_trolley_day
FROM public.pcc_samples
WHERE EXTRACT(HOUR FROM sampled_at AT TIME ZONE 'America/New_York') BETWEEN 7 AND 22
  AND (pcc_count > 0 OR bus_count > 0)
GROUP BY 1;

-- ============================================================
-- View 4: visitor_public_stats — the seven public numbers for the website's
-- "Fellow Philly Trolley Trackers" card (2026-09-16). One row, counts only.
-- Mirrors Query 1 in docs/RESUME-METRICS.sql.
-- ============================================================
CREATE OR REPLACE VIEW public.visitor_public_stats
WITH (security_invoker = true) AS
WITH per_visitor AS (
    SELECT visitor_id, COUNT(*) AS sessions
    FROM public.page_views
    WHERE visitor_id IS NOT NULL
    GROUP BY visitor_id
)
SELECT (SELECT COUNT(*) FROM public.page_views)                                   AS visits_all_time,
       (SELECT COUNT(*) FROM per_visitor)                                         AS visitors_all_time,
       (SELECT COUNT(*) FROM public.page_views
         WHERE visited_at >= now() - interval '30 days')                          AS visits_30_days,
       (SELECT COUNT(DISTINCT visitor_id) FROM public.page_views
         WHERE visited_at >= now() - interval '30 days')                          AS visitors_30_days,
       (SELECT ROUND(COUNT(*) / 30.0, 1) FROM public.page_views
         WHERE visited_at >= now() - interval '30 days')                          AS visits_per_day_30,
       (SELECT COUNT(*) FILTER (WHERE sessions >= 2) FROM per_visitor)            AS returning_visitors,
       (SELECT ROUND(100.0 * COUNT(*) FILTER (WHERE sessions >= 2)
                     / NULLIF(COUNT(*), 0), 1) FROM per_visitor)                  AS returning_share_pct;
