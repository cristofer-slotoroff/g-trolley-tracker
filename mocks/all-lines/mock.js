// The All Lines mock (2026-12-31). Real SEPTA positions, recorded this morning and played back faster.
{
const $ = (id) => document.getElementById(id), esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SPEED = 4, FRAMES = DATA.frames, END = FRAMES.at(-1) - 5;
const LINES = Object.fromEntries(DATA.lines.map(l => [l.id, l])); LINES.AIR.top = 'the Airport';
const DARK = '#14211a';
// On the map: SEPTA's color for the line. On the line's own page: gold up, this color down.
const COLOR = (l) => l.id === 'G' ? ['#f5ce02', DARK, '#1f5136'] : l.kind === 'rail' ? ['#3d4a52'] : l.kind === 'bus' ? ['#0f5e73'] : { T: ['#0a7a3c'], D: ['#b31f55'], M: ['#6b2a80'], L: ['#0b5ca8'], B: ['#b9460f'], P: ['#c3002f'] }[l.id[0]];
const paint = (l) => `--line:${COLOR(l)[0]};--on:${COLOR(l)[1] || '#fff'};--lane:${COLOR(l)[2] || COLOR(l)[0]}`;
const badge = (l) => ({ BLVDDIR: 'BLVD', LUCYGO: 'LUCY', LUCYGR: 'LUCY' }[l.id] || l.id);
const nameOf = (l) => (l.kind === 'bus' ? `${l.top} to ${l.bottom}` : l.name);
const NOGPS = ['L', 'B1', 'B2', 'B3', 'PATCO'], BROAD = ['B1', 'B2', 'B3'];   // they share no positions, so they run from the timetable and always say so
const isBus = (art) => art === 'bus' || art === 'pole';
const kindOf = (l, art) => (art === 'pcc' || isBus(art) ? art : l.kind === 'rail' ? 'train' : l.kind === 'metro' && /^[MLBDP]/.test(l.id) ? 'car' + l.id[0] : 'car');
const UNDER = { L: /^(40th|34th|30th|15th|13th|11th|8th|5th|2nd)/, PATCO: /Locust|8th|Franklin|City Hall|Broadway/ }; for (const b of BROAD) UNDER[b] = /^(?!Fern Rock)/;
const below = (l, name) => (UNDER[l.id] || TUNNEL).test(name);
const TUNNEL = /^(13th St|15th St|19th St|22nd St|30th St|33rd St|36th-Sansom|37th-Spruce|36th St Portal|Suburban|Jefferson)$/;

// ---------- The clock, and where each one is on it ----------
let tau = 0;
const clockAt = (s) => new Date((DATA.t0 + s) * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
// Each vehicle's own GPS, at the second it was sent. Between two reports it glides from one to the other. (the street page moves them the same way)
for (const car of DATA.cars) { const g = GPS[`${car.l}|${car.no}|${car.up}`]; if (!g) continue; car.g = g; car.v = g.map((q, i) => { if (!i || i === g.length - 1 || g[i - 1][1] == null || q[1] == null || g[i + 1][1] == null) return 0; const a = (q[1] - g[i - 1][1]) / (q[0] - g[i - 1][0]), b = (g[i + 1][1] - q[1]) / (g[i + 1][0] - q[0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }); }
const stepOf = (g, t) => { let i = 0; while (i < g.length - 2 && g[i + 1][0] <= t) i++; return i; };
function posOf(car, t = tau) {
    if (car.g) {
        const g = car.g, end = g.at(-1); if (t < g[0][0]) return null; if (t >= end[0]) return t - end[0] < 45 ? end[1] : null;
        const i = stepOf(g, t), a = g[i], b = g[i + 1]; if (a[1] == null || b[1] == null) return null; const h = b[0] - a[0], q = (t - a[0]) / h, k = q * q;
        return (2 * k * q - 3 * k + 1) * a[1] + (k * q - 2 * k + q) * h * car.v[i] + (3 * k - 2 * k * q) * b[1] + (k * q - k) * h * car.v[i + 1];
    }
    let f = 0; while (f < FRAMES.length - 1 && FRAMES[f + 1] <= t) f++;
    const a = car.p[f], b = car.p[f + 1];
    if (a == null) return null; if (b == null) return a;
    return a + (b - a) * (t - FRAMES[f]) / (FRAMES[f + 1] - FRAMES[f]);
}
// Off its usual street (a detour, a depot, a train on another line's track): drawn where its GPS really was.
function strayOf(car) {
    const g = car.g; if (!g || g.length < 2) return null; const i = tau >= g.at(-1)[0] ? g.length - 2 : stepOf(g, tau), a = g[i], b = g[i + 1]; if (a.length < 4 && b.length < 4) return null;
    const c = C[car.l], put = (q) => { if (q.length > 3) return [q[3], q[4]]; const o = REAL.along(c, c.dist(q[1])); return [o.x, o.y]; }, A = put(a), B = put(b), k = Math.max(0, Math.min(1, (tau - a[0]) / (b[0] - a[0])));
    let dx = 0, dy = 0; for (let n = i; n >= 0 && Math.hypot(dx, dy) < 12; n--) if (g[n][1] != null && g[n + 1][1] != null) { const p = put(g[n]), q = put(g[n + 1]); dx = q[0] - p[0]; dy = q[1] - p[1]; }
    const l = Math.hypot(dx, dy); if (l < 1) { const o = REAL.along(c, c.dist(a[1])); dx = o.dx * (car.up ? -1 : 1); dy = o.dy * (car.up ? -1 : 1); } else { dx /= l; dy /= l; }
    return { x: A[0] + (B[0] - A[0]) * k, y: A[1] + (B[1] - A[1]) * k, dx, dy, h: 0, z: 0 };
}
let now = [];                                   // everything out at this moment: { car, pos }
const RUNS = Object.entries(DATA.sched).flatMap(([id, trips]) => trips.map(([up, name, times]) => ({ l: id, no: name, up, art: 'car', late: 0, seats: null, sched: 1, p: [], times: times.split(' ').map(x => x.split(':').map(Number)) })));
const runPos = ({ times: s }) => { if (tau < s[0][1] || tau > s.at(-1)[1]) return null; const i = Math.max(1, s.findIndex(x => x[1] >= tau)), [a, b] = [s[i - 1], s[i]]; return a[0] + (b[0] - a[0]) * (tau - a[1]) / (b[1] - a[1] || 1); };
let pretend = null;                             // the button that shows what a stopped one looks like
const onTrack = (v) => LINES[v.car.l].kind === 'metro' && !isBus(v.car.art) && !v.car.sched;   // it cannot go around
function refresh() {
    now = []; for (const car of DATA.cars) { const pos = posOf(car); if (pos != null) { const v = { car, pos }, s = strayOf(car); if (s) v.stray = s; now.push(v); } } for (const car of RUNS) { const pos = runPos(car); if (pos != null) now.push({ car, pos }); }
    if (!pretend) return;
    let v = now.find(x => x.car === pretend.car); if (!v) now.push(v = { car: pretend.car, pos: pretend.pos }); v.pos = pretend.pos; v.held = true;
    if (!onTrack(v)) return;   // a bus gets passed. A trolley holds everyone behind it.
    const back = v.car.up ? 1 : -1; now.filter(x => x !== v && x.car.l === v.car.l && x.car.up === v.car.up && onTrack(x) && x.car.p[pretend.f] != null && (x.car.p[pretend.f] - pretend.pos) * back > 0).sort((a, b) => (a.car.p[pretend.f] - b.car.p[pretend.f]) * back).forEach((x, i) => { const line = pretend.pos + back * .5 * (i + 1); if ((x.pos - line) * back < 0) x.pos = line; });
}
const frameNow = () => { let f = 0; while (f < FRAMES.length - 1 && FRAMES[f + 1] <= tau) f++; return f; };
const behind = (car, at = tau) => { if (!car.b) return car.late * 60; let f = 0; while (f < FRAMES.length - 1 && FRAMES[f + 1] <= at) f++; for (let k = f; k >= 0; k--) if (car.b[k] != null) return car.b[k]; return car.late * 60; };
const stoodFor = (v) => { if (v.held) return pretend.secs + (tau - pretend.t); const f = frameNow(), h = v.car.h?.[f]; return h ? h * 10 + (tau - FRAMES[f]) : 0; };
// Why it is standing still. A trolley at a loop, a siding or a depot is out of the way. On the main track it holds everyone behind it.
function why(v) {
    if (v.car.sched) return null;
    const l = LINES[v.car.l], n = l.rows.length - 1, r = Math.round(v.pos), up = v.car.up, m = Math.floor(stoodFor(v) / 60);
    if (!v.held && v.car.e?.[frameNow()]) return { say: 'In the Tunnel' };
    if (!v.held && (up ? v.pos > n - .6 : v.pos < .6)) return { say: 'Waiting' };
    if (m < 3 || (up ? v.pos < .6 : v.pos > n - .6)) return null;
    if (isBus(v.car.art) || l.kind !== 'metro') return { say: `Stopped ${m} Min`, bad: true, waits: true };
    if (!v.held) {
        const spot = l.rows[r][7]; if (spot === 3) return { say: 'At the Depot', waits: true }; if (spot === 2) return { say: 'On a Siding', waits: true }; if (spot === 1 && /^T/.test(l.id)) return { say: 'At the Loop', waits: true };
        if (l.one?.some(Boolean)) { const next = up ? r - 1 : r, last = up ? r : r - 1; if (l.one[next] && !l.one[last] && now.some(o => o.car.l === l.id && o.car.up !== up && l.one[Math.min(n, Math.floor(o.pos))] && (up ? o.pos < v.pos : o.pos > v.pos))) return { say: 'Letting One Pass', waits: true }; }
    }
    return { say: `Stopped ${m} Min`, bad: true, waits: true, blocks: true };
}
// The stopped trolleys on this track, the other lines that share it included: every T line in the tunnel, D1 and D2 to Drexel Hill.
const SHARED = { T: ['T1', 'T2', 'T3', 'T4', 'T5'], D: ['D1', 'D2'] };
function blocked(l, up) {
    if (l.kind !== 'metro') return [];
    return now.filter(v => onTrack(v) && !!v.car.up === !!up && (v.car.l === l.id || (SHARED[l.id[0]] || []).includes(v.car.l))).flatMap(v => {
        const w = why(v); if (!w?.blocks) return []; if (v.car.l === l.id) return [{ v, pos: v.pos }];
        const other = LINES[v.car.l], r = Math.round(v.pos), name = other.rows[r][0], here = l.rows.findIndex(x => x[0] === name); if (here < 0 || !(TUNNEL.test(name) || (l.id[0] === 'D' && here <= l.rows.findIndex(x => /Drexel Hill J/.test(x[0]))))) return [];
        return [{ v, pos: here + v.pos - r }];
    });
}
const outOn = (id) => now.filter(v => v.car.l === id);

// ---------- Drawings ----------
const SEATS = ['Empty', 'Many Seats', 'Few Seats', 'Standing', 'Full'];
const seats = (n) => { const on = n == null ? 0 : [0, 1, 3, 4, 4][n]; return `<svg viewBox="0 0 74 22" aria-hidden="true">${[0, 1, 2, 3].map(i => `<g transform="translate(${i * 19 + 1} 0)" fill="${i < on ? '#8a1f2b' : '#fff'}" stroke="${DARK}" stroke-width="1.4" ${n == null ? 'stroke-dasharray="2 2" opacity=".6"' : ''}><circle cx="8" cy="5.5" r="4.2"/><path d="M1 21c0-6 2.500-9.500 7-9.500s7 3.500 7 9.500z"/></g>`).join('')}</svg>${n == null ? 'No Count' : SEATS[n]}`; };

// ---------- The map: the real one, in 3D ----------
let buses = '';                                                                   // '' no buses, 'all', or one route
const V = REAL.V, C = REAL.COURSE, RAIL = DATA.lines.filter(l => l.kind === 'rail').map(l => l.id), METRO = DATA.lines.filter(l => l.kind === 'metro').map(l => l.id), IDS = [...RAIL, ...METRO], isBusLine = (id) => LINES[id].kind === 'bus';
for (const l of DATA.lines) REAL.course(l.id, l, LEVELS[l.id]);
const LANE = { B1: 0, B2: -.98, B3: .98 }, half = (id) => (LANE[id] != null ? .4 : LINES[id].kind === 'rail' ? .36 : 1), LAST = { h: 0 };
const levelOf = (id, pos) => (C[id].level ? C[id].level(C[id].dist(pos)) : 0), placeOf = (id, pos) => { const q = REAL.along(C[id], C[id].dist(pos)); return { ...q, z: REAL.zOf(q.h) }; }, spotOf = (v) => v.stray || placeOf(v.car.l, v.pos);
const carKey = (v) => `${v.car.l}|${v.car.no}|${v.car.up}|${v.car.sched ? v.car.times[0][1] : ''}`;
// Road crossings: where a train or a D trolley meets the street.
const ROADX = (() => { const out = []; for (const id of [...RAIL, 'D1', 'D2']) for (const [pos, name] of LEVELS[id].x) { const q = placeOf(id, pos); if (!out.some(o => o.name === name && Math.hypot(o.x - q.x, o.y - q.y) < 260)) out.push({ id, name, x: q.x, y: q.y, dx: q.dx, dy: q.dy, rail: LINES[id].kind === 'rail' }); } return out; })();
// Every stop once, even where lines share it, and every place where different lines meet as one group.
const RANK = ['B1', 'L', 'G', 'T1', 'T2', 'T3', 'T4', 'T5', 'D1', 'D2', 'M', 'PATCO', 'B2', 'B3'], rankOf = (id) => { const i = RANK.indexOf(id); return i < 0 ? 20 : i; }, gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function stopsOf(ids) {
    const out = [];
    for (const id of [...ids].sort((a, b) => rankOf(a) - rankOf(b))) { const l = LINES[id], family = LANE[id] != null ? 'B' : /^[TD]\d/.test(id) ? id[0] : l.kind === 'rail' ? 'R' : id; l.rows.forEach((row, k) => { if (row[0] === 'Frankford-Delaware') return; const q = placeOf(id, k), s = out.find(o => o.family === family && o.name === row[0] && gap(o, q) < 330); if (s) { s.on.push([id, k]); return; } const end = k === 0 || k === l.rows.length - 1; out.push({ name: row[0], x: q.x, y: q.y, z: q.z, h: q.h, dx: q.dx, dy: q.dy, family, rail: l.kind === 'rail', bus: l.kind === 'bus', on: [[id, k]], big: end ? 64 : k & -k }); }); }
    out.forEach((s, i) => { s.group = i; }); const root = (i) => (out[i].group === i ? i : (out[i].group = root(out[i].group)));
    for (let i = 0; i < out.length; i++) for (let j = 0; j < i; j++) if (out[i].family !== out[j].family && gap(out[i], out[j]) < (out[i].name === out[j].name ? 420 : 175)) out[root(i)].group = root(j);
    out.forEach((s, i) => { s.group = root(i); }); const many = {}; for (const s of out) (many[s.group] ||= new Set()).add(s.family); for (const s of out) s.meets = many[s.group].size;
    // the widest view each one still shows in: far enough from everything more important
    const order = [...out].sort((a, b) => (b.meets > 1) - (a.meets > 1) || (b.big >= 64) - (a.big >= 64) || a.rail - b.rail || b.big - a.big), kept = []; for (const s of order) { let d = 1e6; for (const o of kept) { const e = gap(s, o); if (e < d) d = e; } s.far = Math.min(s.rail ? 170 : 120, d / (s.rail ? 8 : 10.5)); s.say = Math.min(s.rail ? 90 : 60, d / (s.rail ? 40 : 26)); if (s.meets > 1 || s.big >= 64) s.say = Math.max(s.say, Math.min(s.rail ? 200 : 46, d / (s.rail ? 27 : 17))); kept.push(s); } return order;
}
const STOPS = stopsOf(IDS); let ALL = STOPS;
const hubName = (s) => { const g = ALL.filter(o => o.group === s.group).sort((a, b) => rankOf(a.on[0][0]) - rankOf(b.on[0][0])); const n = g[0].name; return n === '15th St' && g.some(o => o.family === 'B') ? 'City Hall' : n; };
function drawMap() {
    document.body.insertAdjacentHTML('beforeend', ART.sheet); REAL.start($('map')); const list = IDS.map(id => ({ id, color: COLOR(LINES[id])[0], half: half(id), lane: LANE[id] || 0, rail: LINES[id].kind === 'rail' })), L = REAL.build(list); REAL.bridge(L.span);
    for (const s of STOPS) { const wide = s.on.filter(([id]) => LANE[id] != null).length > 1; REAL.stop(L, { ...s, r: s.rail ? .5 : wide ? 1.2 : LANE[s.on[0][0]] != null ? .5 : .62 }); } for (const o of ROADX) REAL.crossing(L, o.x, o.y, o.dx, o.dy, o.rail ? REAL.hex(DARK) : REAL.hex('#b01c50')); REAL.put(L); home(true);
}
// The first look is the city: every trolley line from end to end, the L and the B. The second is every line there is.
const boxOf = (ids) => { const c = Math.cos(HOME.turn), s = Math.sin(HOME.turn); let a = 1e9, b = -1e9, d = 1e9, e = -1e9; for (const id of ids) C[id].x.forEach((x, i) => { const y = C[id].y[i], u = x * c + y * s, v = -x * s + y * c; a = Math.min(a, u); b = Math.max(b, u); d = Math.min(d, v); e = Math.max(e, v); }); return [a, b, d, e]; };
const HOME = { turn: -.17, tilt: .8 }; let whole = false, flatten = false;
function frameOf(ids, pad, lean = HOME.tilt) { const [a, b, d, e] = boxOf(ids), t = flatten ? 0 : lean, m = Math.max((b - a) / (REAL.vw - pad), (e - d) * Math.cos(t) / (REAL.vh - 150)), u = (a + b) / 2, v = (d + e) / 2, c = Math.cos(HOME.turn), s = Math.sin(HOME.turn); return { x: u * c - v * s, y: u * s + v * c, m, turn: HOME.turn, tilt: t }; }
const CITY = ['T1', 'T2', 'T3', 'T4', 'T5', 'G', 'L', 'B2'];
const home = (jump) => { whole = false; const f = frameOf(CITY, 26); fly(f, jump); }, everything = (jump) => { whole = true; fly(frameOf(IDS, 44, .35), jump); };
const LIMIT = [.3, 460], EDGE = [-62000, 44000, -40000, 47000], keep = () => { V.m = Math.max(LIMIT[0], Math.min(LIMIT[1], V.m)); V.x = Math.max(EDGE[0], Math.min(EDGE[1], V.x)); V.y = Math.max(EDGE[2], Math.min(EDGE[3], V.y)); };
let glide = 0, moving = 0;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function fly(to, jump, time = 620) {
    cancelAnimationFrame(glide); const from = { ...V }, end = { ...V, ...to }; end.m = Math.max(LIMIT[0], Math.min(LIMIT[1], end.m)); if (jump || calm.matches || document.hidden) { Object.assign(V, end); keep(); REAL.aim(); place(true); return paintMap(); }
    const t0 = performance.now(), k = end.m / from.m, step = (n) => { const t = Math.min(1, (n - t0) / time), e = t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, z = Math.abs(k - 1) < .01 ? e : (from.m * k ** e - from.m) / (end.m - from.m); V.m = from.m * k ** e; V.x = from.x + (end.x - from.x) * z; V.y = from.y + (end.y - from.y) * z; V.turn = from.turn + (end.turn - from.turn) * e; V.tilt = from.tilt + (end.tilt - from.tilt) * e; keep(); moving = n; paintMap(); if (t < 1) glide = requestAnimationFrame(step); else settle(); }; glide = requestAnimationFrame(step);
}
const settle = () => { if (chase) return; moving = 0; place(); paintMap(); };
const zoomBy = (k, sx = REAL.vw / 2, sy = REAL.vh / 2, time = 380) => { if (chase) { chase.m = Math.max(LIMIT[0], Math.min(4, chase.m * k)); return; } if (k < 1 && V.m < LIMIT[0] * 1.06 && deeper(sx, sy)) return; const [x, y] = REAL.ground(sx, sy), m = Math.max(LIMIT[0], Math.min(LIMIT[1], V.m * k)), q = m / V.m; whole = false; fly({ x: x + (V.x - x) * q, y: y + (V.y - y) * q, m }, false, time); };

// ---------- Words on the map ----------
// Each word belongs to a place on the ground. Which ones fit is worked out when the map comes to rest and a few times a second while it moves; they fade in and out.
const WORDS = new Map(); let laidAt = 0, boxes = [];
const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, "Segoe UI", Roboto, sans-serif', pen = document.createElement('canvas').getContext('2d'), inkOf = {}, inked = (t, font) => (inkOf[font + t] ??= (pen.font = `${font} ${FONT}`, pen.measureText(t).width));
const RIVERS = [['Delaware River', 9900, 2700, 13300, 5200], ['Delaware River', -2873, -10387, 670, -9760], ['Delaware River', 2600, -6600, 2700, -3300], ['Delaware River', -7600, -13400, -3700, -11600], ['Delaware River', 27500, 16500, 30600, 20200], ['Schuylkill River', -3900, 1900, -5600, 3500], ['Schuylkill River', -3550, -5200, -3000, -3000], ['Schuylkill River', -13500, 11500, -15600, 14200], ['Delaware River', -26000, -22000, -22500, -18500]];
const hit = (b, l) => l.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
// Places to hang a line's badge: every so often along it, and whether it runs alone there.
const hangs = (id) => { const c = C[id], out = []; for (let d = 0; ; d += 400) { const e = Math.min(d, c.len), q = REAL.along(c, e); out.push({ x: q.x, y: q.y, dx: q.dx, dy: q.dy, h: q.h, end: e === 0 || e === c.len }); if (e === c.len) return out; } }, HANG = {}; for (const id of IDS) HANG[id] = hangs(id); for (const id of IDS) for (const q of HANG[id]) q.solo = !IDS.some(o => o !== id && !(LANE[o] != null && LANE[id] != null) && HANG[o].some(p => Math.abs(p.x - q.x) < 330 && Math.abs(p.y - q.y) < 330));
let STREETS = null; const ON = {};   // where each badge hangs now
function place(now2) {
    laidAt = performance.now(); REAL.aim(); const w = REAL.vw, h = REAL.vh, m = V.m, put = new Set(), top = $('map-tools').offsetHeight + 12, taken = [[0, 0, w, top], [w - 58, h - 150, w, h], [0, h - 84, 180, h]], see = (x, y, z = 0) => REAL.spot(x, y, z), wpx = REAL.W / m;
    const add = (key, word) => { put.add(key); const old = WORDS.get(key); WORDS.set(key, Object.assign(old || { a: now2 ? 1 : 0 }, word, { want: 1 })); };
    // what the lines cover, so a name sits beside them
    const cells = new Set(), cell = (x, y) => (x >> 3) * 4096 + (y >> 3); for (const id of METRO) { const c = C[id]; let last = null; for (let i = 0; i < c.x.length; i++) { const p = see(c.x[i], c.y[i], REAL.zOf(c.h[i])); if (last) { const n = Math.hypot(p[0] - last[0], p[1] - last[1]); if (n < 4000 && Math.max(p[0], last[0]) > -20 && Math.min(p[0], last[0]) < w + 20) for (let t = 0; t <= n; t += 6) { const x = last[0] + (p[0] - last[0]) * t / (n || 1), y = last[1] + (p[1] - last[1]) * t / (n || 1); if (x > -9 && y > -9 && x < w + 9 && y < h + 9) cells.add(cell(x, y)); } } last = p; } }
    const over = (b) => { let n = 0; for (let x = b[0]; x <= b[2]; x += 8) for (let y = b[1]; y <= b[3]; y += 6) if (cells.has(cell(x, y))) n++; return n; };
    // The badges of the lines first.
    const hung = [];
    const route = buses && buses !== 'all' ? buses : ''; if (route) HANG[route] ||= hangs(route); for (const id of [...(route ? [route] : []), ...METRO, ...RAIL]) {
        const t = badge(LINES[id]), timed = NOGPS.includes(id), bw = Math.max(24, inked(t, '800 11.5px') + 11) + (timed ? 13 : 0), bh = 18, rail = LINES[id].kind === 'rail', off = (rail ? 6 : wpx * (LANE[id] != null ? 1.6 : 1.1)) + 5; let best = null;
        for (const q of HANG[id]) { const p = see(q.x, q.y, REAL.zOf(q.h)); if (p[0] < 6 || p[0] > w - 6 || p[1] < top || p[1] > h - 26) continue; const e = see(q.x + q.dx * m * 8, q.y + q.dy * m * 8, REAL.zOf(q.h)), l = Math.hypot(e[0] - p[0], e[1] - p[1]) || 1, ux = (e[0] - p[0]) / l, uy = (e[1] - p[1]) / l;
            for (const s of [1, -1]) { const x = p[0] - uy * s * (off + bw / 2 * Math.abs(uy) + bh / 2 * Math.abs(ux)), y = p[1] + ux * s * (off + bw / 2 * Math.abs(uy) + bh / 2 * Math.abs(ux)), b = [x - bw / 2 - 2, y - bh / 2 - 2, x + bw / 2 + 2, y + bh / 2 + 2]; if (b[0] < 3 || b[2] > w - 3 || b[1] < top || b[3] > h - 8 || hit(b, taken)) continue; const was = ON[id] && Math.hypot(ON[id].x - q.x, ON[id].y - q.y) < 1 && ON[id].s === s, free = Math.min(90, ...hung.map(o => Math.hypot(o[0] - x, o[1] - y))), score = (q.solo ? 200 : 0) + (q.end ? 60 : 0) + free - over(b) * 22 + (was ? 70 : 0) - Math.hypot(x - w / 2, y - h / 2) * .06; if (!best || score > best.score) best = { score, x: q.x, y: q.y, z: q.h, s, ox: x - p[0], oy: y - p[1], b }; } }
        if (!best || best.score < -20) { delete ON[id]; continue; } ON[id] = best; taken.push(best.b); hung.push([best.b[0] + bw / 2, best.b[1] + bh / 2]); add('line' + id, { type: 'badge', id, t, timed, x: best.x, y: best.y, h: best.z, ox: best.ox, oy: best.oy, w: bw, tall: bh });
    }
    const name = (key, t, x, y, lev, size, weight, gap, look, must) => { const p = see(x, y, REAL.zOf(lev)); if (p[0] < -20 || p[0] > w + 20 || p[1] < top - 10 || p[1] > h) return; const font = `${weight} ${size}px`, tw = inked(t, font), th = size * 1.05, old = WORDS.get(key); let best = null; [[1, 0], [-1, 0], [0, -1], [0, 1]].forEach(([a, b], i) => { const cx = p[0] + a * (gap + tw / 2 + 2), cy = p[1] + b * (gap * .8 + th / 2), r = [cx - tw / 2 - 2, cy - th / 2 - 1, cx + tw / 2 + 2, cy + th / 2 + 1]; if (r[0] < 4 || r[2] > w - 4 || r[1] < top || r[3] > h - 6 || hit(r, taken)) return; const n = over(r) - (old?.side === i && old.want ? 1.5 : 0) + i * .3; if (!best || n < best.n) best = { n, i, r, ox: cx - p[0], oy: cy - p[1] }; }); if (!best || best.n > (must ? 9 : 2.5)) return; taken.push(best.r); add(key, { type: 'name', t, x, y, h: lev, ox: best.ox, oy: best.oy, font, side: best.i, ...look }); };
    // Then the stops: where lines meet, then the ends, then as many of the rest as fit.
    const said = new Set(); ALL.forEach((s, i) => { if (m > s.say || said.has(s.group)) return; if (s.meets > 1) said.add(s.group); const wideB = s.on.some(([id]) => LANE[id] != null); name(`stop${s.name}${Math.round(s.x)}`, s.meets > 1 ? hubName(s) : s.name, s.x, s.y, s.h, s.meets > 1 ? 12.5 : s.rail || s.bus ? 11 : 11.5, s.meets > 1 ? 800 : 700, (s.rail ? .7 : wideB ? 1.6 : 1.15) * wpx + 3, { ink: DARK }, s.meets > 1); });
    // The water, and the towns and neighborhoods.
    RIVERS.forEach(([t, x, y, x2, y2], i) => { const a = see(x, y), b = see(x2, y2), l = Math.hypot(b[0] - a[0], b[1] - a[1]), tw = inked(t, 'italic 700 12px'); if (l < tw * 1.05 || a[2] < 0) return; const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, r = [cx - tw * .36, cy - tw * .3, cx + tw * .36, cy + tw * .3]; if (cx < 20 || cx > w - 20 || cy < top + 10 || cy > h - 20 || hit(r, taken)) return; taken.push(r); add('water' + i, { type: 'water', t, x: (x + x2) / 2, y: (y + y2) / 2, h: 0, ox: 0, oy: 0, x1: x, y1: y, x2, y2, font: 'italic 700 12px' }); });
    if (m < 13) { STREETS ||= REAL.streets(); const once = new Map(); for (const o of STREETS) { if (o.k === 3 && m > 5.5 || (once.get(o.n) || 0) > 1) continue; const font = '600 10.5px', tw = inked(o.n, font); let best = null, a = null; for (const q of o.p) { const b = see(q[0], q[1]); if (a) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > tw + 14 && Math.min(a[2], b[2]) > 0) for (const t of [.5, .25, .75]) { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; if (x < 24 || x > w - 24 || y < top + 8 || y > h - 24) continue; const dx = (b[0] - a[0]) / l * tw / 2, dy = (b[1] - a[1]) / l * tw / 2, bits = [-1, -.5, 0, .5, 1].map(k => [x + dx * k - 7, y + dy * k - 7, x + dx * k + 7, y + dy * k + 7]); if (bits.some(k => hit(k, taken) || over(k))) continue; best = { q: [last[0] + (q[0] - last[0]) * t, last[1] + (q[1] - last[1]) * t], bits, last, q2: q }; break; } } if (best) break; a = b; var last = q; } if (!best) continue; once.set(o.n, (once.get(o.n) || 0) + 1); taken.push(...best.bits); add(`street${o.n}${once.get(o.n)}`, { type: 'street', t: o.n, x: best.q[0], y: best.q[1], h: 0, ox: 0, oy: 0, x1: best.last[0], y1: best.last[1], x2: best.q2[0], y2: best.q2[1], font }); } }
    const show = [700, 300, 125, 34]; REAL.names().forEach(([t, x, y, r], i) => { if (m > show[r] || (r < 3 && m < [90, 9, 9][r])) return; const X = x * 2, Y = -y * 2, p = see(X, Y); if (p[0] < 10 || p[0] > w - 10 || p[1] < top || p[1] > h - 14) return; const size = [15, 12.5, 11.5, 11.5][r], font = `${r ? 700 : 800} ${size}px`, tw = inked(t, font), b = [p[0] - tw / 2 - 7, p[1] - size * .7 - 3, p[0] + tw / 2 + 7, p[1] + size * .7 + 3]; if (b[0] < 3 || b[2] > w - 3 || hit(b, taken) || over(b) > 0) return; taken.push(b); add('town' + i, { type: 'town', t, x: X, y: Y, h: 0, ox: 0, oy: 0, font }); });
    for (const [k, o] of WORDS) if (!put.has(k)) o.want = 0; boxes = taken;
}
const TOWN = '#4c3a1f', SEA = '#0c4c66', HALO = 'rgba(247, 242, 228, .92)';
function plate(g, x, y, w, h, fill, ink, text, size, timed) { g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h * .27); g.fillStyle = fill; g.fill(); g.lineWidth = 1.3; g.strokeStyle = DARK; g.stroke(); g.fillStyle = ink; g.font = `800 ${size}px ${FONT}`; g.textAlign = 'center'; g.fillText(text, x - (timed ? 6.5 : 0), y + size * .36); if (timed) { const cx = x + w / 2 - 10, r = size * .4; g.beginPath(); g.arc(cx, y, r, 0, 7); g.moveTo(cx, y - r * .55); g.lineTo(cx, y + .4); g.lineTo(cx + r * .5, y + r * .3); g.lineWidth = 1.4; g.strokeStyle = ink; g.stroke(); } }
function drawWords(dt) {
    const g = REAL.ink; g.setTransform(REAL.dpr, 0, 0, REAL.dpr, 0, 0); g.clearRect(0, 0, REAL.vw, REAL.vh); g.lineJoin = 'round'; g.textBaseline = 'alphabetic';
    const paint = [...WORDS].sort((a, b) => (a[1].type === 'badge') - (b[1].type === 'badge'));
    for (const [k, o] of paint) {
        o.a = Math.max(0, Math.min(1, o.a + (o.want ? dt / 160 : -dt / 120))); if (!o.a && !o.want) { WORDS.delete(k); continue; } const p = REAL.spot(o.x, o.y, REAL.zOf(o.h)), x = p[0] + o.ox, y = p[1] + o.oy; if (x < -150 || x > REAL.vw + 150 || y < -40 || y > REAL.vh + 40) continue; g.globalAlpha = o.a; o.at = [x, y];
        if (o.type === 'badge') { const c = COLOR(LINES[o.id]); plate(g, x, y, o.w, o.tall, c[0], c[1] || '#fff', o.t, 11.5, o.timed); continue; }
        g.font = `${o.font} ${FONT}`; g.textAlign = 'center'; const size = +o.font.match(/([\d.]+)px/)[1];
        if (o.type === 'water' || o.type === 'street') { const a = REAL.spot(o.x1, o.y1), b = REAL.spot(o.x2, o.y2); let t = Math.atan2(b[1] - a[1], b[0] - a[0]); if (Math.abs(t) > Math.PI / 2) t += Math.PI; g.save(); g.translate(x, y); g.rotate(t); g.lineWidth = 3; g.strokeStyle = o.type === 'street' ? '#fff' : 'rgba(203, 231, 241, .9)'; g.strokeText(o.t, 0, 4); g.fillStyle = o.type === 'street' ? '#2e3d36' : SEA; g.fillText(o.t, 0, 4); g.restore(); continue; }
        g.lineWidth = o.type === 'town' ? 3 : 3.6; g.strokeStyle = HALO; g.strokeText(o.t, x, y + size * .36); g.fillStyle = o.type === 'town' ? TOWN : o.ink; g.fillText(o.t, x, y + size * .36);
    }
    g.globalAlpha = 1;
}

// ---------- Every vehicle, on its track, facing the way it goes ----------
let offered = null, CARSAT = [], paintedAt = 0; const HUES = {}; const hue = (l) => (HUES[l.id] ||= REAL.hex(COLOR(l)[2] || COLOR(l)[0]));
function fleetNow(only) {
    REAL.aim(); const out = [], every = !only && buses === 'all', m = V.m, far = Math.max(EDGE[1], 0), reach = Math.hypot(REAL.vw, REAL.vh) * m * 1.05; CARSAT = [];
    for (const v of now) {
        const l = LINES[v.car.l], bus = l.kind === 'bus'; if (bus && (only ? l.id !== only : !every && buses !== l.id)) continue; const c = C[l.id], q = v.stray || REAL.along(c, c.dist(v.pos)); if (Math.abs(q.x - V.x) > reach || Math.abs(q.y - V.y) > reach) continue;
        const kind = kindOf(l, v.car.art), lane = LANE[l.id], opt = { color: hue(l), pale: v.car.sched ? 1 : 0, lane: 0, side: .5, size: 1.24 };
        if (lane != null) { opt.side = 0; opt.lane = lane; opt.size = 1.12; } else if (l.kind === 'rail') { opt.side = .32; opt.size = 1.16; } else if (bus) { opt.side = .5; opt.size = every ? .92 : 1.05; }
        if (bus && every && m > 16) { const x = q.x, y = q.y; out.push(['dot', x, y, .05, REAL.W * .62, 1, 0, 0, 0, ...opt.color.map(k => k / 255)]); CARSAT.push({ v, x, y, z: 0, dot: 1 }); continue; }
        const at = REAL.vehicle(out, l.id, v.pos, v.car.up, kind, v.stray ? { ...opt, at: v.stray } : opt); CARSAT.push({ v, ...at, l });
    }
    return out;
}
const shares = (v) => { const id = v.car.l; if (isBusLine(id)) return buses === 'all'; if (LANE[id] != null) return true; if (['G', 'L', 'M', 'PATCO'].includes(id)) return false; const l = HANG[id], d = C[id].dist(v.pos); return !l[Math.min(l.length - 1, Math.round(d / 400))].solo; };   // a number on it only where lines share the track
function paintMap() {
    const t = performance.now(), dt = Math.min(200, t - paintedAt); paintedAt = t; if (!REAL.vw) return; if (moving && t - laidAt > 170) place(); const cars = fleetNow(), every = buses === 'all'; REAL.draw(cars, buses && (every ? [0, null, .16, [74, 150, 170, .55]] : [.98, [20, 33, 26, 1], .7, [20, 129, 157, 1]])); drawWords(document.hidden ? 1000 : dt); const g = REAL.ink;
    if (V.m < 15) { const used = []; for (const [, o] of WORDS) if (o.type === 'badge' && o.want && o.at) used.push([o.at[0] - o.w / 2, o.at[1] - 9, o.at[0] + o.w / 2, o.at[1] + 9]); for (const c of [...CARSAT].sort((a, b) => (picked?.car === carKey(b.v)) - (picked?.car === carKey(a.v)) || isBusLine(a.v.car.l) - isBusLine(b.v.car.l))) { if (c.dot || !shares(c.v)) continue; const p = REAL.spot(c.x, c.y, c.z + REAL.W * 1.9), x = p[0], y = p[1] - 9, t = badge(LINES[c.v.car.l]), w = Math.max(18, inked(t, '800 10px') + 8), b = [x - w / 2 - 1, y - 9, x + w / 2 + 1, y + 9]; if (x < -20 || x > REAL.vw + 20 || y < -20 || y > REAL.vh + 20 || hit(b, used)) continue; used.push(b); const k = COLOR(LINES[c.v.car.l]); plate(g, x, y, w, 15, k[0], k[1] || '#fff', t, 10); } }
    if (!picked && !chase && offered && !$('three-all').hidden && $('map').clientWidth) { const o = CARSAT.find(x => carKey(x.v) === offered); if (o) { const s = REAL.spot(o.x, o.y, o.z), r = Math.max(13, REAL.W / V.m * 2.1); if (s[0] > 0 && s[0] < REAL.vw && s[1] > 0 && s[1] < REAL.vh) { const y = r * (1 - .25 * Math.sin(V.tilt)); for (const [w, c] of [[5, '#fff'], [2.4, '#15211b']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.ellipse(s[0], s[1], r, y, 0, 0, 7); g.stroke(); } g.font = '800 11px -apple-system, Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const tx = s[0] + r + 11, ty = s[1] - y; g.beginPath(); g.roundRect(tx - 13, ty - 9, 26, 18, 5); g.fillStyle = '#15211b'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.fillText('3D', tx, ty + .5); } } }
    const p = picked && !chase && pickedAt(); if (p) { const s = REAL.spot(p.x, p.y, p.z), r = picked.car ? Math.max(15, REAL.W / V.m * 2.3) : Math.max(10, REAL.W / V.m * 1.5); for (const [w, c] of [[6.5, '#fff'], [3.4, '#8a1f2b']]) { g.beginPath(); g.ellipse(s[0], s[1], r, r * (1 - .25 * Math.sin(V.tilt)), 0, 0, 7); g.lineWidth = w; g.strokeStyle = c; g.stroke(); } }
}
function moveMap(gliding) { paintMap(); if (gliding) return; if (!moving) place(); const n = { '-1': 0, 0: 0, 1: 0 }; for (const v of now) if (!v.car.sched && (!isBusLine(v.car.l) || buses === 'all' || buses === v.car.l)) n[levelOf(v.car.l, v.pos)]++; for (const [k, id] of [[-1, 'n-under'], [0, 'n-street'], [1, 'n-raised']]) $(id).textContent = n[k]; $('north').hidden = Math.abs(V.turn - HOME.turn) < .06; $('zoom-all').setAttribute('aria-label', whole ? 'Back to the City' : 'See Every Line'); drawCard(); }
function drawRoads() {
    const on = DATA.lines.filter(l => l.kind === 'bus' && (buses === 'all' || buses === l.id)).map(l => l.id), one = buses && buses !== 'all'; REAL.setRoads(on); const mine = one ? stopsOf([buses]) : [], L = REAL.build([]); ALL = one ? [...STOPS, ...mine.map((s, i) => ({ ...s, group: 1e4 + i, meets: 1 }))] : STOPS;
    REAL.put({ roadstops: (() => { for (const s of mine) REAL.stop(L, { ...s, r: .42 }); return L.stops; })() }); if (one) { const c = C[buses], xs = c.x, ys = c.y, x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); fly({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, m: Math.max((x1 - x0) / (REAL.vw - 60), (y1 - y0) * Math.cos(V.tilt) / (REAL.vh - 190), 4) }); }
}
function setLevels(on, jump) { flatten = !on; $('level-switch').setAttribute('aria-checked', on); fly({ tilt: on ? HOME.tilt : 0 }, jump); }

// ---------- Moving around the map: one finger slides it, two pinch and turn it ----------
function wireMap() {
    const box = $('map'), down = new Map(); let hold = null, moved = false, trail = [], rest = 0, push = 0, tapped = [0, 0, 0]; const at = (e) => { const b = box.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const grab = () => { const p = [...down.values()]; if (!p.length) { hold = null; return; } const c = p.length > 1 ? [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2] : p[0]; REAL.aim(); hold = { c, g: REAL.ground(...c), m: V.m, turn: V.turn, d: p.length > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0, a: p.length > 1 ? Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]) : 0, twist: false }; };
    const pin = (c, g) => { REAL.aim(); const n = REAL.ground(...c); V.x += g[0] - n[0]; V.y += g[1] - n[1]; keep(); };   // keep the same place under the finger
    const coast = () => { const a = trail[0], b = trail.at(-1); if (!a || trail.length < 2 || performance.now() - b[2] > 60 || calm.matches) return settle(); const t = Math.max(12, b[2] - a[2]); let vx = (b[0] - a[0]) / t, vy = (b[1] - a[1]) / t, last = performance.now(); if (Math.hypot(vx, vy) / V.m < .08) return settle(); const step = (n) => { const d = Math.min(40, n - last); last = n; V.x += vx * d; V.y += vy * d; const x = V.x, y = V.y; keep(); if (V.x !== x) vx = 0; if (V.y !== y) vy = 0; const e = Math.exp(-d / 280); vx *= e; vy *= e; moving = n; paintMap(); if (Math.hypot(vx, vy) / V.m > .012) glide = requestAnimationFrame(step); else settle(); }; glide = requestAnimationFrame(step); };
    box.addEventListener('pointerdown', (e) => { if (e.button) return; cancelAnimationFrame(glide); if (!down.size) { moved = false; trail = []; } down.set(e.pointerId, at(e)); try { box.setPointerCapture(e.pointerId); } catch {} grab(); });
    box.addEventListener('pointermove', (e) => {
        if (!down.has(e.pointerId) || !hold) return; down.set(e.pointerId, at(e)); const p = [...down.values()], c = p.length > 1 ? [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2] : p[0];
        if (!moved && p.length === 1 && Math.hypot(c[0] - hold.c[0], c[1] - hold.c[1]) < 7) return; if (chase) { letGo(); grab(); } moved = true; whole = false; if (p.length > 1 && hold.d && hold.m * hold.d / Math.max(20, Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1])) < LIMIT[0] * .6 && deeper(...c)) { down.clear(); hold = null; return; }
        if (p.length > 1 && hold.d) { V.m = Math.max(LIMIT[0], Math.min(LIMIT[1], hold.m * hold.d / Math.max(20, Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1])))); let a = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]) - hold.a; a = Math.atan2(Math.sin(a), Math.cos(a)); if (!hold.twist && Math.abs(a) > .2) { hold.twist = true; hold.a += a; a = 0; } if (hold.twist) V.turn = hold.turn + a; }
        pin(c, hold.g); moving = performance.now(); trail.push([V.x, V.y, moving]); while (trail.length && moving - trail[0][2] > 90) trail.shift(); paintMap();
    });
    const up = (e) => { if (!down.delete(e.pointerId)) return; if (down.size) return grab(); hold = null; if (moved) return coast(); if (e.type === 'pointercancel') return; const [x, y] = at(e), n = performance.now(); if (n - tapped[2] < 320 && Math.hypot(x - tapped[0], y - tapped[1]) < 30) { tapped = [0, 0, 0]; if (!chase) picked = null; return zoomBy(.4, x, y); } tapped = [x, y, n]; tap(x, y); };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    box.addEventListener('wheel', (e) => { e.preventDefault(); if (chase) { chase.m = Math.max(LIMIT[0], Math.min(4, chase.m * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0035))); return; } cancelAnimationFrame(glide); REAL.aim(); const c = at(e), g = REAL.ground(...c); if (e.deltaY < 0 && V.m <= LIMIT[0] * 1.01) { push -= e.deltaY; if (push > 260) { push = 0; if (deeper(...c)) return; } } else push = 0; V.m = Math.max(LIMIT[0], Math.min(LIMIT[1], V.m * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? .012 : .0035)))); whole = false; pin(c, g); moving = performance.now(); paintMap(); clearTimeout(rest); rest = setTimeout(settle, 140); }, { passive: false });
    $('zoom-in').addEventListener('click', () => zoomBy(.5)); $('zoom-out').addEventListener('click', () => zoomBy(2)); $('zoom-all').addEventListener('click', () => { picked = null; drawCard(); if (whole) home(); else everything(); }); $('north').addEventListener('click', () => fly({ turn: HOME.turn }));
    $('map-card').addEventListener('click', (e) => { if (e.target.closest('.shut')) { if (chase) backToMap(); picked = null; drawCard(); return paintMap(); } if (e.target.closest('[data-back]')) return backToMap(); if (e.target.closest('[data-three]')) { if (picked?.stop) return stopIn3D(picked.stop); const v = now.find(x => carKey(x) === picked?.car); return v && toStreet(v); } const go = e.target.closest('[data-go]'); if (!go) return; const [id, k, u] = go.dataset.go.split(':'); if (k) stops[id] = [+k, +u]; openLine(id); });
}
// A tap takes the nearest thing: a vehicle, then a stop, then a line's badge. Far out, where nothing is near enough to tell apart, it goes closer.
function tap(x, y) {
    for (const [, o] of WORDS) if (o.type === 'badge' && o.want && o.at && Math.abs(o.at[0] - x) < o.w / 2 + 7 && Math.abs(o.at[1] - y) < 17) return openLine(o.id);
    const car = CARSAT.map(c => { const p = REAL.spot(c.x, c.y, c.z + REAL.W * .6); return [Math.hypot(p[0] - x, p[1] - y), c]; }).sort((a, b) => a[0] - b[0])[0], s = ALL.filter(q => V.m < q.far).map(q => { const p = REAL.spot(q.x, q.y, REAL.zOf(q.h)); return [Math.hypot(p[0] - x, p[1] - y), q]; }).sort((a, b) => a[0] - b[0])[0];
    if (chase) letGo(); if (car && car[0] < Math.max(24, REAL.W / V.m * 1.3) && (!s || car[0] < s[0] + 9)) picked = { car: carKey(car[1].v) }; else if (s && s[0] < 24) picked = { stop: s[1] }; else { const had = picked; picked = null; drawCard(); if (!had && V.m > 14) return zoomBy(.34, x, y, 560); return paintMap(); }
    drawCard(); clear(); paintMap();
}

// ---------- What I tapped on the map ----------
let picked = null, cardIs = '';
function drawCard() {
    const el = $('map-card'); let html = '';
    if (picked?.stop) {
        const s = picked.stop, on = (s.meets > 1 ? ALL.filter(x => x.group === s.group) : [s]).flatMap(x => x.on);
        const seen = new Set(), way = (l, k, u) => { const end = u ? k === 0 : k === l.rows.length - 1, x = end ? null : comingTo(l, k, u).list[0]; return `<button type="button" class="${u ? 'up' : 'down'}" data-go="${l.id}:${k}:${u ? 1 : 0}" ${end ? 'disabled' : ''}><b>${u ? '\u25B2' : '\u25BC'} ${u ? l.upName : l.downName}</b><em>${end ? 'Last Stop' : !x ? (NOGPS.includes(l.id) ? 'None Soon' : 'None Yet') : x.clock || mins(x.sec, x.plus)}</em></button>`; };
        html = `<header><b>${esc(s.meets > 1 ? hubName(s) : stopName(LINES[on[0][0]], on[0][1]))}</b>${SHUT}</header><ul>${on.filter(([id]) => !seen.has(id) && seen.add(id)).sort((a, b) => (LINES[a[0]].kind === 'rail') - (LINES[b[0]].kind === 'rail') || DATA.lines.indexOf(LINES[a[0]]) - DATA.lines.indexOf(LINES[b[0]])).map(([id, k]) => `<li style="${paint(LINES[id])}"><i class="badge">${badge(LINES[id])}</i>${way(LINES[id], k, true)}${way(LINES[id], k, false)}</li>`).join('')}</ul><div class="opens"><button type="button" class="open" data-three>See This Stop in 3D</button></div>`;
    } else if (picked?.car) {
        const v = now.find(x => carKey(x) === picked.car); if (v) { const l = LINES[v.car.l], late = Math.round(behind(v.car) / 60), at = l.rows[Math.max(0, Math.min(l.rows.length - 1, Math.round(v.pos)))][0];
            const up = v.car.up, to = up ? l.top : l.bottom, level = C[v.car.l].level ? { '-1': 'Underground', 0: 'Street Level', 1: 'Raised' }[levelOf(v.car.l, v.pos)] : '';
            html = `<header style="${paint(l)}"><i class="badge">${badge(l)}</i><b>To ${esc(to)}</b>${SHUT}</header><div class="one-car" style="${paint(l)}"><span${v.car.sched ? ' class="ghost"' : ''}>${ART.alone(kindOf(l, v.car.art), !up)}</span><p><b>${up ? '\u25B2' : '\u25BC'} ${up ? l.upName : l.kind === 'rail' ? 'Inbound' : l.downName}</b><small>${esc(at)}${level ? ', ' + level : ''}</small><small>${v.car.sched ? (v.car.no === 'Train' ? 'Train' : v.car.no + ' Train') : (isBus(v.car.art) ? 'Bus ' : l.kind === 'rail' ? 'Train ' : /^M/.test(v.car.l) ? 'Train ' : 'Trolley ') + esc(v.car.no)}</small></p>${carsOf(v)}<em>${v.car.sched ? 'Scheduled' : why(v)?.short || why(v)?.say || (late >= 2 ? `${late} Min Late` : 'On Time')}</em></div><div class="opens">${chase ? '<button type="button" class="open" data-back>Back to the Map</button>' : '<button type="button" class="open" data-three>See It in 3D</button>'}<button type="button" class="open quiet" data-go="${l.id}">See the Whole Line</button></div>`; } else picked = null;
    }
    if (html !== cardIs) { cardIs = html; const at = el.querySelector('ul')?.scrollTop || 0; el.innerHTML = html; el.hidden = !html; if (at && el.querySelector('ul')) el.querySelector('ul').scrollTop = at; }
}
const pickedAt = () => { if (picked.stop) return { x: picked.stop.x, y: picked.stop.y, z: REAL.zOf(picked.stop.h) }; const c = CARSAT.find(x => carKey(x.v) === picked.car); return c && { x: c.x, y: c.y, z: c.z }; };
const clear = () => { const p = picked && pickedAt(); if (!p) return; const s = REAL.spot(p.x, p.y, p.z), card = $('map-card').getBoundingClientRect(), m = $('map').getBoundingClientRect(), low = card.top - m.top - 40; if (s[1] < low && s[1] > 80) return; const g = REAL.ground(REAL.vw / 2, REAL.vh / 2 + s[1] - Math.max(90, low * .6)); fly({ x: g[0], y: g[1] }, false, 420); };   // never under the card
const SHUT = '<button type="button" class="shut" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';

// ---------- Pick a Line: every line as its badge, on a sheet that comes up from the menu ----------
const SHORT = { G: 'Girard', T1: 'Lancaster', T2: 'Baltimore', T3: 'Chester', T4: 'Woodland', T5: 'Elmwood', D1: 'Media', D2: 'Sharon Hill', M: 'Norristown', L: 'Market-Frankford', B1: 'Broad\u00a0St Local', B2: 'Broad\u00a0St Express', B3: 'Ridge Spur', PATCO: 'Speedline', LAN: 'Lansdale', NOR: 'Norristown', MED: 'Media', PAO: 'Paoli', WIL: 'Wilmington' };
const SHEET = [['Trolleys and Metro', ['T1', 'T2', 'T3', 'T4', 'T5', 'G', 'D1', 'D2', 'M', 'L', 'B1', 'B2', 'B3', 'PATCO']], ['Regional Rail', DATA.lines.filter(l => l.kind === 'rail').map(l => l.id)]];
const TIMED = '<svg class="timed-mark" viewBox="0 0 24 24" role="img" aria-label="Timetable, not live"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/></svg>';
let opener = null;
function drawSheet() {
    $('sheet').innerHTML = `<header><b id="sheet-name">Pick a Line</b>${SHUT}</header><div class="sheet-in">${SHEET.map(([t, ids]) => `<h3>${t}</h3><div class="lines">${ids.map(id => `<button type="button" data-line="${id}" style="${paint(LINES[id])}" aria-label="${badge(LINES[id])} ${esc(nameOf(LINES[id]))}"><i class="badge">${badge(LINES[id])}${NOGPS.includes(id) ? TIMED : ''}</i><span>${SHORT[id] || esc(LINES[id].name)}</span></button>`).join('')}</div>`).join('')}<h3>Buses</h3><select class="kind" id="bus-pick" aria-label="Bus route"><option value="" hidden>Pick a Bus Route</option>${DATA.lines.filter(l => l.kind === 'bus').map(l => `<option value="${l.id}">${badge(l)} ${esc(nameOf(l))}</option>`).join('')}</select></div>`;
    $('bus-pick').addEventListener('change', (e) => { const id = e.target.value; showSheet(); openLine(id); });
}
function showSheet(from) {
    const on = !!from; if (on) { opener = from; from.closest('.phone').append($('shade'), $('sheet')); const id = document.body.dataset.view === 'one' || from.closest('.one') ? line.id : ''; for (const b of $('sheet').querySelectorAll('[data-line]')) b.toggleAttribute('aria-current', b.dataset.line === id); $('bus-pick').value = LINES[id]?.kind === 'bus' ? id : ''; $('sheet').getBoundingClientRect(); }
    $('sheet').classList.toggle('on', on); $('shade').classList.toggle('on', on); $('sheet').inert = !on; if (on) $('sheet').querySelector('.shut').focus({ preventScroll: true }); else if (opener) { opener.focus({ preventScroll: true }); opener = null; }
}

// ---------- One line ----------
let line, way = null, mine = null, finding = ''; const stops = {};
// Four stops on the G are served one way only; the times say which way.
for (const r of LINES.G.rows) if ((r[5] == null) !== (r[6] == null)) { r[1] = r[5] != null ? 1 : 0; r[2] = r[6] != null ? 1 : 0; }
const served = (l, r, up) => l.rows[r][up ? 1 : 2];
const boards = (l, r, up) => { for (let k = 0; k < 6; k++) for (const x of [r + k, r - k]) if (l.rows[x] && served(l, x, up)) return x; return r; };
// Each trip's stops and times come packed: the first in full, then only the steps.
const timesOf = (trip) => (trip.t ||= trip[3].split(' ').reduce((l, x) => { const p = x.split(':').map(Number), z = l.at(-1); l.push(!z ? p : [z[0] + (p.length > 1 ? p[0] : trip[1] ? -1 : 1), z[1] + p.at(-1)]); return l; }, []));
// The next ones at a stop: SEPTA's time met halfway with how long the last few really took, and the timetable between stations for trains.
function comingTo(l, row, up) {
    const at = boards(l, row, up), here = outOn(l.id), list = [];
    if (NOGPS.includes(l.id)) for (const car of RUNS) { const hit = car.l === l.id && !!car.up === !!up && car.times.find(x => x[0] === at); if (hit && hit[1] >= tau - 20 && hit[1] < tau + 3600) list.push({ no: `${car.no} ${hit[1]}`, sec: Math.max(0, hit[1] - tau), v: here.find(x => x.car === car), art: 'car', name: car.no, clock: clockAt(hit[1]) }); }
    else if (l.kind === 'rail') for (const v of here) { if (!!v.car.up === !!up && (up ? v.pos > at : v.pos < at)) { const i = Math.floor(v.pos), m = l.rows[i][4] + ((l.rows[i + 1] || l.rows[i])[4] - l.rows[i][4]) * (v.pos - i); list.push({ no: v.car.no, sec: Math.abs(m - l.rows[at][4]) * 60, v, art: 'car' }); } }
    else {
        const snap = DATA.snaps.filter(s => s.t <= tau).at(-1) || DATA.snaps[0];
        for (const trip of snap.trips) { const [id, u, no] = trip;
            if (id !== l.id || !!u !== !!up) continue;
            const hit = timesOf(trip).find(x => x[0] === at); if (!hit) continue;
            const v = here.find(x => x.car.no === no && !!x.car.up === !!up), turning = !v && here.find(x => x.car.no === no);
            if (v && (up ? v.pos < at - .05 : v.pos > at + .05)) continue;
            const shift = v && v.car.b ? behind(v.car) - behind(v.car, snap.t) : 0, stopsLeft = v ? Math.abs(v.pos - at) : 0, sec = Math.max(hit[1] * 10 - tau + shift, stopsLeft > 1.15 ? Math.max(31, stopsLeft * 20) : -99); if (sec < -90 || (!v && sec < 60)) continue;
            list.push({ no, sec: Math.max(0, sec), v, turning, art: v?.car.art || (l.kind === 'bus' ? (/^8\d\d$/.test(no) ? 'pole' : 'bus') : l.id !== 'G' ? 'car' : /^23\d\d$/.test(no) ? 'pcc' : 'bus') });
        }
    }
    const stuck = blocked(l, up); let ahead = 0;
    for (const x of list) if (x.v) { x.why = why(x.v); x.plus = !!x.why?.waits; if (x.v.held) x.sec = Math.max(60, Math.abs(x.v.pos - at) * 50); }
    for (const x of list.filter(x => x.v && onTrack(x.v)).sort((a, b) => Math.abs(a.v.pos - at) - Math.abs(b.v.pos - at))) {
        const by = stuck.find(b => b.v !== x.v && (up ? b.pos > at - .05 && b.pos < x.v.pos : b.pos < at + .05 && b.pos > x.v.pos)); if (by) { x.plus = true; x.why = { say: `Behind #${by.v.car.no}`, bad: true }; }
        if (!x.why?.waits || x.why.blocks) { x.sec = Math.max(x.sec, ahead); ahead = x.sec + 45; }
    }
    return { at, list: list.sort((a, b) => a.sec - b.sec).filter((x, i, all) => all.findIndex(y => y.no === x.no) === i) };
}
const mins = (sec, plus) => { const m = Math.max(plus ? 1 : 0, Math.round(sec / 60)); return m < 1 ? 'Now' : `${m}${plus ? '+' : ''} min`; };
const usual = (l, at, up) => l.rows[at][up ? 5 : 6];
const aboard = (n) => (n == null ? '' : `<b class="usual">${n}</b>Usually Aboard`);
const away = (pos, at) => { const n = Math.max(0, Math.ceil(Math.abs(pos - at) - .15)); return n === 0 ? 'Here Now' : `${n} ${n === 1 ? 'Stop' : 'Stops'} Away`; };

// ---- The street from the side. My stop stands at one end and never moves. Everything else is where it really is. ----
const SW = 378, SH = 244, ROAD = 192, WHEEL = 211, CAR = 98; let reach = 6, sceneKey = '';
const BRICK = ['#b4533c', '#c9714f', '#9c4434', '#d9b08c', '#a85f4a', '#c4886a'], DOORS = ['#1f5136', '#8a1f2b', '#0b5ca8', '#14211a'];
const rect = (x, y, w, h, f, more = '') => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(0, w).toFixed(1)}" height="${h.toFixed(1)}" fill="${f}" ${more}/>`;
function house(x, w, seed) {
    const h = 66 + seed * 7 % 4 * 5, y = ROAD - 5 - h, c = BRICK[seed * 5 % 6], win = w > 17 ? [.14, .56] : [.3], ww = w * (w > 17 ? .29 : .4), out = [rect(x, y, w + .5, h, c), rect(x - .6, y - 3.5, w + 1.2, 4.5, '#5b2f26')];
    for (const u of win) out.push(rect(x + w * u, y + 11, ww, 15, '#f3e6cf'), rect(x + w * u + 1.1, y + 12.1, ww - 2.2, 12.800, '#2b3a42'));
    const left = seed % 2, d = left ? .12 : .56, v = left ? .56 : .14; out.push(rect(x + w * d, ROAD - 5 - 25, ww, 25, '#f3e6cf'), rect(x + w * d + 1.1, ROAD - 5 - 23.5, ww - 2.2, 23.5, DOORS[seed % 4])); if (w > 17) out.push(rect(x + w * v, ROAD - 5 - 25, ww, 15, '#f3e6cf'), rect(x + w * v + 1.1, ROAD - 5 - 23.9, ww - 2.2, 12.800, '#2b3a42'));
    return out.join('');
}
const tree = (x, seed) => { const h = 34 + seed * 11 % 5 * 6, r = 13 + seed % 3 * 3, c = ['#4f8a4b', '#3f7440', '#5d944c'][seed % 3]; return rect(x - 2, ROAD - 5 - h, 4, h, '#6b4a35') + `<circle cx="${x.toFixed(1)}" cy="${(ROAD - 5 - h - r * .4).toFixed(1)}" r="${r}" fill="${c}"/>`; };
// Drawn as if everything heads left, then turned over for the other direction. Words are placed after, so none is backwards.
const STOP = 46, blockOf = () => (SW - STOP - 12) / reach, xOf = (d) => STOP + d * blockOf(), flip = (x, up) => (up ? x : SW - x);
function drawStreet(l, at, up) {
    const B = blockOf(), dir = up ? 1 : -1, name = (i) => l.rows[at + dir * i]?.[0], left = up ? l.rows.length - 1 - at : at, field = l.kind === 'rail' || /^[DM]/.test(l.id), under = (i) => name(i) && below(l, name(i)), out = [];
    out.push(rect(0, 0, SW, SH, '#daf0f1'), `<g fill="#fff"><circle cx="196" cy="34" r="7"/><circle cx="206" cy="29" r="10"/><circle cx="218" cy="35" r="7"/><rect x="192" y="34" width="29" height="8" rx="4"/></g>`);
    for (let i = -1; i <= reach; i++) {                       // one real block between each two stops, with the cross street at each stop
        const x0 = i < 0 ? 0 : xOf(i), x1 = i < 0 ? STOP : xOf(i + 1), gap = Math.min(18, B * .3), seed = (k) => Math.abs((at + dir * i) * 13 + k * 7 + l.id.length * 3 + (l.id.charCodeAt(0) || 0));
        if (under(i) && (under(i + 1) || i < 0) || i < 0 && under(0)) { out.push(rect(x0, 58, x1 - x0 + 1, ROAD - 58, '#46545b'), rect(x0, 58, x1 - x0 + 1, 8, '#2b363b'), rect(x0, 128, x1 - x0 + 1, 9, COLOR(l)[0])); for (let x = x0 + 14; x < x1; x += 34) out.push(rect(x, 72, 16, 4, '#fff3c4', 'rx="2"')); continue; }
        if (i > left) { out.push(tree(x0 + B * .5, seed(1))); continue; }
        out.push(rect(x0, ROAD - 5, x1 - x0 + 1, 5, field ? '#a9c98b' : '#d8d0bb'));
        if (field) { out.push(rect(x0, ROAD - 24, x1 - x0 + 1, 20, '#a9c98b')); const n = Math.max(1, Math.round((x1 - x0) / 24)); for (let k = 0; k < n; k++) out.push(tree(x0 + (k + .55) * (x1 - x0) / n, seed(k))); continue; }
        const from = i < 0 ? 0 : x0 + gap / 2, to = x1 - gap / 2, n = Math.max(1, Math.round((to - from) / 23)), w = (to - from) / n;
        for (let k = 0; k < n; k++) out.push(house(from + k * w, w, seed(k)));
        out.push(`<path d="M${(x1 - gap * .3).toFixed(1)} 150H${(x1 + gap * .3).toFixed(1)}L${(x1 + gap / 2).toFixed(1)} ${ROAD}H${(x1 - gap / 2).toFixed(1)}Z" fill="#aab0b2"/>`);
    }
    out.push(rect(0, ROAD, SW, 24, '#8b9196'), rect(0, ROAD + 24, SW, SH - ROAD - 24, '#f7f2e2'), rect(0, ROAD + 24, SW, 1.6, DARK));
    $('far').setAttribute('transform', up ? '' : `translate(${SW} 0) scale(-1 1)`); $('far').innerHTML = out.join('');
}
const wide = (t, size) => t.length * size * .57;
function moveStreet(l, at, up, list) {
    const all = list.map(x => ({ ...x, d: x.v ? Math.abs(x.v.pos - at) : null })), seen = all.filter(x => x.d != null).sort((a, b) => a.d - b.d), first = seen[0]?.d ?? 5, second = seen[1]?.d;
    const need = Math.max(first / .78, second != null && second <= 10 ? second / .92 : 0, 3), want = [3, 4, 5, 7, 9, 12, 16, 22].find(n => n >= need) || 5;   // farther than that, the street stays readable and the next one waits past its edge
    const key = [l.id, at, up, want].join(); if (key !== sceneKey) { reach = want; sceneKey = key; drawStreet(l, at, up); }
    const B = blockOf(), dir = up ? 1 : -1, left = up ? l.rows.length - 1 - at : at, lane = up ? '#f5ce02' : COLOR(l)[2] || COLOR(l)[0], onLane = up ? DARK : '#fff', c = COLOR(l), out = [], X = (x) => flip(x, up);
    const bar = (a, b, y, h, f, more) => rect(Math.min(X(a), X(b)), y, Math.abs(b - a), h, f, more);
    // What is left of its trip to me, in the line's own color.
    const go = seen[0] ? Math.min(SW, xOf(seen[0].d)) : STOP;
    if (seen[0]) { out.push(bar(STOP, go, ROAD, 24, lane)); for (let x = STOP + 22; x < go - 9; x += 19) out.push(`<path d="M${X(x + 3).toFixed(1)} ${ROAD + 7}L${X(x - 2).toFixed(1)} ${ROAD + 12}L${X(x + 3).toFixed(1)} ${ROAD + 17}" fill="none" stroke="${onLane}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>`); }
    if (l.kind !== 'bus') out.push(rect(0, ROAD + 6, SW, 1.5, '#2f3739'), rect(0, ROAD + 18, SW, 1.5, '#2f3739'));
    const wires = l.kind === 'metro' && /^[MLBP]/.test(l.id) ? [] : l.kind === 'bus' ? (seen.some(x => x.art === 'pole') || ['59', '66', '75'].includes(l.id) ? [.02, .06] : []) : [.035];
    for (const w of wires) out.push(rect(0, WHEEL - CAR * 60 / 132 * (.95 - w), SW, .9, DARK, 'opacity=".75"'));
    // My stop: the shelter, somebody waiting, and the pole that carries its name.
    out.push(`<g transform="${up ? '' : `translate(${SW} 0) scale(-1 1)`}"><rect x="5" y="146" width="36" height="${ROAD - 147}" fill="#dff0f3" opacity=".9" stroke="${DARK}" stroke-width="1.300"/><rect x="1" y="141" width="45" height="6" rx="2" fill="#8a1f2b" stroke="${DARK}" stroke-width="1.300"/><rect x="9" y="180" width="13" height="3" fill="#6b4a35"/><circle cx="30" cy="160" r="4.600" fill="#8d5a3b" stroke="${DARK}" stroke-width="1"/><path d="M24 ${ROAD - 9}V172Q24 165.500 30 165.500T36 172V${ROAD - 9}Z" fill="#1f5136" stroke="${DARK}" stroke-width="1"/><path d="M27.500 ${ROAD - 9}V${ROAD}M32.500 ${ROAD - 9}V${ROAD}" stroke="${DARK}" stroke-width="3"/><rect x="${STOP - 2}" y="44" width="4" height="${ROAD - 40}" fill="#8a1f2b" stroke="${DARK}" stroke-width=".8"/></g>`);
    // A name on the tunnel, so it never looks like a building.
    { const under = (i) => below(l, l.rows[at + dir * i]?.[0] || '\u0000') && !!l.rows[at + dir * i]; let a = null; for (let i = 0; i <= reach; i++) { const on = under(i) && under(i + 1); if (on && a == null) a = i; if (a != null && (!on || i === reach)) { const x0 = Math.max(xOf(a), a ? 0 : STOP), x1 = Math.min(SW, xOf(on ? i + 1 : i)); if (x1 - x0 > 52) out.push(`<text class="lit" x="${X((x0 + x1) / 2).toFixed(1)}" y="154" text-anchor="middle" font-size="12.500" font-weight="800">Tunnel</text>`); a = null; } } }
    // Every stop on the way is a dot on the road.
    for (let i = 1; i <= Math.min(left, reach); i++) out.push(`<circle cx="${X(xOf(i)).toFixed(1)}" cy="${ROAD + 12}" r="${B < 15 ? 2.6 : 4.6}" fill="#fff" stroke="${DARK}" stroke-width="${B < 15 ? 1.1 : 1.8}"/>`);
    out.push(`<circle cx="${X(STOP)}" cy="${ROAD + 12}" r="8" fill="#fff" stroke="#8a1f2b" stroke-width="4"/>`);
    // The vehicles, far to near, nose exactly where it is.
    const drawn = seen.filter(x => xOf(x.d) < SW - 6).slice(0, 5); for (const x of [...drawn].reverse()) out.push(`<g style="--lane:${c[2] || c[0]}"${x.clock ? ' class="ghost"' : ''}>${ART.at(kindOf(l, x.art), X(xOf(x.d) + CAR / 2), WHEEL, CAR, !up)}</g>`);
    // How soon, over each one. The next one is large.
    const next = all.slice().sort((a, b) => a.sec - b.sec), inView = (x) => x.d != null && xOf(x.d) < SW - 6;
    const sayOf = (x) => x.why ? x.why.say : x.v ? away(x.v.pos, at) : x.turning ? 'Turning Around' : 'Not Out Yet', box = (x0, y, w, h, main) => `<rect x="${Math.min(X(x0), X(x0 + w)).toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${h}" rx="${main ? 11 : 8}" fill="${main ? '#f7f2e2' : '#fff'}" stroke="${DARK}" stroke-width="1.800"/>`;
    const words = (cx, y, big, small, main, bad) => `<text x="${cx.toFixed(1)}" y="${y + (main ? 27 : 16)}" text-anchor="middle" font-size="${main ? 27 : 14.5}" font-weight="800">${big}</text>${small ? `<text x="${cx.toFixed(1)}" y="${y + (main ? 42 : 30)}" text-anchor="middle" font-size="${main ? 12.5 : 11}" font-weight="700" ${bad ? 'fill="#a3161f"' : ''}>${esc(small)}</text>` : ''}`;
    if (!next.length) out.push(`<rect x="${SW / 2 - 78}" y="64" width="156" height="32" rx="9" fill="#f7f2e2" stroke="${DARK}" stroke-width="1.800"/><text x="${SW / 2}" y="85" text-anchor="middle" font-size="15" font-weight="800">None on the Way</text>`);
    const far = next.slice(0, 3).find(x => !inView(x)), farMain = far && far === next[0], tFar = far && (far.clock || mins(far.sec, far.plus)); let farSay = far && (far.clock ? 'Scheduled' : far.v && !farMain ? l.rows[Math.max(0, Math.min(l.rows.length - 1, Math.round(far.v.pos)))][0] : sayOf(far)), farW = 0;
    if (far) { const size = () => Math.min(150, Math.max(wide(tFar, farMain ? 27 : 14.5), farSay ? wide(farSay, farMain ? 12.5 : 11) : 0) + 34); farW = size(); const room = SW - 34 - $('sign').offsetWidth * SW / ($('scene').clientWidth || SW); if (!farMain && (farW > room || wide(farSay, 11) > 116)) { farSay = ''; farW = size(); } }
    const stopAt = farMain ? SW - 14 - farW : SW - 6;
    let edge = 6; next.slice(0, 4).filter(inView).forEach((x) => {
        const main = x === next[0], t = x.clock || mins(x.sec, x.plus), under = x.clock ? (main ? 'Scheduled' : '') : main ? (t === 'Now' && !x.why ? 'At Your Stop' : sayOf(x)) : x.why?.bad ? x.why.say : '', w = Math.max(wide(t, main ? 27 : 14.5), wide(under, main ? 12.5 : 11)) + (main ? 24 : 16), h = main ? 50 : under ? 37 : 24, y = 104 - h, mid = Math.min(SW - 30, xOf(x.d) + CAR / 2), x0 = Math.max(edge, Math.min(stopAt - w, mid - w / 2)); if (x0 + w > stopAt + 1) return; edge = x0 + w + 6;
        const p = Math.max(x0 + 14, Math.min(x0 + w - 14, mid)), roof = WHEEL - CAR * .37;
        out.push(`<path d="M${X(p - 7).toFixed(1)} ${y + h - 1}L${X(Math.max(p - 18, Math.min(p + 18, mid))).toFixed(1)} ${Math.min(roof, y + h + 16).toFixed(1)}L${X(p + 7).toFixed(1)} ${y + h - 1}Z" fill="${main ? '#f7f2e2' : '#fff'}" stroke="${DARK}" stroke-width="1.800" stroke-linejoin="round"/>`, box(x0, y, w, h, main), rect(X(p) - 6, y + h - 2.2, 12, 2.6, main ? '#f7f2e2' : '#fff'), words(X(x0 + w / 2), y, t, under, main, x.why?.bad));
    });
    if (far) {
        const main = farMain, t = tFar, under = farSay, w = farW, h = main ? 50 : under ? 38 : 24, x0 = SW - 8 - w, y = main ? 54 : under ? 8 : 15;
        out.push(box(x0, y, w, h, main), words(X(x0 + (w - 14) / 2), y, t, under, main), `<path d="M${X(x0 + w - 14).toFixed(1)} ${y + h / 2 - 6}L${X(x0 + w - 8).toFixed(1)} ${y + h / 2}L${X(x0 + w - 14).toFixed(1)} ${y + h / 2 + 6}" fill="none" stroke="${DARK}" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
    // The names under the road: mine, then the street each vehicle is at, then as many others as fit.
    const taken = [[0, STOP + 34]], names = drawn.map(x => Math.round(x.d)).concat(Array.from({ length: Math.min(left, reach) }, (_, i) => i + 1)), done = new Set();
    out.push(`<text x="${X(STOP - 8)}" y="${ROAD + 42}" text-anchor="middle" font-size="12.500" font-weight="800" fill="#8a1f2b">Your Stop</text>`);
    names.forEach((i, k) => { const n = l.rows[at + dir * i]?.[0]; if (!i || !n || done.has(i)) return; const big = k < drawn.length, fs = big ? 12.5 : 11, w = wide(n, fs) + 8, x0 = Math.max(0, Math.min(SW - 4 - w, xOf(i) - w / 2)); if (xOf(i) > SW || taken.some(([a, b]) => x0 < b && a < x0 + w)) return; done.add(i); taken.push([x0, x0 + w]);
        out.push(`<path d="M${X(xOf(i)).toFixed(1)} ${ROAD + 25}V${ROAD + 30}" stroke="${DARK}" stroke-width="1.500"/><text x="${X(x0 + w / 2).toFixed(1)}" y="${ROAD + 42}" text-anchor="middle" font-size="${fs}" font-weight="${big ? 800 : 600}">${esc(n)}</text>`); });
    $('near-lane').innerHTML = out.join('');
}
function openLine(id, car) {
    line = LINES[id]; const l = line;
    [mine, way] = stops[id] || [null, null]; finding = '';   // nothing is chosen for the rider
    document.querySelector('#line').style.cssText = paint(l);
    $('badge').textContent = badge(l); $('line-name').textContent = l.kind === 'bus' ? 'Bus' : l.name; $('line-name').style.fontSize = l.name && l.name.length > 16 && l.kind !== 'bus' ? '.86rem' : '';
    for (const box of [$('ways'), $('strip-head')]) { const [u, d] = box.children, put = (el, a, b) => { el.querySelector('b').textContent = a; el.querySelector('span').textContent = b; }; put(u, `\u25B2 ${l.upName}`, `To ${l.top}`); put(d, `\u25BC ${l.downName}`, l.kind === 'rail' ? `From ${l.top}` : `To ${l.bottom}`); }
    $('timed').hidden = !NOGPS.includes(id); $('line').classList.toggle('timetable', NOGPS.includes(id));
    $('key-slow').hidden = !DATA.slow[id]; $('key-turn').hidden = !l.rows.some(r => r[7] === 1 || r[7] === 3); $('key-side').hidden = !l.rows.some(r => r[7] === 2); pretend = null; refresh(); $('scroll-one').scrollTop = 0; if (chase || (st && st.host === 'map')) { clearTimeout(soon); chase = null; } document.body.dataset.view = 'one'; sceneKey = ''; spotAt = null; shownCar = null; nearCam = null;
    drawLine();
}
const stopName = (l, i) => l.rows[i][0] + (l.rows[i][3] ? ' & ' + l.rows[i][3] : '');
function choose(row) {                          // a stop is picked. At the end of a line there is only one way to go.
    if (atEnd()) way = null; mine = row; const n = line.rows.length - 1; if (mine === 0) way = 0; else if (mine === n) way = 1; stops[line.id] = [mine, way]; finding = ''; $('scroll-one').scrollTop = 0; drawLine();
}
const atEnd = () => mine === 0 || mine === line.rows.length - 1;   // the way was the only one there, so the next stop asks again
function drawLine() {
    const l = line, up = !!way, step = mine == null ? 'stop' : way == null ? 'way' : 'all'; $('line').dataset.step = step; if (mine != null) stops[l.id] = [mine, way];
    $('mystop-2').textContent = mine == null ? '' : l.rows[mine][0]; $('mystop').textContent = mine == null ? '' : l.rows[way == null ? mine : boards(l, mine, up)][0]; $('sign').classList.toggle('right', !up && look === 'side');
    $('strip-title').textContent = step === 'stop' ? 'Pick Your Stop' : NOGPS.includes(l.id) ? 'The Whole Line, From the Timetable' : 'The Whole Line'; $('find').value = finding; $('key').hidden = step === 'stop' || [...$('key').children].every(x => x.hidden);
    $('ways').children[0].className = 'up' + (way === 0 && step === 'all' ? '' : ' on'); $('ways').children[1].className = 'down' + (way && step === 'all' ? '' : ' on');
    const slow = DATA.slow[l.id] || {}, isSlow = (u, r) => slow[`${u}:${r}`] != null || slow[`${u}:${r + 1}`] != null;
    const mark = (t) => (t ? `<svg class="turn" viewBox="0 0 20 20" role="img" aria-label="${t === 2 ? 'Siding' : 'Turnaround'}">${t === 2 ? '<path d="M10 18V2M10 15c5-1 5-9 0-10"/>' : '<path d="M6 18V8a4 4 0 0 1 8 0v7M11 12l3 3.500 3-3.500"/>'}</svg>` : '');
    let street = 0; const many = new Set(l.rows.map(r => r[3]).filter(Boolean)).size > 1;
    $('strip').innerHTML = l.rows.map((r, i) => { let h = ''; if (many && r[3] && r[3] !== street && l.rows[i + 1]?.[3] === r[3]) { street = r[3]; h = `<div class="stop street"><i class="lane up"></i><i class="lane down"></i><b>${esc(street)}</b></div>`; }
        if (l.one && l.one[i] !== (l.one[i - 1] || 0) && i < l.rows.length - 1) h += l.one[i] ? '' : '<div class="stop street"><i class="lane up"></i><i class="lane down"></i><b>Two Tracks</b></div>';
        const after = l.one && l.one[i] && !l.one[i - 1] ? '<div class="stop street"><i class="lane up"></i><i class="lane down"></i><b>One Shared Track</b></div>' : '';
        return `${h}<div class="stop${i === 0 || i === l.rows.length - 1 ? ' end' : ''}${i === mine ? ' mine' : ''}" data-row="${i}"><i class="lane up${r[1] ? '' : ' none'}${isSlow(1, i) ? ' slow' : ''}"></i><i class="lane down${r[2] ? '' : ' none'}${isSlow(0, i) ? ' slow' : ''}"></i><span class="who up"></span><button type="button">${esc(r[0])}${mark(r[7])}</button><span class="who down"></span><span class="riders"></span></div>${after}`; }).join('');
    search(); sceneKey = ''; moveLine();
}
function search() { const want = finding.trim().toLowerCase(); let some = 0; for (const el of $('strip').children) { const r = line.rows[el.dataset.row], hit = !want || (r && stopName(line, +el.dataset.row).toLowerCase().includes(want)); el.hidden = !hit; if (hit) some++; } $('none').hidden = !!some; }
let rowsAre = ''; const inPic = (x) => (look === '3d' && x.v && shownV && x.v.car === shownV.car ? '<small class="in-pic">In the Picture</small>' : ''), pickOf = (x, c) => `class="${c}${inPic(x) ? ' shown' : ''}"${x.v ? ` data-car="${esc(carKey(x.v))}" tabindex="0" role="button"` : ''}`;
// a train as it really is today: one box a car with its own number, the front car first
const carsOf = (v) => { const n = v && !v.car.sched && LINES[v.car.l].kind === 'rail' && CARSON[v.car.no]; if (!n) return ''; const a = v.car.up ? n : [...n].reverse(); return `<span class="cars ${v.car.up ? 'up' : 'down'}" role="img" aria-label="${n.length} Car${n.length > 1 ? 's' : ''}: ${n.map(esc).join(', ')}">${a.map(x => `<b>${/^\d+$/.test(x) ? x : ''}</b>`).join('')}</span>`; };
function moveLine() {
    if (!line) return; const l = line, dead = NOGPS.includes(l.id); moveStrip();
    const count = (u) => outOn(l.id).filter(v => !!v.car.up === u).length; [...$('ways').children].forEach((el, i) => { el.querySelector('em').textContent = `${count(!i)} ${dead ? 'Scheduled' : 'Out'}`; });
    if (mine == null) return;
    if (way == null) { [...$('which').children].forEach((el, i) => { const u = !i, x = comingTo(l, mine, u).list[0]; el.querySelector('em').textContent = !x ? 'None' : x.clock || mins(x.sec, x.plus); el.querySelector('small').textContent = !x ? 'On the Way' : boards(l, mine, u) !== mine ? `At ${l.rows[boards(l, mine, u)][0]}` : dead ? 'Scheduled' : 'Next One'; el.querySelector('b').textContent = `${u ? '\u25B2' : '\u25BC'} ${u ? l.upName : l.downName}`; el.querySelector('span').textContent = u || l.kind !== 'rail' ? `To ${u ? l.top : l.bottom}` : `From ${l.top}`; }); return; }
    const up = !!way, { at, list } = comingTo(l, mine, up), first = list[0];
    moveView(l, at, up, list); $('sign').classList.toggle('right', !up && look === 'side'); if (look === 'side') moveStreet(l, at, up, list);
    const rows = !first ? '<li class="nothing">Nothing on the Way Now</li>' : list.slice(0, 3).map(x => {
        const where = x.v ? l.rows[Math.max(0, Math.min(l.rows.length - 1, Math.round(x.v.pos)))][0] : x.turning ? 'Turning Around' : 'Not Out Yet', lateBy = x.v ? Math.round(behind(x.v.car) / 60) : 0, note = x.why ? `<small${x.why.bad ? ' class="still"' : ''}>${esc(x.why.say)}</small>` : lateBy >= 4 ? `<small>${lateBy} Min Late</small>` : '';
        const long = where.length > 12 ? ' class="long"' : '', count = x.v?.car.seats == null ? aboard(usual(l, at, up)) : seats(x.v.car.seats); if (x.clock) return `<li ${pickOf(x, 'timed')}><time>${x.clock}</time><span class="pic ghost">${ART.alone(kindOf(l, x.art), !up)}</span><p${long}>${esc(where)}<small>${esc(x.name)}</small>${inPic(x)}</p><span class="seats"><b class="usual">${mins(x.sec)}</b>Scheduled</span></li>`;
        return `<li ${pickOf(x, count ? '' : 'free')}><time>${mins(x.sec, x.plus)}</time><span class="pic">${ART.alone(kindOf(l, x.art), !up)}</span><p${long}>${esc(where)}<small>${/block|sched/i.test(x.no) ? 'Scheduled' : '#' + esc(x.no)}</small>${note || inPic(x)}</p>${count ? `<span class="seats">${count}</span>` : ''}${carsOf(x.v)}</li>`; }).join('');
    if (rows !== rowsAre) { rowsAre = rows; $('next').innerHTML = rows; }
    $('pretend').hidden = dead || l.kind === 'rail' || (!pretend && !first?.v); $('pretend').textContent = pretend ? 'Stop Pretending' : l.kind === 'bus' ? 'Pretend This Bus Is Stopped' : 'Pretend the Track Is Blocked';
}
const TIP = Object.fromEntries(Object.entries({ n: -90, s: 90 }).map(([k, a]) => [k, `<svg class="tip ${k}" viewBox="-7 -7 14 14" aria-hidden="true"><path transform="rotate(${a})" d="M5.500 0L-3.500 -5.500V5.500Z"/></svg>`]));
function moveStrip() {
    const l = line;   // the line runs up and down here, whatever the compass says: going up shows the back, coming down shows the front
    const here = {}; for (const v of outOn(l.id)) (here[Math.round(v.pos)] ||= []).push(v);
    for (const el of $('strip').querySelectorAll('[data-row]')) { const r = +el.dataset.row, all = here[r] || [], u = all.filter(v => v.car.up), d = all.filter(v => !v.car.up); if (!all.length && !el.dataset.on) continue; el.dataset.on = all.length ? 1 : '';
        el.classList.toggle('hu', !!u.length); el.classList.toggle('hd', !!d.length); const say = (v) => v.car.sched ? (v.car.no === 'Train' ? '' : v.car.no) : `#${esc(v.car.no)}${v.car.seats != null && !why(v)?.bad ? `<small>${SEATS[v.car.seats]}</small>` : why(v)?.say ? `<small>${esc(why(v).short || why(v).say)}</small>` : behind(v.car) >= 240 ? `<small>${Math.round(behind(v.car) / 60)} Min Late</small>` : ''}`;
        el.children[2].innerHTML = u.slice(0, 1).map(say).join(''); el.children[4].innerHTML = d.slice(0, 1).map(say).join('');
        el.children[5].innerHTML = [...u.map((v, i) => [v, 'up', i]), ...d.map((v, i) => [v, 'down', i])].map(([v, c, i]) => `<span class="rider ${c}${v.car.sched ? ' ghost' : ''}" style="margin-top:${((v.pos - r) * 31 - i * 14).toFixed(0)}px">${TIP[v.car.up ? 'n' : 's']}${ART.face(kindOf(l, v.car.art), !!v.car.up)}</span>`).join(''); }
}

// ---------- 3D everywhere ----------
// Every trolley and train line has its real street in 3D. Buses off the G and T get a close camera on the same map.
const WORLD3 = new Set(THREE.worlds), netOf = (id) => WORLD3.has(id) ? id : '', STREET = { test: (id) => /^(G|T[1-5])$/.test(id) || WORLD3.has(id) }, noOf = (v) => v.car.sched ? 'S' + v.car.times[0][1] : v.car.no, wayNo = (id, up) => (id === 'G' ? +!up : +!!up), three0 = DATA.t0 - DATA.t3;   // the two pages count from slightly different seconds
const in3D = (v) => v && !v.held && !v.stray && !pretend && STREET.test(v.car.l) && (THREE.cars[`${v.car.l} ${noOf(v)}`] || []).find(([d, a, b]) => d === wayNo(v.car.l, v.car.up) && tau >= a && tau < b - 30);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), CLOSE = .32, WINDOW = .3;
// Behind one vehicle, looking where it goes. At a stop, looking at where the next one comes from.
function camBehind(id, pos, up, m, off = 0, back = 0) { const c = C[id], d = c.dist(pos), f = up ? -1 : 1, a = REAL.along(c, d - f * 30), b = REAL.along(c, d + f * 110), q = REAL.along(c, d); let dx = b.x - a.x, dy = b.y - a.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; if (back) { dx = -dx; dy = -dy; } return { x: q.x + dx * off * m, y: q.y + dy * off * m, m, turn: Math.atan2(-dx, dy), tilt: 1.18 }; }
const camAfter = (v, m, off) => { const s = v.stray; return s ? { x: s.x + s.dx * off * m, y: s.y + s.dy * off * m, m, turn: Math.atan2(-s.dx, s.dy), tilt: 1.18 } : camBehind(v.car.l, v.pos, v.car.up, m, off); };
function easeCam(cam, to, dt) { const k = (r) => (calm.matches ? 1 : 1 - Math.exp(-dt * r)); cam.x += (to.x - cam.x) * k(5); cam.y += (to.y - cam.y) * k(5); cam.m *= (to.m / cam.m) ** k(2.6); cam.turn += wrap(to.turn - cam.turn) * k(2.2); cam.tilt += (to.tilt - cam.tilt) * k(2.6); }

// The big map, riding behind one vehicle.
let chase = null;
function follow(v, m = CLOSE) { cancelAnimationFrame(glide); whole = false; picked = { car: carKey(v) }; chase = { key: picked.car, m, last: performance.now() }; drawCard(); if (calm.matches) { ride(performance.now()); settle(); } }
function ride(n) { const v = now.find(x => carKey(x) === chase.key); if (!v) { chase = null; return settle(); } const dt = Math.min(.1, (n - chase.last) / 1000); chase.last = n; easeCam(V, camAfter(v, chase.m, -REAL.vh * .1), dt); keep(); moving = n; }
const letGo = () => { if (!chase) return; chase = null; clearTimeout(soon); drawCard(); };
const backToMap = () => { letGo(); const p = pickedAt() || V; fly({ x: p.x, y: p.y, m: 5, turn: HOME.turn, tilt: flatten ? 0 : HOME.tilt }, false, 900); setTimeout(() => picked && clear(), 950); };

// The street, one frame, kept alive and steered: small on a line's page, or over the whole phone.
let st = null, soon = 0;
const post = (o) => st?.el.contentWindow?.postMessage(o, '*'), full3 = () => !!(st && st.full);
const etaOf = (v, my) => { if (!v || !my) return null; const { at, list } = comingTo(LINES[my.l], my.row, my.up), x = list.find(x => x.v && x.v.car === v.car); return x ? { min: mins(x.sec, x.plus), away: away(x.v.pos, at) } : null; };
const myStop = (id, row, up) => { const l = LINES[id], at = boards(l, row, up), q = placeOf(id, at); return { l: id, d: wayNo(id, up), row, up: !!up, x: q.x, z: -q.y, n: l.rows[at][0] }; };
const seeOf = (v, my, mode, win) => ({ l: v.car.l, no: noOf(v), d: wayNo(v.car.l, v.car.up), clock: tau + three0, my, eta: etaOf(v, my), mode, win: win ? 1 : 0 });
function street(host, see, full) {
    if (st && (st.host !== host || st.net !== netOf(see.l))) { st.el.remove(); st = null; }
    if (!st) { const el = document.createElement('iframe'); el.className = 'three'; el.title = 'The Street in 3D'; el.src = `city-3d/index.html#net=${netOf(see.l)}&in=1&line=${see.l}&car=${encodeURIComponent(see.no)}&d=${see.d}&from=${Math.round(see.clock)}&view=${see.mode}`; st = { el, host, net: netOf(see.l), sig: '', told: 0 }; (host === 'map' ? $('map').closest('.phone') : $('near')).append(el); }
    st.full = !!full; st.el.classList.toggle('full', st.full); $('picture').classList.toggle('full', host === 'line' && st.full); show3(see); wake(); if (full && st.ready) st.el.focus();
}
function show3(see) { st.see = see; const sig = JSON.stringify([see.l, see.no, see.d, see.mode, see.win, see.my && see.my.n, see.my && see.my.d]); if (!st.hello || sig === st.sig) return; st.sig = sig; post({ see: { ...see, clock: tau + three0 } }); }
function wake() {
    if (!st) return; const on = !!st.ready && (st.full || (st.host === 'line' && windowOn() && inStreet)); if (on && !st.on && st.wait > performance.now()) { setTimeout(wake, st.wait - performance.now() + 5); return; }   // the dive finishes first
    if (on !== !!st.on) { st.on = on; st.ago = performance.now(); st.el.classList.toggle('on', on); post({ rest: !on }); }
    if (on && performance.now() - st.told > 900) { st.told = performance.now(); const c = st.see, v = now.find(x => x.car.l === c.l && noOf(x) === c.no && wayNo(c.l, x.car.up) === c.d); post({ sync: { clock: tau + three0, eta: etaOf(v, c.my) } }); }
}
addEventListener('message', (e) => {
    if (!st || e.source !== st.el.contentWindow || !e.data) return; const { hello3D, ready3D, car3D, close3D, go3D, out } = e.data; if (go3D) { const v = any3D(go3D); if (v) { const host = st.host; if (host === 'line') openLine(go3D); street(host, seeOf(v, null, 'ride'), true); } return; }
    if (hello3D) { st.hello = true; show3(st.see); } if (ready3D) { st.ready = true; wake(); if (st.full) { chase = null; st.el.focus(); } }
    if (car3D && (car3D.l !== st.see.l || car3D.no !== st.see.no || car3D.d !== st.see.d)) { const my = st.my && st.my.l === car3D.l && st.my.d === car3D.d ? st.my : null; st.see = { ...st.see, ...car3D, my }; st.sig = ''; st.told = 0; show3({ ...st.see, mode: undefined }); }
    if (close3D) leave3(out);
});
function leave3() {
    const c = st.see, v = now.find(x => x.car.l === c.l && noOf(x) === c.no && wayNo(c.l, x.car.up) === c.d); st.full = false; st.el.classList.remove('full'); $('picture').classList.remove('full');
    if (st.host === 'line') { if (v && c.l !== line.id) openLine(c.l); else if (v) { shownCar = carKey(v); if (way != null) spotAt = null; } st.sig = ''; wake(); return tick(); }
    chase = null; if (v) { picked = { car: carKey(v) }; Object.assign(V, camAfter(v, .6, 0)); V.tilt = 1; keep(); } wake(); drawCard(); settle(); backToMap();
}
// From the map: the camera dives behind it while the street loads, and the street takes over.
function toStreet(v, my, mode = 'ride') { if (!in3D(v)) return follow(v); clearTimeout(soon); const begun = performance.now(), known = stops[v.car.l]; my = my || (known && known[1] != null && !!known[1] === !!v.car.up ? myStop(v.car.l, known[0], known[1]) : null); if (mode === 'ride') follow(v, .3); soon = setTimeout(() => { if (mode === 'ride' && !chase) return; const see = seeOf(v, my, mode); street('map', see, true); st.my = my; st.wait = begun + 1250; wake(); }, st?.host === 'map' && st.ready ? 700 : 450); }
const nearest = (list) => list.map(v => { const q = spotOf(v); return [Math.hypot(q.x - V.x, q.y - V.y), v]; }).sort((a, b) => a[0] - b[0])[0]?.[1];
const any3D = (id) => { const l = now.filter(v => (!id || v.car.l === id) && in3D(v)), t = l.filter(v => !isBus(v.car.art)), r = t.filter(v => !v.car.sched); return nearest(r.length ? r : t.length ? t : l); };   // live before timetable, a trolley before a bus
// A stop in 3D: where to wait, and what is coming.
function stopIn3D(s) {
    const on = (s.meets > 1 ? ALL.filter(x => x.group === s.group) : [s]).flatMap(x => x.on).filter(([id]) => STREET.test(id)); let best = null;
    for (const [id, k] of on) for (const up of [true, false]) { const x = comingTo(LINES[id], k, up).list.find(x => in3D(x.v)); if (x && (!best || x.sec < best.sec)) best = { sec: x.sec, v: x.v, id, k, up }; }
    letGo(); fly({ x: s.x, y: s.y, m: .45, tilt: 1.12 }, false, 1000); if (best) toStreet(best.v, myStop(best.id, best.k, best.up), 'stop'); else { const o = on.find(([id]) => WORLD3.has(id)); if (o) stationOnly(o[0], o[1], 'map'); }
}
// Zooming in past the closest the map goes: down to the street, or in behind whatever is there.
function deeper(sx, sy) { if (full3() || chase) return false; const c = CARSAT.filter(c => !c.dot).map(c => { const p = REAL.spot(c.x, c.y, c.z); return [Math.hypot(p[0] - sx, p[1] - sy) - (in3D(c.v) ? 90 : 0), c.v]; }).sort((a, b) => a[0] - b[0])[0]; if (!c || c[0] > 230) return false; toStreet(c[1]); return true; }

// ---- The picture on a line's page: 3D, or the street from the side ----
let look = '3d', spotAt = null, shownCar = null, shownV = null, inStreet = false, nearCam = null, nearKey = '', nearAt = 0;
const windowOn = () => { if (look !== '3d' || $('line').dataset.step !== 'all' || full3()) return false; const r = $('near').getBoundingClientRect(), b = $('scroll-one').getBoundingClientRect(); return r.width > 0 && r.bottom > b.top + 30 && r.top < b.bottom - 30; };
function moveView(l, at, up, list) {
    const out = list.slice(0, 3).filter(x => x.v), x = out.find(x => carKey(x.v) === shownCar) || (shownCar = null, out[0]) || list.find(x => x.v); shownV = x ? x.v : null; const mode = shownV && spotAt !== 'stop' ? 'ride' : 'stop';
    for (const b of $('at').children) { b.setAttribute('aria-pressed', b.dataset.at === mode); if (b.dataset.at === 'ride') b.disabled = !shownV; } for (const b of $('look').children) b.setAttribute('aria-pressed', b.dataset.look === look); $('picture').dataset.look = look;
    if (full3()) return; if (look !== '3d') { inStreet = false; return wake(); }
    const car = in3D(shownV) ? shownV : mode === 'stop' && STREET.test(l.id) && !pretend ? now.find(v => v.car.l === l.id && in3D(v)) || now.find(v => in3D(v)) : null; inStreet = !!car;
    if (car) { const my = myStop(l.id, mine, up); if (st?.host !== 'map' || !st.full) { street('line', seeOf(car, my, mode, true)); st.my = my; } } else wake();
}
// The close camera, in the small window, for the lines without a street. It also covers the seconds the street takes to load.
function drawNear(n) {
    if (!windowOn() || (st?.host === 'line' && st.on && performance.now() - st.ago > 500)) return; const cv = $('close'), w = cv.clientWidth, h = cv.clientHeight, l = line, up = !!way, at = boards(l, mine, up); if (!w) return;
    const go = shownV && spotAt !== 'stop', key = go ? carKey(shownV) : `${l.id} ${at} ${up}`, to = go ? camAfter(shownV, WINDOW, h * .16) : camBehind(l.id, at, up, WINDOW, h * .3, 1);
    if (key !== nearKey || !nearCam) { nearCam = { ...to }; nearKey = key; } else easeCam(nearCam, to, Math.min(.1, (n - nearAt) / 1000)); nearAt = n;
    const bus = l.kind === 'bus', g = cv.getContext('2d'); if (bus && roadOf !== l.id) { roadOf = l.id; REAL.setRoads([l.id], 'road1'); }
    REAL.shot(g, w, h, nearCam, (copy) => {
        REAL.draw(fleetNow(l.id), bus && [.98, [20, 33, 26, 1], .7, [20, 129, 157, 1], 'road1']); copy(); g.lineJoin = 'round'; g.textBaseline = 'middle'; g.textAlign = 'left'; const used = [[0, h - 54, w, h], [0, 0, $('sign').offsetWidth + 14, 48]], mid = Math.round(go ? shownV.pos : at); let did = false;
        for (const i of [at, ...Array.from({ length: 13 }, (_, k) => mid + (k % 2 ? 1 : -1) * Math.ceil(k / 2))]) { const r = l.rows[i]; if (!r || (i === at && did)) continue; const q = placeOf(l.id, i), p = REAL.spot(q.x, q.y, q.z), me = i === at; if (!(p[2] > .16) || p[0] < 4 || p[0] > w || p[1] < 12 || p[1] > h) continue; if (me) did = true;
            const k = Math.min(1.15, Math.max(.72, p[2])), R = REAL.W * p[2] / nearCam.m; if (bus || me) { g.beginPath(); g.ellipse(p[0], p[1], Math.max(4, R * .5), Math.max(2.4, R * .26), 0, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = me ? 3.4 : 2; g.strokeStyle = me ? '#8a1f2b' : DARK; g.stroke(); }
            g.font = `800 ${(13 * k).toFixed(1)}px ${FONT}`; const t = r[0], tw = g.measureText(t).width, x = Math.min(p[0] + R + 8, w - tw - 9), b = [x - 6, p[1] - 11, x + tw + 6, p[1] + 11]; if (used.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue; used.push(b);
            if (me) { g.fillStyle = '#8a1f2b'; g.strokeStyle = DARK; g.lineWidth = 1.5; g.beginPath(); g.roundRect(b[0], b[1], b[2] - b[0], 22, 6); g.fill(); g.stroke(); g.fillStyle = '#fff'; } else { g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText(t, x, p[1]); g.fillStyle = DARK; } g.fillText(t, x, p[1] + .5); if (me) waiting(g, p[0], p[1], R, k); }
        // The streets around it, by name.
        STREETS ||= REAL.streets(); let said = 0; const seen = new Set(), wide2 = w * nearCam.m * 5; for (const o of STREETS) { if (said > 4 || seen.has(o.n)) continue; let a = null; for (const q of o.p) { const b = Math.abs(q[0] - nearCam.x) < wide2 && Math.abs(q[1] - nearCam.y) < wide2 ? REAL.spot(q[0], q[1]) : null; if (a && b && a[2] > .12 && b[2] > .12) { g.font = `700 11px ${FONT}`; const t = o.n, tw = g.measureText(t).width, len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len > tw * .8) for (const f of [.5, .25, .75]) { const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f; let r = Math.atan2(b[1] - a[1], b[0] - a[0]); if (Math.abs(r) > Math.PI / 2) r += Math.PI; const ex = Math.abs(Math.cos(r)) * tw / 2 + 5, ey = Math.abs(Math.sin(r)) * tw / 2 + 8, c = [x - ex, y - ey, x + ex, y + ey]; if (c[0] < 2 || c[2] > w - 2 || c[1] < 4 || c[3] > h - 56 || used.some(u => c[0] < u[2] && c[2] > u[0] && c[1] < u[3] && c[3] > u[1]) || onTrackAt(x, y, tw)) continue; used.push(c); seen.add(t); said++; g.save(); g.translate(x, y); g.rotate(r); g.textAlign = 'center'; g.lineWidth = 3.4; g.strokeStyle = '#fff'; g.strokeText(t, 0, 0); g.fillStyle = '#2e3d36'; g.fillText(t, 0, 0); g.restore(); break; } } if (seen.has(o.n)) break; a = b; } }
    });
}
let roadOf = '';
// A street name never lies across the line itself.
const onTrackAt = (x, y, tw) => { const g = REAL.ground(x, y), c = C[line.id], pos = shownV && spotAt !== 'stop' ? shownV.pos : mine, d = c.dist(pos); for (let k = -160; k < 420; k += 12) { const q = REAL.along(c, d + k * (way ? -1 : 1) * (spotAt === 'stop' || !shownV ? -1 : 1)); if (Math.hypot(q.x - g[0], q.y - g[1]) < REAL.W * 1.2 + tw * .3 * nearCam.m) return true; } return false; };
// Somebody waiting by the sign, the same as in the street view.
function waiting(g, x, y, R, k) { const s = 1.15 * k, a = x - R * 1.25, box = (x, y, w, h, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(a + x * s, y0 + y * s, w * s, h * s, r); g.fill(); }, y0 = y + 2; g.fillStyle = 'rgba(20,33,26,.22)'; g.beginPath(); g.ellipse(a - 5 * s, y0, 17 * s, 5 * s, 0, 0, 7); g.fill(); box(-15, -52, 3, 52, '#8a1f2b'); g.lineWidth = 1.2; g.strokeStyle = DARK; box(-20, -62, 13, 13, '#8a1f2b', 2); box(-16.500, -58.500, 6, 6, '#fff', 1); box(-4, -14, 4, 14, '#1c2530'); box(1, -14, 4, 14, '#1c2530'); box(-5, -30, 11, 18, '#1f5136', 3); box(-3, -38, 7, 8, '#8b5e42', 3); box(-3.500, -40, 8, 5, '#34241c', 2.500); }
$('look').addEventListener('click', (e) => { const b = e.target.closest('[data-look]'); if (!b) return; look = b.dataset.look; sceneKey = ''; moveLine(); });
$('at').addEventListener('click', (e) => { const b = e.target.closest('[data-at]'); if (!b) return; spotAt = b.dataset.at; moveLine(); });
$('bigger').addEventListener('click', () => { if (inStreet && st?.host === 'line') return street('line', { ...st.see, win: 0 }, true); const l = line, v = spotAt !== 'stop' && shownV, at = boards(l, mine, !!way), cam = nearCam || camBehind(l.id, v ? v.pos : at, !!way, WINDOW); document.body.dataset.view = 'all'; REAL.size(); if (l.kind === 'bus' && buses !== 'all' && buses !== l.id) showBuses(l.id); if (v) { Object.assign(V, cam); keep(); follow(v); } else { const q = placeOf(l.id, at); picked = { stop: ALL.find(s => s.on.some(([id, k]) => id === l.id && k === at)) }; if (!picked.stop) picked = null; fly({ x: q.x, y: q.y, m: .6, turn: cam.turn, tilt: 1.1 }, true); } tick(); });
$('next').addEventListener('click', (e) => { const li = e.target.closest('[data-car]'); if (!li) return; shownCar = li.dataset.car; spotAt = null; look = '3d'; moveLine(); $('scroll-one').scrollTo({ top: 0, behavior: 'smooth' }); });
$('next').addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.car) { e.preventDefault(); e.target.click(); } });

// ---------- Start ----------
const icon = { now: '<rect x="5" y="4" width="14" height="14" rx="3"/><path d="M5 11h14M8 21l2-3M16 21l-2-3"/>', all: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.6"/><circle cx="15" cy="17" r="2.6"/>', pick: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>', ride: '<circle cx="6" cy="18" r="2.500"/><circle cx="18" cy="6" r="2.500"/><path d="M8.500 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.500"/>', stats: '<path d="M5 20v-9M12 20V4M19 20v-6"/>' };
const tab = (i, t, on) => `<${on ? 'button type="button" data-home' : 'span'}><svg viewBox="0 0 24 24" aria-hidden="true">${icon[i]}</svg>${t}</${on ? 'button' : 'span'}>`;
for (const nav of document.querySelectorAll('[data-tabs]')) nav.innerHTML = tab('now', 'Running Now') + tab('all', 'All Lines', 1) + `<button type="button" class="go" data-pick aria-haspopup="dialog"><i><svg viewBox="0 0 24 24" aria-hidden="true">${icon.pick}</svg></i>Pick a Line</button>` + tab('ride', 'Directions') + tab('stats', 'Analytics');
$('note').textContent = `Mock-up. Real SEPTA positions from December 31, ${clockAt(0)} to ${clockAt(END)}, sped up. Arrival times weigh SEPTA’s time and the last three trips. The L, the B lines and PATCO run from the timetable.`;
refresh(); drawMap(); wireMap(); drawSheet(); $('n-rail').textContent = ROADX.filter(o => o.rail).length; $('n-trolley').textContent = ROADX.filter(o => !o.rail).length; $('level-switch').addEventListener('click', () => setLevels(flatten)); $('details').addEventListener('click', () => { const open = $('details').getAttribute('aria-expanded') !== 'true'; $('details').setAttribute('aria-expanded', open); $('level-key').hidden = !open; }); if (new URLSearchParams(location.search).get('levels') === '0') setLevels(false, true); if (typeof ResizeObserver === 'function') { let was = REAL.vw; new ResizeObserver(() => { REAL.size(); if (REAL.vw && REAL.vw !== was) { was = REAL.vw; if (!picked) (whole ? everything : home)(true); } if (REAL.vw) { place(true); paintMap(); } }).observe($('map')); }
// The picture at the top of each page opens a trolley in 3D: the one that is out right now on this line, or on any line.
// The 3D button is a picture of the very vehicle it opens. On the map, that vehicle wears a ring.
const SHOTS = 'AIR B1 B2 B3 CHE CHW CYN D1 D2 FOX G L LAN M MED NOR PAO PATCO T1 T2 T3 T4 T5 TRE WAR WIL WTR'.split(' '), still = (el, id) => { if (el.dataset.id !== id) { el.dataset.id = id; el.style.backgroundPosition = `0 ${SHOTS.indexOf(id) / (SHOTS.length - 1) * 100}%`; } };
function offer3D() {
    { const all = any3D(), old = offered && now.find(x => carKey(x) === offered), far = (v) => { const q = spotOf(v); return Math.hypot(q.x - V.x, q.y - V.y); }, v = old && all && in3D(old) && far(old) < far(all) * 1.35 + 40 ? old : all; offered = v ? carKey(v) : null; const b = $('three-all'); b.hidden = !v; if (v) { const l = LINES[v.car.l]; still(b.firstElementChild, l.id); const g = b.lastElementChild; if (g.textContent !== badge(l)) { g.textContent = badge(l); g.style.cssText = paint(l); } b.setAttribute('aria-label', `See the Nearest ${badge(l)} in 3D`); } }
    const b = $('three-one'); if (line.kind === 'bus' || !STREET.test(line.id)) return b.hidden = true; const v = any3D(line.id), word = isTrolley(line) ? 'Trolley' : 'Train'; b.hidden = !v && !WORLD3.has(line.id); if (b.hidden) return; still(b.firstElementChild, line.id); const [t, s] = b.children[1].children; t.textContent = !v ? 'See the Station in 3D' : v.car.sched ? `See ${clockAt(v.car.times[0][1]).replace(/ [AP]M/, '')} ${word}` : `See ${isBus(v.car.art) ? 'Bus' : word} ${v.car.no}`; s.textContent = !v ? `No ${word} Out Now` : `${v.car.sched ? 'Due Near' : 'Now Near'} ${line.rows[Math.max(0, Math.min(line.rows.length - 1, Math.round(v.pos)))][0]}`;
}
const isTrolley = (l) => /^(G|T\d|D\d)$/.test(l.id), stationOnly = (id, k = 0, host = 'line') => street(host, { l: id, no: '', d: wayNo(id, false), clock: tau + three0, my: myStop(id, k, false), eta: null, mode: 'stop', win: 0 }, true);
$('three-all').addEventListener('click', () => { const v = now.find(x => carKey(x) === offered) || any3D(); if (v) toStreet(v); }); $('three-one').addEventListener('click', () => { const v = any3D(line.id); if (v) street('line', seeOf(v, null, 'ride'), true); else stationOnly(line.id); });
document.addEventListener('click', (e) => { const go = e.target.closest('[data-line]'), pick = e.target.closest('[data-pick]'), open = $('sheet').classList.contains('on'); if (pick) return showSheet(open ? null : pick); if (open && (go || e.target.closest('#shade, #sheet .shut, [data-home]'))) showSheet(); if (go) openLine(go.dataset.line); if (e.target.closest('#back, [data-home]')) document.body.dataset.view = 'all'; const row = e.target.closest('[data-row]'); if (row) choose(+row.dataset.row); if (e.target.closest('#sign, #sign-2')) { if (atEnd()) way = null; mine = null; delete stops[line.id]; $('scroll-one').scrollTop = 0; drawLine(); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('sheet').classList.contains('on')) return showSheet(); if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.tag')) { e.preventDefault(); openLine(e.target.dataset.line); } });
$('buses').innerHTML = `<option value="" hidden>Pick a Route</option><option value="all">Every Route</option>${DATA.lines.filter(l => l.kind === 'bus').map(l => `<option value="${l.id}">${badge(l)} ${esc(nameOf(l))}</option>`).join('')}`; let lastRoute = 'all';
const showBuses = (v) => { picked = null; buses = v; if (v) lastRoute = v; $('buses').value = v; $('bus-switch').setAttribute('aria-checked', !!v); $('buses').hidden = !v; refresh(); drawRoads(); tick(); if (v === 'all' || !v) settle(); };
$('buses').addEventListener('change', (e) => showBuses(e.target.value)); $('bus-switch').addEventListener('click', () => showBuses(buses ? '' : lastRoute)); $('find').addEventListener('input', (e) => { finding = e.target.value; search(); }); [...$('which').children].forEach((el, i) => el.addEventListener('click', () => { way = i ? 0 : 1; drawLine(); }));
$('pretend').addEventListener('click', () => { if (pretend) pretend = null; else { const x = comingTo(line, mine, !!way).list.find(x => x.v); if (x) pretend = { car: x.v.car, pos: x.v.pos, t: tau, f: frameNow(), secs: 300 }; } refresh(); sceneKey = ''; moveMap(); moveLine(); });
[...$('ways').children].forEach((el, i) => el.addEventListener('click', () => { if (mine == null) return; way = i ? 0 : 1; drawLine(); }));
function tick() { refresh(); if (full3() && st.on) return wake(); if (chase && calm.matches) ride(performance.now()); moveMap(); moveLine(); if (calm.matches) drawNear(performance.now()); wake(); offer3D(); { const n = [0, 0, 0]; for (const v of now) if (!v.car.sched) n[isBus(v.car.art) || LINES[v.car.l].kind === 'bus' ? 2 : LINES[v.car.l].kind === 'rail' || v.car.l === 'M' ? 1 : 0]++; ['out-trolleys', 'out-trains', 'out-buses'].forEach((id, i) => $(id).textContent = n[i]); } for (const c of document.querySelectorAll('[data-clock]')) c.textContent = clockAt(tau); }
const asked = location.hash.slice(1); openLine(LINES[asked] ? asked : 'G'); if (!LINES[asked]) document.body.dataset.view = 'all';
const t = new URLSearchParams(location.search).get('t'); if (t) tau = +t; buses = new URLSearchParams(location.search).get('buses') || ''; if (buses) showBuses(buses); const at = new URLSearchParams(location.search).get('stop'); const near = new URLSearchParams(location.search).get('zoom'); if (near) { const [m, x, y, a, b] = near.split(',').map(Number); fly({ m, x, y, turn: a || HOME.turn, tilt: b || HOME.tilt }, true); } if (at) { const [a, b] = at.split('.'); mine = +a; way = b ? +b : null; drawLine(); } tick(); if (new URLSearchParams(location.search).get('pretend')) { $('pretend').click(); pretend.secs = 480; const g = +new URLSearchParams(location.search).get('pretend'); tau += g; tick(); }
if (!t) {                                       // the clock runs in small steps, so everything on the map glides; the words change four times a second
    let last = performance.now(), odd = 0; const still = matchMedia('(prefers-reduced-motion: reduce)'), run = () => { const n = performance.now(); tau += Math.min(1, (n - last) / 1000) * (st?.on ? 2 : SPEED); last = n; if (tau > END) { tau = 0; pretend = null; chase = null; } };
    setInterval(() => { run(); tick(); }, 250);
    const frame = (n) => { requestAnimationFrame(frame); if (still.matches || (full3() && st.on)) return; const map = $('map').getClientRects().length, near = windowOn(); if (!map && !near) return; if (!moving && !chase && (odd ^= 1)) return; run(); refresh(); if (near) drawNear(n); if (map) { if (chase) ride(n); moveMap(true); } }; requestAnimationFrame(frame);
}
}
