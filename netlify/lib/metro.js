// metro.js - Live cars on the T, D and M lines, from SEPTA's realtime files. Added 2026-12-28.
// They know the car for trips that have not started yet, and give a predicted time at every stop.
// SEPTA's own list of running trips (v2/trips) has neither. The B and the L are in neither.

import { readTripUpdates, readVehicles } from './gtfs-rt.js';

const FILES = 'https://www3.septa.org/gtfsrt/septa-pa-us';
const LINES = /^(T[1-5]|D[12]|M1)$/;

async function file(name) {
    const response = await fetch(`${FILES}/${name}`, { headers: { 'User-Agent': 'PCC-Trolley-Tracker/1.0' }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`${name}: ${response.status}`);
    return new Uint8Array(await response.arrayBuffer());
}

// { trip number: { route, car, canceled, where, stops: [[stop number, time in seconds], ...] } }, the stops still ahead.
//   where: 'moving', 'start' (standing at its first stop) or 'before' (still on the trip before this one)
export async function liveTrips() {
    const [updates, vehicles] = await Promise.all([file('Trip/rtTripUpdates.pb'), file('Vehicle/rtVehiclePosition.pb')]);
    const wanted = (route) => LINES.test(route);
    const cars = readVehicles(vehicles, wanted);
    const trips = {};
    for (const { id, route, canceled, car, stops } of readTripUpdates(updates, wanted)) {
        const seen = cars[car];
        const now = Date.now() / 1000;
        const fresh = seen && now - seen.seen < 600;
        const started = fresh && seen.trip === id;
        trips[id] = {
            route, canceled, stops, car: !canceled && fresh ? car : null,
            where: !fresh ? null : !started ? 'before' : seen.at && seen.stop === stops[0]?.[0] && stops[0][1] > now + 90 ? 'start' : 'moving'
        };
    }
    return trips;
}
