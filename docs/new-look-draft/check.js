(async () => {
    // Paste into the page's console, or run through a browser script. Plans a trip from every station and looks for
    // impossible ones: a train that leaves before you reach it, no time to change, a trolley you would miss. (2026-12-23)
    const log = console.log; console.log = () => {};
    const cars = trolleyData.filter(car => car.spot), pcc = cars.filter(car => car.isPCC), use = pcc.length ? pcc : cars;
    const jobs = RIDE_LINES.flatMap(line => stationsOf(line).filter((_, i, all) => !line.rail || i % 6 === 0 || i > all.length - 6).map(station => [line, station]));
    const stations = jobs.length, bad = [], noRoute = [];
    let options = 0;
    await Promise.all(Array.from({ length: 6 }, async () => {
        while (jobs.length) {
            const [line, station] = jobs.shift();
            const plan = await planRides(line, station, use);
            if (!plan.options.length && !plan.way && line.id !== 'G') noRoute.push(`${line.id}: ${station}`);
            for (const option of [...plan.options, ...(plan.way ? [{ trip: plan.way }] : [])]) {
                options++;
                const { trip, time, spare } = option, tag = `${line.id} ${station} #${option.car?.vehicle}: `;
                if (!trip) continue;
                trip.rides.forEach((ride, i) => {
                    if (ride.arrive <= ride.leave || ride.from === ride.to) bad.push(tag + 'empty ride');
                    if (i && ride.leave - trip.rides[i - 1].arrive < ride.walk * 60000) bad.push(tag + 'no time to change at ' + ride.from);
                });
                if (time && (time < trip.reach || Math.abs((time - trip.reach) / 60000 - spare) > 1)) bad.push(tag + 'misses it');
            }
        }
    }));
    console.log = log;
    return { options, stations, noRoute, badCount: bad.length, bad: bad.slice(0, 25) };
})()
