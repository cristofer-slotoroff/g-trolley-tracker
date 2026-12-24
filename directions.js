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

const boardCache = new Map();
// Departures from one stop: { ok, times: { B1: [Date, ...] } }. Kept for a minute.
async function departuresAt(stopId) {
    const kept = boardCache.get(stopId);
    if (kept && Date.now() - kept.at < 60000) return kept.answer;
    const answer = (async () => {
        try {
            const response = await appFetch(`${CONFIG.API_BASE}?type=schedule&stop_id=${stopId}`);
            if (!response.ok) return { ok: false, times: {} };
            const times = {};
            for (const [route, trips] of Object.entries(await response.json())) {
                if (Array.isArray(trips)) times[route] = trips.map(trip => parseScheduleTime(trip.DateCalender)).filter(Boolean).sort((a, b) => a - b);
            }
            return { ok: true, times };
        } catch { return { ok: false, times: {} }; }
    })();
    boardCache.set(stopId, { at: Date.now(), answer });
    return answer;
}

// The next train for a ride at or after a time: { leave, arrive, route, toward, about }. Null when none runs.
async function nextTrain(ride, after) {
    let best = null;
    for (const run of SEPTA_LINES.runs) {
        if (letterOf(run.route) !== ride.letter) continue;
        const on = run.stops.findIndex(stop => stop[1] === ride.from);
        const off = run.stops.findIndex((stop, i) => i > on && stop[1] === ride.to);
        if (on < 0 || off < 0) continue;
        const minutes = run.stops[off][2] - run.stops[on][2];
        const board = await departuresAt(run.stops[on][0]);
        const times = board.times[run.route] || [];
        let leave = times.find(time => time >= after);
        let about = false;
        if (!leave && !board.ok) { // no answer: a usual wait, and the page says "about"
            leave = new Date(after.getTime() + USUAL_GAP[ride.letter] * 60000);
            about = true;
        } else if (!leave && times.length > 1) { // SEPTA lists the next few only, so carry the gap on
            const last = times[times.length - 1];
            const gap = Math.max(4, (last - times[0]) / (times.length - 1) / 60000);
            if (gap > 70) continue;
            leave = new Date(last.getTime() + Math.ceil((after - last) / 60000 / gap) * gap * 60000);
            about = true;
        }
        if (!leave || leave - after > 90 * 60000) continue;
        const arrive = new Date(leave.getTime() + minutes * 60000);
        if (!best || arrive < best.arrive) best = { leave, arrive, route: run.route, toward: run.stops[run.stops.length - 1][1], about };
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
        const response = await appFetch(`${CONFIG.API_BASE}?type=nexttoarrive&origin=${encodeURIComponent(railName(from))}&dest=${encodeURIComponent(railName(to))}&count=5`);
        const trains = response.ok ? await response.json() : [];
        return (Array.isArray(trains) ? trains : []).filter(t => t.isdirect === 'true').map(t => {
            const late = parseInt(t.orig_delay, 10) || 0;
            const shift = (time) => time && new Date(time.getTime() + late * 60000);
            return { leave: shift(railTime(t.orig_departure_time)), arrive: shift(railTime(t.orig_arrival_time)), late, train: t.orig_train };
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
            const minutes = arrival(stop, car.direction);
            if (minutes !== null) found.push({ g, car, direction: car.direction, stop, minutes });
            if (minutes !== null && !again) continue;
            const end = car.direction === 'Eastbound' ? G_LINE_STOPS_SIMPLE.length - 1 : 0;
            if (car.endsAt !== end || !comesBack(car)) continue;
            const back = car.direction === 'Eastbound' ? 'Westbound' : 'Eastbound';
            const there = boardingStop(g, back);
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
            // Safe before tight, then the soonest trolley with the fewest changes, then the latest start.
            const score = [safe ? 0 : 1, found.minutes + 8 * trip.rides.length, safe ? -leave : -spare];
            const old = options.get(found.car.vehicle);
            const wins = !old || score.some((part, i) => part < old.score[i] && score.slice(0, i).every((p, k) => p === old.score[k]));
            if (wins) options.set(found.car.vehicle, { ...found, time, trip, spare, tight: !safe, score });
        }
    }
    const cost = (trip) => trip.reach / 60000 + 8 * trip.rides.length;
    return { options: [...options.values()].sort((a, b) => a.time - b.time), way: trips.sort((a, b) => cost(a) - cost(b))[0] || null };
}

// ---------- The screen ----------

const RIDE_KEYS = { line: 'pcc_from_line', station: 'pcc_from_station' };
let rideLine = RIDE_LINES[0];
let rideStation = '15th St/City Hall';
let rideOpen = null;   // the car whose steps show; null means the first safe one
let rideRun = 0;
let rideView = null;

function loadRideChoice() {
    let line = null, station = null;
    try { line = localStorage.getItem(RIDE_KEYS.line); station = localStorage.getItem(RIDE_KEYS.station); } catch { /* private mode */ }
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
    rideOpen = null;
    rideView = null;
    try { localStorage.setItem(RIDE_KEYS.line, line.id); localStorage.setItem(RIDE_KEYS.station, rideStation); } catch { /* private mode */ }
    drawRidePicker();
    updateConnections();
}

const clock = (time) => formatTime(time).replace(' ', '&nbsp;');
const badge = (letter) => `<i class="line-tag line-${letter}">${letter}</i>`;

function rideSteps({ trip, spare, turning, tight }) {
    const rows = [];
    const wait = spare === undefined ? '' : tight ? `<span class="tight">Only ${spare} min to spare.</span>` : `<span>Wait ${turning ? 'about ' : ''}${spare} min.</span>`;
    trip.rides.forEach((ride, i) => {
        const what = ride.letter === 'RR'
            ? `${badge('RR')}Train #${ride.train}${ride.late ? `, ${ride.late} min late` : ''}`
            : `${badge(ride.letter)}Toward ${ride.toward}`;
        rows.push(`<li class="ride-row on line-${ride.letter}"><time>${ride.about ? '~' : ''}${clock(ride.leave)}</time><i></i><p><b>${ride.from}</b><span>${what}</span></p></li>`);
        const next = trip.rides[i + 1];
        const walk = next ? next.walk : trip.walk;
        rows.push(`<li class="ride-row off"><time>${ride.about ? '~' : ''}${clock(ride.arrive)}</time><i></i><p><b>${ride.to}</b><span>Get off. Walk ${walk} min.</span>${next ? '' : wait}</p></li>`);
    });
    if (!trip.rides.length) {
        rows.push(`<li class="ride-row off"><time>Now</time><i></i><p><b>${rideStation}</b><span>Walk ${trip.walk} min.</span>${wait}</p></li>`);
    }
    return `<ol>${rows.join('')}</ol>`;
}

function rideOption(option, open) {
    const { car, direction, stop, time, turning, trip, minutes } = option;
    const west = direction === 'Westbound';
    const art = car.isPCC ? (west ? VEHICLE_ART.pccOnYellow : VEHICLE_ART.pcc) : VEHICLE_ART.bus;
    const rough = turning || car.spot.waiting;
    const way = west ? '&#9664; WB' : 'EB &#9654;';
    const leave = trip ? (trip.rides.length ? `<small>Leave</small>${trip.rides[0].about ? '~' : ''}${clock(trip.rides[0].leave)}` : '<small>Leave</small>Now')
        : `<small>In</small>${rough ? '~' : ''}${minutes} min`;
    const inner = `<time>${rough ? '~' : ''}${clock(time)}</time><img src="${art}" alt="${car.isPCC ? 'Trolley' : 'Bus'}"><span class="ride-what"><b>${plainStopName(stop)}</b><small>${way} #${car.vehicle}</small></span>`
        + (trip && open ? '' : `<span class="ride-leave">${leave}</span>`)
        + (trip ? '<svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5"/></svg>' : '')
        + (turning ? '<small class="ride-turn">After it turns around</small>' : '');
    const row = trip ? `<button type="button" class="ride-car ${west ? 'west' : 'east'}" data-car="${car.vehicle}" aria-expanded="${open}">${inner}</button>`
        : `<div class="ride-car ${west ? 'west' : 'east'}">${inner}</div>`;
    return `<li class="ride-option${trip && open ? ' open' : ''}">${trip ? `<div class="ride-steps"${open ? '' : ' inert'}><div>${rideSteps(option)}</div></div>` : ''}${row}</li>`;
}

function drawRides() {
    const card = document.getElementById('ride-card');
    const list = document.getElementById('ride-list');
    if (!rideView) return;
    const { options, title, note, way } = rideView;
    document.getElementById('ride-title').textContent = title;
    document.getElementById('ride-note').textContent = note;
    document.getElementById('ride-note').hidden = !note;
    const first = (options.find(o => !o.tight) || options[0])?.car.vehicle;
    const open = options.some(o => o.car.vehicle === rideOpen) ? rideOpen : rideOpen === '' ? '' : first;
    list.innerHTML = way
        ? `<li class="ride-option open"><div class="ride-steps"><div>${rideSteps({ trip: way })}</div></div><div class="ride-car none"><time>${clock(way.reach)}</time><i></i><span class="ride-what"><b>${plainStopName(way.catch)}</b><small>On the G Line</small></span></div></li>`
        : options.map(option => rideOption(option, option.car.vehicle === open)).join('');
    card.hidden = false;
}

// Works out the options again. Called on every refresh and whenever the station or the bus box changes.
async function updateConnections() {
    const card = document.getElementById('ride-card');
    if (!card) return;
    const run = ++rideRun;
    if (feedState.kind !== 'live' || !trolleyData.length) {
        rideView = null;
        document.getElementById('ride-list').innerHTML = '';
        // With saved positions only: say why there is no answer. With none at all, the message tile says it.
        document.getElementById('ride-title').textContent = isOffline() ? 'No Connection' : 'Live Feed Is Down';
        document.getElementById('ride-note').textContent = 'Directions need live times. They return as soon as those do.';
        document.getElementById('ride-note').hidden = false;
        card.hidden = feedState.kind !== 'saved';
        return;
    }
    if (!rideView) {
        document.getElementById('ride-title').textContent = 'Finding Your Trolley';
        document.getElementById('ride-note').hidden = true;
        document.getElementById('ride-list').innerHTML = '';
        card.hidden = false;
    }
    const placed = trolleyData.filter(car => car.spot);
    const trolleys = placed.filter(car => car.isPCC);
    const chosen = showBusesWithTrolleys || !trolleys.length ? placed : trolleys;
    let { options, way } = await planRides(rideLine, rideStation, chosen);
    let note = '';
    if (!options.length && chosen !== placed) {
        ({ options, way } = await planRides(rideLine, rideStation, placed));
        if (options.length) note = 'No trolley out now can be caught from here. These are buses.';
    }
    if (run !== rideRun) return; // the station changed while this was loading
    if (!options.length) note = way ? `Too far out to name your ${trolleys.length ? 'trolley' : 'bus'} yet. Check again as you get close.` : 'Nothing can be caught from here right now.';
    const kinds = new Set(options.map(o => o.car.isPCC));
    const kind = kinds.size > 1 ? 'Trolleys and Buses' : kinds.has(false) ? 'Buses' : 'Trolleys';
    rideView = { options: options.slice(0, 5), title: options.length ? `${kind} You Can Catch` : way ? 'The Way to the G Line' : 'No Trolleys to Catch', note, way: options.length ? null : way };
    drawRides();
}

document.addEventListener('DOMContentLoaded', () => {
    loadRideChoice();
    drawRidePicker();
    document.getElementById('ride-line').addEventListener('change', (event) => setRideFrom(event.target.value, rideStation));
    document.getElementById('ride-station').addEventListener('change', (event) => setRideFrom(rideLine.id, event.target.value));
    document.getElementById('ride-list').addEventListener('click', (event) => {
        const button = event.target.closest('.ride-car[data-car]');
        if (!button) return;
        rideOpen = button.getAttribute('aria-expanded') === 'true' ? '' : button.dataset.car;
        // Open and close in place, so the steps slide instead of the list being drawn again.
        document.querySelectorAll('#ride-list .ride-option').forEach(item => {
            const car = item.querySelector('.ride-car');
            const on = car.dataset.car === rideOpen;
            item.classList.toggle('open', on);
            car.setAttribute('aria-expanded', on);
            item.querySelector('.ride-steps').inert = !on;
        });
    });
});
