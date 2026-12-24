// Opens the live website like a visitor and checks it against SEPTA's own feed. Read only: visits are not logged.
//   node scripts/check-live-site.cjs <folder for pictures> [minutes to watch arrivals, default 12] [site address]
// Prints one JSON report. Needs puppeteer-core and Google Chrome on this Mac. (2026-12-23)
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../../../../..');
const pptr = require(['juice-projects/juice-rfp', 'newsreel/beat'].map(p => path.join(root, p, 'node_modules/puppeteer-core')).find(p => fs.existsSync(p)));
const [, , folder = '.', watch = '12', site = 'https://septa-g-trolley-tracker.netlify.app/'] = process.argv;
const wait = (ms) => new Promise(done => setTimeout(done, ms));

(async () => {
    const report = { site, started: new Date().toLocaleString(), problems: [] };
    const browser = await pptr.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
    const page = await browser.newPage();
    page.on('pageerror', e => report.problems.push('page error: ' + e.message));
    page.on('response', r => { if (r.status() >= 400) report.problems.push(`${r.status()} ${r.url().slice(0, 110)}`); });
    await page.setRequestInterception(true);
    page.on('request', r => (r.url().includes('log-visit') ? r.respond({ status: 200, body: '{}' }) : r.continue()));
    await page.setViewport({ width: 402, height: 874, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.goto(site, { waitUntil: 'networkidle2' });
    await wait(2500);
    await page.evaluate(() => { console.log = () => {}; });
    const picture = (name) => page.screenshot({ path: path.join(folder, `live-${name}.png`) });

    // The first screen against SEPTA's feed, asked at the same moment.
    const feed = await (await fetch('https://www3.septa.org/api/TransitView/index.php?route=G1', { headers: { 'User-Agent': 'PCC-Trolley-Tracker/1.0' } })).json();
    const real = feed.bus.filter(v => /^23\d\d$/.test(v.label)).map(v => v.label).sort();
    report.now = await page.evaluate(() => ({
        headline: document.querySelector('.hero-count').innerText.replace(/\n+/g, ' '), moving: document.getElementById('hero').classList.contains('rolling'),
        trolleys: trolleyData.filter(c => c.isPCC).map(c => c.vehicle).sort(), onLine: document.querySelectorAll('.rider').length,
        places: trolleyData.filter(c => c.isPCC && c.spot).map(c => `#${c.vehicle} ${c.direction[0]}B ${placeText(c)}, ${c.late} min late`), yard: trolleyData.filter(c => c.inYard).map(c => c.vehicle)
    }));
    report.now.septaSays = real;
    if (JSON.stringify(real) !== JSON.stringify(report.now.trolleys)) report.problems.push(`trolleys differ from SEPTA: page ${report.now.trolleys} / SEPTA ${real} (one refresh apart is fine)`);
    await picture('now');

    // Directions from a few stations.
    await page.evaluate(() => showTab('ride'));
    report.directions = {};
    for (const [line, station] of [['B', '15th St/City Hall'], ['L', 'Frankford TC'], ['T1', '33rd St'], ['D1', 'Lansdowne Av'], ['Paoli/Thorndale', 'Bryn Mawr'], ['G', 'Broad St']]) {
        report.directions[`${line} ${station}`] = await page.evaluate(async (line, station) => {
            setRideFrom(line, station);
            for (let k = 0; k < 60 && !rideView; k++) await new Promise(done => setTimeout(done, 250));
            return rideView ? document.getElementById('ride-card').innerText.replace(/\n+/g, ' | ').slice(0, 260) : 'NO ANSWER';
        }, line, station);
        if (line === 'B') { await wait(300); await picture('directions'); }
    }
    for (const [from, text] of Object.entries(report.directions)) if (text === 'NO ANSWER') report.problems.push('no directions from ' + from);

    await page.evaluate(() => showTab('stats'));
    await page.waitForSelector('#history', { timeout: 30000 }).catch(() => report.problems.push('analytics did not load'));
    await wait(2500);
    report.analytics = await page.evaluate(() => ({ trips: statsView?.allTimeRecords?.totalTrips, today: document.getElementById('part-today')?.innerText.replace(/\n+/g, ' ').slice(0, 220) }));
    if (!report.analytics.trips) report.problems.push('All-Time Stats are missing');
    await picture('analytics');

    // Watch the cars and grade every promised arrival. Trolleys when any are out, else buses.
    const minutes = Number(watch);
    const kind = report.now.trolleys.length ? 'trolleys' : 'buses';
    const looks = [];
    const until = Date.now() + minutes * 60000;
    while (Date.now() < until) {
        const began = Date.now();
        looks.push(await page.evaluate(async (pcc) => {
            await refreshData();
            const cars = [];
            for (const car of trolleyData.filter(c => c.spot && c.isPCC === pcc && !c.spot.waiting)) {
                const arrival = await nextArrivalsAlongLine([car]);
                cars.push({ id: car.vehicle + car.direction[0], ahead: car.ahead.map(stop => [stop, arrival(stop, car.direction)]) });
            }
            return { at: Date.now(), cars };
        }, kind === 'trolleys'));
        await wait(Math.max(1000, 30000 - (Date.now() - began)));
    }
    const misses = [];
    looks.forEach((look, i) => look.cars.forEach(car => car.ahead.forEach(([stop, promised]) => {
        if (promised === null || promised < 1) return;
        for (let k = i + 1; k < looks.length; k++) {
            const later = looks[k].cars.find(c => c.id === car.id);
            if (!later) return;
            if (!later.ahead.some(([s]) => s === stop)) { // it passed between these two looks
                misses.push((looks[k].at + looks[k - 1].at) / 2 / 60000 - look.at / 60000 - promised);
                return;
            }
        }
    })));
    const size = misses.map(Math.abs).sort((a, b) => a - b);
    report.arrivals = { kind, minutes, looks: looks.length, graded: misses.length, typicalMiss: size.length ? +size[size.length >> 1].toFixed(1) : null,
        within2: size.length ? Math.round(size.filter(m => m <= 2).length / size.length * 100) + '%' : null, came2orMoreEarly: size.length ? Math.round(misses.filter(m => m <= -2).length / size.length * 100) + '%' : null };
    report.finished = new Date().toLocaleString();
    console.log(JSON.stringify(report, null, 1));
    await Promise.race([browser.close(), wait(5000)]); // closing can hang, so never wait long
    process.exit(0);
})().catch(error => { console.log(JSON.stringify({ failed: error.message })); process.exit(1); });
