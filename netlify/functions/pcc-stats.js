// pcc-stats.js - API endpoint for trolley statistics
// Returns aggregated stats for the frontend dashboard

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
);

const PATTERN_DAYS = 90;
const PAGE = 1000; // Supabase returns at most 1000 rows per request
const SAMPLES_PER_HOUR = 12; // the tracker looks every 5 minutes

// About 9,000 rows, so 9 or 10 pages. The first page brings the total; the rest load together.
async function fetchTrolleySamples(since) {
    const page = (from, options) => supabase
        .from('pcc_samples')
        .select('sampled_at, pcc_count', options)
        .gt('pcc_count', 0)
        .gte('sampled_at', since.toISOString())
        .order('sampled_at', { ascending: true })
        .range(from, from + PAGE - 1);

    const first = await page(0, { count: 'exact' });
    if (first.error) {
        console.error('Samples query error:', first.error);
        return [];
    }
    const starts = [];
    for (let from = PAGE; from < (first.count || 0); from += PAGE) starts.push(from);
    const rest = await Promise.all(starts.map(from => page(from)));
    const failed = rest.find(r => r.error);
    if (failed) {
        console.error('Samples page error:', failed.error);
        return []; // a partial pattern would be wrong without saying so
    }
    return [first, ...rest].flatMap(r => r.data || []);
}

export const handler = async (event) => {
    // CORS headers
    const headers = {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=300' // Cache for 5 minutes
    };

    if (event.httpMethod === 'OPTIONS') {
        return { statusCode: 200, headers, body: '' };
    }

    try {
        const now = new Date();

        // Supabase caps at 1000 rows per request regardless of .limit().
        // Fetch the most recent 1000 PCC observations (descending = newest first).
        // This ensures today's data is always included. It covers only about 3 service days, so it
        // is used for today and nothing else; patterns come from the samples and the views below.
        // Every query starts at once and is collected below: one after another took too long.
        const observationsQuery = supabase
            .from('pcc_observations')
            .select('observed_at, vehicle_id, direction, next_stop_sequence')
            .or('vehicle_type.eq.pcc,vehicle_type.is.null')
            // By id, not by time: same rows, but id has an index (9 ms against 1,066 ms over 544,000 rows).
            .order('id', { ascending: false })
            .limit(1000);

        // Every 5-minute sample with a trolley out in the last 90 days, for the hourly pattern.
        const samplesQuery = fetchTrolleySamples(new Date(now - PATTERN_DAYS * 24 * 60 * 60 * 1000));

        // Query ALL daily summaries (lightweight - one row per day) for all-time stats
        const summariesQuery = supabase
            .from('pcc_daily_summaries')
            .select('summary_date, vehicle_ids, total_observations, peak_concurrent_vehicles, first_observation_time, last_observation_time, eastbound_observations, westbound_observations')
            .order('summary_date', { ascending: true });

        // All-time analytics views (created via supabase/analytics-views.sql).
        // Small row counts: one per vehicle / per service day. Errors are
        // non-fatal: frontend hides All-Time Stats and falls back to estimates.
        const [observationsRes, samples, summariesRes, vehicleViewRes, dailyTripsRes, shareRes] = await Promise.all([
            observationsQuery,
            samplesQuery,
            summariesQuery,
            supabase.from('vehicle_alltime_stats').select('*'),
            supabase.from('daily_trip_stats').select('*')
                .order('service_date', { ascending: true }).limit(1000),
            supabase.from('daily_trolley_share').select('*')
                .gte('service_date', '2026-02-01').limit(1000)
        ]);
        const { data: observations, error } = observationsRes;
        if (error) throw error;
        const { data: dailySummaries, error: summaryError } = summariesRes;
        if (summaryError) console.error('Daily summaries query error:', summaryError);

        const viewData = {
            vehicles: vehicleViewRes.error ? null : vehicleViewRes.data,
            dailyTrips: dailyTripsRes.error ? null : dailyTripsRes.data,
            trolleyShare: shareRes.error ? null : shareRes.data
        };
        if (vehicleViewRes.error) console.error('vehicle_alltime_stats error:', vehicleViewRes.error.message);
        if (dailyTripsRes.error) console.error('daily_trip_stats error:', dailyTripsRes.error.message);
        if (shareRes.error) console.error('daily_trolley_share error:', shareRes.error.message);

        if ((!observations || observations.length === 0) && (!dailySummaries || dailySummaries.length === 0)) {
            return {
                statusCode: 200,
                headers,
                body: JSON.stringify({
                    message: 'No data yet',
                    totalObservations: 0,
                    daysWithService: 0,
                    vehicleStats: [],
                    hourlyPattern: [],
                    dailyPattern: [],
                    concurrencyPattern: [],
                    peakConcurrent: 0
                })
            };
        }

        const stats = processObservations(observations || [], samples || [], dailySummaries || [], viewData);

        return {
            statusCode: 200,
            headers,
            body: JSON.stringify(stats)
        };

    } catch (error) {
        console.error('Stats error:', error);
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({ error: error.message })
        };
    }
};

// Built once: making a formatter for each of 9,000 rows is slow.
const easternDate = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric', month: '2-digit', day: '2-digit'
});
const easternHour = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    hour: 'numeric', hour12: false
});

function toEasternDateKey(dateObj) {
    // Reliable Eastern time date key extraction
    const parts = easternDate.formatToParts(dateObj);
    const y = parts.find(p => p.type === 'year').value;
    const m = parts.find(p => p.type === 'month').value;
    const d = parts.find(p => p.type === 'day').value;
    return `${y}-${m}-${d}`;
}

function toEasternHour(dateObj) {
    const parts = easternHour.formatToParts(dateObj);
    return parseInt(parts.find(p => p.type === 'hour').value) % 24;
}

function toEasternDayOfWeek(dateObj) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        weekday: 'short'
    }).formatToParts(dateObj);
    const dayName = parts.find(p => p.type === 'weekday').value;
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(dayName);
}

function toEasternTimeStr(dateObj) {
    return new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        hour: 'numeric', minute: '2-digit', hour12: true
    }).format(dateObj);
}

function processObservations(observations, samples, dailySummaries, viewData = {}) {
    const now = new Date();
    const todayKey = toEasternDateKey(now);
    const todayDow = toEasternDayOfWeek(now);
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    // ============================================================
    // Group observations by date, hour, vehicle, direction, day-of-week
    // ============================================================
    const byDate = {};
    const byHour = {};           // For all-time hourly pattern
    const byHourServiceDay = {}; // Track which service-days had activity at each hour
    const byVehicle = {};
    const byDayOfWeek = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    const serviceDaysByDow = { 0: new Set(), 1: new Set(), 2: new Set(), 3: new Set(), 4: new Set(), 5: new Set(), 6: new Set() };

    // Today-specific tracking
    const todayObsByHour = {};
    let todayEbCount = 0;
    let todayWbCount = 0;
    let todayFirstSeen = null;
    let todayLastSeen = null;
    const todayVehicles = new Set();

    // Direction sequences for trip counting (dateKey -> vehicleId -> [{direction, time}])
    const dirSequenceByDate = {};

    for (const obs of observations) {
        const date = new Date(obs.observed_at);
        const dateKey = toEasternDateKey(date);
        const hour = toEasternHour(date);
        const dayOfWeek = toEasternDayOfWeek(date);

        // By date
        if (!byDate[dateKey]) {
            byDate[dateKey] = { count: 0, vehicles: new Set(), ebCount: 0, wbCount: 0, firstObs: date, lastObs: date };
        }
        byDate[dateKey].count++;
        byDate[dateKey].vehicles.add(obs.vehicle_id);
        if (obs.direction === 'Eastbound') byDate[dateKey].ebCount++;
        else if (obs.direction === 'Westbound') byDate[dateKey].wbCount++;
        if (date < byDate[dateKey].firstObs) byDate[dateKey].firstObs = date;
        if (date > byDate[dateKey].lastObs) byDate[dateKey].lastObs = date;

        // By hour (all-time)
        if (!byHour[hour]) {
            byHour[hour] = { count: 0, vehicles: new Set(), daysWithActivity: new Set() };
        }
        byHour[hour].count++;
        byHour[hour].vehicles.add(obs.vehicle_id);
        byHour[hour].daysWithActivity.add(dateKey);

        // By vehicle
        if (!byVehicle[obs.vehicle_id]) {
            byVehicle[obs.vehicle_id] = { count: 0, eastbound: 0, westbound: 0, daysActive: new Set() };
        }
        byVehicle[obs.vehicle_id].count++;
        byVehicle[obs.vehicle_id].daysActive.add(dateKey);
        if (obs.direction === 'Eastbound') byVehicle[obs.vehicle_id].eastbound++;
        else if (obs.direction === 'Westbound') byVehicle[obs.vehicle_id].westbound++;

        // By day of week
        byDayOfWeek[dayOfWeek]++;
        serviceDaysByDow[dayOfWeek].add(dateKey);

        // Today-specific
        if (dateKey === todayKey) {
            todayVehicles.add(obs.vehicle_id);
            if (obs.direction === 'Eastbound') todayEbCount++;
            else if (obs.direction === 'Westbound') todayWbCount++;
            if (!todayFirstSeen || date < todayFirstSeen) todayFirstSeen = date;
            if (!todayLastSeen || date > todayLastSeen) todayLastSeen = date;

            if (!todayObsByHour[hour]) {
                todayObsByHour[hour] = { count: 0, vehicles: new Set() };
            }
            todayObsByHour[hour].count++;
            todayObsByHour[hour].vehicles.add(obs.vehicle_id);
        }

        // Track direction sequence for trip counting
        if (!dirSequenceByDate[dateKey]) dirSequenceByDate[dateKey] = {};
        if (!dirSequenceByDate[dateKey][obs.vehicle_id]) dirSequenceByDate[dateKey][obs.vehicle_id] = [];
        dirSequenceByDate[dateKey][obs.vehicle_id].push({ direction: obs.direction, time: date });
    }

    // ============================================================
    // Compute trips from direction sequences
    // A "trip" = one continuous run in one direction by one vehicle.
    // Direction change or >30 min gap = new trip.
    // ============================================================
    function countTripsForDate(dateKey) {
        const sequences = dirSequenceByDate[dateKey];
        if (!sequences) return { ebTrips: 0, wbTrips: 0, totalTrips: 0 };

        let ebTrips = 0, wbTrips = 0;
        for (const vehicleObs of Object.values(sequences)) {
            vehicleObs.sort((a, b) => a.time - b.time);
            let lastDir = null;
            let lastTime = null;
            for (const entry of vehicleObs) {
                const gap = lastTime ? (entry.time - lastTime) / (1000 * 60) : 0;
                // New trip if direction changed OR gap > 30 min (vehicle went to barn)
                if (entry.direction !== lastDir || gap > 30) {
                    if (entry.direction === 'Eastbound') ebTrips++;
                    else if (entry.direction === 'Westbound') wbTrips++;
                    lastDir = entry.direction;
                }
                lastTime = entry.time;
            }
        }
        return { ebTrips, wbTrips, totalTrips: ebTrips + wbTrips };
    }

    // Estimate trips from observation counts (for historical daily summaries
    // where we don't have raw observations). ~10 observations per one-way trip
    // (50 min trip / 5 min polls).
    function estimateTrips(obsCount) {
        if (!obsCount || obsCount === 0) return 0;
        return Math.max(1, Math.round(obsCount / 10));
    }

    // Exact per-day trips from the daily_trip_stats view (all history).
    // Key: 'YYYY-MM-DD' -> { ebTrips, wbTrips, totalTrips }
    const exactTripsByDate = {};
    if (viewData.dailyTrips) {
        for (const row of viewData.dailyTrips) {
            exactTripsByDate[row.service_date] = {
                ebTrips: row.eb_trips,
                wbTrips: row.wb_trips,
                totalTrips: row.total_trips
            };
        }
    }
    // Prefer: view (exact, all history) > live computation > estimate.
    function tripsForDate(dateKey, ebObs, wbObs) {
        if (exactTripsByDate[dateKey]) return exactTripsByDate[dateKey];
        const live = countTripsForDate(dateKey);
        if (live.totalTrips > 0) return live;
        return {
            ebTrips: estimateTrips(ebObs),
            wbTrips: estimateTrips(wbObs),
            totalTrips: estimateTrips(ebObs) + estimateTrips(wbObs)
        };
    }

    const todayTrips = countTripsForDate(todayKey);

    // ============================================================
    // Process samples for concurrency data
    // ============================================================
    const concurrencyByHour = {};
    const patternDates = new Set();
    let peakConcurrentSamples = 0;

    for (const sample of samples) {
        const date = new Date(sample.sampled_at);
        const hour = toEasternHour(date);
        patternDates.add(toEasternDateKey(date));

        if (!concurrencyByHour[hour]) concurrencyByHour[hour] = { maxCount: 0, totalCount: 0 };
        concurrencyByHour[hour].maxCount = Math.max(concurrencyByHour[hour].maxCount, sample.pcc_count);
        concurrencyByHour[hour].totalCount += sample.pcc_count;
        peakConcurrentSamples = Math.max(peakConcurrentSamples, sample.pcc_count);
    }
    const patternServiceDays = patternDates.size;

    // All-time peak concurrent from daily summaries (more reliable)
    const allTimePeakConcurrent = dailySummaries.length > 0
        ? Math.max(...dailySummaries.map(s => s.peak_concurrent_vehicles || 0), peakConcurrentSamples)
        : peakConcurrentSamples;

    // ============================================================
    // Typical hours: the middle first sighting and the middle last sighting, every day on record
    // ============================================================
    const numServiceDays = Object.keys(byDate).length;
    const serviceSummaries = dailySummaries.filter(d => d.total_observations > 0);
    const firstMinutes = median(serviceSummaries.map(d => minutesOfDay(d.first_observation_time)));
    const lastMinutes = median(serviceSummaries.map(d => minutesOfDay(d.last_observation_time)));
    const firstHour = firstMinutes === null ? null : Math.round(firstMinutes / 60);
    const lastHour = lastMinutes === null ? null : Math.round(lastMinutes / 60);

    // ============================================================
    // Hourly pattern (service-days only averages)
    // ============================================================
    const hourlyPatternServiceDays = [];
    for (let h = 0; h < 24; h++) {
        const data = byHour[h];
        const daysActive = data ? data.daysWithActivity.size : 0;
        hourlyPatternServiceDays.push({
            hour: h,
            label: formatHour(h),
            totalObs: data?.count || 0,
            avgVehicles: daysActive > 0
                ? Math.round((data.count / (SAMPLES_PER_HOUR * daysActive)) * 10) / 10
                : 0,
            daysActive
        });
    }

    // ============================================================
    // Concurrency pattern (avg trolleys at each hour, service-days only)
    // ============================================================
    const concurrencyPattern = [];
    for (let h = 0; h < 24; h++) {
        const data = concurrencyByHour[h];
        concurrencyPattern.push({
            hour: h,
            label: formatHour(h),
            maxConcurrent: data?.maxCount || 0,
            // Samples with no trolley out count as zero, so this is the true average for a service day
            avgConcurrent: data && patternServiceDays > 0
                ? Math.round((data.totalCount / (SAMPLES_PER_HOUR * patternServiceDays)) * 10) / 10
                : 0
        });
    }

    // ============================================================
    // Today's hourly breakdown
    // ============================================================
    const todayHourly = [];
    for (let h = 0; h < 24; h++) {
        const data = todayObsByHour[h];
        todayHourly.push({
            hour: h,
            label: formatHour(h),
            vehicleCount: data ? data.vehicles.size : 0,
            vehicles: data ? Array.from(data.vehicles) : [],
            observations: data?.count || 0
        });
    }

    // ============================================================
    // Today data object
    // ============================================================
    const todayData = {
        date: todayKey,
        dayName: dayNames[todayDow],
        vehicleIds: Array.from(todayVehicles),
        pccCount: todayVehicles.size,
        observations: byDate[todayKey]?.count || 0,
        firstSeen: todayFirstSeen ? toEasternTimeStr(todayFirstSeen) : null,
        lastSeen: todayLastSeen ? toEasternTimeStr(todayLastSeen) : null,
        ebCount: todayEbCount,
        wbCount: todayWbCount,
        ebTrips: todayTrips.ebTrips,
        wbTrips: todayTrips.wbTrips,
        totalTrips: todayTrips.totalTrips,
        hourlyBreakdown: todayHourly
    };

    // ============================================================
    // Same day-of-week history from daily summaries
    // ============================================================
    const sameDayHistory = dailySummaries
        .filter(s => {
            const d = new Date(s.summary_date + 'T12:00:00');
            return d.getDay() === todayDow && s.total_observations > 0;
        })
        .map(s => {
            const trips = tripsForDate(s.summary_date, s.eastbound_observations, s.westbound_observations);
            return {
                date: s.summary_date,
                vehicles: s.vehicle_ids || [],
                firstSeen: s.first_observation_time,
                lastSeen: s.last_observation_time,
                ebCount: s.eastbound_observations || 0,
                wbCount: s.westbound_observations || 0,
                ebTrips: trips.ebTrips,
                wbTrips: trips.wbTrips,
                totalTrips: trips.totalTrips,
                peakConcurrent: s.peak_concurrent_vehicles || 0,
                observations: s.total_observations
            };
        })
        .reverse()  // Most recent first
        .slice(0, 12);

    // ============================================================
    // Best day/time to catch a trolley
    // ============================================================
    // Best day: most trolley trips per calendar day since tracking began, days without service
    // counted as zero. Weekdays run close to even, so a single weekday is named only when it
    // clearly beats the others.
    const bestDay = pickBestDay(viewData.dailyTrips, todayKey, dayNames);

    // Best hours: the unbroken stretch around the busiest hour with at least 80% of its trolleys
    const hourAverages = concurrencyPattern.map(h => h.avgConcurrent);
    const busiest = Math.max(...hourAverages);
    let bestHourRange = null;
    if (busiest > 0) {
        let from = hourAverages.indexOf(busiest);
        let to = from;
        while (from > 0 && hourAverages[from - 1] >= busiest * 0.8) from--;
        while (to < 23 && hourAverages[to + 1] >= busiest * 0.8) to++;
        bestHourRange = `${formatHour(from)} to ${formatHour(to + 1)}`;
    }

    // ============================================================
    // Daily pattern (observations by day of week)
    // ============================================================
    const dailyPattern = dayNames.map((name, i) => ({
        day: name,
        observations: byDayOfWeek[i],
        serviceDays: serviceDaysByDow[i].size,
        avgObservations: serviceDaysByDow[i].size > 0
            ? Math.round(byDayOfWeek[i] / serviceDaysByDow[i].size)
            : 0
    }));

    // ============================================================
    // All-time vehicle roster from daily summaries
    // ============================================================
    const allTimeVehicleDays = {};
    for (const summary of dailySummaries) {
        if (summary.vehicle_ids && Array.isArray(summary.vehicle_ids)) {
            for (const vid of summary.vehicle_ids) {
                if (!allTimeVehicleDays[vid]) allTimeVehicleDays[vid] = 0;
                allTimeVehicleDays[vid]++;
            }
        }
    }
    // Include today's vehicles in roster
    for (const vid of todayVehicles) {
        if (!allTimeVehicleDays[vid]) allTimeVehicleDays[vid] = 0;
        allTimeVehicleDays[vid]++;
    }
    const allTimeVehicleStats = Object.entries(allTimeVehicleDays)
        .map(([id, daysActive]) => ({ vehicleId: id, daysActive }))
        .sort((a, b) => b.daysActive - a.daysActive);

    // ============================================================
    // Service history (gap-filled from first summary to today)
    // ============================================================
    const recentDays = [];

    const tripRowByDate = Object.fromEntries((viewData.dailyTrips || []).map(row => [row.service_date, row]));
    const summaryByDate = {};
    for (const s of dailySummaries) {
        summaryByDate[s.summary_date] = s;
    }

    // Go back to the earliest daily summary (all-time, not just 30 days)
    const firstSummaryDate = dailySummaries.length > 0
        ? new Date(dailySummaries[0].summary_date + 'T12:00:00')
        : new Date(now);

    const msPerDay = 24 * 60 * 60 * 1000;
    const daysToShow = Math.ceil((now - firstSummaryDate) / msPerDay) + 1;

    for (let i = 0; i < daysToShow; i++) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const dateKey = toEasternDateKey(d);

        const summary = summaryByDate[dateKey];
        const liveData = byDate[dateKey];

        if (dateKey === todayKey) {
            // Today: always show, use live observation data with exact trips
            recentDays.push({
                date: dateKey,
                isToday: true,
                observations: liveData?.count || 0,
                vehicles: liveData ? Array.from(liveData.vehicles) : [],
                firstSeen: todayFirstSeen ? toEasternTimeStr(todayFirstSeen) : null,
                lastSeen: todayLastSeen ? toEasternTimeStr(todayLastSeen) : null,
                ebTrips: todayTrips.ebTrips,
                wbTrips: todayTrips.wbTrips,
                totalTrips: todayTrips.totalTrips
            });
        } else if (summary) {
            const trips = tripsForDate(dateKey, summary.eastbound_observations, summary.westbound_observations);
            recentDays.push({
                date: dateKey,
                isToday: false,
                observations: summary.total_observations,
                vehicles: summary.vehicle_ids || [],
                firstSeen: summary.first_observation_time,
                lastSeen: summary.last_observation_time,
                ebTrips: trips.ebTrips,
                wbTrips: trips.wbTrips,
                totalTrips: trips.totalTrips
            });
        } else if (tripRowByDate[dateKey]) {
            // The nightly summary missed this day, but the records show service
            const row = tripRowByDate[dateKey];
            recentDays.push({
                date: dateKey,
                isToday: false,
                observations: row.total_trips || 1,
                vehicles: row.vehicle_ids || [],
                firstSeen: null,
                lastSeen: null,
                ebTrips: row.eb_trips,
                wbTrips: row.wb_trips,
                totalTrips: row.total_trips
            });
        } else {
            recentDays.push({
                date: dateKey,
                isToday: false,
                observations: 0,
                vehicles: [],
                firstSeen: null,
                lastSeen: null,
                ebTrips: 0,
                wbTrips: 0,
                totalTrips: 0
            });
        }
    }

    // ============================================================
    // Days tracked: all-time service days + today if service
    // ============================================================
    const serviceDates = new Set(serviceSummaries.map(d => d.summary_date));
    for (const row of viewData.dailyTrips || []) serviceDates.add(row.service_date);
    if (todayVehicles.size > 0) serviceDates.add(todayKey);
    const totalDaysTracked = serviceDates.size;

    // ============================================================
    // Direction stats (all-time from 30-day observations)
    // ============================================================
    let totalEbObs = 0;
    let totalWbObs = 0;
    for (const obs of observations) {
        if (obs.direction === 'Eastbound') totalEbObs++;
        else if (obs.direction === 'Westbound') totalWbObs++;
    }

    // Hourly pattern (raw observation counts, for backward compat)
    const hourlyPattern = [];
    for (let h = 0; h < 24; h++) {
        hourlyPattern.push({
            hour: h,
            label: formatHour(h),
            observations: byHour[h]?.count || 0
        });
    }

    // ============================================================
    // Per-vehicle all-time stats (from vehicle_alltime_stats view)
    // ============================================================
    let vehicleAllTime = null;
    if (viewData.vehicles && viewData.vehicles.length > 0) {
        vehicleAllTime = viewData.vehicles.map(v => {
            const firstSeen = new Date(v.first_seen_date + 'T12:00:00');
            const weeksTracked = Math.max(1, (now - firstSeen) / (7 * 24 * 60 * 60 * 1000));
            return {
                vehicleId: v.vehicle_id,
                daysActive: v.days_active,
                totalTrips: v.total_trips,
                firstSeen: v.first_seen_date,
                lastSeen: v.last_seen_date,
                daysPerWeek: Math.round((v.days_active / weeksTracked) * 10) / 10
            };
        }).sort((a, b) => b.daysActive - a.daysActive);
    }

    // ============================================================
    // All-time records (the 6 stats). Null if views unavailable,
    // frontend hides the section.
    // ============================================================
    let allTimeRecords = null;
    if (vehicleAllTime && viewData.dailyTrips && viewData.dailyTrips.length > 0) {
        const byTrips = [...vehicleAllTime].sort((a, b) => b.totalTrips - a.totalTrips);
        const byNewest = [...vehicleAllTime].sort((a, b) => b.firstSeen.localeCompare(a.firstSeen));
        const biggestDay = [...viewData.dailyTrips].sort((a, b) => b.total_trips - a.total_trips)[0];
        const mostVehiclesDay = [...viewData.dailyTrips].sort((a, b) => b.vehicle_count - a.vehicle_count)[0];
        allTimeRecords = {
            workhorse: {
                mostDays: vehicleAllTime[0],
                mostTrips: byTrips[0]
            },
            newest: byNewest[0],
            biggestDay: {
                date: biggestDay.service_date,
                totalTrips: biggestDay.total_trips,
                ebTrips: biggestDay.eb_trips,
                wbTrips: biggestDay.wb_trips
            },
            mostVehiclesDay: {
                date: mostVehiclesDay.service_date,
                count: mostVehiclesDay.vehicle_count,
                vehicleIds: mostVehiclesDay.vehicle_ids
            },
            trueTrolleyDays: viewData.trolleyShare
                ? viewData.trolleyShare.filter(r => r.is_true_trolley_day).length
                : null,
            totalTrips: viewData.dailyTrips.reduce((sum, r) => sum + r.total_trips, 0)
        };
    }

    return {
        totalObservations: observations.length,
        daysWithService: numServiceDays,
        uniqueVehicles: Object.keys(byVehicle).length,
        allTimeUniqueVehicles: Object.keys(allTimeVehicleDays).length,
        allTimeVehicleStats,
        vehicleAllTime,
        allTimeRecords,
        allTimeDaysWithService: totalDaysTracked,
        typicalStartHour: firstHour,
        typicalEndHour: lastHour,
        typicalHoursFormatted: firstHour !== null
            ? `${formatHour(firstHour)} to ${formatHour(lastHour)}` : 'No data yet',
        peakConcurrent: allTimePeakConcurrent,
        vehicleStats: Object.entries(byVehicle)
            .map(([id, data]) => ({
                vehicleId: id,
                timesSpotted: data.count,
                daysActive: data.daysActive.size,
                eastboundPct: Math.round((data.eastbound / data.count) * 100),
                westboundPct: Math.round((data.westbound / data.count) * 100)
            }))
            .sort((a, b) => b.timesSpotted - a.timesSpotted),
        hourlyPattern,
        hourlyPatternServiceDays,
        dailyPattern,
        concurrencyPattern,
        todayData,
        sameDayHistory,
        bestDay,
        bestHourRange,
        patternServiceDays,
        totalEbObservations: totalEbObs,
        totalWbObservations: totalWbObs,
        recentDays,
        lastUpdated: new Date().toISOString()
    };
}

// "05:50:13" -> 350. A trolley still out after midnight belongs to the evening before.
function minutesOfDay(time) {
    if (!time) return null;
    const [h, m] = time.split(':').map(Number);
    const hour = h % 24;
    return (hour < 4 ? hour + 24 : hour) * 60 + m;
}

function median(values) {
    const sorted = values.filter(v => v !== null).sort((a, b) => a - b);
    if (sorted.length === 0) return null;
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function pickBestDay(dailyTrips, todayKey, dayNames) {
    const past = (dailyTrips || []).filter(row => row.service_date < todayKey);
    if (past.length === 0) return null;

    const trips = Array(7).fill(0);
    for (const row of past) trips[new Date(row.service_date + 'T12:00:00Z').getUTCDay()] += row.total_trips;

    const calendarDays = Array(7).fill(0);
    const end = new Date(todayKey + 'T12:00:00Z');
    for (let d = new Date(past[0].service_date + 'T12:00:00Z'); d < end; d.setUTCDate(d.getUTCDate() + 1)) {
        calendarDays[d.getUTCDay()]++;
    }

    const rate = trips.map((t, i) => (calendarDays[i] ? t / calendarDays[i] : 0));
    const best = Math.max(...rate);
    const weekdays = rate.slice(1, 6);
    const weekend = [rate[0], rate[6]];
    if (Math.min(...weekdays) >= best * 0.75 && Math.max(...weekend) < Math.min(...weekdays)) return 'Weekdays';
    return dayNames[rate.indexOf(best)];
}

function formatHour(hour) {
    if (hour === 0 || hour === 24) return '12am';
    if (hour === 12) return '12pm';
    if (hour < 12) return `${hour}am`;
    return `${hour - 12}pm`;
}
