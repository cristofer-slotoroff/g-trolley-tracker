// Writes septa_lines.js: every station on every SEPTA rail line, in order, with SEPTA's own stop numbers and
// ride times. Directions reads it. Run from the repo on a weekday, when every line is running:
//   node scripts/sync-septa-lines.mjs            (2026-12-23)
// A line that is not running now keeps what the file already has.
import fs from 'fs';

const API = 'https://www3.septa.org/api';
const get = async (path) => {
    for (let tries = 0; tries < 3; tries++) {
        try {
            const r = await fetch(`${API}/${path}`, { headers: { 'User-Agent': 'PCC-Trolley-Tracker/1.0' }, signal: AbortSignal.timeout(15000) });
            if (r.ok) return await r.json();
        } catch { /* try again */ }
        await new Promise(done => setTimeout(done, 500));
    }
    return null;
};
const FILE = 'septa_lines.js';
const old = fs.existsSync(FILE) ? new Function(`${fs.readFileSync(FILE, 'utf8')}; return SEPTA_LINES;`)() : { runs: [], rail: {} };

// ---- Subway, El and trolley lines ----
const ROUTES = ['B1', 'B3', 'L1', 'M1', 'D1', 'D2', 'T1', 'T2', 'T3', 'T4', 'T5'];
const NAMES = { 'NRG Station': 'NRG', '69th St TC West Trolley Platform': '69th St Transit Center', 'Drexel Station at 30th St': '30th St' };
const plain = (name) => { const n = name.replace(/ - (B1|B2 & B3|FS|NS|MBNS|MBFS)$/, '').trim(); return (NAMES[n] || n).replace('Transit Center', 'TC'); };
const minutes = (time) => time.split(':').reduce((sum, part) => sum * 60 + Number(part), 0) / 60;
const runs = [];
await Promise.all(ROUTES.map(async (route) => {
    const active = await get(`v2/trips/?route_id=${route}`) || [];
    for (const way of [0, 1]) {
        const found = [];
        for (const trip of active.filter(t => t.direction_id === way).slice(0, 8)) {
            const stops = (await get(`v2/trip-update/?trip_id=${trip.trip_id}`))?.stop_times;
            if (stops?.length) found.push(stops);
        }
        // The longest trip that is not a pull-in to the depot, which runs one stop past the end of the line.
        const count = (stops) => found.filter(other => other.length === stops.length).length;
        found.sort((a, b) => b.length - a.length);
        const pick = found.find((stops, i) => !(count(stops) === 1 && found.some(other => other.length === stops.length - 1))) || found[0];
        if (!pick) { const kept = old.runs.find(r => r.route === route && r.way === way); if (kept) runs.push(kept); continue; }
        const start = minutes(pick[0].arrival_time);
        runs.push({ route, way, stops: pick.filter(s => !/Employee/.test(s.stop_name)).map(s => [String(s.stop_id), plain(s.stop_name), Math.round((minutes(s.arrival_time) - start) * 10) / 10]) });
    }
}));
runs.sort((a, b) => a.route.localeCompare(b.route) || a.way - b.way);

// ---- Regional Rail: the stations of a real inbound train, up to the last one downtown ----
const LINES = { 'Airport': 'Airport Terminal E-F', 'Chestnut Hill East': 'Chestnut Hill East', 'Chestnut Hill West': 'Chestnut Hill West', 'Cynwyd': 'Cynwyd', 'Fox Chase': 'Fox Chase', 'Lansdale/Doylestown': 'Doylestown', 'Manayunk/Norristown': 'Elm St', 'Media/Wawa': 'Wawa', 'Paoli/Thorndale': 'Thorndale', 'Trenton': 'Trenton', 'Warminster': 'Warminster', 'West Trenton': 'West Trenton', 'Wilmington/Newark': 'Wilmington' };
const rail = {};
await Promise.all(Object.entries(LINES).map(async ([line, first]) => {
    const next = await get(`NextToArrive/index.php?req1=${encodeURIComponent(first)}&req2=${encodeURIComponent('Suburban Station')}&req3=4`);
    let best = [];
    for (const train of (Array.isArray(next) ? next : []).filter(t => t.isdirect === 'true')) {
        const stops = await get(`RRSchedules/index.php?req1=${train.orig_train}`);
        const names = (Array.isArray(stops) ? stops : []).map(s => s.station.trim());
        const from = names.indexOf(first) < 0 ? 0 : names.indexOf(first);
        if (names.length - from > best.length) best = names.slice(from);
    }
    rail[line] = best.length ? best : old.rail[line] || [];
}));

// What riders call each station, and the name SEPTA's train search answers to when it differs.
const SHOW = { 'Gray 30th Street': '30th Street', 'Suburban Station': 'Suburban', 'Jefferson Station': 'Jefferson', 'Penn Medicine Station': 'Penn Medicine', 'Elwyn Station': 'Elwyn', 'Jenkintown Wyncote': 'Jenkintown-Wyncote', 'Fern Rock T C': 'Fern Rock', 'Norristown T.C.': 'Norristown', 'Norristown - Elm Street': 'Elm Street', '9TH Street Lansdale': '9th Street, Lansdale', 'Airport Terminal C D': 'Airport Terminals C-D', 'Airport Terminal E F': 'Airport Terminals E-F', 'North Philadelphia Amtrak': 'North Philadelphia', 'Chester TC': 'Chester', 'Prospect Park - Moore': 'Prospect Park', 'Neshaminy': 'Neshaminy Falls', 'Holmesburg Jct': 'Holmesburg Junction', 'Delaware Valley College': 'Delaware Valley University' };
const ASK = { '30th Street': ['30th Street Station'], 'Suburban': ['Suburban Station'], 'Jefferson': ['Jefferson Station', 'Market East'], 'Penn Medicine': ['Penn Medicine Station', 'University City'], 'Fern Rock': ['Fern Rock TC'], 'Norristown': ['Norristown TC'], 'Elm Street': ['Elm St'], 'Main Street': ['Main St'], '9th Street, Lansdale': ['9th Street Lansdale', '9th St'], 'Airport Terminals C-D': ['Airport Terminal C-D'], 'Airport Terminals E-F': ['Airport Terminal E-F'], 'Chester': ['Chester TC'], 'North Broad': ['North Broad St'], 'Fort Washington': ['Ft Washington'], 'Fernwood-Yeadon': ['Fernwood'], '49th Street': ['49th St'], 'Wayne': ['Wayne Station'], 'Eastwick': ['Eastwick Station'], 'Highland Avenue': ['Highland Ave'], 'Holmesburg Junction': ['Holmesburg Jct'], 'Delaware Valley University': ['Delaware Valley College'], 'Mount Airy': ['Mt Airy'], 'Elwyn': ['Elwyn Station'] };
const DOWNTOWN = ['Temple University', 'Jefferson', 'Suburban', '30th Street'];
// No train to read these from: Cynwyd has no evening trains, and few trains run past Wilmington.
if (!rail.Cynwyd.length) rail.Cynwyd = ['Cynwyd', 'Bala', 'Wynnefield Avenue'];
rail['Wilmington/Newark'] = ['Newark', 'Churchmans Crossing', ...rail['Wilmington/Newark'].filter(n => !/Newark|Churchmans/.test(n))];
rail['Lansdale/Doylestown'].splice(rail['Lansdale/Doylestown'].indexOf('Fern Rock T C'), 0, ...['Elkins Park', 'Melrose Park'].filter(n => !rail['Lansdale/Doylestown'].includes(n)));
for (const line in rail) {
    const names = rail[line].map(n => SHOW[n] || n);
    const end = names.findIndex(n => DOWNTOWN.includes(n));
    const first = names[end] === 'Temple University' ? DOWNTOWN : ['30th Street', 'Suburban', 'Jefferson', 'Temple University'];
    rail[line] = [...(end < 0 ? names : names.slice(0, end)), ...(line === 'Cynwyd' ? ['30th Street', 'Suburban'] : first)];
}
const search = {};
const bad = [];
const queue = [...new Set(Object.values(rail).flat())];
await Promise.all(Array.from({ length: 8 }, async () => {
    while (queue.length) {
        const name = queue.shift();
        const to = name === 'Suburban' ? '30th Street Station' : 'Suburban Station';
        const options = [...(ASK[name] || []), name];
        let ok = null;
        for (const option of options) {
            if (Array.isArray(await get(`NextToArrive/index.php?req1=${encodeURIComponent(option)}&req2=${encodeURIComponent(to)}&req3=1`))) { ok = option; break; }
        }
        if (!ok) bad.push(name);
        else if (ok !== name) search[name] = ok;
    }
}));

fs.writeFileSync(FILE, `// GENERATED by scripts/sync-septa-lines.mjs from SEPTA's own data. Do not edit by hand.
// runs: one line, one way. Each stop is [SEPTA stop number, name, minutes from the start].
// rail: Regional Rail stations, inbound. search: the name SEPTA's train search wants when it differs.
const SEPTA_LINES = {
    runs: [
${runs.map(r => `        ${JSON.stringify(r)}`).join(',\n')}
    ],
    rail: {
${Object.entries(rail).sort().map(([line, names]) => `        ${JSON.stringify(line)}: ${JSON.stringify(names)}`).join(',\n')}
    },
    search: ${JSON.stringify(search)}
};
`);
for (const r of runs) console.log(r.route, r.way, r.stops.length, r.stops[0][1], '>', r.stops.at(-1)[1], r.stops.at(-1)[2], 'min');
for (const l in rail) console.log(l, rail[l].length, rail[l].join(' | '));
console.log('stations SEPTA does not know:', bad.join(', ') || 'none', '| renamed', JSON.stringify(search));
