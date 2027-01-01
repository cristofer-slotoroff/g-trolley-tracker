# cut the one 3D script into shared parts; the trolley pages keep behaving exactly as before
import sys
S='/private/tmp/claude-501/s/579149215484/scratchpad/';D=sys.argv[1]+'/'
s=open(S+'keep7/city/ride.js').read()
m1='// ---- every stretch of track, on the street, underground and up on the L ----';m2='// ---- where each one is: smooth between its real points, never backwards ----'
assert s.count(m1)==1 and s.count(m2)==1
a,b=s.index(m1),s.index(m2);core,street,page=s[:a],s[a:b],s[b:]
def sub(t,old,new,n=1):
    assert t.count(old)==n,(t.count(old),old[:90]);return t.replace(old,new)
# ---- core ----
core=sub(core,"new URLSearchParams(location.search.slice(1) || location.hash.slice(1))","new URLSearchParams([location.search.slice(1), location.hash.slice(1)].filter(Boolean).join('&'))")
core=sub(core,"const LINES = {","const RAIL = typeof WORLD !== 'undefined' && WORLD, LINES = RAIL ? RAIL.lines : {")
core=sub(core,"B: [185, 70, 15] }, hueOf = (l) => HUE[l[0]];","B: [185, 70, 15], D: [179, 31, 85], M: [107, 42, 128], P: [195, 0, 47], R: [61, 74, 82] }, hueOf = (l) => RAIL ? HUE[RAIL.hue] : HUE[l[0]];")
core=sub(core,"const WAYS = {}; for (const [k, p] of Object.entries(PATHS)) {","const unroll = (d) => { if (!Array.isArray(d)) return d; const o = []; for (let i = 0; i < d.length; i += 2) for (let k = 0; k < d[i + 1]; k++) o.push(d[i]); return o; }, marks = (n, l) => { const o = new Uint8Array(n); for (const [a, b] of l || []) o.fill(1, a, b); return o; };\nif (RAIL) for (const p of Object.values(PATHS)) { for (const k of ['x', 'z']) { let v = 0; p[k] = p[k].map(q => v += q); } for (const k of ['y', 'rw', 'lw', 'tr', 'tl']) if (p[k]) p[k] = unroll(p[k]); p.gap = p.y.map(() => 0); p.cut = [0, p.x.length]; p.lay = [[0, p.x.length]]; }\nconst WAYS = {}; for (const [k, p] of Object.entries(PATHS)) {")
core=sub(core,"line: k[0] === 'G' ? 'G' : k.slice(0, 2)","line: RAIL ? k.split('.')[0] : k[0] === 'G' ? 'G' : k.slice(0, 2)")
core=sub(core,"measure(w); w.open = (i) => i >= w.cut[0] && i < w.cut[1];","measure(w); if (RAIL) { w.tunAt = marks(w.n, p.tun); w.stAt = marks(w.n, p.st); w.ownAt = marks(w.n, p.own); w.brAt = marks(w.n, p.br); w.upAt = marks(w.n, p.up); w.tr = p.tr?.map(v => v / 10); w.tl = p.tl?.map(v => v / 10); w.open = (i) => !w.tunAt[i]; } else w.open = (i) => i >= w.cut[0] && i < w.cut[1];")
core=sub(core,"for (const l of ['T1', 'T2', 'T3', 'T4', 'T5']) { const a = WAYS","for (const l of RAIL ? [] : ['T1', 'T2', 'T3', 'T4', 'T5']) { const a = WAYS")
core=sub(core,"TUBE = 12, NAME = 13;","TUBE = 12, NAME = 13, STONES = 14, GRASS = 15;")
core=sub(core,"uniform float sink,keep,show;out vec4 o;","uniform float sink,keep,show,day;out vec4 o;")
core=sub(core,"float dk=m==11?0.:smoothstep(-.5,-2.8,W.y),","float dk=m==11?0.:smoothstep(-.5,-2.8,W.y)*(1.-day),")
core=sub(core,"vec3 day=vec3(3.2","vec3 dayl=vec3(3.2");core=sub(core,"c*(day+amb)","c*(dayl+amb)")
core=sub(core,"else if(m==9){float g=band(W.y,.955","""else if(m==14){float g=noise(W.xz*7.)*.6+noise(W.xz*23.)*.4,far=clamp(1.25-fwidth(U.x)*3.2,0.,1.);c=vec3(.215,.20,.18)*(.62+.72*g);if(A.z<.5){float a=abs(U.y-2.1),t=band(abs(fract(U.x/.61)-.5)*.61,-1.,.115,.012+fwidth(U.x)*.7)*(1.-smoothstep(1.27,1.31,a));c=mix(c,vec3(.115,.088,.068)*(.75+.5*noise(W.xz*vec2(5.,5.))),mix(.36*(1.-smoothstep(1.2,1.4,a)),t,far)*.95);}gloss=.03;}
else if(m==15){float g=noise(W.xz*.35)*.6+noise(W.xz*2.7)*.4,h=noise(W.xz*9.);c=mix(vec3(.13,.145,.085),vec3(.22,.21,.165),g)*(.82+.36*h);}
else if(m==9){float g=band(W.y,.955""")
core=sub(core,"const roadsIn = new Map(), polesIn = new Map(), carsIn = new Map(); for (const w of Object.values(WAYS)) {","const roadsIn = new Map(), polesIn = new Map(), carsIn = new Map(); for (const w of RAIL ? [] : Object.values(WAYS)) {")
core=sub(core,"WIDE = { 1: 9, 2: 7.6, 3: 5.8, 4: 4.6, 5: 3.4, 10: 10.5 };","WIDE = { 1: 9, 2: 7.6, 3: 5.8, 4: 4.6, 5: 3.4, 6: 2.4, 10: 10.5 };")
R='22000'
i=core.index("const SEA = (() =>");j=core.index("const SKYL = (() =>");core=core[:i]+core[i:j].replace("-22000","-WIDTH").replace("22000","WIDTH")+core[j:]
core=sub(core,"const WATERS = WATER.map","const WIDTH = RAIL ? 70000 : 22000, WATERS = WATER.map")
core=sub(core,"fileOf = (key) => key.split('_').map(v => Math.floor(v / 3)).join('_')","fileOf = (key) => RAIL ? RAIL.file[key] : key.split('_').map(v => Math.floor(v / 3)).join('_')")
core=sub(core,"s.src = `t/s${f}.js`;","s.src = RAIL ? `r/${f}.js` : `t/s${f}.js`;")
core=sub(core,"const WORDS = ['13th St',","const WORDS = RAIL ? RAIL.names : ['13th St',")
i=core.index('// ---- roofs ----');j=core.index('// ---- roofs ----',i+9) if core.count('// ---- roofs ----')>1 else None
if j: e=core.index('// ----',j+9) if '// ----' in core[j+9:] else j;k=core.index('const tex = ',j);core=core[:j]+core[k:]
# ---- street ----
street+='''// the same few things every kind of line hands to the page
const infraSolid = () => { if (Math.hypot(eye[0] - 1897, eye[2] - 250) < 2600) all(VIA); all(DOWN); all(SPAN); }, infraTube = () => all(SUBS.m), infraSigns = () => all(SIGNM), infraHoles = () => { gl.bindVertexArray(HOLES.vao); gl.drawArrays(gl.TRIANGLES, 0, HOLES.n); }, infraWires = () => { gl.bindVertexArray(WIRES.vao); gl.drawArrays(gl.LINES, 0, WIRES.n); }, infraPieces = (test, part) => { gl.bindVertexArray(WAYM.vao); for (const p of PIECES) if (test(p) && Math.hypot(p.x - eye[0], p.z - eye[2]) < 1400 && sees(VPm, [p.x, p.y, p.z], 90)) gl.drawElements(gl.TRIANGLES, part ? p.n2 : p.n, gl.UNSIGNED_INT, (part ? p.a2 : p.a) * 4); }, infraKeep = () => {}, awayOf = (W, s) => W.under ? Math.abs(s - W.len[Math.max(0, W.mouth)]) : 1e9;
'''
# ---- page ----
i=page.index("// where a rider stands at a stop");j=page.index("// my stop, handed over");street+=page[i:j];page=page[:i]+page[j:]
page=sub(page,"const FLEET = RUN.cars.map(c => {","const FLEET = RUN.cars.map(c => { if (RAIL) return railCar(c);")
page=sub(page,"if (s == null || s < 14 || s > c.w.L - 14) return null; const a = at(c.w, s + c.truck)","if (s == null || s < 14 || s > c.w.L - 14) return null; if (RAIL) return railPose(c, s); const a = at(c.w, s + c.truck)")
page=sub(page,"if (Q.has('car')) pick = Math.max(0, FLEET","if (RAIL && !FLEET.length) { FLEET.push({ ...railCar({ l: RAIL.id, d: 0, no: '', n: 1, k: [[-9e5, 20], [-8e5, 40]] }), none: 1, label: 'No Train Out Now' }); pick = 0; } else if (Q.has('car')) pick = Math.max(0, FLEET")
page=sub(page,"const under = e.y < -1.5, open = w.open(e.i); if (under !== (eye[1] < -.5 || sink > .5)) return;","const under = RAIL ? !w.open(e.i) : e.y < -1.5, open = w.open(e.i); if (under !== deepEye()) return;")
page=sub(page,"let focus = null, mode =","const deepEye = () => RAIL ? tubeNow || sink > .5 : eye[1] < -.5 || sink > .5; let tubeNow = false; let focus = null, mode =")
page=sub(page,"me = now[pick], c0 = FLEET[pick], W = c0.w; if (me) seen = me; const f = seen ||","me = now[pick], c0 = FLEET[pick], W = c0 ? c0.w : RIDER?.w || Object.values(WAYS)[0]; if (me) seen = me; const f = (RAIL && seen && mode !== 'above' ? seen.tail : seen) ||")
page=sub(page,"{ ...at(W, W.L / 2), yaw: 0, s: W.L / 2 }; still = !me;","{ ...at(W, midS(W)), yaw: 0, s: midS(W) }; still = !me;")
page=sub(page,"const under = f.y < -2.2, km","const under = RAIL ? !W.open(at(W, f.s).i) : f.y < -2.2, km")
page=sub(page,"ease(110, 190, W.under ? Math.abs(f.s - W.len[W.mouth]) : 0)","ease(110, 190, W.under ? awayOf(W, f.s) : 0)")
page=sub(page,"y1 = wantY + (Math.min(wantY, capped) - wantY) * ease(0, .5, Math.max(deepHere, g));","y1 = Math.max(RAIL ? 1.3 - 40 * Math.max(deepHere, g) : -99, wantY + (Math.min(wantY, capped) - wantY) * ease(0, .5, Math.max(deepHere, g)));")
page=sub(page,"over = w < h ? 1.15 : 1.9;","over = (w < h ? 1.15 : 1.9) * (RIDER.side || 1);")
page=sub(page,"const p = pose(FLEET[i], clock); if (p) {","const p = FLEET[i] && pose(FLEET[i], clock); if (p) {")
page=sub(page,"away = W.under ? Math.abs(f.s - W.len[Math.max(0, W.mouth)]) : 1e9,","away = awayOf(W, f.s),")
page=sub(page,"low = eye[1] < 1 || away < 700 || Q.has('eye');","low = eye[1] < 1 || away < 700 || Q.has('eye'); if (RAIL) { const e = blend > .5 && RIDER ? RIDER.under : under && mode !== 'above'; tubeNow = !!e; }")
page=sub(page,"const waiting = RIDER && blend > .5;","infraKeep(blend > .5 && RIDER ? RIDER.spot : f); const waiting = RIDER && blend > .5;")
page=sub(page,"all(c.kind === 'pcc' ? PCCM : c.kind === 'bus' ? BUSM : LRVM);","if (RAIL) { railDraw(U, c, p, deep); return; } all(c.kind === 'pcc' ? PCCM : c.kind === 'bus' ? BUSM : LRVM);")
page=sub(page,"if (Math.hypot(eye[0] - 1897, eye[2] - 250) < 2600) all(VIA); all(DOWN); all(SPAN); if (sink","infraSolid(U, M, deep); if (sink")
page=sub(page,"if (low && !deep && sink < .5) all(SUBS.m);","if (low && !deep && sink < .5) infraTube();")
i=page.index("const run = (test, part) =>");j=page.index("}, rails = (test, ink)",i);page=page[:i]+"const run = (test, part) => { infraPieces(test, part);"+page[j:]
page=sub(page,"all(SIGNM);","infraSigns();")
page=sub(page,"gl.bindVertexArray(HOLES.vao); gl.drawArrays(gl.TRIANGLES, 0, HOLES.n);","infraHoles();")
page=sub(page,"gl.bindVertexArray(WIRES.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);","gl.bindVertexArray(SHORE.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);")
page=sub(page,"gl.bindVertexArray(WIRES.vao); gl.drawArrays(gl.LINES, 0, WIRES.n);","infraWires();")
page=sub(page,"plain(MAIN); all(SUBS.m); rails(p => p.deep);","plain(MAIN); infraTube(); rails(p => p.deep);")
page=sub(page,"gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); all(SUBS.m);","gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); infraTube();")
page=sub(page,"gl.uniform1f(MAIN.keep, 0); gl.uniform1f(MAIN.show","gl.uniform1f(MAIN.day, RAIL ? 1 : 0); gl.uniform1f(MAIN.keep, 0); gl.uniform1f(MAIN.show")
for k in("deep = eye[1] < -.5 || sink > .5;","p.under !== (eye[1] < -.5 || sink > .5)"): page=sub(page,k,k.replace("(eye[1] < -.5 || sink > .5)","deepEye()").replace("eye[1] < -.5 || sink > .5","deepEye()"))
page=sub(page,"(RIDER.spot.y < -1.5) === deep","(RAIL ? RIDER.under : RIDER.spot.y < -1.5) === deep")
page=sub(page,"let spot = p.in || p; if (!p.in) {","let spot = p.in || p; if (!p.in && !RAIL) {")
page=sub(page,"RIDER = { w, s: q.s, q, n: m.n || q.n, spot, eye: p.in ? p : null, c: at(w, q.s) };","RIDER = { w, s: q.s, q, n: m.n || q.n, spot, eye: p.in ? p : null, c: at(w, q.s), side: p.side || 1, under: RAIL ? !w.open(at(w, q.s).i) : spot.y < -1.5 };")
page=sub(page,"const g = Math.hypot(e.x - m.x","const g = Math.hypot(e.x - m.x") if 0 else page
page=sub(page,"key = own ? 'v' + i : c.kind + (c.l[0]);","key = RAIL ? 'r' + c.w.k : own ? 'v' + i : c.kind + (c.l[0]);")
page=sub(page,"a = skin(c.kind, own ? c.no : '', own ? c.l + ' ' + c.w.head : '', `rgb(${hueOf(c.l)})`);","a = RAIL ? trainSkin(c.kind, headOf(c).toUpperCase()) : skin(c.kind, own ? c.no : '', own ? c.l + ' ' + c.w.head : '', `rgb(${hueOf(c.l)})`);")
page=sub(page,"const wayOf = (c) => (c.l","const wayOf = (c) => RAIL ? c.d === 1 ? ['\\u25B2 ' + RAIL.up, 1] : ['\\u25BC ' + RAIL.down, 0] : (c.l")
page=sub(page,"'--lane', g ? '#1f5136' : '#0a7a3c'","'--lane', RAIL ? `rgb(${hueOf(l)})` : g ? '#1f5136' : '#0a7a3c'")
page=sub(page,"cam.touched ? 26 : TUN.d) - cam.d) * g,","cam.touched ? 26 : TUN.d) - cam.d) * g + LONG,")
page=sub(page,"const deepEye = () =>","const midS = (W) => RIDER && (!FLEET[pick] || FLEET[pick].none) ? RIDER.s : RAIL ? W.stops[W.stops.length >> 1].s : W.L / 2, LONG = RAIL ? TRAINS[RAIL.kind].half - 5 : 0, deepEye = () =>")
page=sub(page,"new Option(`${FLEET[i].name} ${FLEET[i].no}`, i)","new Option(FLEET[i].label || `${FLEET[i].name} ${FLEET[i].no}`, i)")
page=sub(page,"way.replaceChildren(...Object.keys(LINES).filter(l => FLEET.some(c => c.l === l)).map(l => new Option(`${l} ${LINES[l][0]}`, l)));","way.replaceChildren(...NETS.map(([l, n]) => new Option(`${l} ${n}`, l)));")
page=sub(page,"way.onchange = () => {","way.onchange = () => { const to = NETS.find(q => q[0] === way.value); if (!FLEET.some(c => c.l === way.value) || to[2] !== (RAIL ? RAIL.id : '')) { if (EMBED) { tell({ go3D: way.value }); way.value = FLEET[pick]?.l || RAIL.id; } else { location.hash = `net=${to[2]}&line=${to[0]}`; location.search ? location.assign(location.pathname + location.hash) : location.reload(); } return; }")
page=sub(page,"if (!me) return; const t = next","if (c.none) { $('#which').textContent = 'Out Now'; $('#stop').textContent = 'No Train'; $('#when').textContent = $('#min').textContent = ''; } if (!me) return; const t = next")
page=sub(page,"const q = standAt(W, post), e = [q.x, q.y + (q.out ? 2.3 : 2.05), q.z], a = Math.atan2(f.z - e[2], f.x - e[0]) + turn[0], L = Math.max(6, Math.hypot(f.x - e[0], f.z - e[2])),","const q = standAt(W, post), e = [q.x, q.y + (q.out ? 2.3 : 2.05), q.z], fa = RAIL ? at(W, Math.max(2, Math.max(post - 160, Math.min(f.s, post - 45)))) : f, a = Math.atan2(fa.z - e[2], fa.x - e[0]) + turn[0], L = Math.max(6, Math.hypot(fa.x - e[0], fa.z - e[2])),")
page=sub(page,"['\\u25BC ' + RAIL.down, 0]","['\\u25BC ' + (RAIL.kind === 'sil' ? 'Inbound' : RAIL.down), 0]")
page=sub(page,"soon(c, next.s)) ?? reach(c, next.s));","soon(c, next.s)) ?? reach(c, next.s) ?? (c.sch != null ? Math.max(0, c.k.at(-1)[0] - clock) : null));")
page=sub(page,"$('#when').textContent = guess(c, clock) ? 'Estimated' : 'Arrives';","$('#when').textContent = c.sch != null ? 'Scheduled' : guess(c, clock) ? 'Estimated' : 'Arrives';")
page=sub(page,"let left = 0;","let left = -1e4;")
# ---- 2026-12-31, the tunnel: the view stays inside the walls, and the walls step back before a platform instead of slanting across it ----
street=sub(street,"const q = r.pl?.find(p => p.side === side && i >= p.a - 7 && i <= p.b + 7); if (!q) return [r.wide, true]; const t = 1 - (i < q.a ? q.a - i : i - q.b) / 7, e","const off = (p) => i < p.a ? p.a - i : i - p.b, q = r.pl?.filter(p => p.side === side && off(p) <= 7).sort((a, b) => off(a) - off(b))[0]; if (!q) return [r.wide, true]; const t = Math.min(1, (7 - off(q)) / 2), e")
street=sub(street,"const HOLE = [], FLAT = [],","const WALLS = [], HOLE = [], FLAT = [],")
street=sub(street,"if (p.wall && wall) { sub.quad(","if (p.wall && wall) { if (l === 'T') WALLS.push([...P3(r, j, p.o * side, 0), ...P3(r, i, o * side, 0)]); sub.quad(")
street=sub(street,"for (const r of RUNS) { if (r.k !== 'way') continue; const w = r.w, N =","""// how far it is from the middle of a track to the tunnel wall, on either side
const wallAt = (() => { const C = 24, M = new Map(), key = (x, z) => Math.floor(x / C) + '_' + Math.floor(z / C); for (const q of WALLS) for (const k of new Set([key(q[0], q[2]), key(q[3], q[5])])) (M.get(k) || M.set(k, []).get(k)).push(q);
    return (w, i, side) => { const x = w.x[i], z = w.z[i], dx = -w.tz[i] * side, dz = w.tx[i] * side; let b = 12; const cx = Math.floor(x / C), cz = Math.floor(z / C); for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const q of M.get((cx + a) + '_' + (cz + c)) || []) { const ex = q[3] - q[0], ez = q[5] - q[2], d = dx * ez - dz * ex; if (Math.abs(d) < 1e-6) continue; const t = ((q[0] - x) * ez - (q[2] - z) * ex) / d, u = ((q[0] - x) * dz - (q[2] - z) * dx) / d; if (t > .5 && t < b && u >= -.02 && u <= 1.02) b = t; } return b; }; })();
for (const r of RUNS) { if (r.k !== 'way') continue; const w = r.w, N =""")
street=sub(street,"w.camR = easeOut(N.map(i => dug[i] ? 1.3 : Math.min(9, w.rw[i] + 2.6)), 0, 7); w.camL = easeOut(N.map(i => dug[i] ? 1.3 : Math.min(9, w.lw[i] + 2.6)), 0, 7);","w.camR = easeOut(N.map(i => dug[i] ? Math.max(1.1, Math.min(5.5, wallAt(w, i, 1) - .75)) : Math.min(9, w.rw[i] + 2.6)), 5, 2, true); w.camL = easeOut(N.map(i => dug[i] ? Math.max(1.1, Math.min(5.5, wallAt(w, i, -1) - .75)) : Math.min(9, w.lw[i] + 2.6)), 5, 2, true);")
page=sub(page,"cut = cam.touched ? g * ease(110, 190, W.under ? awayOf(W, f.s) : 0) : 0, roomL = along(W, W.camL, cs) + cut * 16, roomR = along(W, W.camR, cs) + pl * 1.5 + cut * 16;","""turned = cam.touched && !above, nearL = along(W, W.camL, f.s), nearR = along(W, W.camR, f.s),
        // no room to stand beside it: the view is from behind it or from ahead of it, never through it
        tight = turned ? 1 - ease(2.5, 3.3, sideways > 0 ? nearR : nearL) : 0, side0 = flank; if (turned) flank = fwd0 > .12 ? 1 : fwd0 < -.12 ? -1 : flank; if (tight > .3 && flank !== side0) rig = null;
    const train = RAIL && c0?.n > 1 ? (c0.n - 1) * c0.pitch : 0, most = turned ? flank * Math.max(flank * fwd0 * D, 7.5 + (4 + (flank > 0 ? train : 0)) * tight) : 0;""")
page=sub(page,"pull = cam.touched ? Math.min(1, Math.max(7.5, lim / Math.max(.001, Math.abs(sideways))) / D) : 1, d2 = D * (pull + (1 - pull) * free), s1 = Math.max(1, Math.min(W.L - 1, f.s + fwd0 * d2)),","pull = cam.touched ? Math.min(1, Math.max(7.5, lim / Math.max(.001, Math.abs(sideways))) / D) : 1, d2 = D * (pull + (1 - pull) * free), to = fwd0 * d2, s1 = Math.max(1, Math.min(W.L - 1, f.s + (turned ? to + (most - to) * Math.max(g, tight) : to))), roomL = along(W, W.camL, s1), roomR = along(W, W.camR, s1),")
page=sub(page,"const lim = sideways > 0 ? roomR : roomL,","const lim = sideways > 0 ? along(W, W.camR, cs) : along(W, W.camL, cs),")
page=sub(page,"let P = onTrack.map(","if (turned && g > 0) { const back = Math.hypot(s1 - f.s, lat), low = q1.y + 1.3 + Math.sin(pit) * Math.min(D, back) + 1.1 * (1 - ease(4, 14, back)); onTrack[1] += (Math.min(low, along(W, W.capY, s1)) - onTrack[1]) * g; } let P = onTrack.map(")
page=sub(page,"let rig = null, roam = false,","let flank = -1, rig = null, roam = false,")
page=sub(page,"see = (asp < 1 ? 60 : 42) / 57.3 * (1 - blend * .30)","see = (asp < 1 ? 60 : 42) / 57.3 * (1 - blend * .30) + (cam.touched && mode !== 'above' ? tun * .34 * (1 - ease(4, 13, Math.hypot(P[0] - f.x, P[2] - f.z))) * (1 - blend) : 0)")
street=sub(street,"for (const t of UNDER.tracks) { const n = t.p.length / 2,","""// one tunnel, one set of walls and rails: where two routes share a track underground, only the first of them builds it
{ const G = new Map(), K = (x, z) => Math.floor(x / 6) + '_' + Math.floor(z / 6); for (const r of RUNS) { if (!r.dig) continue; const [A, B] = r.dig, twice = (i) => { if (i < A || i >= B) return false; const cx = Math.floor(r.x[i] / 6), cz = Math.floor(r.z[i] / 6); for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const [q, j] of G.get((cx + a) + '_' + (cz + c)) || []) { const vx = q.x[j] - r.x[i], vz = q.z[j] - r.z[i]; if (q.tx[j] * r.tx[i] + q.tz[j] * r.tz[i] > .9 && Math.abs(vx * r.tx[i] + vz * r.tz[i]) < 2.4 && Math.abs(-vx * r.tz[i] + vz * r.tx[i]) < 1.2 && Math.abs(q.y[j] - r.y[i]) < 1.5) return true; } return false; }, lay = [];
    for (const [a, b] of r.lay) { let from = -1; for (let i = a; i <= b; i++) { const on = i < b && !twice(i); if (on && from < 0) from = i; if (!on && from >= 0) { if (i - from > 3) lay.push([Math.max(a, from - 1), Math.min(b, i + 2)]); from = -1; } } }
    r.lay = r.w.lay = lay; for (const [a, b] of lay) for (let i = Math.max(a, A); i < Math.min(b, B); i++) { const k = K(r.x[i], r.z[i]); (G.get(k) || G.set(k, []).get(k)).push([r, i]); } } }
for (const t of UNDER.tracks) { const n = t.p.length / 2,""")
# where two tracks part, a wall closes the gap between them; and a neighbor in front of the eye thins out like the columns do
street=sub(street,"if (p.wall && wall) { if (l === 'T')","if (p.wall && wall && l !== 'T' || (p.wall || wall) && clear(r, j, i, p.o * side, o * side)) { if (l === 'T')")
street=sub(street,"    for (const l of ['T', 'L', 'B']) { const from = sub.idx.length;","""    // a closing wall never stands on anyone's track
    const clear = (r, j, i, a, b) => { const A = P3(r, j, a, 0), B = P3(r, i, b, 0); for (let k = 0; k <= 6; k++) { const x = A[0] + (B[0] - A[0]) * k / 6, z = A[2] + (B[2] - A[2]) * k / 6, cx = Math.floor(x / 10), cz = Math.floor(z / 10); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const [q, n] of G10.get((cx + u) + '_' + (cz + v)) || []) { if (q.y[n] > ceil(r.y[i]) - .4 || q.y[n] + 4 < r.y[i]) continue; const X = x - q.x[n], Z = z - q.z[n]; if (Math.abs(X * q.tx[n] + Z * q.tz[n]) < 3 && Math.abs(-X * q.tz[n] + Z * q.tx[n]) < 1.45) return false; } } return true; };
    for (const l of ['T', 'L', 'B']) { const from = sub.idx.length;""")
core=sub(core,"if(keep<.5&&m==0&&W.y<-.2&&abs(n.y)<.5&&dist<2.2+2.6*dz)discard;","if(keep<.5&&m==0&&W.y<-.2&&abs(n.y)<.5&&dist<2.2+2.6*dz)discard;if(keep>.5&&keep<.9&&dist<4.+4.*dz)discard;")
page=sub(page,"const c = FLEET[i]; if (!deep) { const a = skinOf(i, D2[i]);","const c = FLEET[i]; if (!deep) { gl.uniform1f(U.keep, i === pick ? 1 : .75); const a = skinOf(i, D2[i]);")
# ---- Google's photo at a stop, and the boarding islands ----
core=sub(core,"uniform float sink,keep,show,day;out vec4 o;\nfloat lit","uniform float sink,keep,show,day,photo;out vec4 o;\nfloat lit")
core=sub(core,"s=nl>0.?lit(n)*(1.-dk):0.;","s=nl>0.?(photo>.5?1.:lit(n)*(1.-dk)):0.;")
core=sub(core,"amb=mix(amb,bulb,dk);","amb=mix(amb,bulb,dk);if(photo>.5){dayl=vec3(1.5,1.46,1.38)*nl;amb=vec3(.80,.86,.93)*(.62+.42*n.y);}")
core=sub(core,"R.y*6.)));col=mix(col,rs","R.y*6.)));if(photo>.5)rs=mix(vec3(.30,.31,.30),vec3(.80,.90,1.02),smoothstep(-.05,.30,R.y))*(.55+.8*noise(vec2((W.x+R.x*24.)*.22,R.y*7.)));col=mix(col,rs")
core=sub(core,"o=vec4(film(col),al);}`;","if(photo>.5&&photo<1.5)col*=.22+.78*smoothstep(.05,1.35,W.y);o=vec4(film(col),al);}`;")
# islands: a concrete strip at the inside rail, a yellow edge, and a green railing where the street has one
street=sub(street,"const infraSolid = () => {","""for (const [k, [x0, z0, x1, z1, wide]] of Object.entries(ISLANDS)) { const [l, n] = k.split('|'), w = WAYS[l[0] === 'G' ? l.replace('G.', 'G1.') : l], q = w && w.stops.find(q => q.n === n); if (!q) continue; const near = (x, z) => { let b = [1e9, 0]; for (let s = Math.max(0, q.s - 70); s < Math.min(w.L, q.s + 70); s += 1) { const e = at(w, s), g = Math.hypot(e.x - x, e.z - z); if (g < b[0]) b = [g, s]; } return b[1]; }, a = near(x0, z0), b = near(x1, z1); q.isle = { a: Math.min(a, b), b: Math.max(a, b), wide: Math.max(1.4, Math.min(2, wide || 1.7)), rail: l[0] === 'G' && at(w, q.s).x > -140 }; }
const ISLEM = (() => { const m = new Mesh(), CONC = [172, 166, 154], GREEN = [28, 92, 62], EDGE = [226, 178, 40]; for (const k in WAYS) for (const q of WAYS[k].stops) { const e = q.isle; if (!e) continue; const w = WAYS[k], N = Math.max(2, Math.round((e.b - e.a) / 3)), L = (e.b - e.a) / N; for (let i = 0; i < N; i++) { const s = e.a + (i + .5) * L, p = at(w, s, 1.45 + e.wide / 2), t = at(w, s, 1.55); obox(m, p.x, p.y + .15, p.z, p.dx, p.dz, L + .05, .3, e.wide, CONC); obox(m, t.x, t.y + .305, t.z, t.dx, t.dz, L + .05, .012, .2, EDGE); if (!e.rail) continue; const o = 1.45 + e.wide - .08, r = at(w, s, o), h = at(w, e.a + i * L, o); for (const y of [.62, 1.0, 1.36]) obox(m, r.x, r.y + y, r.z, r.dx, r.dz, L + .05, .05, .05, GREEN); obox(m, h.x, h.y + .85, h.z, h.dx, h.dz, .07, 1.1, .07, GREEN); } } return m.up(); })();
const infraSolid = () => { all(ISLEM);""")
page=sub(page,": p; } if (RIDER && RIDER.w === w && RIDER.s === q.s) return;",": p; } if (q.isle) { const e = q.isle, v = at(w, Math.max(e.a + 1, Math.min(e.b - 3.5, q.s)), 1.45 + e.wide / 2 + .1); spot = { x: v.x, y: v.y + .3, z: v.z }; } if (RIDER && RIDER.w === w && RIDER.s === q.s) return;")
page=sub(page,"eye = P; const asp = w / h, see = (","if (PH.on) [P, T] = photoEye(cv.clientHeight); eye = P; const asp = w / h, see = PH.on ? PH.see : (")
page=sub(page,"up2 += (want - up2) * (HOLD ? 1 : 1 - Math.exp(-dt * 5));","up2 = PH.on ? 0 : up2 + (want - up2) * (HOLD ? 1 : 1 - Math.exp(-dt * 5));")
page=sub(page,"city = !(tun > .98 && eye[1] < -.2 && away > 170), low = eye[1] < 1 || away < 700 || Q.has('eye');","city = !PH.on && !(tun > .98 && eye[1] < -.2 && away > 170), low = !PH.on && (eye[1] < 1 || away < 700 || Q.has('eye'));")
page=sub(page,"if (!p || D2[i] > 1500 || only && !p.under) return;","if (!p || D2[i] > 1500 || only && !p.under || PH.on && !photoShows(FLEET[i], p, D2[i])) return;")
page=sub(page,"gl.clearColor(.03, .032, .03, 1);","gl.clearColor(...(PH.on ? [0, 0, 0, 0] : [.03, .032, .03, 1]));")
page=sub(page,"gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, SHT);\n    solid(MAIN, VPm, false);","gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, SHT); gl.uniform1f(MAIN.photo, 0);\n    if (PH.on) { photoPaint(now, D2, fleet); gl.bindVertexArray(null); window.onDrawn?.(now, cv.clientWidth, cv.clientHeight, me, next); return; }\n    solid(MAIN, VPm, false);")
page=sub(page,"{ const q = RIDER && Math.hypot(RIDER.spot.x - eye[0]","{ const s = PH.on && PH.p.s, q = PH.on ? !PH.loose && !PH.touched && spot(s.x, s.y + 3.85, s.z, w, h) : RIDER && Math.hypot(RIDER.spot.x - eye[0]")
page=sub(page,"top = document.documentElement.classList.contains('win') ? 26 : 92, on = q &&","top = PH.on ? 31 : document.documentElement.classList.contains('win') ? 26 : 92, on = q &&")
page=sub(page," } draw(dt); frames++;"," } photoTick(); draw(dt); frames++;")
# ---- steady surfaces: everything is measured from the camera, so far lines are as exact as Girard Avenue ----
core=sub(core,"uniform mat4 VP;uniform vec2 lift;uniform float sink;out vec3 W,N,C;","uniform mat4 VP;uniform vec3 org;uniform vec2 lift;uniform float sink;out vec3 W,N,C;")
core=sub(core,"D=u.zw*.01;gl_Position=VP*vec4(W,1.);}","D=u.zw*.01;gl_Position=VP*vec4(k*q.x+s*q.z+(iP.x-org.x),q.y-org.y,-s*q.x+k*q.z+(iP.y-org.z),1.);}")
core=sub(core,"layout(location=0) in vec3 p;uniform mat4 VP;void main(){gl_Position=VP*vec4(p,1.);}","layout(location=0) in vec3 p;uniform mat4 VP;uniform vec3 org;void main(){gl_Position=VP*vec4(p-org,1.);}")
core=sub(core,"d=length(p-eye);v=p-eye;gl_Position=VP*vec4(p,1.);","v=p-eye;d=length(v);gl_Position=VP*vec4(v,1.);")
page=sub(page,"const L = lens(see, asp, .35, 9000),","const L = lens(see, asp, PH.on || blend > 0 || eye[1] < .5 || tun > 0 ? .35 : mode === 'above' && cam.d > 60 ? 6 : 1.1, 9000),")
page=sub(page,"let tubeNow = false;","let tubeNow = false, VPr = new Float32Array(16);")
page=sub(page,"L[9] = -up2; VPm = mul(L, V);","L[9] = -up2; VPm = mul(L, V); VPr = mul(L, look([0, 0, 0], T.map((v, i) => v - eye[i])));")
page=sub(page,"gl.uniformMatrix4fv(MAIN.VP, false, VPm);","gl.uniformMatrix4fv(MAIN.VP, false, VPr); gl.uniform3fv(MAIN.org, eye);")
page=sub(page,"gl.uniformMatrix4fv(MARK.VP, false, VPm);","gl.uniformMatrix4fv(MARK.VP, false, VPr); gl.uniform3fv(MARK.org, eye);")
page=sub(page,"flip(VPm)","flip(VPr)")
page=sub(page,"gl.uniformMatrix4fv(LINE.VP, false, VPm);","gl.uniformMatrix4fv(LINE.VP, false, VPr);")
# ---- soft edges: what stands between you and the train fades away, nothing pops ----
core=sub(core,"STONES = 14, GRASS = 15;","STONES = 14, GRASS = 15, OVER = 16;")
core=sub(core,"uniform float sink,keep,show,day,photo;","uniform float sink,keep,show,over,day,photo;")
core=sub(core,"&&W.y>.02&&dist<show)discard;","&&W.y>.02)al=smoothstep(show*.5,show,dist);if(m==16&&keep<.5)al=smoothstep(over*.66,over,dist);if(al<1.){al=floor(al*4.+dz)*.25;if(al<.2)discard;}")
core=sub(core,"clamp(1.15-d/170.,0.,.85));}","clamp(1.15-d/170.,0.,.85)*smoothstep(3.,16.,d));}")
page=sub(page,"gl.uniform1f(MAIN.show, 7.5 + 9 * blend);","gl.uniform1f(MAIN.show, 7.5 + 9 * blend); gl.uniform1f(MAIN.over, RAIL ? 10 * blend + (1 - blend) * (Math.hypot(eye[0] - f.x, eye[1] - f.y, eye[2] - f.z) + 13) * (1 - ease(45, 80, cam.d)) : 0);")
page=sub(page,"infraKeep(blend > .5 && RIDER ? RIDER.spot : f); const waiting = RIDER && blend > .5; focus = waiting ? RIDER.spot : f;","const far = !RIDER && blend > .5 && post != null && { x: eye[0], z: eye[2] }; infraKeep(blend > .5 && RIDER ? RIDER.spot : far || f); const waiting = RIDER && blend > .5; focus = waiting ? RIDER.spot : far || f;")
page=sub(page,"else keepCity(f.x + f.dx * 120, f.z + f.dz * 120);","else if (far) keepCity(far.x, far.z); else keepCity(f.x + f.dx * 120, f.z + f.dz * 120);")
page=sub(page,"who.value = pick;","who.value = pick; carStrip(c);",1)
page=sub(page,"const dress = () => {","// the train as it really is today: one box a car, its number in it, the front first\nlet carsAre = ''; const carStrip = (c) => { const cs = c.cs?.length ? c.cs : null, up = wayOf(c)[1], key = cs ? up + cs.join() : ''; if (key === carsAre) return; carsAre = key; const el = $('#cars'); el.hidden = !cs; if (!cs) return; el.className = up ? 'up' : 'down'; el.setAttribute('aria-label', `${cs.length} Car${cs.length > 1 ? 's' : ''}: ${cs.join(', ')}`); el.replaceChildren(...(up ? cs : [...cs].reverse()).map(n => { const b = document.createElement('b'); b.textContent = /^\\d+$/.test(n) ? n : ''; return b; })); };\nconst dress = () => {")
page=sub(page,"\n    solid(MAIN, VPm, false);","\n    if (!PH.on) { gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.colorMask(true, true, true, false); } solid(MAIN, VPm, false); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.colorMask(true, true, true, true);")
page=sub(page,"classList.contains('win') || !TALL ? 0 : 2 * Math.max(0, .735 - cardTop)","classList.contains('win') ? 0 : !TALL ? mode === 'above' ? .22 : .9 * Math.max(0, 1.02 - cardTop) : 2 * Math.max(0, .735 - cardTop)")
# ---- ties blur with speed, the way they do from a real train, so they never strobe ----
core=sub(core,"uniform float sink,keep,show,over,day,photo;","uniform float sink,keep,show,over,day,photo,rush;")
core=sub(core,"far=clamp(1.25-fwidth(U.x)*3.2,0.,1.);c=vec3(.215,.20,.18)*(.62+.72*g);","still=1.-smoothstep(.07,.24,rush),far=clamp(1.25-fwidth(U.x)*3.2,0.,1.)*still;c=vec3(.215,.20,.18)*(.62+.72*mix(.5,g,.35+.65*still));")
page=sub(page,"gl.uniform1f(MAIN.show, 7.5 + 9 * blend);","{ const d = Math.hypot(eye[0] - was[0], eye[1] - was[1], eye[2] - was[2]); was = [...eye]; if (d < 8) rush += (d - rush) * .15; } gl.uniform1f(MAIN.rush, rush); gl.uniform1f(MAIN.show, 7.5 + 9 * blend);")
page=sub(page,"let tubeNow = false,","let rush = 0, was = [0, 0, 0], tubeNow = false,")
# ---- entrances: a station's photo of the street marks the way in, and nobody waits there ----
page=sub(page,"q = PH.on ? !PH.loose && !PH.touched && spot(s.x, s.y + 3.85, s.z, w, h)","gate = PH.on && PH.p.gate, q = PH.on ? s && (gate || !PH.loose) && !PH.touched && spot(s.x, s.y + (gate ? 2.7 : 3.85), s.z, w, h)")
page=sub(page,"if (pinAt.textContent !== RIDER.n) pinAt.textContent = RIDER.n;","const t = gate ? PH.p.say === 'Station' ? RIDER.n : `${RIDER.under ? '\\u25BC ' : RIDER.spot.y > 2 ? '\\u25B2 ' : ''}${RIDER.n} Entrance` : RIDER.n; if (pinAt.textContent !== t) pinAt.textContent = t;")
# ---- a railroad station's walls are small square tile in plain white light, not brick ----
core=sub(core,"vec3 bulb=vec3(1.,.90,.74)*","vec3 bulb=mix(vec3(1.,.90,.74),vec3(.98,.975,.93),coach)*")
core=sub(core,"vec2 t=U/vec2(.30,.15);t.x+=.5*mod(floor(t.y),2.);","vec2 t=U/mix(vec2(.30,.15),vec2(.2),coach);t.x+=.5*mod(floor(t.y),2.)*(1.-coach);")
core=sub(core,"c=mix(tl,tl*.55,gr);","c=mix(tl,tl*mix(.55,.80,coach),gr);")
# ---- a train under the ground: cool station light on its steel, a lit cabin behind the glass, its own shadow on the ties ----
core=sub(core,"STONES = 14, GRASS = 15, OVER = 16;","STONES = 14, GRASS = 15, OVER = 16, CARSHADE = 17;")
core=sub(core,"uniform float sink,keep,show,over,day,photo,rush;","uniform float sink,keep,show,over,day,photo,rush,coach;")
core=sub(core,"if(al<1.){al=floor(al*4.+dz)*.25;","if(m==17)al=.86*(1.-smoothstep(.62,1.,abs(U.x)))*(1.-smoothstep(.93,1.,abs(U.y)));if(al<1.){al=floor(al*4.+dz)*.25;")
core=sub(core,"else if(m==6){gloss=.8;}","else if(m==6){gloss=.8;}else if(m==17){c=vec3(.008);}")
core=sub(core,"glow+=g*mix(vec3(.04,.034,.024),vec3(1.,.84,.58)*(.10+.75*smoothstep(.56,.80,hy))*(.75+.5*noise(vec2(U.x*3.1,2.))),dk);}}","vec3 cabin=vec3(1.,.84,.58)*(.10+.75*smoothstep(.56,.80,hy))*(.75+.5*noise(vec2(U.x*3.1,2.)));if(coach>.5){float t2=fract(U.x*.02),ed=min(t2,1.-t2)*.5,cab=1.-smoothstep(.028,.032,ed),wy=clamp((hy-.505)/.20,0.,1.),sx=U.x*.62,near=clamp(1.3-fwidth(sx)*2.,0.,1.),seat=(1.-smoothstep(.34,.42,wy))*mix(.7,smoothstep(.5,.40,abs(fract(sx)-.5)),near);cabin=mix(vec3(.34,.33,.30),vec3(1.10,1.06,.95),smoothstep(.62,.92,wy));cabin=mix(cabin,vec3(.035,.065,.16),seat);cabin=mix(cabin,vec3(.022,.026,.032)+vec3(.10,.09,.07)*smoothstep(.7,1.,wy),cab);}glow+=g*mix(vec3(.04,.034,.024),cabin,dk);}}")
core=sub(core,"bulb*=1.75;","bulb*=mix(1.75,A.z<1.5?1.22:.92,coach);if(coach>.5&&m==5){float hb=clamp(U.y*.01,0.,1.);bulb=vec3(.90,.97,1.08)*(.20+.62*smoothstep(.06,.80,hb)+.34*max(n.y,0.))*(.84+.34*wv*wv);}")
core=sub(core,"if(gloss>0.){vec3 H","if(coach>.5&&m==5&&dk>0.)col+=vec3(.92,.97,1.05)*dk*(1.-mir)*.34*pow(max(R.y,0.),4.)*wv*wv;if(gloss>0.){vec3 H")
page=sub(page,"gl.uniform1f(MAIN.rush, rush);","gl.uniform1f(MAIN.rush, rush); gl.uniform1f(MAIN.coach, RAIL ? 1 : 0);")
open(D+'core.js','w').write(core);open(D+'street.js','w').write(street);open(D+'page.js','w').write(page)
print(len(core),len(street),len(page))
