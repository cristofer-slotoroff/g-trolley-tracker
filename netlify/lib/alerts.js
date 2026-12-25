// alerts.js - Decides which push alerts to send on each tracker run. Added 2026-08-16.
//
// Two alert modes, chosen per phone in the app (push_subscriptions.alert_mode):
//   'first'  one alert a day, when the first PCC car of the day appears
//   'each'   an alert every time a PCC car comes out (including the first), at most once per car per day
//
// Every alert is "claimed" in push_alerts_sent (primary key alert_date + alert_type) before sending,
// so overlapping tracker runs cannot double-send.

import { apnsConfigFromEnv, sendPushes } from './apns.js';
import { stopDisplayName } from './g-stops.js';
import { inYard, placeVehicle, stopsUntil, boardingStop, tripRoutes, tripFrom, rideMinutes } from './position.js';

// Calendar date in Philadelphia for a given instant, as YYYY-MM-DD.
export function easternDateString(date) {
    return date.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
}

// The instant Philadelphia's day began, as an ISO string (handles DST via the current offset).
export function easternMidnightIso(date) {
    const dateStr = easternDateString(date);
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'shortOffset' })
        .formatToParts(date);
    const tz = (parts.find(p => p.type === 'timeZoneName') || {}).value || 'GMT-5';
    const m = tz.match(/GMT([+-]\d+)/);
    const offsetHours = m ? parseInt(m[1], 10) : -5;
    const [y, mo, d] = dateStr.split('-').map(Number);
    return new Date(Date.UTC(y, mo - 1, d, -offsetHours, 0, 0)).toISOString();
}

// Alert wording (Cris, 2026-08-16). Title carries the news; the body adds one detail line.
function directionWord(direction) {
    return direction === 'Eastbound' || direction === 'Westbound' ? direction : '';
}

function directionArrows(direction) {
    if (direction === 'Eastbound') return 'EB \u25B6';   // EB ▶
    if (direction === 'Westbound') return '\u25C0 WB';   // ◀ WB
    return '';
}

// First PCC of the day. cars: [{ vehicle_id, direction }]
export function firstOfDayMessage(cars) {
    const ids = [...new Map(cars.map(c => [c.vehicle_id, c])).values()].sort((a, b) => a.vehicle_id.localeCompare(b.vehicle_id));
    if (ids.length === 1) {
        const dir = directionWord(ids[0].direction);
        return { title: `PCC Trolley #${ids[0].vehicle_id} now running${dir ? ' ' + dir : ''}`, body: 'First PCC of the day on the G Line.' };
    }
    return { title: `PCC Trolleys ${ids.map(c => '#' + c.vehicle_id).join(', ')} now running`, body: `First PCCs of the day on the G Line (${ids.length} Trolleys).` };
}

// A car that just came out. car: { vehicle_id, direction }; allIds: every PCC id out right now.
export function carOnlineMessage(car, allIds) {
    const arrows = directionArrows(car.direction);
    const total = allIds.length;
    const count = total === 1 ? '(1 Trolley)' : `(${total} Trolleys)`;
    return {
        title: `PCC Trolley #${car.vehicle_id} now running${arrows ? ' ' + arrows : ''} ${count}`,
        body: `PCCs Out Now: ${[...allIds].sort().map(id => '#' + id).join(', ')}`
    };
}

async function loadSubscribers(supabase, mode) {
    let { data, error } = await supabase
        .from('push_subscriptions')
        .select('token')
        .eq('enabled', true)
        .eq('platform', 'ios')
        .eq('alert_mode', mode);
    if (error && /alert_mode/i.test(error.message || '')) {
        // The alert_mode column is not in the database yet: treat every phone as "first" mode.
        if (mode !== 'first') return [];
        ({ data, error } = await supabase
            .from('push_subscriptions')
            .select('token')
            .eq('enabled', true)
            .eq('platform', 'ios'));
    }
    if (error) {
        console.error(`Push alerts: subscriber lookup (${mode}) failed`, error);
        return [];
    }
    return (data || []).map(s => s.token);
}

// Returns true if this run now owns the alert; false if another run already sent it (or on error).
async function claim(supabase, alertDate, alertType, vehicleIds) {
    const { error } = await supabase
        .from('push_alerts_sent')
        .insert({ alert_date: alertDate, alert_type: alertType, vehicle_ids: vehicleIds });
    if (!error) return true;
    if (error.code === '23505') console.log(`Push alerts: ${alertType} already sent for ${alertDate}`);
    else console.error(`Push alerts: claim insert failed for ${alertType}`, error);
    return false;
}

async function deliver({ supabase, config, tokens, message, type, threadId, vehicleIds, alertDate, alertType }) {
    const payload = {
        // content-available wakes the app so the widgets refresh as the alert lands.
        aps: { alert: { title: message.title, body: message.body }, sound: 'default', 'thread-id': threadId, 'content-available': 1 },
        type,
        vehicles: vehicleIds
    };
    const result = tokens.length
        ? await sendPushes({ tokens, payload, config })
        : { sent: 0, failed: 0, unregistered: [], errors: [] };
    console.log(`Push alerts: ${alertType}: sent ${result.sent}, failed ${result.failed}`, result.errors.slice(0, 5));

    if (result.unregistered.length) {
        await supabase
            .from('push_subscriptions')
            .update({ enabled: false, last_error: 'unregistered', updated_at: new Date().toISOString() })
            .in('token', result.unregistered);
    }
    await supabase
        .from('push_alerts_sent')
        .update({ recipients: result.sent, failed: result.failed, notes: result.errors.slice(0, 5).join('; ') || null })
        .eq('alert_date', alertDate)
        .eq('alert_type', alertType);
    return result;
}

// Main entry, called by the tracker every run. Never throws.
export async function runAlerts({ supabase, pccObs, observedAt, recentMinutes = 30 }) {
    // A car parked in the yard still reports itself. It is not running until it is out on the line. (2026-12-23)
    pccObs = pccObs.filter(o => !inYard(Number(o.lat), Number(o.lng)));
    if (!pccObs.length) return;
    try {
        const config = apnsConfigFromEnv();
        if (!config) {
            console.log('Push alerts: APNs not configured yet, skipping');
            return;
        }
        const alertDate = easternDateString(observedAt);
        const currentIds = [...new Set(pccObs.map(o => o.vehicle_id))].sort();

        // Which PCC cars were seen earlier today, and which in the last few minutes?
        const { data: samples, error: sampleErr } = await supabase
            .from('pcc_samples')
            .select('sampled_at, vehicle_ids, vehicles_data')
            .gte('sampled_at', easternMidnightIso(observedAt))
            .lt('sampled_at', observedAt.toISOString())
            .gt('pcc_count', 0)
            .order('sampled_at', { ascending: false })
            .limit(600);
        if (sampleErr) { console.error('Push alerts: sample lookup failed', sampleErr); return; }

        const seenToday = new Set();
        const seenRecently = new Set();
        const cutoff = observedAt.getTime() - recentMinutes * 60 * 1000;
        for (const s of samples || []) {
            const recent = new Date(s.sampled_at).getTime() >= cutoff;
            const parked = new Set((s.vehicles_data || []).filter(v => inYard(Number(v.lat), Number(v.lng))).map(v => v.vehicle_id));
            for (const id of s.vehicle_ids || []) {
                if (parked.has(id)) continue; // seen in the yard is not seen running
                seenToday.add(id);
                if (recent) seenRecently.add(id);
            }
        }

        // 1. First PCC sighting of the day, for phones on "first" mode.
        if (seenToday.size === 0) {
            console.log(`Push alerts: first PCC sighting today (${currentIds.join(', ')})`);
            if (await claim(supabase, alertDate, 'service_started', currentIds)) {
                const tokens = await loadSubscribers(supabase, 'first');
                await deliver({
                    supabase, config, tokens, message: firstOfDayMessage(pccObs),
                    type: 'service_started', threadId: 'service-started', vehicleIds: currentIds,
                    alertDate, alertType: 'service_started'
                });
            }
        } else {
            console.log('Push alerts: a PCC was already seen today, no first-of-day alert');
        }

        // 2. Cars that just came out (not seen in the last few minutes), for phones on "each" mode.
        const newCars = currentIds.filter(id => !seenRecently.has(id));
        if (!newCars.length) return;
        let eachTokens = null;
        for (const id of newCars) {
            const alertType = `car_online:${id}`;
            if (!(await claim(supabase, alertDate, alertType, [id]))) continue;
            if (eachTokens === null) eachTokens = await loadSubscribers(supabase, 'each');
            console.log(`Push alerts: car ${id} came out, ${eachTokens.length} phones on each-car mode`);
            const car = pccObs.find(o => o.vehicle_id === id) || { vehicle_id: id, direction: '' };
            await deliver({
                supabase, config, tokens: eachTokens, message: carOnlineMessage(car, currentIds),
                type: 'car_online', threadId: 'car-online', vehicleIds: [id],
                alertDate, alertType
            });
        }
    } catch (err) {
        console.error('Push alerts: unexpected error', err);
    }
}

// ---------------------------------------------------------------------------------------------
// Stop alerts (added 2026-08-16): "tell me when a PCC car is N stops from my stop, heading my way".
// Any number of saved stops per phone (push_stop_alerts). Each car is alerted once per trip per saved stop
// (push_stop_alerts_sent), so a car that lingers a few runs inside the window does not repeat.
// Checked every 20 seconds while a trolley is out (functions/stop-alerts-now.js, called by the database's timer) and
// every minute in any case (functions/stop-alerts.js). Every five minutes was too slow: a car covers three stops in
// about that time, so 4 of 10 "3 stops away" alerts never went out and most of the rest came late (2026-12-25).
// ---------------------------------------------------------------------------------------------


export function stopAlertMessage({ vehicleId, distance, stopName, direction, waitingAt }) {
    const heading = direction === 'Eastbound' ? 'heading east' : 'heading west';
    const arrows = directionArrows(direction);
    let title;
    if (distance <= 0) title = `PCC Trolley #${vehicleId} is Arriving Now`;
    else if (distance === 1) title = `PCC Trolley #${vehicleId} is 1 Stop Away`;
    else title = `PCC Trolley #${vehicleId} is ${distance} Stops Away`;
    if (arrows) title += ` ${arrows}`;
    // Between trips a car can sit at the end of the line for 15 minutes.
    return { title, body: `${stopName}, ${heading}${waitingAt ? `. Waiting at ${waitingAt}` : ''}` };
}

// "3 stops away" is wrong a few minutes later, so a phone that was underground does not get it late.
const STOP_ALERT_GOOD_FOR = 180;

// Each trip's own stops from SEPTA, kept for half an hour. Without them the usual stop order stands in.
const TRIP_KEPT_MS = 30 * 60 * 1000;
async function loadTrips(ids) {
    const needed = [...new Set(ids.map(String))].filter(id => /^\d{2,}$/.test(id) && !(Date.now() - tripRoutes.get(id)?.at < TRIP_KEPT_MS));
    await Promise.all(needed.map(async (id) => {
        try {
            const response = await fetch(`https://www3.septa.org/api/v2/trip-update/?trip_id=${id}`, {
                headers: { 'Accept': 'application/json', 'User-Agent': 'PCC-Trolley-Tracker/1.0' }, signal: AbortSignal.timeout(5000)
            });
            const data = response.ok ? await response.json() : null;
            const trip = tripFrom((data?.stop_times || []).filter(stop => !stop.is_skipped).map(stop => [String(stop.stop_id), stop.arrival_time]));
            if (trip.route.length > 10) tripRoutes.set(id, trip);
        } catch (error) {
            console.error('Stop alerts: trip', id, error.message);
        }
    }));
}

// Which saved stops each car is close enough to, counted as the page counts: by GPS, on the car's own trip.
// A car about to reach that point counts too: its position is some 20 seconds old, and the next look is still to
// come. ahead: how many minutes from it. The best values come from a recording of 2026-12-25.
export function stopAlertsDue(subs, vehicles, ahead = 0) {
    const cars = vehicles.map(v => ({ ...v, isPCC: true, tripId: v.trip, nextStopId: v.next_stop_id })); // trolleys only
    cars.forEach(placeVehicle);
    const due = [];
    for (const sub of subs) {
        const stop = boardingStop(sub.stop_index, sub.direction);
        for (const car of cars) {
            if (!car.spot || car.direction !== sub.direction) continue;
            const distance = stopsUntil(car, stop);
            if (distance === null) continue;
            if (distance <= sub.stops_away) { due.push({ sub, car, distance }); continue; }
            if (distance !== sub.stops_away + 1 || car.spot.waiting) continue;
            const minutes = rideMinutes(car, car.step + car.ahead.indexOf(stop) - sub.stops_away);
            if (minutes !== null && minutes <= ahead) due.push({ sub, car, distance: sub.stops_away });
        }
    }
    return due;
}

// PCC cars have 4-digit numbers starting with 23.
export const isPCCTrolley = (label) => /^23\d\d$/.test(String(label || ''));

// Which way a car is going, by the sign on it (matches app.js).
export function getDirection(destination) {
    const dest = (destination || '').toUpperCase();
    if (['RICHMOND', 'FISHTOWN', 'FRANKFORD', 'DELAWARE', 'WESTMORELAND'].some(d => dest.includes(d))) return 'Eastbound';
    if (['63RD', 'PARKSIDE', '63'].some(d => dest.includes(d))) return 'Westbound';
    return 'Unknown';
}

// SEPTA's list of G Line cars, down to the PCC cars and the fields the stop alerts need.
export const trolleysIn = (cars) => cars.filter(car => isPCCTrolley(car.label)).map(car => ({
    vehicle_id: String(car.label), direction: getDirection(car.destination), destination: car.destination,
    lat: car.lat, lng: car.lng, next_stop_id: car.next_stop_id, trip: car.trip
}));

// vehicles: what trolleysIn() returns.
export async function runStopAlerts({ supabase, vehicles, observedAt, ahead }) {
    if (!vehicles || !vehicles.length) return;
    try {
        const config = apnsConfigFromEnv();
        if (!config) return;

        const { data: subs, error: subsErr } = await supabase
            .from('push_stop_alerts')
            .select('id, token, direction, stop_index, stop_name, stops_away')
            .eq('enabled', true);
        if (subsErr) {
            // Table not created yet or unreachable: nothing to do.
            if (!/push_stop_alerts/i.test(subsErr.message || '')) console.error('Stop alerts: lookup failed', subsErr);
            return;
        }
        if (!subs || !subs.length) return;

        await loadTrips(vehicles.map(v => v.trip));
        const due = stopAlertsDue(subs, vehicles, ahead);
        if (!due.length) return;

        // Only send to phones whose subscription is still enabled for alerts at all.
        const tokens = subs.map(s => s.token);
        const { data: live } = await supabase
            .from('push_subscriptions')
            .select('token')
            .in('token', tokens)
            .eq('enabled', true);
        const liveTokens = new Set((live || []).map(r => r.token));

        // Once per car per trip per saved stop. Fall back to a direction+hour key when SEPTA gives no trip id.
        const tripKeyOf = (car) => (car.trip ? String(car.trip) : `${car.direction}:${observedAt.toISOString().slice(0, 13)}`);
        const { data: sent } = await supabase
            .from('push_stop_alerts_sent')
            .select('stop_alert_id, vehicle_id, trip')
            .in('stop_alert_id', [...new Set(due.map(d => d.sub.id))])
            .in('trip', [...new Set(due.map(d => tripKeyOf(d.car)))]);
        const done = new Set((sent || []).map(r => `${r.stop_alert_id}|${r.vehicle_id}|${r.trip}`));

        await Promise.all(due.map(async ({ sub, car, distance }) => {
            const tripKey = tripKeyOf(car);
            if (!liveTokens.has(sub.token) || done.has(`${sub.id}|${car.vehicle_id}|${tripKey}`)) return;
            const { error: claimErr } = await supabase
                .from('push_stop_alerts_sent')
                .insert({ token: sub.token, stop_alert_id: sub.id, vehicle_id: car.vehicle_id, trip: tripKey });
            if (claimErr) {
                if (claimErr.code !== '23505') console.error('Stop alerts: claim failed', claimErr);
                return;
            }

            const message = stopAlertMessage({ vehicleId: car.vehicle_id, distance, stopName: sub.stop_name, direction: sub.direction, waitingAt: car.spot.waiting ? stopDisplayName(car.spot.near) : '' });
            const payload = {
                aps: { alert: { title: message.title, body: message.body }, sound: 'default', 'thread-id': 'stop-alert', 'content-available': 1 },
                type: 'stop_alert',
                vehicles: [car.vehicle_id]
            };
            const result = await sendPushes({ tokens: [sub.token], payload, config, goodForSeconds: STOP_ALERT_GOOD_FOR });
            console.log(`Stop alerts: car ${car.vehicle_id} ${distance} stops from ${sub.stop_name} (${sub.direction}): sent ${result.sent}, failed ${result.failed}`, result.errors.slice(0, 2));
            if (result.unregistered.length) {
                await supabase.from('push_subscriptions')
                    .update({ enabled: false, last_error: 'unregistered', updated_at: new Date().toISOString() })
                    .in('token', result.unregistered);
            }
        }));
    } catch (err) {
        console.error('Stop alerts: unexpected error', err);
    }
}

// One look at SEPTA's small G Line feed. The database is left alone unless a trolley is out.
export async function lookAtTheLine(supabase, ahead) {
    try {
        const response = await fetch('https://www3.septa.org/api/TransitView/index.php?route=G1', {
            headers: { 'Accept': 'application/json', 'User-Agent': 'PCC-Trolley-Tracker/1.0' }, signal: AbortSignal.timeout(8000)
        });
        if (!response.ok) throw new Error(`SEPTA answered ${response.status}`);
        const vehicles = trolleysIn((await response.json()).bus || []);
        await runStopAlerts({ supabase, vehicles, observedAt: new Date(), ahead });
        return { statusCode: 200, body: JSON.stringify({ trolleys: vehicles.length }) };
    } catch (error) {
        console.error('Stop alerts: this look was skipped:', error.message);
        return { statusCode: 500, body: '' };
    }
}
