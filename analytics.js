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
const statTile = (title, body, id = '') => `<section class="now-card stat-tile"${id ? ` id="${id}"` : ''}><h2 class="tile-head">${title}</h2>${body}</section>`;
const factRow = (label, value, detail = '') => `<div class="fact"><p><b>${label}</b>${detail ? `<span>${detail}</span>` : ''}</p><strong>${value}</strong></div>`;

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
    document.getElementById('stats-page').innerHTML = [
        notice && statTile('No Connection', `<p class="stat-note">${notice}</p>`),
        usualTile(stats), todayTile(stats), recordsTile(stats), rosterTile(stats),
        days.length ? statTile('Service History', '<div id="history"></div>', 'history-tile') : ''
    ].join('');
    drawHistory();
    if (stats.todayData?.pccCount) loadDay(stats.todayData.date, 'today-runs');
}

// ---------- When are trolleys usually running? ----------

function usualTile(stats) {
    const hours = (stats.concurrencyPattern || []).filter(h => h.hour >= FIRST_HOUR);
    const top = Math.ceil(Math.max(...hours.map(h => h.avgConcurrent), 1));
    const busiest = hours.reduce((best, h) => (h.avgConcurrent > best.avgConcurrent ? h : best), hours[0]);
    const lines = Array.from({ length: top }, (_, i) => `<i class="chart-line" style="bottom:${((i + 1) / top) * 100}%"><b>${i + 1}</b></i>`).join('');
    const bars = hours.map(h => `<button type="button" class="chart-bar${h === busiest ? ' on' : ''}" data-hour="${h.hour}" aria-label="${usualText(h)}"><i style="height:${(h.avgConcurrent / top) * 100}%"></i></button>`).join('');
    return statTile('When Are Trolleys Usually Running?', `
        <p class="stat-note">Based on daily tracking data in the app, here's when PCC Trolleys typically run. Note: inclement weather and maintenance can affect service.</p>
        ${stats.bestDay && stats.bestHourRange ? factRow('Best Time', `${stats.bestDay}, ${stats.bestHourRange}`) : ''}
        ${stats.typicalHoursFormatted ? factRow('Typical Hours', stats.typicalHoursFormatted) : ''}
        ${factRow('Days Tracked', stats.allTimeDaysWithService || stats.daysWithService || '--')}
        <h3>How Many Trolleys Run Each Hour?</h3>
        <div class="hour-chart"><div class="chart-area">${lines}<div class="chart-bars">${bars}</div></div>${hourMarks()}</div>
        <p class="chart-say" id="usual-say" aria-live="polite">${busiest ? usualText(busiest) : ''}</p>
        <p class="stat-note small">Average${stats.patternServiceDays ? ` over the last ${stats.patternServiceDays} days with trolleys` : ''}. Tap an hour to see its numbers.</p>`);
}
const usualText = (h) => `${hourName(h.hour)}: ${h.avgConcurrent} trolley${h.avgConcurrent === 1 ? '' : 's'} on average, ${h.maxConcurrent} at most`;
const hourMarks = () => `<div class="hour-marks" aria-hidden="true">${HOUR_MARKS.map(hour => `<span style="left:${((hour - FIRST_HOUR) / (LAST_HOUR - FIRST_HOUR)) * 100}%">${hourName(hour)}</span>`).join('')}</div>`;

// ---------- One day: a line for each trolley ----------

function todayTile({ todayData: today }) {
    if (!today) return '';
    const title = `Today's Trolleys: ${dayText(today.date, { weekday: 'long', month: 'short', day: 'numeric' })}`;
    if (!today.pccCount) return statTile(title, '<p class="stat-note">No PCC service observed yet today. Tracking in progress...</p>');
    return statTile(title, `<div id="today-runs"><p class="stat-note">${plural(today.pccCount, 'trolley')} so far.</p></div>`);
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
    return `<p class="day-sum"><b>${plural(cars.length, 'trolley')}, ${plural(day.totalTrips || 0, 'trip')}</b><span>${firstCar?.firstSeen || ''} to ${lastCar?.lastSeen || ''}</span></p>
        <div class="runs">${rows}<div class="run marks"><b></b>${hourMarks()}<span></span></div></div>`;
}

// ---------- The record book ----------

function recordsTile(stats) {
    const r = stats.allTimeRecords;
    if (!r) return '';
    const { mostDays, mostTrips } = r.workhorse;
    const oneCar = String(mostDays.vehicleId) === String(mostTrips.vehicleId);
    const toDay = (date, row) => `<button type="button" class="fact-button" data-day="${date}">${row}${chevron}</button>`;
    return statTile('All-Time Stats', [
        oneCar ? factRow('Workhorse Trolley', `#${mostDays.vehicleId}`, `${mostDays.daysActive} days in service, ${mostDays.totalTrips.toLocaleString()} trips`)
            : factRow('Workhorse Trolley', `#${mostDays.vehicleId}`, `${mostDays.daysActive} days in service. Most trips: #${mostTrips.vehicleId}, ${mostTrips.totalTrips.toLocaleString()}`),
        factRow('Newest Trolley', `#${r.newest.vehicleId}`, `First seen ${dayText(r.newest.firstSeen, FULL_DAY)}`),
        toDay(r.biggestDay.date, factRow('Biggest Day', plural(r.biggestDay.totalTrips, 'trip'), dayText(r.biggestDay.date, FULL_DAY))),
        toDay(r.mostVehiclesDay.date, factRow('Most Trolleys in One Day', r.mostVehiclesDay.count, dayText(r.mostVehiclesDay.date, FULL_DAY))),
        stats.peakConcurrent > 0 ? factRow('Most Trolleys at Once', stats.peakConcurrent) : '',
        r.trueTrolleyDays !== null ? factRow('True Trolley Days', r.trueTrolleyDays, 'Days mostly served by trolleys, not buses (tracked since Feb 2026)') : '',
        factRow('Total Trips Recorded', r.totalTrips.toLocaleString(), 'Across all tracked days')
    ].join(''));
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
            typeof car.totalTrips === 'number' && factRow('Trips', car.totalTrips.toLocaleString()),
            car.daysPerWeek && factRow('Days a Week', car.daysPerWeek),
            car.firstSeen && factRow('First Seen', dayText(car.firstSeen, { month: 'short', day: 'numeric', year: 'numeric' })),
            car.lastSeen && factRow('Last Ran', lastRan(car.lastSeen))
        ].filter(Boolean).join('');
        return `<li${id === openCar ? ' class="open"' : ''}><button type="button" class="roster-row" data-car="${id}" aria-expanded="${id === openCar}">
            <img src="${VEHICLE_ART.pcc}" alt=""><b>#${id}</b><span class="roster-bar"><i style="width:${(car.daysActive / most) * 100}%"></i></span><span>${plural(car.daysActive, 'day')}</span>
            <svg class="fold" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5"/></svg></button><div class="roster-more"><div>${facts}</div></div></li>`;
    }).join('');
    return statTile('PCC Trolley Roster', `<p class="stat-note">Ranked by days in service. Tap a trolley for stats.</p><ul class="roster">${rows}</ul>`);
}
function lastRan(date) {
    const local = (back) => { const d = new Date(); d.setDate(d.getDate() - back); return d.toLocaleDateString('en-CA'); };
    return date === local(0) ? 'Today' : date === local(1) ? 'Yesterday' : dayText(date, { month: 'short', day: 'numeric', year: 'numeric' });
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
        <p class="day-sum"><b>${running.length} of ${plural(inMonth.length, 'day')} with trolleys</b><span>${plural(trips, 'trip')}</span></p>
        <div class="calendar">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(name => `<b>${name}</b>`).join('')}${'<span></span>'.repeat(blanks)}${cells}</div>
        <p class="cal-key">${['None', '1 or 2', '3 or 4', '5+ trolleys'].map((text, i) => `<span><i class="shade-${i}"></i>${text}</span>`).join('')}</p>
        ${calendar.day ? `<h3>${dayText(calendar.day, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</h3><div id="history-day"><p class="stat-note">Loading hourly detail...</p></div>` : '<p class="stat-note small">Tap a day to see hourly detail.</p>'}`;
    if (calendar.day) loadDay(calendar.day, 'history-day');
}

document.addEventListener('DOMContentLoaded', () => {
    const page = document.getElementById('stats-page');
    const open = () => { if (document.body.dataset.screen === 'stats' && !statsLoaded) loadStats(); };
    document.addEventListener('screen', open);
    open();
    page.addEventListener('click', (event) => {
        const bar = event.target.closest('.chart-bar');
        const car = event.target.closest('.roster-row');
        const day = event.target.closest('[data-day]');
        if (bar) {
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
            const fromRecord = day.classList.contains('fact-button');
            calendar.day = !fromRecord && calendar.day === day.dataset.day ? null : day.dataset.day;
            if (calendar.day) calendar.month = calendar.day.slice(0, 7);
            drawHistory();
            if (fromRecord) document.getElementById('history-tile').scrollIntoView({ behavior: 'smooth' });
        }
    });
    page.addEventListener('change', (event) => {
        if (event.target.id !== 'history-month') return;
        calendar.month = event.target.value;
        calendar.day = null;
        drawHistory();
    });
});
