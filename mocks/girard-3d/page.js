// The card, the name tags and the hands.
const who = $('#who'), tags = $('#tags'), pool = [], SPEED = 2; let goal = { ...cam }, list = '';
const tagAt = (i) => pool[i] ||= tags.appendChild(document.createElement('span'));
const reach = (c, s) => { const d = c.west ? -1 : 1; for (let t = clock; t < c.k.at(-1)[0]; t += 5) if ((where(c, t) - s) * d >= 0) return t - clock; return null; };
let said = 0; window.onDrawn = (now, w, h) => {
    const boxes = [], put = []; const add = (x, y, z, text, cls) => { const p = spot(x, y, z, w, h); if (!p || p[2] > 520 || p[0] < 30 || p[0] > w - 30 || p[1] < 64 || p[1] > h - 60) return; const W = text.length * 8 + 18, b = [p[0] - W / 2, p[1] - 13, p[0] + W / 2, p[1] + 13]; if (boxes.some(q => b[0] < q[2] + 4 && b[2] > q[0] - 4 && b[1] < q[3] + 3 && b[3] > q[1] - 3)) return; boxes.push(b); put.push([b[0], b[1], text, cls]); };
    now.forEach((p, i) => p && i !== pick && add(p.x, 4.9, p.z, `${FLEET[i].name} ${FLEET[i].no}`, 'car')); SCENE.stops.map(q => ({ n: q[0], p: at(q[1], curb(q[1]) + 1.1) })).sort((a, b) => Math.hypot(a.p.x - eye[0], a.p.z - eye[2]) - Math.hypot(b.p.x - eye[0], b.p.z - eye[2])).forEach(q => add(q.p.x, 3.6, q.p.z, q.n, ''));
    put.forEach(([x, y, t, c], i) => { const e = tagAt(i); if (e.textContent !== t) e.textContent = t; e.className = c; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; e.hidden = false; }); for (let i = put.length; i < pool.length; i++) pool[i].hidden = true;
    if (!HOLD && performance.now() - said < 400) return; said = performance.now();
    $('time').textContent = new Date((SCENE.t0 + clock) * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
    const out = FLEET.map((c, i) => [i, `${c.name} ${c.no}, ${c.west ? 'Westbound' : 'Eastbound'}`]).filter(([i]) => now[i] || i === pick), key = out.map(o => o[0]).join(); if (key !== list) { list = key; who.replaceChildren(...out.map(([i, t]) => new Option(t, i))); } who.value = pick;
    const c = FLEET[pick], me = now[pick]; if (!me) return; const n = c.west ? SCENE.stops.filter(q => q[1] < me.s - 6).at(-1) : SCENE.stops.find(q => q[1] > me.s + 6), t = n && reach(c, n[1]); $('#stop').textContent = n ? n[0] : 'End of This Test'; $('#min').textContent = t == null ? '' : t < 30 ? 'Now' : Math.max(1, Math.round(t / 60)) + ' min'; $('#when').textContent = t == null ? '' : 'Arrives';
};
const setView = (v) => { mode = v; if (v !== 'stop') goal = { ...VIEW[v] }; turn = [0, 0]; document.querySelectorAll('.views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); };
document.querySelectorAll('.views button').forEach(b => b.onclick = () => setView(b.dataset.v)); who.onchange = () => { pick = +who.value; post = null; };
const down = new Map(); let gap = 0; cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); down.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; }; cv.onpointerup = cv.onpointercancel = (e) => { down.delete(e.pointerId); gap = 0; };
const zoom = (k) => { if (mode !== 'stop') goal.d = Math.max(9, Math.min(420, goal.d * k)); };
cv.onpointermove = (e) => { const o = down.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; down.set(e.pointerId, [e.clientX, e.clientY]); if (down.size === 2) { const [a, b] = [...down.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(gap / g); gap = g; return; } if (mode === 'stop') { turn[0] -= dx * .0035; turn[1] = Math.max(-.25, Math.min(.7, turn[1] + dy * .003)); } else { goal.yaw -= dx * .006; goal.pitch = Math.max(.02, Math.min(1.45, goal.pitch + dy * .005)); } };
cv.onwheel = (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * .0012)); };
setView(mode); if (Q.has('cam')) goal = { ...cam }; $('#wait').remove();
let slow = 0, frames = 0; function tick(ms) {
    const dt = Math.min(.1, (ms - last) / 1000 || 0); last = ms; clock += dt * SPEED; if (clock > SCENE.len) { clock = 20; pick = FLEET.findIndex(c => c.no === '2327'); }
    if (!pose(FLEET[pick], clock)) { const on = FLEET.map((c, i) => [i, pose(c, clock)]).filter(x => x[1]); if (on.length) { pick = (on.find(x => FLEET[x[0]].pcc) || on[0])[0]; post = null; } }
    const k = 1 - Math.exp(-dt * 5); for (const q in goal) cam[q] += (goal[q] - cam[q]) * k; blend = Math.max(0, Math.min(1, blend + (mode === 'stop' ? 1 : -1) * dt * 1.1));
    draw(); frames++; if (frames > 20) { slow = slow * .95 + dt * .05; if (slow > .030 && scaleBy > .55 && frames % 30 === 0) scaleBy -= .1; } requestAnimationFrame(tick);
}
if (HOLD) { draw(); draw(); document.title = 'ready'; } else requestAnimationFrame(tick);
