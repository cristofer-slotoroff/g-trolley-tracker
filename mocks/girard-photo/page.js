// The card, the name tags, the hands, and the step from the 3D street into Google's photo.
const who = $('#who'), tags = $('#tags'), photo = $('#photo'), pool = []; let goal = { ...cam }, list = '';
const tagAt = (i) => pool[i] ||= tags.appendChild(document.createElement('span'));
const reach = (c, s, from = clock) => { const d = c.west ? -1 : 1; for (let t = from; t < c.k.at(-1)[0]; t += 1) { const w = where(c, t); if (w != null && (w - s) * d >= 0) return t; } return null; };
// everything that really passed 20th Street that morning, in order
const PASS = FLEET.map((c, i) => { const w = where(c, c.k[0][0]), t = w != null && (w - PANO.stop) * (c.west ? -1 : 1) < 0 ? reach(c, PANO.stop, c.k[0][0]) : null; return t && Math.abs(where(c, t) - where(c, t - 1)) < 17 ? { i, t } : null; }).filter(Boolean).sort((a, b) => a.t - b.t);
const START = () => cv.clientWidth < 600 ? -9 : -15; aim[0] = Q.has('aim') ? +Q.get('aim') : START(); aim[1] = cv.clientWidth < 600 ? 7 : 0;
const inPhoto = () => mode === 'stop', passOf = () => PASS.find(p => p.i === pick);
let said = 0; window.onDrawn = (now, w, h) => {
    const boxes = [], put = [], add = (x, y, z, text, cls) => { const p = spot(x, y, z, w, h); if (!p || p[2] > 520 || p[0] < 30 || p[0] > w - 30 || p[1] < 18 || p[1] > h - 18) return; const W = text.length * 8 + 18, b = [p[0] - W / 2, p[1] - 13, p[0] + W / 2, p[1] + 13]; if (boxes.some(q => b[0] < q[2] + 4 && b[2] > q[0] - 4 && b[1] < q[3] + 3 && b[3] > q[1] - 3)) return; boxes.push(b); put.push([b[0], b[1], text, cls]); };
    if (stand < .6) { now.forEach((p, i) => p && i !== pick && add(p.x, 4.9, p.z, `${FLEET[i].name} ${FLEET[i].no}`, 'car')); SCENE.stops.map(q => ({ n: q[0], p: at(q[1], curb(q[1]) + 1.1) })).sort((a, b) => Math.hypot(a.p.x - eye[0], a.p.z - eye[2]) - Math.hypot(b.p.x - eye[0], b.p.z - eye[2])).forEach(q => add(q.p.x, 3.6, q.p.z, q.n, '')); }
    put.forEach(([x, y, t, c], i) => { const e = tagAt(i); if (e.textContent !== t) e.textContent = t; e.className = c; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; e.hidden = false; }); for (let i = put.length; i < pool.length; i++) pool[i].hidden = true;
    if (!HOLD && performance.now() - said < 250) return; said = performance.now();
    $('time').textContent = new Date((SCENE.t0 + clock) * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
    const shown = inPhoto() ? PASS.map(p => p.i) : FLEET.map((c, i) => i).filter(i => now[i] || i === pick), key = shown.join(); if (key !== list) { list = key; who.replaceChildren(...shown.map(i => new Option(`${FLEET[i].name} ${FLEET[i].no}, ${FLEET[i].west ? 'Westbound' : 'Eastbound'}`, i))); } who.value = pick;
    const c = FLEET[pick], me = now[pick], say = (n, t) => { $('#stop').textContent = n; $('#min').textContent = t == null ? '' : t < 0 ? 'Just Left' : t < 9 ? 'Now' : t < 55 ? `${Math.round(t / 5) * 5} sec` : `${Math.max(1, Math.round(t / 60))} min`; $('#when').textContent = t == null ? '' : t < 0 ? 'Status' : 'Arrives'; };
    $('#which').textContent = inPhoto() ? 'Your Stop' : 'Next Stop';
    if (inPhoto()) { const p = passOf(); return say('20th St', p ? p.t - clock + (p.t - clock < 0 ? 6 : 0) : null); }
    if (!me) return; const n = c.west ? SCENE.stops.filter(q => q[1] < me.s - 6).at(-1) : SCENE.stops.find(q => q[1] > me.s + 6), t = n && reach(c, n[1]); say(n ? n[0] : 'End of This Test', t == null ? null : t - clock);
};
// ---- Google's photo: always loaded behind the model at the angle you face, shown once it is ready ----
let ready = 0, facing = null, held = false; const load = () => { const w = cv.clientWidth, h = cv.clientHeight, key = [aim[0].toFixed(2), w, h].join(); if (key === facing) return; facing = key; ready = 0; const mine = key; photo.onload = () => setTimeout(() => { if (facing === mine) ready = 1; }, 1500); photo.src = `https://www.google.com/maps/embed?pb=!4v0!6m8!1m7!1s${PANO.id}!2m2!1d${PANO.lat}!2d${PANO.lon}!3f${aim[0].toFixed(2)}!4f${aim[1]}!5f${zoomed(w, h).toFixed(4)}`; };
addEventListener('resize', () => { clearTimeout(load.t); load.t = setTimeout(load, 400); }); load();
const cue = (p, lead) => { pick = p.i; clock = p.t - lead; }, setView = (v) => { mode = v; if (v !== 'stop') goal = { ...VIEW[v] }; else { const p = passOf(); if (!p) cue(PASS[0], 12); else if (p.t - clock > 13 || p.t - clock < 6) clock = p.t - 12; } document.querySelectorAll('.views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); };
document.querySelectorAll('.views button').forEach(b => b.onclick = () => setView(b.dataset.v)); who.onchange = () => { pick = +who.value; if (inPhoto()) cue(passOf(), 11); };
const down = new Map(); let gap = 0; cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); down.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; }; cv.onpointerup = cv.onpointercancel = (e) => { down.delete(e.pointerId); gap = 0; if (held && !down.size) { held = false; load(); } };
const zoom = (k) => { if (!inPhoto()) goal.d = Math.max(9, Math.min(420, goal.d * k)); };
cv.onpointermove = (e) => { const o = down.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; down.set(e.pointerId, [e.clientX, e.clientY]); if (down.size === 2) { const [a, b] = [...down.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(gap / g); gap = g; return; } if (inPhoto()) { held = true; aim[0] = Math.max(-34, Math.min(56, aim[0] - dx / focal(cv.clientWidth, cv.clientHeight) * 57.3)); } else { goal.yaw -= dx * .006; goal.pitch = Math.max(.02, Math.min(1.45, goal.pitch + dy * .005)); } };
cv.onwheel = (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * .0012)); };
setView(mode); if (Q.has('cam')) goal = { ...cam }; $('#wait').remove();
let slow = 0, frames = 0; const STEP = Q.has('step'); const ease = (v, to, step) => v < to ? Math.min(to, v + step) : Math.max(to, v - step); function tick(ms) {
    const dt = Math.min(.1, (ms - last) / 1000 || 0); last = ms; clock += dt * (inPhoto() ? 1 : 2); if (clock > SCENE.len) { clock = 20; pick = FLEET.findIndex(c => c.no === '2327'); }
    if (inPhoto()) { const p = passOf(); if (p && clock > p.t + 13) cue(PASS[(PASS.indexOf(p) + 1) % PASS.length], 11); }
    else if (!pose(FLEET[pick], clock)) { const on = FLEET.map((c, i) => [i, pose(c, clock)]).filter(x => x[1]); if (on.length) pick = (on.find(x => FLEET[x[0]].pcc) || on[0])[0]; }
    const k = 1 - Math.exp(-dt * 5); for (const q in goal) cam[q] += (goal[q] - cam[q]) * k; blend = 0;
    ghost = ease(ghost, inPhoto() && stand === 1 && ready && !held ? 1 : 0, dt * (held ? 5 : 1.5)); stand = ease(stand, inPhoto() || ghost > .02 ? 1 : 0, dt * .55);
    draw(); frames++; if (frames > 20) { slow = slow * .95 + dt * .05; if (slow > .030 && scaleBy > .55 && frames % 30 === 0) scaleBy -= .1; } if (!STEP) requestAnimationFrame(tick);
}
if (HOLD) { if (Q.has('ghost')) stand = 1; blend = 0; draw(); draw(); document.title = 'ready'; } else if (!STEP) requestAnimationFrame(tick);
