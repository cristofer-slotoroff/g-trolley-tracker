// Netlify serverless function to proxy SEPTA API requests
// This avoids CORS issues when calling from the browser

import { liveTrips } from '../lib/metro.js';

// A trip's way and lateness, for trips SEPTA's list of running trips leaves out. Kept while this copy of the function lives.
const plans = new Map();
async function planOf(id) {
    if (!plans.has(id)) {
        const response = await fetch(`https://www3.septa.org/api/v2/trip-update/?trip_id=${id}`, {
            headers: { 'Accept': 'application/json', 'User-Agent': 'PCC-Trolley-Tracker/1.0' }, signal: AbortSignal.timeout(5000)
        });
        const data = response.ok ? await response.json() : null;
        if (!data?.trip || !data.stop_times?.length) return null;
        if (plans.size > 400) plans.clear();
        plans.set(id, { way: data.trip.direction_id, block: data.trip.block_id, stops: new Map(data.stop_times.map(stop => [String(stop.stop_id), stop.scheduled_time])) });
    }
    return plans.get(id);
}
// "2026-12-28 10:55 AM", Philadelphia time, in seconds.
function secondsOf(text) {
    const guess = Date.parse(`${text} GMT-0500`);
    const hour = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'shortOffset' }).format(guess).includes('GMT-4') ? 3600000 : 0;
    return (guess - hour) / 1000;
}

export const handler = async (event) => {
    const params = event.queryStringParameters || {};
    const type = params.type || 'trolleys';

    // Each trip's stops and scheduled times, in order: ?type=trips&ids=967127,967128 (2026-12-23).
    // { trips: { "967127": [["21044", "17:12:00"], ...] }, blocks: { "967127": 9004 } }
    // A block is one car's work for the day, so two trips with the same block are run by the same car (2026-12-25).
    // Trips on one line differ: some swing down to Frankford-Delaware and back, and SEPTA marks skipped stops.
    if (type === 'trips') {
        const ids = [...new Set(String(params.ids || '').split(',').filter(id => /^\d{1,12}$/.test(id)))].slice(0, 24);
        const trips = {};
        const blocks = {};
        await Promise.all(ids.map(async (id) => {
            try {
                const response = await fetch(`https://www3.septa.org/api/v2/trip-update/?trip_id=${id}`, {
                    headers: { 'Accept': 'application/json', 'User-Agent': 'PCC-Trolley-Tracker/1.0' }
                });
                const data = response.ok ? await response.json() : null;
                const stops = (data?.stop_times || []).filter(stop => !stop.is_skipped).map(stop => [String(stop.stop_id), stop.arrival_time]);
                if (stops.length) trips[id] = stops;
                const block = data?.trip?.real_time_block_id || data?.trip?.block_id;
                if (block) blocks[id] = block;
            } catch (error) {
                console.error('Trip', id, error.message); // the page falls back to the usual stop order
            }
        }));
        return {
            statusCode: 200,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Cache-Control': 'public, max-age=300'
            },
            body: JSON.stringify({ trips, blocks })
        };
    }

    // Trips on one line right now: ?type=running&route=T1 (2026-12-23). { ok, trips: { "968313": { way, car, late, next, canceled, block } } }
    // car is null when SEPTA has no live position. The B and the L never have one. Canceled trips stay on SEPTA's schedule.
    if (type === 'running') {
        const route = /^[A-Z]\d$/.test(params.route || '') ? params.route : null;
        const trips = {};
        let ok = false;
        try {
            const response = route && await fetch(`https://www3.septa.org/api/v2/trips/?route_id=${route}`, {
                headers: { 'Accept': 'application/json', 'User-Agent': 'PCC-Trolley-Tracker/1.0' }
            });
            const data = response && response.ok ? await response.json() : null;
            ok = Array.isArray(data);
            for (const trip of ok ? data : []) {
                const live = trip.vehicle_id && trip.vehicle_id !== 'None' && trip.lat && Number(trip.delay) < 900;
                trips[trip.trip_id] = {
                    way: trip.direction_id, canceled: trip.status === 'CANCELED', car: live ? String(trip.vehicle_id) : null,
                    late: live ? Number(trip.delay) : 0, next: live && trip.next_stop_id ? String(trip.next_stop_id) : null,
                    block: trip.block_id || null
                };
            }
        } catch (error) {
            console.error('Running', route, error.message); // the page falls back to the schedule
        }
        // SEPTA's realtime files name a car for more trips: those without a location above, and those about to start (2026-12-28).
        // The iPhone app up to version 1.1.1 reads only this list, so this is how it gets them.
        try {
            const live = /^[TDM]/.test(route || '') ? Object.entries(await liveTrips()) : [];
            await Promise.all(live.filter(([id, trip]) => trip.route === route && trip.car && trip.stops.length && !trips[id]?.car && !trips[id]?.canceled).map(async ([id, trip]) => {
                const plan = await planOf(id);
                if (!plan) return;
                const known = trip.stops.find(([stop]) => plan.stops.has(stop));
                const late = known ? Math.round((known[1] - secondsOf(plan.stops.get(known[0]))) / 60) : 0;
                trips[id] = { way: plan.way, canceled: false, car: trip.car, late: trip.where === 'moving' ? late : Math.max(0, late), next: trip.stops[0][0], block: plan.block };
            }));
            ok = ok || live.length > 0;
        } catch (error) {
            console.error('Running, live files', route, error.message); // SEPTA's own list still stands
        }
        return {
            statusCode: 200,
            headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=20' },
            body: JSON.stringify({ ok, trips })
        };
    }

    // Regional Rail trains SEPTA is tracking right now: ?type=tracked (2026-12-25). { ok, trains: ["5329", ...] }
    // Its train search says "On time" for every train of the day, so that alone does not make a train live.
    if (type === 'tracked') {
        let trains = null;
        try {
            const response = await fetch('https://www3.septa.org/api/TrainView/index.php', {
                headers: { 'Accept': 'application/json', 'User-Agent': 'PCC-Trolley-Tracker/1.0' }
            });
            const data = response.ok ? await response.json() : null;
            if (Array.isArray(data)) trains = data.filter(train => Number(train.late) < 900).map(train => String(train.trainno).replace(/\D/g, ''));
        } catch (error) {
            console.error('Tracked trains', error.message);
        }
        return {
            statusCode: 200,
            headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=20' },
            body: JSON.stringify({ ok: !!trains, trains: trains || [] })
        };
    }

    let url;

    if (type === 'trolleys') {
        // Fetch all transit data (buses, trolleys, subway)
        url = 'https://www3.septa.org/api/TransitViewAll/index.php';
    } else if (type === 'transit') {
        // Fetch specific route data
        // Routes: BSL (B), MFL (L), NHSL (M), 101, 102 (D), 10, 11, 13, 34, 36 (T), G1 (G)
        const route = params.route;
        if (route) {
            url = `https://www3.septa.org/api/TransitView/index.php?route=${encodeURIComponent(route)}`;
        } else {
            url = 'https://www3.septa.org/api/TransitViewAll/index.php';
        }
    } else if (type === 'trains') {
        // Dynamic origin/destination for Regional Rail (legacy NextToArrive)
        const origin = params.origin || 'East Falls';
        const dest = params.dest || 'North Broad St';
        url = `https://www3.septa.org/hackathon/NextToArrive/${encodeURIComponent(origin)}/${encodeURIComponent(dest)}/10`;
    } else if (type === 'arrivals') {
        // Station arrivals/departures - shows ALL trains from a station
        const station = params.station || 'Temple University';
        const results = params.results || 10;
        url = `https://www3.septa.org/api/Arrivals/index.php?station=${encodeURIComponent(station)}&results=${results}`;
    } else if (type === 'stops') {
        // Fetch stops for a specific route
        const route = params.route || 'G1';
        url = `https://www3.septa.org/api/Stops/index.php?req1=${encodeURIComponent(route)}`;
    } else if (type === 'schedule') {
        // Fetch bus/trolley schedule for a specific stop
        // Works for trolley routes (101, 102, 10, 11, 13, 34, 36) and buses
        const stopId = params.stop_id;
        if (!stopId) {
            return {
                statusCode: 400,
                headers: {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                },
                body: JSON.stringify({ error: 'stop_id parameter required' })
            };
        }
        url = `https://www3.septa.org/api/BusSchedules/index.php?stop_id=${encodeURIComponent(stopId)}`;
    } else if (type === 'nexttoarrive') {
        // Get trip times between two Regional Rail stations
        // Returns scheduled and real-time arrival info
        const origin = params.origin;
        const dest = params.dest;
        const count = params.count || 5;
        if (!origin || !dest) {
            return {
                statusCode: 400,
                headers: {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                },
                body: JSON.stringify({ error: 'origin and dest parameters required' })
            };
        }
        url = `https://www3.septa.org/api/NextToArrive/index.php?req1=${encodeURIComponent(origin)}&req2=${encodeURIComponent(dest)}&req3=${count}`;
    } else {
        return {
            statusCode: 400,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            body: JSON.stringify({ error: 'Invalid request type' })
        };
    }

    try {
        const response = await fetch(url, {
            headers: {
                'Accept': 'application/json',
                'User-Agent': 'PCC-Trolley-Tracker/1.0'
            }
        });

        if (!response.ok) {
            throw new Error(`SEPTA API returned ${response.status}`);
        }

        const data = await response.json();

        return {
            statusCode: 200,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
                'Cache-Control': 'public, max-age=30'
            },
            body: JSON.stringify(data)
        };

    } catch (error) {
        console.error('SEPTA API Error:', error);

        return {
            statusCode: 500,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            body: JSON.stringify({
                error: 'Failed to fetch SEPTA data',
                message: error.message
            })
        };
    }
};
