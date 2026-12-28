// Directions: from any SEPTA rail station to the next trolley (2026-12-23).
// Stations, order and ride times come from septa_lines.js. Train times come from SEPTA's schedule at the
// stop, and Regional Rail times from its live train search. Trolley times are the same ones the first
// screen shows (app.js). Loaded after app.js, which supplies the vehicles and the helpers.

// ---------- Places ----------

const RIDE_LINES = [
    { id: 'B', badge: 'B', name: 'Broad Street', routes: ['B1', 'B3'] },
    { id: 'L', badge: 'L', name: 'Market-Frankford', routes: ['L1'] },
    { id: 'M', badge: 'M', name: 'Norristown', routes: ['M1'] },
    { id: 'D1', badge: 'D', name: 'Media', routes: ['D1'] },
    { id: 'D2', badge: 'D', name: 'Sharon Hill', routes: ['D2'] },
    { id: 'T1', badge: 'T', name: 'Lancaster Av', routes: ['T1'] },
    { id: 'T2', badge: 'T', name: 'Baltimore Av', routes: ['T2'] },
    { id: 'T3', badge: 'T', name: 'Chester Av', routes: ['T3'] },
    { id: 'T4', badge: 'T', name: 'Woodland Av', routes: ['T4'] },
    { id: 'T5', badge: 'T', name: 'Elmwood Av', routes: ['T5'] },
    { id: 'G', badge: 'G', name: 'Girard Av', routes: [] },
    ...Object.keys(SEPTA_LINES.rail).map(name => ({ id: name, badge: 'RR', name, rail: true, routes: [] }))
];

// Where the trolley can be caught: its stop on the G, the stops of the line that gets you there, minutes on foot.
const G_CATCHES = [
    { g: 33, stops: ['32147', '20966'], walk: 3 },  // Broad-Girard
    { g: 42, stops: ['32168', '353'], walk: 5 },    // Front-Girard
    { g: 11, stops: ['277', '290'], walk: 2 }       // T1 at Lancaster and Girard
];
// Where lines meet, and the minutes on foot between their platforms.
const HALL_B = ['33030', '33029'], HALL_L = ['32175', '1392'], HALL_T = ['20659', '31140'];
const EL_30 = ['32176', '21532'], TROLLEY_30 = ['20662', '20643'];
const EL_69 = ['20845', '416'], M_69 = ['32206', '31790'], D_69 = ['15497', '33110'];
const EL_8 = ['32172', '2457'], SPUR_8 = ['32144', '21531'];
const NORTH_PHILA = ['32150', '2439'];
const CHANGES = [
    [HALL_B, HALL_L, 4], [HALL_B, HALL_T, 4], [HALL_L, HALL_T, 3],
    [['32174', '2455'], ['283'], 2],                       // 13th St
    [EL_30, TROLLEY_30, 3],
    [EL_69, M_69, 4], [EL_69, D_69, 4], [M_69, D_69, 4],
    [EL_8, SPUR_8, 3]
].flatMap(([a, b, walk]) => [{ from: a, to: b, walk }, { from: b, to: a, walk }]);
const RAIL_CHANGES = [
    ['Fern Rock', ['20965'], 4],
    ['North Broad', NORTH_PHILA, 4],
    ['North Philadelphia', NORTH_PHILA, 5],
    ['Temple University', ['32148', '1277'], 12],          // Cecil B. Moore
    ['Jefferson', EL_8, 6], ['Jefferson', SPUR_8, 6],
    ['Suburban', HALL_B, 6], ['Suburban', HALL_L, 5], ['Suburban', HALL_T, 5],
    ['30th Street', EL_30, 5], ['30th Street', TROLLEY_30, 5],
    ['Norristown', ['32185'], 4]
];
const MOST_RIDES = 3;
const SPARE_MINUTES = 4;       // enough to call a trolley catchable without a warning
const SPARE_TURNING = 10;      // a trolley that still has to turn around: one in ten comes 8+ minutes early
const LOOK_AHEAD = 100;        // minutes of trains to look through
const USUAL_GAP = { B: 11, L: 8, M: 20, D: 30, T: 14 }; // minutes between trains, only when SEPTA does not answer

const letterOf = (route) => route[0];
const sameCorner = (name) => name.split(' & ').sort().join('&'); // "36th St & Lancaster Av" either way around

// Every station of a line, in order. Both ways of the same stop count as one.
function stationsOf(line) {
    if (line.id === 'G') return G_LINE_STOPS_SIMPLE.map((_, i) => plainStopName(i));
    if (line.rail) return SEPTA_LINES.rail[line.id];
    const runs = SEPTA_LINES.runs.filter(r => line.routes.includes(r.route));
    const names = runs[0].stops.map(stop => stop[1]);
    // The Broad St line's branch to 8th and Market has two stations of its own.
    for (const run of runs) if (run.route !== runs[0].route) for (const [, name] of run.stops) if (!names.includes(name)) names.push(name);
    return names;
}
function stopNumbers(line, station) {
    return [...new Set(SEPTA_LINES.runs.filter(r => line.routes.includes(r.route))
        .flatMap(r => r.stops.filter(stop => sameCorner(stop[1]) === sameCorner(station)).map(stop => stop[0])))];
}

// ---------- The ways to get there ----------

// The best way to each place a trolley can be caught, by ride time alone: up to three rides.
// A way is { catch, walk, rides: [{ letter, from, to, walk }] }, where walk is on foot before the ride.
function waysFrom(stops, walk = 0) {
    const best = new Map();
    const open = [{ stops, walk, rides: [], cost: walk }];
    for (const change of CHANGES) if (stops.some(id => change.from.includes(id))) open.push({ stops: change.to, walk: walk + change.walk, rides: [], cost: walk + change.walk });

    const arrive = (id, state) => {
        for (const spot of G_CATCHES) {
            if (!spot.stops.includes(id)) continue;
            const cost = state.cost + spot.walk;
            if (!best.has(spot.g) || cost < best.get(spot.g).cost) best.set(spot.g, { catch: spot.g, rides: state.rides, walk: state.walk + spot.walk, cost });
        }
    };
    open.forEach(state => state.stops.forEach(id => arrive(id, state)));

    while (open.length) {
        const state = open.shift();
        for (const run of SEPTA_LINES.runs) {
            const letter = letterOf(run.route);
            if (state.rides.some(ride => ride.letter === letter)) continue;
            const on = run.stops.findIndex(stop => state.stops.includes(stop[0]));
            if (on < 0) continue;
            for (let off = on + 1; off < run.stops.length; off++) {
                const id = run.stops[off][0];
                const rides = [...state.rides, { letter, from: run.stops[on][1], to: run.stops[off][1], walk: state.walk }];
                const cost = state.cost + run.stops[off][2] - run.stops[on][2] + 6; // 6: a usual wait
                arrive(id, { rides, walk: 0, cost });
                if (rides.length === MOST_RIDES) continue;
                for (const change of CHANGES) {
                    if (change.from.includes(id)) open.push({ stops: change.to, walk: change.walk, rides, cost: cost + change.walk });
                }
            }
        }
    }
    return [...best.values()];
}

// ---------- Train times ----------

// One answer for each address, shared by every trip that asks, and kept for a while.
const kept = new Map();
function ask(query, seconds, read) {
    const old = kept.get(query);
    if (old && Date.now() - old.at < seconds * 1000) return old.answer;
    const answer = appFetch(`${CONFIG.API_BASE}?${query}`).then(response => (response.ok ? response.json() : null)).then(data => data && read(data)).catch(() => null);
    kept.set(query, { at: Date.now(), answer });
    return answer;
}
// Scheduled departures from one stop: { B1: [{ time, trip }] }, or null when SEPTA does not answer.
const scheduleAt = (stopId) => ask(`type=schedule&stop_id=${stopId}`, 60, (data) => Object.fromEntries(Object.entries(data).filter(([, rows]) => Array.isArray(rows))
    .map(([route, rows]) => [route, rows.map(row => ({ time: parseScheduleTime(row.DateCalender), trip: String(row.trip_id) })).filter(row => row.time)])));
// Trips on a line right now, with the car's number and lateness when it is tracked. All lines but the B and the L are.
const runningOn = (route) => ask(`type=running&route=${route}`, 25, (data) => data.trips);
// Every live car on the T, D and M lines: { trip number: { route, car, canceled, where, stops: [[stop number, seconds], ...] } }.
let liveAsked = null;
function liveCars() {
    if (liveAsked && Date.now() - liveAsked.at < 20000) return liveAsked.answer;
    const answer = appFetch(`${FUNCTIONS_BASE}/metro-live`).then(response => (response.ok ? response.json() : null)).then(data => (data?.ok ? data.trips : null)).catch(() => null);
    liveAsked = { at: Date.now(), answer };
    return answer;
}
// One trip's stops and scheduled times.
const stopsOf = (trip) => ask(`type=trips&ids=${trip}`, 600, (data) => data.trips[trip] || []);
// Several trips at once, with the block each belongs to: one car's work for the day.
const plansOf = (ids) => ask(`type=trips&ids=${ids.join(',')}`, 600, (data) => ({ trips: data.trips, blocks: data.blocks || {} }));
// Regional Rail trains on the move that SEPTA is tracking.
const trackedTrains = () => ask('type=tracked', 25, (data) => (data.ok ? data.trains : null));

// "20:58:00" on SEPTA's clock, which runs past 24:00 after midnight: the nearest such moment to now.
function clockTime(text) {
    const [hours, minutes, seconds] = text.split(':').map(Number);
    const days = [-1, 0, 1].map(day => { const time = new Date(); time.setDate(time.getDate() + day); time.setHours(hours, minutes, seconds, 0); return time; });
    return days.sort((a, b) => Math.abs(a - Date.now()) - Math.abs(b - Date.now()))[0];
}
const later = (time, minutes) => new Date(time.getTime() + minutes * 60000);
const stopName = (id) => { for (const run of SEPTA_LINES.runs) { const stop = run.stops.find(([number]) => number === id); if (stop) return stop[1]; } return ''; };

// Departures of one line, one way, from one stop: [{ time, car, late, where, away }], soonest first. Null when SEPTA does not answer.
// A live car counts at SEPTA's own predicted time for this stop, even after its scheduled one has gone by. Canceled trips are left out.
// where: 'moving' (away: how many stops until it is here), 'start' (standing at its first stop), 'before' (still on another trip).
async function departuresOf(run, stopId) {
    const tracked = !/^[BL]/.test(run.route); // SEPTA has no locations for the B and the L
    const [schedule, running, live] = await Promise.all([scheduleAt(stopId), tracked ? runningOn(run.route) : {}, tracked ? liveCars() : {}]);
    if (!schedule) return null;
    const trips = running || {};
    const cars = live || {};
    const listed = new Set();
    const out = [];
    const rows = (schedule[run.route] || []).map(async ({ time, trip }) => {
        listed.add(trip);
        const now = trips[trip];
        if (now?.canceled || cars[trip]?.canceled) return;
        if (cars[trip]?.car) {
            const here = await carAt(cars[trip], trip, stopId, time);
            if (here) out.push(here);
        } else if (now?.car) out.push({ time: later(time, now.late), car: now.car, late: now.late });
        else out.push({ time, trip, noGps: !!now && tracked });
    });
    await Promise.all(rows);
    // Cars so late that SEPTA has dropped them from this stop's timetable.
    const ahead = new Set(run.stops.slice(run.stops.findIndex(stop => stop[0] === stopId) + 1).map(stop => stop[0]));
    await Promise.all(Object.entries(cars).filter(([trip, now]) => now.car && now.route === run.route && !listed.has(trip)
        && now.stops.some(stop => stop[0] === stopId) && now.stops.some(stop => ahead.has(stop[0]))).map(async ([trip, now]) => {
        const plan = (await stopsOf(trip) || []).find(stop => stop[0] === stopId);
        const here = await carAt(now, trip, stopId, plan && clockTime(plan[1]));
        if (here) out.push(here);
    }));
    await findNextCars(out.filter(departure => departure.trip), Object.entries(cars).filter(([, now]) => now.car && now.route === run.route).map(([trip, now]) => ({ trip, car: now.car })));
    return out.filter(departure => departure.time - Date.now() > -60000).sort((a, b) => a.time - b.time);
}

// A live car at one stop of its trip. Null once it has passed. scheduled may be missing.
async function carAt(now, trip, stopId, scheduled) {
    const at = now.stops.findIndex(stop => stop[0] === stopId);
    if (at >= 0) {
        const time = new Date(now.stops[at][1] * 1000);
        return { time, car: now.car, late: scheduled ? (time - scheduled) / 60000 : 0, where: now.where, away: at + 1, starts: stopName(now.stops[0][0]) };
    }
    // SEPTA predicts only some stops of a few trips. Its own timetable says whether this one is still ahead.
    const plan = await stopsOf(trip) || [];
    const place = (id) => plan.findIndex(stop => stop[0] === id);
    if (!scheduled || !now.stops.length || place(stopId) < place(now.stops[0][0])) return null;
    const late = place(now.stops[0][0]) < 0 ? 0 : Math.max(0, (now.stops[0][1] * 1000 - clockTime(plan[place(now.stops[0][0])][1])) / 60000);
    return { time: later(scheduled, late), car: now.car, late, where: now.where, away: place(stopId) - place(now.stops[0][0]) + 1, starts: stopName(now.stops[0][0]) };
}

// Finds the cars for trips SEPTA has not named one for yet. It gives each car a block of trips: the car on one trip of a block runs the next.
const TURNAROUND = 35; // the longest rest between two trips, in minutes. After more than that there is another trip in between.
async function findNextCars(departures, live) {
    const soon = departures.filter(departure => departure.time - Date.now() < 90 * 60000).slice(0, 8);
    if (!live.length || !soon.length) return;
    const [plans, known] = await Promise.all([plansOf(soon.map(departure => departure.trip)), plansOf(live.map(({ trip }) => trip).sort())]);
    if (!plans || !known) return;
    for (const departure of soon) {
        const stops = plans.trips[departure.trip];
        const block = plans.blocks[departure.trip];
        if (!block || !stops?.length) continue;
        const starts = clockTime(stops[0][1]);
        const before = live.find(({ trip }) => {
            const last = known.blocks[trip] === block && known.trips[trip]?.at(-1);
            const rest = last ? (starts - clockTime(last[1])) / 60000 : -1;
            return rest >= 0 && rest <= TURNAROUND;
        });
        if (before) Object.assign(departure, { car: before.car, late: 0, where: 'before' });
    }
}

// The next train for a ride at or after a time: { leave, arrive, route, toward, about, car, late }. Null when none runs.
async function nextTrain(ride, after) {
    let best = null;
    for (const run of SEPTA_LINES.runs) {
        if (letterOf(run.route) !== ride.letter) continue;
        const on = run.stops.findIndex(stop => stop[1] === ride.from);
        const off = run.stops.findIndex((stop, i) => i > on && stop[1] === ride.to);
        if (on < 0 || off < 0) continue;
        const board = await departuresOf(run, run.stops[on][0]);
        let train = board?.find(departure => departure.time >= after);
        if (!train && !board) { // no answer: a usual wait, and the page says "about"
            train = { time: later(after, USUAL_GAP[ride.letter]), about: true };
        } else if (!train && board.length > 1) { // SEPTA lists the next few only, so carry the gap on
            const last = board[board.length - 1].time;
            const gap = Math.max(4, (last - board[0].time) / (board.length - 1) / 60000);
            if (gap > 70) continue;
            train = { time: later(last, Math.ceil((after - last) / 60000 / gap) * gap), about: true };
        }
        if (!train || train.time - after > 90 * 60000) continue;
        const arrive = later(train.time, run.stops[off][2] - run.stops[on][2]);
        if (!best || arrive < best.arrive) best = { leave: train.time, arrive, route: run.route, toward: run.stops[run.stops.length - 1][1], about: !!train.about, car: train.car, late: Math.round(train.late || 0), noGps: train.noGps, where: train.where, away: train.away, starts: train.starts };
    }
    return best;
}

const railName = (name) => SEPTA_LINES.search[name] || name;
// "8:25PM" today, or just after midnight.
function railTime(text) {
    const m = String(text || '').trim().match(/^(\d+):(\d+)\s*([AP])M$/i);
    if (!m) return null;
    const time = new Date();
    time.setHours(Number(m[1]) % 12 + (/p/i.test(m[3]) ? 12 : 0), Number(m[2]), 0, 0);
    if (Date.now() - time > 12 * 3600000) time.setDate(time.getDate() + 1);
    return time;
}
// Direct Regional Rail trains between two stations, with SEPTA's live lateness.
async function railTrains(from, to) {
    try {
        const [response, tracked] = await Promise.all([
            appFetch(`${CONFIG.API_BASE}?type=nexttoarrive&origin=${encodeURIComponent(railName(from))}&dest=${encodeURIComponent(railName(to))}&count=5`),
            trackedTrains()
        ]);
        const trains = response.ok ? await response.json() : [];
        return (Array.isArray(trains) ? trains : []).filter(t => t.isdirect === 'true').map(t => {
            const late = parseInt(t.orig_delay, 10) || 0;
            const shift = (time) => time && new Date(time.getTime() + late * 60000);
            return { leave: shift(railTime(t.orig_departure_time)), arrive: shift(railTime(t.orig_arrival_time)), late, car: t.orig_train, waiting: !late && !!tracked && !tracked.includes(String(t.orig_train).replace(/\D/g, '')) };
        }).filter(t => t.leave && t.arrive && t.leave > new Date(Date.now() - 60000));
    } catch { return []; }
}

// Follow one way from a time to the trolley stop: { rides, reach }. Null when a train does not run.
async function follow(way, start, before = []) {
    const rides = [...before];
    let time = start;
    for (const ride of way.rides) {
        const train = await nextTrain(ride, new Date(time.getTime() + ride.walk * 60000));
        if (!train) return null;
        rides.push({ ...ride, ...train });
        time = train.arrive;
    }
    return { catch: way.catch, rides, walk: way.walk, reach: new Date(time.getTime() + way.walk * 60000) };
}

// Every trip worth looking at from a station: each train in the next while, all the way to the trolley stop.
async function tripsFrom(line, station, now) {
    const trips = [];
    if (line.rail) {
        const names = SEPTA_LINES.rail[line.id];
        const here = names.indexOf(station);
        await Promise.all(RAIL_CHANGES.map(async ([hub, stops, walk]) => {
            const at = names.indexOf(hub);
            if (at < here || here < 0) return;
            const ways = waysFrom(stops, walk);
            if (at === here) { await Promise.all(ways.map(way => followAll(way, now, trips))); return; }
            const trains = await railTrains(station, hub);
            await Promise.all(trains.flatMap(train => ways.filter(way => way.rides.length <= 2).map(async (way) => {
                const ride = { letter: 'RR', from: station, to: hub, walk: 0, line: line.id, ...train };
                const trip = await follow(way, train.arrive, [ride]);
                if (trip) trips.push(trip);
            })));
        }));
    } else {
        await Promise.all(waysFrom(stopNumbers(line, station)).map(way => followAll(way, now, trips)));
    }
    return trips;
}
async function followAll(way, now, trips) {
    let start = now;
    if (!way.rides.length) { trips.push(await follow(way, now)); return; }
    for (let k = 0; k < 14; k++) {
        const trip = await follow(way, start);
        if (!trip || trip.rides[0].leave - now > LOOK_AHEAD * 60000) return;
        trips.push(trip);
        start = new Date(trip.rides[0].leave.getTime() - way.rides[0].walk * 60000 + 60000);
    }
}

// ---------- Trolleys at a stop ----------

// Trolleys that have passed and will turn around. By GPS over 60 days, 92% of those headed to Westmoreland are
// back within two hours at any time of day. Those headed to 63rd are (81%) until 2 PM, then most go home.
const comesBack = (car) => car.isPCC && (car.direction === 'Eastbound' || phillyClock().minutes < 14 * 60);

// When each car reaches a stop: [{ car, direction, stop, minutes, turning }]. With `again`, a car still on its
// way there also counts for its trip back, for a rider who cannot get there in time for the first pass.
async function carsReaching(stops, vehicles, again = false) {
    const found = [];
    await Promise.all(vehicles.filter(car => car.spot).map(async (car) => {
        const arrival = await nextArrivalsAlongLine([car]);
        for (const g of stops) {
            const stop = boardingStop(g, car.direction);
            const minutes = stop === car.endsAt ? null : arrival(stop, car.direction); // nobody boards at its last stop
            if (minutes !== null) found.push({ g, car, direction: car.direction, stop, minutes });
            if (minutes !== null && !again) continue;
            const end = car.direction === 'Eastbound' ? G_LINE_STOPS_SIMPLE.length - 1 : 0;
            if (car.endsAt !== end || !comesBack(car)) continue;
            const back = car.direction === 'Eastbound' ? 'Westbound' : 'Eastbound';
            const there = boardingStop(g, back);
            if (there === G_LINE_STOPS_SIMPLE.length - 1 - end) continue; // its trip back ends there
            found.push({ g, car, direction: back, stop: there, minutes: minutesForLoop(Math.abs(end - car.spot.next) + Math.abs(end - there)), turning: true });
        }
    }));
    return found;
}

// ---------- The answer ----------

// One option for each trolley: the latest trip that still leaves time to spare.
// { options: [{ car, direction, stop, time, turning, trip, spare }], way: the quickest trip to the G Line }
async function planRides(line, station, vehicles) {
    const now = new Date();
    if (line.id === 'G') {
        const stop = stationsOf(line).indexOf(station);
        const options = (await carsReaching([stop], vehicles)).map(found => ({ ...found, time: new Date(now.getTime() + found.minutes * 60000), trip: null }));
        return { options: options.sort((a, b) => a.time - b.time), way: null };
    }
    const [trips, cars] = await Promise.all([tripsFrom(line, station, now), carsReaching(G_CATCHES.map(spot => spot.g), vehicles, true)]);
    const options = new Map();
    for (const found of cars) {
        const time = new Date(now.getTime() + found.minutes * 60000);
        const enough = found.turning ? SPARE_TURNING : SPARE_MINUTES;
        for (const trip of trips) {
            if (trip.catch !== found.g) continue;
            const spare = Math.floor((time - trip.reach) / 60000);
            if (spare < 0 || (found.turning && spare < enough)) continue;
            const safe = spare >= enough;
            const leave = trip.rides[0]?.leave || now;
            // Safe before tight, then a soon trolley with a short ride and few changes, then the latest start.
            const riding = trip.rides.reduce((sum, ride) => sum + (ride.arrive - ride.leave) / 60000, 0);
            const score = [safe ? 0 : 1, Math.round(found.minutes + riding / 2 + 8 * trip.rides.length), safe ? -leave : -spare];
            const old = options.get(found.car.vehicle);
            const wins = !old || score.some((part, i) => part < old.score[i] && score.slice(0, i).every((p, k) => p === old.score[k]));
            if (wins) options.set(found.car.vehicle, { ...found, time, trip, spare, tight: !safe, score });
        }
    }
    const cost = (trip) => trip.reach / 60000 + 8 * trip.rides.length;
    return { options: [...options.values()].sort((a, b) => a.score[0] - b.score[0] || a.score[1] - b.score[1]), way: trips.sort((a, b) => cost(a) - cost(b))[0] || null };
}

// ---------- The screen ----------

const RIDE_KEYS = { line: 'pcc_from_line', station: 'pcc_from_station' };
let rideLine = RIDE_LINES[0];
let rideStation = '15th St/City Hall';
let rideRun = 0;
let rideView = null;

function loadRideChoice() {
    let line = null, station = null;
    try { line = localStorage.getItem(RIDE_KEYS.line); station = localStorage.getItem(RIDE_KEYS.station)?.replace('Transit Center', 'TC'); } catch { /* private mode */ }
    const found = RIDE_LINES.find(l => l.id === line);
    if (found && stationsOf(found).includes(station)) { rideLine = found; rideStation = station; }
}
function drawRidePicker() {
    const lines = document.getElementById('ride-line');
    const option = (line) => `<option value="${line.id}"${line === rideLine ? ' selected' : ''}>${line.rail ? '' : `${/^[DT]/.test(line.id) ? line.id : line.badge} `}${line.name}</option>`;
    lines.innerHTML = `<optgroup label="Metro">${RIDE_LINES.filter(l => !l.rail).map(option).join('')}</optgroup><optgroup label="Regional Rail">${RIDE_LINES.filter(l => l.rail).map(option).join('')}</optgroup>`;
    document.getElementById('ride-station').innerHTML = stationsOf(rideLine).map(name => `<option${name === rideStation ? ' selected' : ''}>${name}</option>`).join('');
}
function setRideFrom(lineId, station) {
    const line = RIDE_LINES.find(l => l.id === lineId);
    const stations = stationsOf(line);
    // Same station on the new line when it has one, or the middle of the list, never a random end.
    rideStation = stations.includes(station) ? station : stations.find(name => name === rideStation) || stations[0];
    rideLine = line;
    rideView = null;
    try { localStorage.setItem(RIDE_KEYS.line, line.id); localStorage.setItem(RIDE_KEYS.station, rideStation); } catch { /* private mode */ }
    drawRidePicker();
    updateConnections();
}

// A live car rides its line between the two numbers, with its own number on its front. A ride without one is only the timetable.
const carOnLine = ({ car, waiting, where }) => (!car || waiting ? '' : `<svg class="ride-live${where === 'before' || where === 'start' ? '' : ' moving'}" viewBox="0 0 48 50" role="img" aria-label="Car ${car}">
    <path class="roof" d="M17 3.5h14"/><rect class="body" x="3" y="5" width="42" height="38" rx="8"/><rect class="glass" x="7.5" y="9.5" width="33" height="12.5" rx="3.5"/>
    <rect class="front" x="3.9" y="25.5" width="40.2" height="13.5"/><text x="24" y="36.6">${car}</text><path class="bumper" d="M9 46.5h30"/></svg>`);
// One short phrase: how far it is, or where it stands. The time beside it already counts any delay.
function trainStatus({ car, late, about, waiting, where, away, starts }) {
    if (!car || waiting) return `<small>${about ? 'Estimated' : 'Scheduled'}</small>`;
    const phrase = where === 'moving' ? (away > 1 ? `${away} stops away` : 'Next stop is yours')
        : where === 'start' ? (starts ? `At ${whole(starts).replace(/-/g, '&#8209;')}` : 'About to start')
        : where === 'before' ? 'Finishing a trip'
        : late > 0 ? `${late} min late` : late < 0 ? `${-late} min early` : 'On time';
    return `<small class="live">${phrase}</small>`;
}
// A station's name stays on one line. The long ones may split on the narrowest phones only.
const whole = (name) => (name.length > 24 ? name : name.length > 18 ? `<bdi>${name}</bdi>` : name.replace(/ /g, '&nbsp;'));
const clock = (time) => formatTime(time).replace(' ', '&nbsp;');
// "Broad & Girard": where to stand, the way people say it.
const cornerOf = (stop) => `${plainStopName(stop).replace(/ (St|Av)$/, '')}&nbsp;&amp;&nbsp;Girard`; // never split over two lines
const nameOfLine = (ride) => (/^[DT]/.test(ride.route) ? ride.route : ride.letter);

// Numbered steps, each one an order: take this, get off there, walk so far.
function rideSteps({ trip, stop, spare, tight }) {
    const steps = [];
    const place = cornerOf(stop ?? trip.catch);
    const close = !tight ? '' : `<em>${spare ? `Only ${spare} min to spare` : 'No time to spare'}</em>`;
    // Says which station only when its name differs from the one the rider is standing in.
    const walkTo = (ride, here) => `Walk ${ride.walk} min to the&nbsp;${nameOfLine(ride)}${ride.from === here ? '' : ` at ${whole(ride.from)}`}`;
    if (trip.rides[0]?.walk) steps.push(['walk', clock(later(trip.rides[0].leave, -trip.rides[0].walk)), walkTo(trip.rides[0], rideStation)]);
    trip.rides.forEach((ride, i) => {
        const about = ride.about ? '~' : '';
        steps.push([`line-${ride.letter}`, about + clock(ride.leave),
            ride.letter === 'RR' ? 'Take the train' : `Take the <i class="line-tag">${nameOfLine(ride)}</i>`,
            ride.letter === 'RR' ? `${whole(ride.line)}&nbsp;Line` : `Toward ${whole(ride.toward)}`, trainStatus(ride), carOnLine(ride)]);
        const next = trip.rides[i + 1];
        steps.push(['walk', about + clock(ride.arrive), `Get&nbsp;off&nbsp;at ${whole(ride.to)}`, next ? walkTo(next, ride.to) : `Walk ${trip.walk} min to ${place}`, next ? '' : close]);
    });
    if (!trip.rides.length) steps.push(['walk', 'Now', `Walk ${trip.walk} min to ${place}`, '', close]);
    return steps.map(([look, time, order, detail, more, car], i) =>
        `<li class="ride-row ${look}${car ? ' with-car' : ''}"><time>${time}</time><i class="ride-dot">${i + 1}</i>${car || ''}<p><b>${order}</b>${detail ? `<span>${detail}</span>` : ''}${more || ''}</p></li>`).join('');
}

// The last line of every option: the trolley itself, gold for westbound and green for eastbound.
function rideCatch({ car, direction, stop, time, turning, trip, spare, minutes }) {
    const west = direction === 'Westbound';
    const art = car.isPCC ? (west ? VEHICLE_ART.pcc : VEHICLE_ART.pccOnGreen) : VEHICLE_ART.bus;
    const about = turning || car.spot.waiting;
    const kind = car.isPCC ? 'Trolley' : 'Bus';
    const way = west ? '&#9664; WB' : 'EB &#9654;';
    const wait = trip ? (spare ? `Wait ${about ? 'about ' : ''}${spare} min` : 'No wait') : `In ${about ? 'about ' : ''}${minutes} min`;
    return `<li class="ride-car ${west ? 'west' : 'east'}"><time>${about ? '~' : ''}${clock(time)}</time><img src="${art}" alt=""><p>${trip ? `<b>Catch ${kind} #${car.vehicle}</b><span>${way} at ${cornerOf(stop)}</span>` : `<b>${way} #${car.vehicle}</b>`}<span>${wait}</span></p></li>`;
}

const rideTile = (title, body) => `<section class="now-card"><h2 class="tile-head">${title}</h2>${body}</section>`;

function drawRides() {
    if (!rideView) return;
    const { options, note, way } = rideView;
    const tiles = note ? [rideTile(note[0], `<p class="ride-note">${note[1]}</p>`)] : [];
    if (options.length && !options[0].trip?.rides.length) {
        // On the G Line already, or a short walk away: one list, since the way is the same for all of them.
        const here = options.filter(option => !option.trip?.rides.length).sort((a, b) => a.time - b.time);
        const kinds = new Set(here.map(option => option.car.isPCC));
        const place = here[0].trip ? cornerOf(here[0].stop) : rideStation;
        tiles.push(rideTile(`Next ${kinds.size > 1 ? 'Trolleys and Buses' : kinds.has(true) ? 'Trolleys' : 'Buses'} at ${place}`,
            `<ol class="ride-list">${here[0].trip ? rideSteps({ trip: here[0].trip }) : ''}${here.map(option => rideCatch({ ...option, trip: null })).join('')}</ol>`));
    } else if (options.length) {
        options.forEach((option, i) => tiles.push(rideTile(`Option ${i + 1}`, `<ol class="ride-list">${rideSteps(option)}${rideCatch(option)}</ol>`)));
    } else if (way) {
        tiles.push(rideTile('The Way to the G Line', `<ol class="ride-list">${rideSteps({ trip: way })}<li class="ride-car none"><time>${clock(way.reach)}</time><i></i><p><b>Wait at ${cornerOf(way.catch)}</b><span>Check again on the way for your trolley.</span></p></li></ol>`));
    }
    document.getElementById('ride-card').innerHTML = tiles.join('');
    document.getElementById('ride-card').hidden = false;
}

// Works out the options again. Called on every refresh and whenever the station or the bus box changes.
async function updateConnections() {
    const card = document.getElementById('ride-card');
    if (!card) return;
    const run = ++rideRun;
    if (feedState.kind !== 'live' || !trolleyData.length) {
        rideView = null;
        // With saved positions only: say why there is no answer. With none at all, the message tile says it.
        card.innerHTML = rideTile(isOffline() ? 'No Connection' : 'Live Feed Is Down', '<p class="ride-note">Directions need live times. They return as soon as those do.</p>');
        card.hidden = feedState.kind !== 'saved';
        return;
    }
    if (!rideView) {
        card.innerHTML = rideTile('Finding Your Trolley', '');
        card.hidden = false;
    }
    const placed = trolleyData.filter(car => car.spot);
    const trolleys = placed.filter(car => car.isPCC);
    const chosen = showBusesWithTrolleys || !trolleys.length ? placed : trolleys;
    let { options, way } = await planRides(rideLine, rideStation, chosen);
    let note = null;
    if (!options.length && chosen !== placed) {
        ({ options, way } = await planRides(rideLine, rideStation, placed));
        if (options.length) note = ['No Trolley to Catch From Here', 'None of the trolleys out now can be reached in time. These are buses.'];
    }
    if (run !== rideRun) return; // the station changed while this was loading
    if (!options.length && !way) note = ['Nothing to Catch Right Now', rideLine.id === 'G' ? `Nothing is on its way to ${rideStation} yet.` : `No trains are listed from ${rideStation} right now.`];
    rideView = { options: options.slice(0, options[0]?.trip?.rides.length ? 3 : 5), note, way: options.length ? null : way };
    drawRides();
}

document.addEventListener('DOMContentLoaded', () => {
    loadRideChoice();
    drawRidePicker();
    document.getElementById('ride-line').addEventListener('change', (event) => setRideFrom(event.target.value, rideStation));
    document.getElementById('ride-station').addEventListener('change', (event) => setRideFrom(rideLine.id, event.target.value));
});
