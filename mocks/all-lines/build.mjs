// Turns a recording of SEPTA's public feeds into data.js for the All Lines mock (2026-12-31).
//   node build.mjs <folder holding rec/, pred/, gtfs/ and patterns.json>
import fs from 'fs';
const S = process.argv[2].replace(/\/$/, '') + '/';
const here = decodeURI(new URL('.', import.meta.url).pathname), app = here + '../../';
const L = new Function(fs.readFileSync(app + 'septa_lines.js', 'utf8') + ';return SEPTA_LINES')();
const { G_LINE_STOPS_FULL, G_LINE_STOPS_SIMPLE } = await import('file://' + encodeURI(app + 'netlify/lib/g-stops.js'));
const { readTripUpdates } = await import('file://' + encodeURI(app + 'netlify/lib/gtfs-rt.js'));
import { arrivals } from './arrivals.mjs';
const IN3D = new Function(fs.readFileSync(here + '../city-3d/cars.js', 'utf8') + ';return RUN')();   // the 3D page plays the same minutes, so a vehicle is the same one on both
const P = JSON.parse(fs.readFileSync(S + 'patterns.json'));
const USUAL = JSON.parse(fs.readFileSync(S + 'usual.json')), routeOf = (id) => ({ G: 'G1', M: 'M1' }[id] || id);
const csv = (f) => fs.readFileSync(f, 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.split(','));
const norm = (n) => n.toLowerCase().replace(/^gray |richard /, '').replace(/station|transit center|\bt\.? ?c\.?(?![a-z])|amtrak| de$|[.,']/g, '').replace(/avenue/g, 'av').replace(/street/g, 'st').replace(/lane/g, 'ln')
    .replace(/mount /, 'mt ').replace(/junction/, 'jct').replace(/north broad st/, 'north broad').replace(/ & /, ' ').replace(/terminals/, 'terminal').replace(/ c d/, ' c-d').replace(/ e f/, ' e-f')
    .replace(/norristown elm st|norristown - elm st/, 'elm st').replace(/delaware valley college/, 'delaware valley university').replace(/neshaminy$/, 'neshaminy falls').replace(/prospect park.*/, 'prospect park').replace(/[- ]+/g, ' ').trim();
const railAt = Object.fromEntries(csv(S + 'gtfs/rail/stops.txt').map(c => [norm(c[1]), [+c[2], +c[3]]]));
const meters = (a, b) => Math.hypot((a[0] - b[0]) * 111000, (a[1] - b[1]) * 85100);

// ---- One list of stops for both ways, top to bottom ----
const clean = (n) => n.replace(/ - (FS|NS|MB|MBFS|MBNS|\d|[A-Z]{2,4}|B[123]( & B3)?).*$/, '').replace(/ (Boarding Area.*|dropoff)$/i, '').replace('Transit Center', 'TC').replace('NRG Station', 'NRG').replace(/^5th St\/Ind.*/, '5th St').replace('15th St/City Hall', '15th St').replace(/Drexel Station at 30th St/, '30th St').replace(/69th St TC.*/, '69th St').replace(/( - Rts? .*|-\d+-[A-Z].*| - onsite.*| - Chester Tran Ctr| - bus| -  FS)$/, '').replace(/ (Loop|at Vine St EB)$/, '').replace(/ +/g, ' ').trim();
const parts = (n) => n.split(' & ');
function mainStreets(names) { const c = {}; names.forEach(n => parts(n).length === 2 && parts(n).forEach(p => c[p] = (c[p] || 0) + 1)); return Object.keys(c).filter(p => c[p] >= 6); }
function merge(a, b, main) {   // stops: [id, name, minutes, at]
    const same = (x, y) => { const p = parts(x[1]), q = parts(y[1]); if ([...p].sort().join() === [...q].sort().join() && meters(x[3], y[3]) < 400) return true; return meters(x[3], y[3]) < 240 && p.some(s => !main.includes(s) && q.includes(s)); };
    const n = a.length, m = b.length, t = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = same(a[i], b[j]) ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n || j < m) {
        if (i < n && j < m && same(a[i], b[j])) out.push({ down: a[i++], up: b[j++] });
        else if (j >= m || (i < n && t[i + 1][j] >= t[i][j + 1])) out.push({ down: a[i++] });
        else out.push({ up: b[j++] });
    }
    return out;
}
const lines = [];
function road(id, route, info) {
    const dirs = Object.values(P[route].dirs).map(d => ({ head: d.head, stops: d.stops.map(([i, n, m, la, lo]) => [i, clean(n), m, [la, lo]]).filter(s => !/not a stop|Employee/.test(s[1]) && !info.skip?.test(s[1])) }));
    const rise = (d, k) => (d.stops.at(-1)[3][k] - d.stops[0][3][k]) * (k ? -85100 : 111000);  // north or west is up
    const ns = info.ns ?? Math.abs(rise(dirs[0], 0)) > Math.abs(rise(dirs[0], 1)); const k = ns ? 0 : 1;
    dirs.sort((a, b) => rise(b, k) - rise(a, k));
    const upDir = dirs[0], downDir = dirs[1] || { stops: [...dirs[0].stops].reverse() };
    const main = mainStreets([...upDir.stops, ...downDir.stops].map(s => s[1]));
    const rows = merge(downDir.stops, [...upDir.stops].reverse(), main);
    const say = (n) => { const p = parts(n); const rest = p.filter(x => !main.includes(x)); return p.length === 2 && rest.length === 1 ? rest[0] : n; };
    lines.push({ id, name: info.name, kind: info.kind, top: info.top || say(rows[0].up?.[1] || rows[0].down[1]), bottom: info.bottom || say(rows.at(-1).down?.[1] || rows.at(-1).up[1]), upName: ns ? 'Northbound' : 'Westbound', downName: ns ? 'Southbound' : 'Eastbound',
        rows: rows.map(r => { const s = r.down || r.up; const on = parts(s[1]).length === 2 ? parts(s[1]).find(x => main.includes(x)) : null; return { n: say(s[1]), on, ids: [r.up?.[0], r.down?.[0]], up: r.up ? 1 : 0, down: r.down ? 1 : 0, at: s[3] }; }) });
}
{
    const plain = { '63rd-Girard': '63rd St', 'Lancaster-Girard': 'Lancaster Av', '40th St/Parkside': '40th St', '34th St/Zoo': '34th St / Zoo', 'Broad-Girard': 'Broad St', 'Front-Girard': 'Front St', 'Richmond & Girard': 'Richmond St', 'Richmond-Westmoreland': 'Westmoreland' };
    const at = Object.fromEntries(csv(S + 'gtfs/bus/stops.txt').map(c => [c[0], [+c[3], +c[4]]]));
    lines.push({ id: 'G', kind: 'metro', name: 'Girard Avenue', top: '63rd St', bottom: 'Westmoreland', upName: 'Westbound', downName: 'Eastbound', rows: G_LINE_STOPS_SIMPLE.map(s => { const all = G_LINE_STOPS_FULL.filter(f => f.shortName === s.shortName); return { n: plain[s.name] || s.name, ids: all.map(a => a.stopId), up: 1, down: 1, at: at[all[0].stopId] }; }) });
}
road('T1', 'T1', { kind: 'metro', name: 'Lancaster Avenue', ns: false }); road('T2', 'T2', { kind: 'metro', name: 'Baltimore Avenue', ns: false }); road('T3', 'T3', { kind: 'metro', name: 'Chester Avenue', ns: false });
road('T4', 'T4', { kind: 'metro', name: 'Woodland Avenue', ns: false }); road('T5', 'T5', { kind: 'metro', name: 'Elmwood Avenue', ns: false });
road('D1', 'D1', { kind: 'metro', name: 'Media', bottom: 'Media', ns: true }); road('D2', 'D2', { kind: 'metro', name: 'Sharon Hill', bottom: 'Sharon Hill', ns: true }); road('M', 'M1', { kind: 'metro', name: 'Norristown', ns: true });
road('L', 'L1', { kind: 'metro', name: 'Market-Frankford', ns: false }); road('B1', 'B1', { kind: 'metro', name: 'Broad Street Local', ns: true });
road('B2', 'B2', { kind: 'metro', name: 'Broad Street Express', ns: true, skip: /NRG/ }); road('B3', 'B3', { kind: 'metro', name: 'Broad-Ridge Spur', ns: true });   // the express only reaches NRG for events
// PATCO, from its own schedule file, which the NJ Rides app already reads every day.
const PATCO = JSON.parse(fs.readFileSync(app + '../sjta/data/patco.json')), SAY = { 'City Hall': 'Camden City Hall', '8th and Market': '8th-Market', '9-10th and Locust': '9th-10th & Locust', '12-13th and Locust': '12th-13th & Locust', '15-16th and Locust': '15th-16th & Locust' };
lines.push({ id: 'PATCO', kind: 'metro', name: 'Speedline', top: '15th-16th & Locust', bottom: 'Lindenwold', upName: 'Westbound', downName: 'Eastbound', rows: [...PATCO.stations].reverse().map(s => ({ n: SAY[s.name] || s.name, ids: ['P' + s.id], up: 1, down: 1, at: [s.lat, s.lng] })) });
const CODE = { 'Airport': 'AIR', 'Chestnut Hill East': 'CHE', 'Chestnut Hill West': 'CHW', 'Cynwyd': 'CYN', 'Fox Chase': 'FOX', 'Lansdale/Doylestown': 'LAN', 'Manayunk/Norristown': 'NOR', 'Media/Wawa': 'MED', 'Paoli/Thorndale': 'PAO', 'Trenton': 'TRE', 'Warminster': 'WAR', 'West Trenton': 'WTR', 'Wilmington/Newark': 'WIL' };
for (const [name, list] of Object.entries(L.rail)) lines.push({ id: CODE[name], kind: 'rail', name, top: list[0], bottom: 'Center City', upName: 'Outbound', downName: 'To Center City', rows: list.map(n => ({ n, up: 1, down: 1, at: railAt[norm(n)] })) });
for (const l of lines) for (const r of l.rows) if (!r.at) console.log('no place for', l.id, r.n);

// ---- Where each one is ----
function place(rows, lat, lon, from = 0, to = rows.length - 1) {
    let best = null; const xy = ([a, o]) => [o * 85100, a * 111000], p = xy([lat, lon]);
    for (let i = Math.max(0, from); i < Math.min(rows.length - 1, to); i++) {
        const a = xy(rows[i].at), b = xy(rows[i + 1].at), dx = b[0] - a[0], dy = b[1] - a[1];
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
        if (!best || d < best.d) best = { d, pos: i + t };
    }
    return best;
}
const stamps = (dir, p) => fs.readdirSync(S + dir).filter(f => f.startsWith(p) && fs.statSync(S + dir + '/' + f).size > 1000).map(f => +f.match(/\d+/)[0]).sort();
const preds = stamps('pred', 'trip-');
const times = stamps('rec', 'bus-').filter(t => t >= IN3D.t0 - 20 && t <= IN3D.t0 + IN3D.len + 15);   // the minutes before are what the arrival times learn from
const ARR = arrivals(S + 'rec', S + 'pred', S + 'gtfs/bus/stops.txt', readTripUpdates);
const first = JSON.parse(fs.readFileSync(`${S}rec/bus-${times[0]}.json`));
const METRO = { G1: 'G', T1: 'T1', T2: 'T2', T3: 'T3', T4: 'T4', T5: 'T5', D1: 'D1', D2: 'D2', M1: 'M' };
for (const o of first.routes) for (const [r, list] of Object.entries(o)) if (!METRO[r] && ['3', '11'].includes(P[r]?.type) && !/BUS|OWL/.test(r) && list.length) road(r, r, { kind: 'bus', name: P[r].name });
const NUM = (id) => (/^\d+$/.test(id) ? +id : 1e4);
const order = { metro: 0, rail: 1, bus: 2 };
lines.sort((a, b) => order[a.kind] - order[b.kind] || (a.kind === 'bus' ? NUM(a.id) - NUM(b.id) || a.id.localeCompare(b.id) : 0));
const byId = Object.fromEntries(lines.map(l => [l.id, l])), byName = Object.fromEntries(lines.map(l => [l.name, l]));
const SEATS = { EMPTY: 0, MANY_SEATS_AVAILABLE: 1, FEW_SEATS_AVAILABLE: 2, STANDING_ROOM_ONLY: 3, CRUSHED_STANDING_ROOM_ONLY: 4, FULL: 4 };
const seen = {}, frames = [];
for (const t of times) {
    let buses, trains;
    try { buses = JSON.parse(fs.readFileSync(`${S}rec/bus-${t}.json`)); trains = JSON.parse(fs.readFileSync(`${S}rec/rail-${t}.json`)); } catch { continue; }
    const f = frames.push(t) - 1;
    for (const o of buses.routes) for (const [route, list] of Object.entries(o)) {
        const line = byId[METRO[route] || route]; if (!line || line.kind === 'rail') continue;
        for (const v of list) {
            if (!v.label || v.label === 'None') continue;
            const up = /north|west/i.test(v.Direction), next = line.rows.findIndex(r => r.ids?.includes(String(v.next_stop_id)));
            const spot = next >= 0 ? place(line.rows, +v.lat, +v.lng, next - 3, next + 3) : place(line.rows, +v.lat, +v.lng);
            if (!spot || spot.d > 500) continue;
            const c = seen[`${line.id}|${v.label}|${up ? 1 : 0}`] ||= { line: line.id, no: v.label, up, art: line.kind === 'bus' ? (/^8\d\d$/.test(v.label) ? 'pole' : 'bus') : line.id !== 'G' ? 'car' : /^23\d\d$/.test(v.label) ? 'pcc' : 'bus', at: {}, behind: {} };
            c.at[f] = spot.pos; c.late = v.late; c.behind[f] = Math.abs(+v.Offset_sec) < 5400 ? +v.Offset_sec : null; (c.fix ||= {})[f] = v.timestamp; c.trip = v.trip; if (SEATS[v.estimated_seat_availability] != null) c.seats = SEATS[v.estimated_seat_availability];
        }
    }
    for (const v of trains) {
        let line = byName[v.line]; const a = norm(v.currentstop || ''), b = norm(v.nextstop || ''), on = (l) => [l.rows.findIndex(r => norm(r.n) === a), l.rows.findIndex(r => norm(r.n) === b)];
        if (!line || Math.min(...on(line)) < 0) line = [line, ...lines.filter(l => l.kind === 'rail')].filter(Boolean).find(l => Math.min(...on(l)) >= 0) || line;
        const [i, j] = line ? on(line) : [-1, -1]; if (i < 0 && j < 0) continue;
        const dest = line.rows.findIndex(r => norm(r.n) === norm(v.dest)), up = i >= 0 && j >= 0 && i !== j ? j < i : dest >= 0 && dest < line.rows.length / 2;
        const spot = place(line.rows, +v.lat, +v.lon, Math.min(...[i, j].filter(x => x >= 0)) - 1, Math.max(i, j) + 1);
        const c = seen[`${line.id}|${v.trainno}|${up ? 1 : 0}`] ||= { line: line.id, no: v.trainno, up, art: 'car', at: {} };
        c.at[f] = spot.pos; c.late = +v.late;
    }
}
// How long each one has really stood still: the same spot (within 25 m) on fresh GPS. Old GPS means no signal, not stopped.
const fixes = {};
for (const t of stamps('rec', 'bus-')) { let d; try { d = JSON.parse(fs.readFileSync(`${S}rec/bus-${t}.json`)); } catch { continue; } for (const o of d.routes) for (const l of Object.values(o)) for (const v of l) if (v.label && v.label !== 'None') (fixes[v.label] ||= new Map()).set(v.timestamp, [v.timestamp, +v.lat, +v.lng]); }
for (const k in fixes) fixes[k] = [...fixes[k].values()].sort((a, b) => a[0] - b[0]);
const stood = (no, t) => { const h = (fixes[no] || []).filter(x => x[0] <= t); const z = h.at(-1); if (!z || t - z[0] > 120) return 0; let k = h.length - 1; while (k > 0 && meters([h[k - 1][1], h[k - 1][2]], [z[1], z[2]]) < 25) k--; return t - h[k][0]; };
// A parked trolley's GPS still wobbles in the last digit. The exact same spot again and again is a frozen GPS, so its age counts from the first time.
const fresh = (no, t) => { const h = (fixes[no] || []).filter(x => x[0] <= t); let k = h.length - 1; if (k < 0) return 0; while (k > 0 && h[k - 1][1] === h[k][1] && h[k - 1][2] === h[k][2]) k--; return h[k][0]; };
// In the trolley tunnel there is no GPS. From the portal on, a trolley is placed by SEPTA's own arrival times.
const looks = preds.filter(t => t > times[0] - 120).map(t => ({ t, by: Object.fromEntries(ARR.looks.get(t).filter(u => /^T\d/.test(u.route)).map(u => [u.id, u])) }));
for (const c of Object.values(seen)) {
    if (!/^T\d/.test(c.line) || c.up) continue; const l = byId[c.line], door = l.rows.findIndex(r => /^(40th St Portal|36th St Portal|36th St)$/.test(r.n)); if (door < 0) continue; c.est = {};
    let times = null;
    frames.forEach((t, f) => {
        const old = c.fix?.[f] == null || t - fresh(c.no, t) > 75, was = Object.entries(c.at).filter(([k]) => +k <= f).at(-1); if (!old || !was || was[1] < door - 1.5) return;
        const u = looks.filter(x => x.t <= t).at(-1)?.by[c.trip]; if (u) times = u.stops.map(([id, at]) => [l.rows.findIndex(r => r.ids.includes(id)), at]).filter(x => x[0] >= 0);
        if (!times?.length || times.at(-1)[1] < t) { delete c.at[f]; return; }
        const n = times.findIndex(x => x[1] > t), b = times[n], a = times[n - 1] || [Math.max(door, b[0] - 1), b[1] - 75]; c.at[f] = Math.max(door, a[0] + (b[0] - a[0]) * Math.max(0, Math.min(1, (t - a[1]) / (b[1] - a[1] || 1)))); c.est[f] = 1;
    });
}
const cars = Object.values(seen).map(c => {   // a jitter in the GPS never sends a car backwards
    let last = null; const p = frames.map((_, f) => { const x = c.at[f]; if (x == null) return null; last = last == null ? x : c.up ? Math.min(last, x) : Math.max(last, x); return +last.toFixed(2); });
    return { l: c.line, no: String(c.no), up: c.up ? 1 : 0, art: c.art, late: Math.abs(c.late) > 120 ? 0 : c.late, seats: c.seats ?? null, p, ...(c.behind ? { b: frames.map((_, f) => c.behind[f] ?? null), h: frames.map((t, f) => (c.est?.[f] ? 0 : Math.round(stood(c.no, t) / 10))) } : {}), ...(c.est && Object.keys(c.est).length ? { e: frames.map((_, f) => c.est[f] || 0) } : {}) };
}).filter(c => c.p.filter(x => x != null).length > 1);

// ---- When each one gets to each stop. A new look every minute. ----
const pack = (l, d) => l.map(([r, v], i) => (i ? (r - l[i - 1][0] === d ? '' : `${r - l[i - 1][0]}:`) + (v - l[i - 1][1]) : `${r}:${v}`)).join(' ');   // the first stop and time, then only the steps
const t0 = frames[0], snaps = []; let ours = 0, theirs = 0;
for (let want = 0; want < frames.at(-1) - t0; want += 60) {
    const t = preds.reduce((a, b) => Math.abs(b - t0 - want) < Math.abs(a - t0 - want) ? b : a); if (snaps.some(s => s.t === t - t0)) continue;
    const trips = [];
    for (const u of ARR.looks.get(t)) {
        const line = byId[METRO[u.route] || u.route]; if (!line || line.kind === 'rail' || u.canceled || !u.car || u.car === 'None') continue;
        const stops = (u.canceled ? u.stops : ARR.better(t, u.id, u.stops)).filter(s => s[1] - t < 4500); for (const s of stops) s[2] ? ours++ : theirs++; if (!stops.length || stops[0][1] - t > 2700) continue;
        const rows = stops.map(([id, at]) => [line.rows.findIndex(r => r.ids.includes(id)), at]).filter(x => x[0] >= 0); if (!rows.length) continue;
        const car = cars.find(c => c.l === line.id && c.no === u.car);
        const up = rows.length > 1 ? rows.at(-1)[0] < rows[0][0] : car?.up; if (up == null) continue;
        trips.push([line.id, up ? 1 : 0, u.car, pack(rows.map(([r, at]) => [r, Math.round((at - t0) / 10)]), up ? -1 : 1)]);
    }
    snaps.push({ t: t - t0, trips });
}
// Minutes between Regional Rail stations, from SEPTA's timetable. Its feed gives no times for trains.
const rs = {}; { const names = Object.fromEntries(csv(S + 'gtfs/rail/stops.txt').map(c => [c[0], norm(c[1])])); const rows = csv(S + 'gtfs/rail/stop_times.txt'); const h = fs.readFileSync(S + 'gtfs/rail/stop_times.txt', 'utf8').split('\n')[0].trim().split(','); const T = h.indexOf('trip_id'), A = h.indexOf('arrival_time'), I = h.indexOf('stop_id'); const mm = (x) => { const [a, b] = x.split(':'); return a * 60 + +b; };
    for (let i = 1; i < rows.length; i++) if (rows[i][T] === rows[i - 1][T]) { const k = [names[rows[i - 1][I]], names[rows[i][I]]].sort().join('|'); (rs[k] ||= []).push(Math.abs(mm(rows[i][A]) - mm(rows[i - 1][A]))); } }
for (const l of lines.filter(l => l.kind === 'rail')) { let at = 0; l.rows.forEach((r, i) => { if (i) { const g = rs[[norm(l.rows[i - 1].n), norm(r.n)].sort().join('|')]; at += g ? g.sort((a, b) => a - b)[g.length >> 1] : Math.max(2, meters(l.rows[i - 1].at, r.at) / 900); } r.min = Math.round(at); }); }

// ---- Where a trolley can turn around or wait off the main track ----
// Turnarounds: where trips start or end in SEPTA's timetable, plus crossovers for the D and M cars, which run from either end.
// Sidings: OpenStreetMap's track map. The Frankford-Delaware loop is left out of the G: 0 of 925 trolley passes used it.
const TURNS = JSON.parse(fs.readFileSync(S + 'turns.json'));
for (const l of lines.filter(l => l.kind === 'metro' && TURNS.turn[l.id])) {
    l.rows.forEach((r, i) => { r.turn = (r.ids || []).some(id => TURNS.turn[l.id][id] >= .005) || (l.id === 'G' && (i === 0 || i === l.rows.length - 1)) ? 1 : 0; });
    for (const f of TURNS.feat) { const p = place(l.rows, ...f.at); if (!p || p.d > 45) continue; const row = l.rows[Math.round(p.pos)]; if (f.kind === 'siding') row.turn = row.turn || 2; else if (f.kind === 'crossover' && /^[DM]/.test(l.id)) row.turn = row.turn || 1; }
    l.rows.forEach((r, i) => { if (r.turn === 1 && i > 0 && i < l.rows.length - 1 && l.id !== 'G' && TURNS.yard.some(y => meters(y, r.at) < 260)) r.turn = 3; });   // a depot
    l.one = l.rows.map((r, i) => { const n = l.rows[i + 1]; return n && (TURNS.single[l.id] || []).some(([a, b]) => { const x = l.rows.findIndex(q => q.ids.includes(a)), y = l.rows.findIndex(q => q.ids.includes(b)); return x >= 0 && y >= 0 && i >= Math.min(x, y) && i < Math.max(x, y); }) ? 1 : 0; });
    console.log(l.id, 'depots', l.rows.filter(r => r.turn === 3).map(r => r.n).join(', '), '| one track', l.rows.filter((_, i) => l.one[i]).map(r => r.n).join(', '), '| turnarounds', l.rows.filter(r => r.turn === 1).map(r => r.n).join(', '), '| sidings', l.rows.filter(r => r.turn === 2).map(r => r.n).join(', '));
}

// ---- Slow right now: a stretch where a real one crawled (under 4 mph for at least two minutes, away from the ends) ----
const slow = {};
for (const c of cars) { const line = byId[c.l]; if (line.kind === 'rail') continue; const n = line.rows.length; let a = 0;
    for (let f = 1; f < frames.length; f++) { if (c.p[a] == null) { a = f; continue; } if (c.p[f] == null || frames[f] - frames[a] < 120) continue;
        const from = c.p[a], to = c.p[f], i = Math.floor(Math.min(from, to)), lo = Math.min(from, to), hi = Math.max(from, to); let dist = 0;
        for (let k = Math.floor(lo); k < Math.ceil(hi) && k < n - 1; k++) dist += meters(line.rows[k].at, line.rows[k + 1].at) * (Math.min(hi, k + 1) - Math.max(lo, k));
        const mph = dist / (frames[f] - frames[a]) * 2.237;
        if (mph < 4 && lo > 2 && hi < n - 3) (slow[c.l] ||= {})[`${c.up}:${Math.round((lo + hi) / 2)}`] = +mph.toFixed(1); a = f; } }

const G1 = Object.values(P.G1.dirs).map(d => ({ west: d.stops.at(-1)[4] < d.stops[0][4], ids: new Set(d.stops.map(s => s[0])) })), gWay = (ids, up) => ids.filter(i => G1.find(d => d.west === !!up).ids.has(i));
console.log('in the tunnel, placed by time:', cars.filter(c => c.e).map(c => `${c.l} #${c.no} ${c.e.filter(Boolean).length}`).join(', '));
// ---- Bus routes on the drawn map. The map is not to scale, so real places are bent to fit it: a smooth stretch pinned at every train and trolley stop. ----
const MAP = new Function(fs.readFileSync(here + 'map.js', 'utf8') + ';return MAP')();
{
    const pins = new Map(); for (const l of lines.filter(l => MAP.XY[l.id])) l.rows.forEach((r, i) => { const s = MAP.spot(l.id, i), k = Math.round(r.at[0] * 400) + ',' + Math.round(r.at[1] * 400); if (!pins.has(k)) pins.set(k, { who: l.id + ' ' + r.n, x: (r.at[1] + 75.16) * 85.1, y: (r.at[0] - 39.95) * -111, to: [s.x, s.y] }); });
    const p = [...pins.values()], n = p.length, U = (d2) => (d2 < 1e-9 ? 0 : d2 * Math.log(d2)), SOFT = 6;
    const A = Array.from({ length: n + 3 }, () => new Float64Array(n + 5));
    for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] = U((p[i].x - p[j].x) ** 2 + (p[i].y - p[j].y) ** 2) + (i === j ? SOFT : 0); [1, p[i].x, p[i].y].forEach((v, k) => { A[i][n + k] = v; A[n + k][i] = v; }); A[i][n + 3] = p[i].to[0]; A[i][n + 4] = p[i].to[1]; }
    const m = n + 3; for (let c = 0; c < m; c++) { let b = c; for (let i = c + 1; i < m; i++) if (Math.abs(A[i][c]) > Math.abs(A[b][c])) b = i; [A[c], A[b]] = [A[b], A[c]]; for (let i = 0; i < m; i++) if (i !== c && A[i][c]) { const f = A[i][c] / A[c][c]; for (let k = c; k < m + 2; k++) A[i][k] -= f * A[c][k]; } }
    const W = Array.from({ length: m }, (_, i) => [A[i][m] / A[i][i], A[i][m + 1] / A[i][i]]);
    const bend = ([la, lo]) => { const x = (lo + 75.16) * 85.1, y = (la - 39.95) * -111; return [0, 1].map(k => { let v = W[n][k] + W[n + 1][k] * x + W[n + 2][k] * y; for (let i = 0; i < n; i++) v += W[i][k] * U((x - p[i].x) ** 2 + (y - p[i].y) ** 2); return +v.toFixed(1); }); };
    const miss = p.map(q => Math.hypot(...bend([39.95 - q.y / 111, q.x / 85.1 - 75.16]).map((v, k) => v - q.to[k]))).sort((a, b) => a - b); console.log('pins', n, 'typical miss on the map', miss[n >> 1].toFixed(1), 'worst', miss.at(-1).toFixed(1));
    console.log('worst pins', p.map(q => [q.who, Math.hypot(...bend([39.95 - q.y / 111, q.x / 85.1 - 75.16]).map((v, k) => v - q.to[k]))]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0] + ' ' + x[1].toFixed(0)).join(', '));
    for (const l of lines.filter(l => l.kind === 'bus')) l.xy = l.rows.map(r => bend(r.at).map((v, k) => { const top = k ? MAP.H : MAP.W, near = (d) => 12 - 7 * (1 - Math.exp((d - 12) / 60)); return +(v < 12 ? near(v) : v > top - 12 ? top - near(top - v) : v).toFixed(1); }));   // a route past the edge is squeezed against it, never cut off
    // A bus stop is on land. If the drawing puts one in a river, or over it, it goes to the bank it really stands on.
    const REAL = JSON.parse(fs.readFileSync(here + 'make-levels/rivers.json')), near = (lines, x, y) => { let best = [1e9]; for (const g of lines) for (let i = 0; i < g.length - 1; i++) { const [a, b] = [g[i], g[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y); if (d < best[0]) best = [d, Math.sign(dx * (y - a[1]) - dy * (x - a[0])) || 1, a[0] + dx * t, a[1] + dy * t, dx, dy, (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * t]; } return best; };
    const flat = Object.fromEntries(Object.entries(REAL).map(([k, v]) => [k, v.map(g => g.map(([la, lo]) => [lo * 85.1, -la * 111]))])), drawn = { Schuylkill: [MAP.WATER[0]], Delaware: [MAP.WATER[1], MAP.WATER[2]] }; let moved = 0;
    for (const l of lines.filter(l => l.kind === 'bus')) l.xy = l.xy.map(([x, y], i) => { const [la, lo] = l.rows[i].at; for (const k in drawn) { const r = near(flat[k], lo * 85.1, -la * 111), q = near(drawn[k], x, y), bank = q[6] / 2 + 3; if (r[0] > 6 || q[0] > 60 || (q[1] === r[1] && q[0] >= bank)) continue; const n = Math.hypot(q[4], q[5]) || 1; x = +(q[2] - q[5] / n * bank * r[1]).toFixed(1); y = +(q[3] + q[4] / n * bank * r[1]).toFixed(1); moved++; } return [x, y]; }); console.log('bus stops moved to their own bank', moved);
}
// ---- The L, the B and PATCO share no positions, so they run from the weekday timetable: [up, which train, 'row:seconds ...'] ----
const sched = {};
{
    const at = Object.fromEntries(csv(S + 'gtfs/bus/stops.txt').map(c => [c[0], [+c[3], +c[4]]])), secs = (x) => { const [h, m, s] = x.split(':'); return h * 3600 + m * 60 + +s; };
    const midnight = new Date(t0 * 1000); midnight.setHours(0, 0, 0, 0); const start = t0 - midnight / 1000;
    const RUN = { L1: ['L', 'Train'], B1: ['B1', 'Train'], B2: ['B2', 'Train'], B3: ['B3', 'Train'] }, trips = {};
    for (const c of csv(S + 'gtfs/bus/trips.txt')) if (RUN[c[0]] && c[1] === '16') trips[c[2]] = { run: RUN[c[0]], stops: [] };
    for (const l of fs.readFileSync(S + 'gtfs/bus/stop_times.txt', 'utf8').split('\n').slice(1)) { const c = l.split(','); trips[c[0]]?.stops.push([+c[4], secs(c[1]) - start, c[3]]); }
    for (const { run: [id, name], stops } of Object.values(trips)) {
        const line = byId[id]; stops.sort((a, b) => a[0] - b[0]); if (stops.at(-1)[1] < 0 || stops[0][1] > 4500) continue;
        const rows = stops.map(([, t, s]) => { const near = line.rows.map((r, i) => [meters(r.at, at[s]), i]).sort((a, b) => a[0] - b[0])[0]; return near[0] < 260 ? [near[1], t] : null; }).filter(Boolean); if (rows.length < 3) continue;
        (sched[id] ||= []).push([rows.at(-1)[0] < rows[0][0] ? 1 : 0, name, rows.map(r => r.join(':')).join(' ')]);
    }
    const day = Math.round((Date.UTC(midnight.getFullYear(), midnight.getMonth(), midnight.getDate()) - Date.parse(PATCO.cal.from)) / 864e5), patco = byId.PATCO.rows;   // the trains that run on this exact date
    for (const p of PATCO.patterns) for (const [min, shape, set] of p.t) {
        if (PATCO.cal.sets[set][day] !== '1') continue; const rows = p.s.map((s, i) => [patco.findIndex(r => r.ids[0] === 'P' + s), (min + p.p[shape][i]) * 60 - start]); if (rows.at(-1)[1] < 0 || rows[0][1] > 4500) continue;
        (sched.PATCO ||= []).push([rows.at(-1)[0] < rows[0][0] ? 1 : 0, 'Train', rows.map(r => r.join(':')).join(' ')]);
    }
    for (const id in sched) console.log('timetable', id, sched[id].length, 'trips', sched[id].filter(t => { const x = t[2].split(' ').map(y => +y.split(':')[1]); return x[0] <= 0 && x.at(-1) >= 0; }).length, 'running at the start');
}
const three = {}; for (const c of IN3D.cars) (three[`${c.l} ${c.no}`] ||= []).push([c.d, c.k[0][0] + IN3D.t0 - t0, c.k.at(-1)[0] + IN3D.t0 - t0]);
console.log('stop times made better', ours, 'left as SEPTA gave them', theirs);
const data = { sched, three, t3: IN3D.t0, t0, frames: frames.map(t => t - t0), lines: lines.map(({ rows, ...l }) => ({ ...l, rows: rows.map(r => { const u = USUAL[routeOf(l.id)] || {}, find = (ids) => { const i = (ids || []).find(i => i && u[i] != null); return i ? Math.round(u[i]) : null; }, west = l.id === 'G' ? gWay(r.ids, 1) : [r.ids?.[0]], east = l.id === 'G' ? gWay(r.ids, 0) : [r.ids?.[1]]; return [r.n, r.up, r.down, r.on || 0, r.min || 0, find(west), find(east), r.turn || 0]; }) })), cars, snaps, slow };
fs.writeFileSync(S + 'places.json', JSON.stringify(lines.map(l => ({ id: l.id, kind: l.kind, name: l.name, rows: l.rows.map(r => [r.n, ...r.at]) }))));
fs.writeFileSync(here + 'data.js', 'const DATA = ' + JSON.stringify(data) + ';\n');
console.log('from', new Date(t0 * 1000).toLocaleTimeString(), 'to', new Date(frames.at(-1) * 1000).toLocaleTimeString(), 'frames', frames.length, 'lines', lines.length, 'cars', cars.length, 'KB', JSON.stringify(data).length >> 10, 'looks', snaps.map(s => [s.t, s.trips.length]).join(' '));
for (const l of lines.slice(0, 40)) console.log(l.id.padEnd(4), String(l.rows.length).padStart(3), l.top, '>', l.bottom, '|', cars.filter(c => c.l === l.id).length, 'cars', snaps[0].trips.filter(t => t[0] === l.id).length, 'trips', Object.keys(slow[l.id] || {}).length, 'slow');
