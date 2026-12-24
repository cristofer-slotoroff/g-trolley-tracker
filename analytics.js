// Analytics: when trolleys run, today's trolleys, the record book, the roster and every day since tracking began.
// Loaded after app.js. The numbers come from pcc-stats and pcc-day-detail. (Redrawn 2026-12-23.)

const FIRST_HOUR = 5;   // the charts run from 5am to midnight
const LAST_HOUR = 24;
const HOUR_MARKS = [6, 9, 12, 15, 18, 21];
let statsLoaded = false;
let statsView = null;                // the newest numbers
let openCar = null;                  // the trolley open in the roster
const calendar = { month: null, day: null }; // what the calendar shows: '2026-12', '2026-12-22'
const dayDetails = {};               // answers from pcc-day-detail, by date

const hourName = (hour) => `${hour % 12 || 12}${hour % 24 < 12 ? 'am' : 'pm'}`;
const plural = (count, word) => `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`;
const dayOf = (date) => new Date(`${date}T12:00:00`);
const dayText = (date, options) => dayOf(date).toLocaleDateString('en-US', options);
const FULL_DAY = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' };
const statTile = (title, body, part = '') => `<section class="now-card stat-tile"${part ? ` id="part-${part}"` : ''}><h2 class="tile-head">${title}</h2>${body}</section>`;
const bigFact = (value, label) => `<p class="big-fact"><b>${value}</b><span>${label}</span></p>`;
const littleTrolleys = (count) => `<span class="little-trolleys" aria-hidden="true">${`<img src="${VEHICLE_ART.pcc}" alt="">`.repeat(count)}</span>`;
// The bar that stays under the yellow band. One tap goes to that part of the page.
const PARTS = [['hours', 'Hours'], ['today', 'Today'], ['records', 'Records'], ['roster', 'Roster'], ['history', 'History']];

async function loadStats(attempt = 1) {
    const page = document.getElementById('stats-page');
    if (!statsView) page.innerHTML = statTile('Loading Analytics', '<p class="stat-note">One moment.</p>');
    try {
        const response = await appFetch(`${FUNCTIONS_BASE}/pcc-stats`);
        if (!response.ok) throw new Error('Failed to fetch stats');
        const stats = await response.json();
        if (stats.totalObservations === 0) {
            page.innerHTML = statTile('No Tracking Data Yet', '<p class="stat-note">Check back after trolleys have been running!</p>');
            return;
        }
        cacheSave(CACHE_KEYS.stats, stats);
        statsLoaded = true;
        showStats(stats);
    } catch (error) {
        console.error('Stats error:', error);
        // One quiet retry covers a slow cold start; after that, show the error with a retry button. (2026-08-15)
        if (attempt === 1 && !isOffline()) { setTimeout(() => loadStats(2), 2000); return; }
        // Offline or the server is down: show the saved analytics if we have them. (2026-08-16)
        const saved = cacheLoad(CACHE_KEYS.stats);
        if (saved?.data) {
            showStats(saved.data, `Showing saved analytics from ${formatSavedAt(saved.savedAt)}. Live numbers return when you are back online.`);
            return;
        }
        page.innerHTML = statTile('Analytics Did Not Load', '<p class="stat-note">Unable to load statistics right now.</p><button type="button" class="panel-done" onclick="loadStats()">Try Again</button>');
    }
}

function showStats(stats, notice = '') {
    statsView = stats;
    const days = stats.recentDays || [];
    if (!calendar.month && days.length) calendar.month = days[0].date.slice(0, 7);
    const tiles = { hours: usualTile(stats), today: todayTile(stats), records: recordsTile(stats), roster: rosterTile(stats),
        history: days.length ? statTile('Service History', '<div id="history"></div>', 'history') : '' };
    const parts = PARTS.filter(([part]) => tiles[part]);
    document.getElementById('stats-page').innerHTML = `
        <nav class="part-bar" aria-label="Parts of this page"><div>${parts.map(([part, name]) => `<button type="button" data-part="${part}">${name}</button>`).join('')}</div></nav>
        ${notice ? statTile('No Connection', `<p class="stat-note">${notice}</p>`) : ''}${parts.map(([part]) => tiles[part]).join('')}`;
    markPart();
    drawHistory();
    if (stats.todayData?.pccCount) loadDay(stats.todayData.date, 'today-runs');
}

// ---------- When are trolleys usually running? ----------

// "7am to 4pm" as [7, 16].
function hourRange(text) {
    const found = [...String(text || '').matchAll(/(\d+)\s*(am|pm)/gi)].map(m => (Number(m[1]) % 12) + (/p/i.test(m[2]) ? 12 : 0));
    return found.length === 2 ? found : null;
}
function usualTile(stats) {
    const hours = (stats.concurrencyPattern || []).filter(h => h.hour >= FIRST_HOUR);
    if (!hours.length) return '';
    const top = Math.ceil(Math.max(...hours.map(h => h.avgConcurrent), 1));
    const best = hourRange(stats.bestHourRange);
    const typical = hourRange(stats.typicalHoursFormatted);
    const inside = (range, hour) => range && hour >= range[0] && hour < range[1];
    const lines = Array.from({ length: top }, (_, i) => `<i class="chart-line" style="bottom:${((i + 1) / top) * 100}%"><b>${i + 1}</b></i>`).join('');
    const bars = hours.map(h => `<button type="button" class="chart-bar ${inside(best, h.hour) ? 'best' : inside(typical, h.hour) ? 'typical' : ''}" aria-label="${usualText(h)}"><i style="height:${(h.avgConcurrent / top) * 100}%"></i></button>`).join('');
    return statTile('When Are Trolleys Usually Running?', `
        <p class="stat-note">Based on daily tracking data in the app, here's when PCC Trolleys typically run. Note: inclement weather and maintenance can affect service.</p>
        ${best && stats.bestDay ? `<div class="best-time"><img src="${VEHICLE_ART.pccOnYellow}" alt=""><p><span>Best Time</span><b>${stats.bestDay}, ${stats.bestHourRange.replace(/ /g, '&nbsp;')}</b></p></div>` : ''}
        <h3>How Many Trolleys Run Each Hour?</h3>
        <div class="hour-chart"><div class="chart-area">${lines}<div class="chart-bars">${bars}</div></div>${hourMarks()}</div>
        <p class="cal-key">${best ? '<span><i class="shade-3"></i>Best time</span>' : ''}${typical ? `<span><i class="shade-2"></i>Typical hours, ${stats.typicalHoursFormatted.replace(/ /g, '&nbsp;')}</span>` : ''}</p>
        <p class="chart-say" id="usual-say" aria-live="polite">Average${stats.patternServiceDays ? ` of the last ${stats.patternServiceDays} days with trolleys` : ''}. Tap an hour.</p>`, 'hours');
}
const usualText = (h) => `${hourName(h.hour)}: ${h.avgConcurrent} on average, ${h.maxConcurrent} at most`;
const hourMarks = () => `<div class="hour-marks" aria-hidden="true">${HOUR_MARKS.map(hour => `<span style="left:${((hour - FIRST_HOUR) / (LAST_HOUR - FIRST_HOUR)) * 100}%">${hourName(hour)}</span>`).join('')}</div>`;

// ---------- One day: a line for each trolley ----------

function todayTile({ todayData: today }) {
    if (!today) return '';
    const title = `Today's Trolleys: ${dayText(today.date, { weekday: 'long', month: 'short', day: 'numeric' })}`;
    if (!today.pccCount) return statTile(title, '<p class="stat-note">No PCC service observed yet today. Tracking in progress...</p>', 'today');
    return statTile(title, `<div id="today-runs"><p class="stat-note">${plural(today.pccCount, 'trolley')} so far.</p></div>`, 'today');
}

async function loadDay(date, into) {
    const show = (html) => { const el = document.getElementById(into); if (el) el.innerHTML = html; };
    try {
        if (!dayDetails[date] || date === statsView.todayData?.date) {
            const response = await appFetch(`${FUNCTIONS_BASE}/pcc-day-detail?date=${date}`);
            if (!response.ok) throw new Error('Failed to fetch');
            dayDetails[date] = await response.json();
        }
        show(dayRuns(dayDetails[date]));
    } catch (error) {
        console.error('Day detail error:', error);
        show('<p class="stat-note">Unable to load this day right now.</p>');
    }
}

// "5:50 AM" as hours past midnight.
function clockHours(text) {
    const m = String(text || '').match(/(\d+):(\d+)\s*([AP])/i);
    return m ? (Number(m[1]) % 12) + (/p/i.test(m[3]) ? 12 : 0) + Number(m[2]) / 60 : null;
}

function dayRuns(day) {
    const cars = (day.vehicleTimelines || []).slice().sort((a, b) => clockHours(a.firstSeen) - clockHours(b.firstSeen));
    if (!cars.length) return '<p class="stat-note">No PCC Trolleys observed this day.</p>';
    const span = LAST_HOUR - FIRST_HOUR;
    const spot = (hour) => (Math.min(LAST_HOUR, Math.max(FIRST_HOUR, hour)) - FIRST_HOUR) / span * 100;
    const rows = cars.map(car => {
        const [first, last] = [clockHours(car.firstSeen), clockHours(car.lastSeen)];
        // Hours in a row join into one run. Its ends are trimmed to when the car was first and last seen.
        const runs = [];
        for (const hour of car.hoursActive || []) {
            const run = runs[runs.length - 1];
            if (run && run.to === hour) run.to = hour + 1; else runs.push({ from: hour, to: hour + 1 });
        }
        const bars = runs.map(run => {
            const [from, to] = [Math.max(run.from, first ?? 0), Math.min(run.to, last ?? 24)];
            return `<i style="left:${spot(from)}%;width:${Math.max(1.5, spot(to) - spot(from))}%"></i>`;
        }).join('');
        return `<div class="run" title="${car.firstSeen} to ${car.lastSeen}"><b>#${car.vehicleId}</b><span class="run-track">${bars}</span><span>${plural(car.trips || 0, 'trip')}</span></div>`;
    }).join('');
    const times = cars.flatMap(car => [clockHours(car.firstSeen), clockHours(car.lastSeen)]);
    const firstCar = cars.find(car => clockHours(car.firstSeen) === Math.min(...times));
    const lastCar = cars.find(car => clockHours(car.lastSeen) === Math.max(...times));
    return `<p class="day-sum"><b>${plural(cars.length, 'Trolley')}</b><span>${plural(day.totalTrips || 0, 'trip')}, ${firstCar?.firstSeen || ''} to ${lastCar?.lastSeen || ''}</span></p>
        <div class="runs">${rows}<div class="run marks"><b></b>${hourMarks()}<span></span></div></div>`;
}

// ---------- The record book ----------

function recordsTile(stats) {
    const r = stats.allTimeRecords;
    if (!r) return '';
    const { mostDays, mostTrips } = r.workhorse;
    const portrait = (car, title, line) => `<div class="portrait"><span class="stand"><img src="${VEHICLE_ART.pcc}" alt=""></span><b>#${car.vehicleId}</b><strong>${title}</strong><span>${line}</span></div>`;
    const toDay = (date, title, value, picture) => `<button type="button" class="record" data-day="${date}"><span><b>${title}</b><small>${dayText(date, FULL_DAY)}</small></span><strong>${value}</strong>${chevron}${picture}</button>`;
    const tracked = stats.recentDays || [];
    const sinceFeb = tracked.filter(day => day.date >= '2026-02-01').length; // buses are counted from then on
    return statTile('All-Time Stats', `
        <div class="big-facts">${bigFact(r.totalTrips.toLocaleString(), 'Trolley Trips')}${bigFact(`${stats.allTimeDaysWithService}${tracked.length ? ` <small>of ${tracked.length}</small>` : ''}`, 'Days With Trolleys')}</div>
        <div class="portraits">
            ${portrait(mostDays, 'Workhorse Trolley', plural(mostDays.daysActive, 'day'))}
            ${String(mostDays.vehicleId) === String(mostTrips.vehicleId) ? '' : portrait(mostTrips, 'Most Trips', plural(mostTrips.totalTrips, 'trip'))}
            ${portrait(r.newest, 'Newest Trolley', `Since ${dayText(r.newest.firstSeen, { month: 'short', day: 'numeric' })}`)}
        </div>
        ${toDay(r.mostVehiclesDay.date, 'Most Trolleys in One Day', r.mostVehiclesDay.count, littleTrolleys(r.mostVehiclesDay.count))}
        ${toDay(r.biggestDay.date, 'Biggest Day', plural(r.biggestDay.totalTrips, 'trip'), '')}
        ${r.trueTrolleyDays !== null && sinceFeb ? `<div class="record"><span><b>True Trolley Days</b><small>Days mostly served by trolleys, not buses</small></span><strong>${r.trueTrolleyDays}</strong><span class="share-bar"><i style="width:${(r.trueTrolleyDays / sinceFeb) * 100}%"></i></span><small class="share-say">Of ${sinceFeb} days since Feb 2026</small></div>` : ''}`, 'records');
}
const chevron = '<svg class="go" viewBox="0 0 8 12" aria-hidden="true"><path d="M1.5 1l5 5-5 5"/></svg>';

// ---------- The roster ----------

function rosterTile(stats) {
    const cars = [...(stats.vehicleAllTime || stats.allTimeVehicleStats || [])].sort((a, b) => (b.daysActive || 0) - (a.daysActive || 0));
    if (!cars.length) return '';
    const most = cars[0].daysActive;
    const rows = cars.map(car => {
        const id = String(car.vehicleId);
        const facts = [
            typeof car.totalTrips === 'number' && bigFact(car.totalTrips.toLocaleString(), 'Trips'),
            car.daysPerWeek && bigFact(car.daysPerWeek, 'Days a Week'),
            car.firstSeen && bigFact(dayText(car.firstSeen, { month: 'short', day: 'numeric' }), 'First Seen'),
            car.lastSeen && bigFact(lastRan(car.lastSeen), 'Last Ran')
        ].filter(Boolean).join('');
        return `<li${id === openCar ? ' class="open"' : ''}><button type="button" class="roster-row" data-car="${id}" aria-expanded="${id === openCar}">
            <img src="${VEHICLE_ART.pcc}" alt=""><b>#${id}</b><span class="roster-bar"><i style="width:${(car.daysActive / most) * 100}%"></i></span><span>${plural(car.daysActive, 'day')}</span>
            <svg class="fold" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5"/></svg></button><div class="roster-more"><div><div class="big-facts four">${facts}</div></div></div></li>`;
    }).join('');
    return statTile('PCC Trolley Roster', `<p class="stat-note">Ranked by days in service. Tap a trolley for stats.</p><ul class="roster">${rows}</ul>`, 'roster');
}
function lastRan(date) {
    const local = (back) => { const d = new Date(); d.setDate(d.getDate() - back); return d.toLocaleDateString('en-CA'); };
    return date === local(0) ? 'Today' : date === local(1) ? 'Yesterday' : dayText(date, { month: 'short', day: 'numeric' });
}

// ---------- Service history: a calendar, one month at a time ----------

const shadeOf = (cars) => (cars === 0 ? 0 : cars < 3 ? 1 : cars < 5 ? 2 : 3);
function drawHistory() {
    const box = document.getElementById('history');
    if (!box) return;
    const days = Object.fromEntries(statsView.recentDays.map(day => [day.date, day]));
    const months = [...new Set(statsView.recentDays.map(day => day.date.slice(0, 7)))];
    const inMonth = statsView.recentDays.filter(day => day.date.startsWith(calendar.month));
    const running = inMonth.filter(day => day.observations > 0);
    const trips = running.reduce((sum, day) => sum + (day.totalTrips || 0), 0);
    const [year, month] = calendar.month.split('-').map(Number);
    const blanks = new Date(year, month - 1, 1).getDay();
    const cells = Array.from({ length: new Date(year, month, 0).getDate() }, (_, i) => {
        const date = `${calendar.month}-${String(i + 1).padStart(2, '0')}`;
        const day = days[date];
        if (!day) return `<span class="cal-day off">${i + 1}</span>`;
        const cars = day.observations > 0 ? day.vehicles.length : 0;
        const say = `${dayText(date, { weekday: 'long', month: 'long', day: 'numeric' })}: ${cars ? `${plural(cars, 'trolley')}, ${plural(day.totalTrips || 0, 'trip')}` : 'no trolleys'}`;
        return `<button type="button" class="cal-day shade-${shadeOf(cars)}${date === calendar.day ? ' on' : ''}" data-day="${date}" aria-label="${say}"${cars ? '' : ' disabled'}>${i + 1}</button>`;
    }).join('');
    box.innerHTML = `
        <label class="month-pick"><span>Month</span><select id="history-month">${months.map(m => `<option value="${m}"${m === calendar.month ? ' selected' : ''}>${dayText(`${m}-01`, { month: 'long', year: 'numeric' })}</option>`).join('')}</select></label>
        <div class="big-facts">${bigFact(`${running.length} <small>of ${inMonth.length}</small>`, 'Days With Trolleys')}${bigFact(trips.toLocaleString(), 'Trolley Trips')}</div>
        <div class="calendar">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(name => `<b>${name}</b>`).join('')}${'<span></span>'.repeat(blanks)}${cells}</div>
        <p class="cal-key">${['None', '1 or 2', '3 or 4', '5+ trolleys'].map((text, i) => `<span><i class="shade-${i}"></i>${text}</span>`).join('')}</p>
        ${calendar.day ? `<h3>${dayText(calendar.day, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</h3><div id="history-day"><p class="stat-note">Loading hourly detail...</p></div>` : '<p class="stat-note">Tap a day to see hourly detail.</p>'}`;
    if (calendar.day) loadDay(calendar.day, 'history-day');
}

// ---------- Getting around the page ----------

function goTo(part) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(`part-${part}`)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
}
// The bar marks the part being read: the last one whose top has reached the bar, or the last of all at the end.
function markPart() {
    if (document.body.dataset.screen !== 'stats') return;
    const buttons = [...document.querySelectorAll('.part-bar button')];
    if (!buttons.length) return;
    const line = document.querySelector('.part-bar').getBoundingClientRect().bottom + 30;
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    const passed = buttons.filter(button => document.getElementById(`part-${button.dataset.part}`).getBoundingClientRect().top <= line);
    const now = atEnd ? buttons[buttons.length - 1] : passed[passed.length - 1] || buttons[0];
    buttons.forEach(button => (button === now ? button.setAttribute('aria-current', 'true') : button.removeAttribute('aria-current')));
}

document.addEventListener('DOMContentLoaded', () => {
    const page = document.getElementById('stats-page');
    const open = () => { if (document.body.dataset.screen === 'stats' && !statsLoaded) loadStats(); };
    document.addEventListener('screen', open);
    open();
    let frame = 0;
    window.addEventListener('scroll', () => { frame ||= requestAnimationFrame(() => { frame = 0; markPart(); }); }, { passive: true });
    document.querySelector('#band-mini button').addEventListener('click', () => { if (document.body.dataset.screen === 'stats') loadStats(); });
    page.addEventListener('click', (event) => {
        const bar = event.target.closest('.chart-bar');
        const car = event.target.closest('.roster-row');
        const day = event.target.closest('[data-day]');
        const part = event.target.closest('[data-part]');
        if (part) goTo(part.dataset.part);
        else if (bar) {
            page.querySelectorAll('.chart-bar').forEach(el => el.classList.toggle('on', el === bar));
            document.getElementById('usual-say').textContent = bar.getAttribute('aria-label');
        } else if (car) {
            openCar = openCar === car.dataset.car ? null : car.dataset.car;
            page.querySelectorAll('.roster li').forEach(li => {
                const row = li.querySelector('.roster-row');
                li.classList.toggle('open', row.dataset.car === openCar);
                row.setAttribute('aria-expanded', row.dataset.car === openCar);
            });
        } else if (day) {
            const fromRecord = day.classList.contains('record');
            calendar.day = !fromRecord && calendar.day === day.dataset.day ? null : day.dataset.day;
            if (calendar.day) calendar.month = calendar.day.slice(0, 7);
            drawHistory();
            if (fromRecord) goTo('history');
        }
    });
    page.addEventListener('change', (event) => {
        if (event.target.id !== 'history-month') return;
        calendar.month = event.target.value;
        calendar.day = null;
        drawHistory();
    });
});
