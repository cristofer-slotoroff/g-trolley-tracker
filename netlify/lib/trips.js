// How many trips a trolley made in a day. The same rule as the two views in supabase/analytics-views.sql, which
// count every past day; this counts one day from its readings. Change one and you must change the other.
// (2026-12-23. Before, 5,340 trips were shown for about 4,376 real ones.)
//
// SEPTA sometimes lists one car under both directions at the same moment (112 of the first 212 days), and a parked
// car can wear a sign for the way it is not going. So a trip is a run in one direction that
//   1. is seen at least twice in a row, not counting moments when SEPTA gave both directions,
//   2. moves at least 0.01 degrees of longitude, about half a mile,
//   3. follows a change of direction, or more than 30 minutes unseen.
// Against GPS crossings of Broad St on all 212 days this misses by 0.9 trips a day on average. The old rule missed by 6.6.
const GAP_MS = 30 * 60 * 1000;
const MIN_MOVE = 0.01;
const DIRECTIONS = ['Eastbound', 'Westbound'];

// readings of one car on one day: [{ time: Date, direction, lng }], in any order
export function countTrips(readings) {
    const moments = new Map();
    for (const { time, direction, lng } of readings) {
        const at = +time;
        const moment = moments.get(at) || { at, directions: new Set(), lng: null };
        const spot = Number(lng) || null;
        moment.directions.add(direction);
        if (spot !== null && (moment.lng === null || spot < moment.lng)) moment.lng = spot;
        moments.set(at, moment);
    }
    const ordered = [...moments.values()].sort((a, b) => a.at - b.at);

    // Runs of one direction, broken by a gap. A moment with two directions keeps the clock going and says nothing else.
    const runs = [];
    let stint = 0;
    let last = null;
    for (const { at, directions, lng } of ordered) {
        if (last !== null && at - last > GAP_MS) stint++;
        last = at;
        const direction = directions.size === 1 ? [...directions][0] : null;
        if (!DIRECTIONS.includes(direction)) continue;
        let run = runs[runs.length - 1];
        if (!run || run.direction !== direction || run.stint !== stint) {
            run = { direction, stint, seen: 0, low: Infinity, high: -Infinity };
            runs.push(run);
        }
        run.seen++;
        if (lng !== null) { run.low = Math.min(run.low, lng); run.high = Math.max(run.high, lng); }
    }

    let ebTrips = 0;
    let wbTrips = 0;
    let before = null;
    for (const run of runs.filter(r => r.seen >= 2 && r.high - r.low >= MIN_MOVE)) {
        if (!before || before.direction !== run.direction || before.stint !== run.stint) {
            if (run.direction === 'Eastbound') ebTrips++; else wbTrips++;
        }
        before = run;
    }
    return { ebTrips, wbTrips, trips: ebTrips + wbTrips };
}
