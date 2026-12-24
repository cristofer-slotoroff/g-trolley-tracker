// widget-status.js - What the Philly Trolleys widgets show. Added 2026-08-15, arrival times 2026-12-24.
// GET ?stop=Broad (a shortName from the stop list; optional) ->
// { updatedAt, pccCount, busCount, vehicles: [{ id, direction, destination, lateMinutes, place, waiting }],
//   stop: { name, west: { at, next: [{ id, minutes, waiting }] }, east: { ... } }, bestTime }
// Same places and same minutes as the page: both run the code that scripts/sync-g-stops.py copies from app.js.
// Version 1.0 of the app reads the first fields, so they keep their names. Cached for 60 seconds.

import { inYard, placeVehicle, boardingStop } from '../lib/position.js';
import { loadTripRoutes, nextArrivalsAlongLine, plainStopName } from '../lib/arrivals.js';
import { G_LINE_STOPS_SIMPLE } from '../lib/g-stops.js';

// PCC cars have 4-digit IDs starting with "23" (same rule as app.js and pcc-tracker.js).
const isPCCTrolley = (label) => label.startsWith('23') && label.length === 4;

function getDirection(destination) {
    const dest = (destination || '').toUpperCase();
    if (['RICHMOND', 'FISHTOWN', 'FRANKFORD', 'DELAWARE', 'WESTMORELAND'].some(d => dest.includes(d))) return 'Eastbound';
    if (['63RD', 'PARKSIDE', '63'].some(d => dest.includes(d))) return 'Westbound';
    return 'Unknown';
}

const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'public, max-age=60'
};

// "Weekdays, 7am to 4pm", from the same numbers as the Analytics tab. Only asked for when no trolley is out.
async function bestTime() {
    try {
        const site = process.env.URL || 'https://septa-g-trolley-tracker.netlify.app';
        const response = await fetch(`${site}/.netlify/functions/pcc-stats`, { signal: AbortSignal.timeout(2500) });
        const { bestDay, bestHourRange } = await response.json();
        return bestDay && bestHourRange ? `${bestDay}, ${bestHourRange}` : null;
    } catch {
        return null; // the widget says No Trolleys and leaves it there
    }
}

export const handler = async (event) => {
    try {
        const response = await fetch('https://www3.septa.org/api/TransitView/index.php?route=G1', {
            headers: { 'Accept': 'application/json', 'User-Agent': 'PhillyTrolleys-Widget/1.0' }
        });
        if (!response.ok) throw new Error(`SEPTA API returned ${response.status}`);
        const data = await response.json();
        const list = Array.isArray(data.bus) ? data.bus : [];

        const cars = [];
        let busCount = 0;
        for (const v of list) {
            const label = String(v.label || v.VehicleID || '');
            if (!label || label === 'None' || label === '0' || label.includes('schedBased')) continue;
            if (inYard(Number(v.lat), Number(v.lng))) continue; // parked near 59th St, not out on the line
            if (!isPCCTrolley(label)) { busCount++; continue; }
            cars.push({
                vehicle: label, isPCC: true, destination: v.destination || '', direction: getDirection(v.destination),
                lat: v.lat, lng: v.lng, nextStopId: v.next_stop_id, late: Number(v.late) || 0, tripId: v.trip
            });
        }
        cars.sort((a, b) => a.vehicle.localeCompare(b.vehicle));
        await loadTripRoutes(cars);
        cars.forEach(placeVehicle);

        const chosen = G_LINE_STOPS_SIMPLE.findIndex(stop => stop.shortName === event?.queryStringParameters?.stop);
        let stop = null;
        if (chosen >= 0) {
            const { runs } = await nextArrivalsAlongLine(cars.filter(car => car.spot));
            const side = (direction) => {
                const board = boardingStop(chosen, direction);
                const next = runs.filter(run => run.direction === direction && run.minutes.has(board))
                    .map(({ vehicle, minutes }) => ({ id: vehicle.vehicle, minutes: minutes.get(board), waiting: vehicle.spot.waiting && vehicle.spot.near !== board }))
                    .sort((a, b) => a.waiting - b.waiting || a.minutes - b.minutes);
                return { at: board === chosen ? null : plainStopName(board), next };
            };
            stop = { name: plainStopName(chosen), west: side('Westbound'), east: side('Eastbound') };
        }

        return {
            statusCode: 200,
            headers,
            body: JSON.stringify({
                updatedAt: new Date().toISOString(),
                pccCount: cars.length,
                busCount,
                vehicles: cars.map(car => ({
                    id: car.vehicle, direction: car.direction, destination: car.destination, lateMinutes: car.late,
                    place: car.spot ? plainStopName(car.spot.near) : null, waiting: !!car.spot?.waiting
                })),
                stop,
                bestTime: cars.length ? null : await bestTime()
            })
        };
    } catch (error) {
        console.error('widget-status error:', error);
        return {
            statusCode: 502,
            headers: { ...headers, 'Cache-Control': 'no-store' },
            body: JSON.stringify({ error: 'SEPTA data unavailable', message: error.message })
        };
    }
};
