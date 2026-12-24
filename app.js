// PCC Trolley Tracker - Main Application

// Native shell detection. Added 2026-08-15 for the Philly Trolleys (Capacitor iOS build).
// The same files serve the website and the app; IS_NATIVE flips the few things that differ.
// ?native=1 lets a browser preview native mode.
const IS_NATIVE = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform())
    || window.location.protocol === 'capacitor:'
    || new URLSearchParams(window.location.search).get('native') === '1';
const WEB_ORIGIN = 'https://septa-g-trolley-tracker.netlify.app';
// Inside the app there is no local server, so function calls go to the live site.
const FUNCTIONS_BASE = IS_NATIVE ? `${WEB_ORIGIN}/.netlify/functions` : '/.netlify/functions';

// Configuration
const CONFIG = {
    API_BASE: `${FUNCTIONS_BASE}/septa-proxy`,
    REFRESH_INTERVAL: 60000,
    // The line's average, measured from the tracker's own records, 45 days to 2026-12-22 (was a 1.5 guess, which
    // ran 9 min late). Arrival times use TROLLEY_PACE and BUS_PACE, by stretch and time of day; this is what is left when nothing better is known.
    MINUTES_PER_STOP: 1.07,
    TURNAROUND_MINUTES: 10,
    ESTIMATED_HEADWAY: 15
};

// Offline support. Added 2026-08-16. The last good trolley list and analytics are kept in
// localStorage so the app opens with content underground. ?offline=1 simulates no network.
const SIMULATE_OFFLINE = new URLSearchParams(window.location.search).get('offline') === '1';
let networkTrouble = false;

// fetch() only throws for network-level failures (no connection, DNS, blocked). Track those.
async function appFetch(url, options) {
    if (SIMULATE_OFFLINE) {
        networkTrouble = true;
        throw new TypeError('Simulated offline');
    }
    try {
        return await fetch(url, options);
    } catch (error) {
        networkTrouble = true;
        throw error;
    }
}

const CACHE_KEYS = { trolleys: 'pcc_cache_trolleys', stats: 'pcc_cache_stats' };

function cacheSave(key, data) {
    try {
        localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data }));
    } catch (e) {
        // Storage full or blocked; the app still works, just without a saved copy.
    }
}

function cacheLoad(key) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && parsed.savedAt ? parsed : null;
    } catch (e) {
        return null;
    }
}

function isOffline() {
    return SIMULATE_OFFLINE || networkTrouble || navigator.onLine === false;
}

// "9:52 PM" if saved today, otherwise "Aug 15, 9:52 PM".
function formatSavedAt(timestamp) {
    const d = new Date(timestamp);
    const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const sameDay = d.toDateString() === new Date().toDateString();
    return sameDay ? time : `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${time}`;
}

// Test mode - add ?test=1 to URL to show all G line vehicles (not just PCC trolleys)
// This helps test routing when no PCC cars are running
const TEST_MODE = new URLSearchParams(window.location.search).get('test') === '1';

// State: whether to show buses in the trolley list (only when PCC trolleys are running)
let showBusesWithTrolleys = false;

// Toggle bus visibility when checkbox is clicked
function toggleBusVisibility() {
    const checkbox = document.getElementById('show-buses-checkbox');
    showBusesWithTrolleys = checkbox?.checked || false;
    // Re-render the trolley list and route options with current data
    updateTrolleyDetails();
    updateConnections();
}

// ============================================
// G LINE STOPS (West to East) - Complete list from SEPTA API
// Sorted by longitude, organized for timeline display
// ============================================

// Complete G line stops sorted west to east with stop IDs from SEPTA API
const G_LINE_STOPS_FULL = [
    { stopId: '21481', name: 'Haverford Av & 63rd St', shortName: '63rd', lng: -75.244641, isTerminal: true },
    { stopId: '21044', name: 'Girard Av & 63rd St', shortName: '63rd', lng: -75.244598, isTerminal: true },
    { stopId: '31443', name: 'Girard Av & 62nd St', shortName: '62nd', lng: -75.243216 },
    { stopId: '21042', name: 'Haverford Av & 62nd St', shortName: '62nd', lng: -75.242704 },
    { stopId: '21047', name: 'Girard Av & 61st St', shortName: '61st', lng: -75.241221 },
    { stopId: '21041', name: 'Haverford Av & 61st St', shortName: '61st', lng: -75.240781 },
    { stopId: '21048', name: 'Girard Av & 60th St', shortName: '60th', lng: -75.239366 },
    { stopId: '21040', name: 'Girard Av & 60th St', shortName: '60th', lng: -75.238988 },
    { stopId: '349', name: 'Girard Av & 59th St', shortName: '59th', lng: -75.237523 },
    { stopId: '345', name: 'Girard Av & 59th St', shortName: '59th', lng: -75.237334 },
    { stopId: '21050', name: 'Girard Av & 57th St', shortName: '57th', lng: -75.234285 },
    { stopId: '21038', name: 'Girard Av & 57th St', shortName: '57th', lng: -75.234096 },
    { stopId: '21051', name: 'Girard Av & 56th St', shortName: '56th', lng: -75.232667 },
    { stopId: '21037', name: 'Girard Av & 56th St', shortName: '56th', lng: -75.232477 },
    { stopId: '21053', name: 'Girard Av & 54th St', shortName: '54th', lng: -75.228803 },
    { stopId: '21035', name: 'Girard Av & 54th St', shortName: '54th', lng: -75.228614 },
    { stopId: '21055', name: 'Girard Av & 52nd St', shortName: '52nd', lng: -75.225908 },
    { stopId: '21033', name: 'Girard Av & 52nd St', shortName: '52nd', lng: -75.22579 },
    { stopId: '21056', name: 'Girard Av & 51st St', shortName: '51st', lng: -75.223745 },
    { stopId: '21032', name: 'Girard Av & 51st St', shortName: '51st', lng: -75.223438 },
    { stopId: '21030', name: 'Girard Av & 49th St', shortName: '49th', lng: -75.219064 },
    { stopId: '21058', name: 'Lancaster-Girard', shortName: 'Lncstr', lng: -75.218521, isTransfer: true, transferLines: ['T1'] },
    { stopId: '30605', name: 'Girard Av & Merion Av', shortName: 'Merion', lng: -75.216431 },
    { stopId: '30550', name: 'Girard Av & Merion Av', shortName: 'Merion', lng: -75.216277 },
    { stopId: '21060', name: 'Girard Av & Belmont Av', shortName: 'Belmnt', lng: -75.211964 },
    { stopId: '21028', name: 'Girard Av & Belmont Av', shortName: 'Belmnt', lng: -75.212094 },
    { stopId: '21027', name: 'Girard Av & 42nd St', shortName: '42nd', lng: -75.208797 },
    { stopId: '21061', name: 'Girard Av & 42nd St', shortName: '42nd', lng: -75.208975 },
    { stopId: '21062', name: 'Girard Av & 41st St', shortName: '41st', lng: -75.206528 },
    { stopId: '21026', name: 'Girard Av & 41st St', shortName: '41st', lng: -75.206268 },
    { stopId: '344', name: '40th St/Parkside', shortName: '40th', lng: -75.204543 },
    { stopId: '350', name: '40th St/Parkside', shortName: '40th', lng: -75.204531 },
    { stopId: '21063', name: 'Girard Av & 39th St', shortName: '39th', lng: -75.201802 },
    { stopId: '21025', name: 'Girard Av & 39th St', shortName: '39th', lng: -75.201683 },
    { stopId: '30291', name: '34th St/Zoo', shortName: '34th', lng: -75.196472 },
    { stopId: '30292', name: '34th St/Zoo', shortName: '34th', lng: -75.196733 },
    { stopId: '21022', name: 'Girard Av & 33rd St', shortName: '33rd', lng: -75.188002 },
    { stopId: '21067', name: 'Girard Av & 31st St', shortName: '31st', lng: -75.18675 },
    { stopId: '21021', name: 'Girard Av & 31st St', shortName: '31st', lng: -75.186549 },
    { stopId: '21019', name: 'Girard Av & 29th St', shortName: '29th', lng: -75.183361 },
    { stopId: '21068', name: 'Girard Av & 29th St', shortName: '29th', lng: -75.183622 },
    { stopId: '21069', name: 'Girard Av & 28th St', shortName: '28th', lng: -75.181969 },
    { stopId: '21018', name: 'Girard Av & 28th St', shortName: '28th', lng: -75.181756 },
    { stopId: '21070', name: 'Girard Av & 27th St', shortName: '27th', lng: -75.180504 },
    { stopId: '21017', name: 'Girard Av & 27th St', shortName: '27th', lng: -75.18028 },
    { stopId: '21072', name: '26th St & Poplar St', shortName: '26th', lng: -75.179198 },
    { stopId: '21071', name: 'Girard Av & 26th St', shortName: '26th', lng: -75.178946 },
    { stopId: '21016', name: 'Girard Av & 26th St', shortName: '26th', lng: -75.178733 },
    { stopId: '21073', name: 'Poplar St & Stillman St', shortName: '25th', lng: -75.178171 },
    { stopId: '21014', name: 'Poplar St & 25th St', shortName: '25th', lng: -75.177403 },
    { stopId: '30791', name: 'Girard Av & 24th St', shortName: '24th', lng: -75.175844 },
    { stopId: '21075', name: 'College Av & 24th St', shortName: '24th', lng: -75.175384 },
    { stopId: '21078', name: 'Girard Av & Corinthian Av', shortName: 'Crnthn', lng: -75.170421 },
    { stopId: '21010', name: 'Girard Av & Corinthian Av', shortName: 'Crnthn', lng: -75.17022 },
    { stopId: '21079', name: 'Girard Av & 20th St', shortName: '20th', lng: -75.169087 },
    { stopId: '21009', name: 'Girard Av & 20th St', shortName: '20th', lng: -75.168874 },
    { stopId: '21080', name: 'Girard Av & 19th St', shortName: '19th', lng: -75.16754 },
    { stopId: '30290', name: 'Girard Av & 19th St', shortName: '19th', lng: -75.167339 },
    { stopId: '21081', name: 'Girard Av & Ridge Av', shortName: 'Ridge', lng: -75.166572 },
    { stopId: '21008', name: 'Girard Av & Ridge Av', shortName: 'Ridge', lng: -75.166217 },
    { stopId: '21082', name: 'Girard Av & 17th St', shortName: '17th', lng: -75.164352 },
    { stopId: '21006', name: 'Girard Av & 17th St', shortName: '17th', lng: -75.164151 },
    { stopId: '21083', name: 'Girard Av & 16th St', shortName: '16th', lng: -75.162806 },
    { stopId: '21005', name: 'Girard Av & 16th St', shortName: '16th', lng: -75.162605 },
    { stopId: '352', name: 'Broad-Girard', shortName: 'Broad', lng: -75.159594, isTransfer: true, transferLines: ['B'] },
    { stopId: '343', name: 'Broad-Girard', shortName: 'Broad', lng: -75.159275, isTransfer: true, transferLines: ['B'] },
    { stopId: '21002', name: 'Girard Av & 12th St', shortName: '12th', lng: -75.155603 },
    { stopId: '21086', name: 'Girard Av & 12th St', shortName: '12th', lng: -75.155816 },
    { stopId: '21087', name: 'Girard Av & 11th St', shortName: '11th', lng: -75.154222 },
    { stopId: '21001', name: 'Girard Av & 11th St', shortName: '11th', lng: -75.154021 },
    { stopId: '21090', name: 'Girard Av & 8th St', shortName: '8th', lng: -75.150042 },
    { stopId: '20999', name: 'Girard Av & 8th St', shortName: '8th', lng: -75.149853 },
    { stopId: '21091', name: 'Girard Av & 7th St', shortName: '7th', lng: -75.148211 },
    { stopId: '20998', name: 'Girard Av & 7th St', shortName: '7th', lng: -75.148022 },
    { stopId: '20996', name: 'Girard Av & 5th St', shortName: '5th', lng: -75.144905 },
    { stopId: '21093', name: 'Girard Av & 5th St', shortName: '5th', lng: -75.145094 },
    { stopId: '20995', name: 'Girard Av & 4th St', shortName: '4th', lng: -75.142968 },
    { stopId: '21095', name: 'Girard Av & 3rd St', shortName: '3rd', lng: -75.141599 },
    { stopId: '20994', name: 'Girard Av & 3rd St', shortName: '3rd', lng: -75.141386 },
    { stopId: '21096', name: 'Girard Av & 2nd St', shortName: '2nd', lng: -75.139805 },
    { stopId: '20993', name: 'Girard Av & 2nd St', shortName: '2nd', lng: -75.13945 },
    { stopId: '20978', name: 'Front-Girard', shortName: 'Front', lng: -75.136358, isTransfer: true, transferLines: ['L'] },
    { stopId: '342', name: 'Front-Girard', shortName: 'Front', lng: -75.136075, isTransfer: true, transferLines: ['L'] },
    { stopId: '21098', name: 'Girard Av & Frankford Av', shortName: 'Frnk Av', lng: -75.134244 },
    { stopId: '20991', name: 'Girard Av & Frankford Av', shortName: 'Frnk Av', lng: -75.134397 },
    { stopId: '31540', name: 'Frankford Av & Girard Av', shortName: 'Frnk Av', lng: -75.134493 },
    { stopId: '481', name: 'Frankford Av & Girard Av', shortName: 'Frnk Av', lng: -75.134351 },
    { stopId: '31347', name: 'Frankford-Delaware', shortName: 'Frnkfd', lng: -75.134154 },
    { stopId: '24038', name: 'Frankford Av & Richmond St', shortName: 'Frnkfd', lng: -75.134492 },
    { stopId: '23992', name: 'Frankford Av & Richmond St', shortName: 'Frnkfd', lng: -75.134338 },
    { stopId: '21100', name: 'Girard Av & Columbia Av', shortName: 'Clmbia', lng: -75.130542 },
    { stopId: '20989', name: 'Girard Av & Columbia Av', shortName: 'Clmbia', lng: -75.130423 },
    { stopId: '20988', name: 'Girard Av & Palmer St', shortName: 'Palmer', lng: -75.1284 },
    { stopId: '21101', name: 'Girard Av & Palmer St', shortName: 'Palmer', lng: -75.128519 },
    { stopId: '21103', name: 'Girard Av & Berks St', shortName: 'Berks', lng: -75.125999 },
    { stopId: '20986', name: 'Girard Av & Berks St', shortName: 'Berks', lng: -75.125833 },
    { stopId: '21105', name: 'Girard Av & Richmond St', shortName: 'Rchmnd', lng: -75.119769 },
    { stopId: '25779', name: 'Richmond St & Girard Av', shortName: 'Rchmnd', lng: -75.119591 },
    { stopId: '650', name: 'Richmond St & Cumberland St', shortName: 'Cumb', lng: -75.118038 },
    { stopId: '649', name: 'Richmond St & Cumberland St', shortName: 'Cumb', lng: -75.118181 },
    { stopId: '21107', name: 'Richmond St & Huntingdon St', shortName: 'Hunt', lng: -75.11573 },
    { stopId: '20984', name: 'Richmond St & Huntingdon St', shortName: 'Hunt', lng: -75.115552 },
    { stopId: '21108', name: 'Richmond St & Lehigh Av', shortName: 'Lehigh', lng: -75.113302 },
    { stopId: '20983', name: 'Richmond St & Lehigh Av', shortName: 'Lehigh', lng: -75.113101 },
    { stopId: '21109', name: 'Richmond St & Somerset St', shortName: 'Smrst', lng: -75.110887 },
    { stopId: '12218', name: 'Richmond St & Somerset St', shortName: 'Smrst', lng: -75.110697 },
    { stopId: '21110', name: 'Richmond St & Cambria St', shortName: 'Cmbria', lng: -75.109052 },
    { stopId: '20982', name: 'Richmond St & Cambria St', shortName: 'Cmbria', lng: -75.108862 },
    { stopId: '21111', name: 'Richmond St & Ann St', shortName: 'Ann', lng: -75.107536 },
    { stopId: '20981', name: 'Richmond St & Ann St', shortName: 'Ann', lng: -75.107311 },
    { stopId: '21113', name: 'Richmond St & Clearfield St', shortName: 'Clrfld', lng: -75.104019 },
    { stopId: '20979', name: 'Richmond St & Clearfield St', shortName: 'Clrfld', lng: -75.103782 },
    { stopId: '21114', name: 'Richmond St & Allegheny Av', shortName: 'Alghny', lng: -75.101544 },
    { stopId: '12196', name: 'Richmond St & Allegheny Av', shortName: 'Alghny', lng: -75.101437 },
    { stopId: '341', name: 'Richmond-Westmoreland', shortName: 'Wmrlnd', lng: -75.099553, isTerminal: true }
];

// Create a lookup map by stop ID for quick access
const G_STOPS_BY_ID = {};
G_LINE_STOPS_FULL.forEach((stop, index) => {
    G_STOPS_BY_ID[stop.stopId] = { ...stop, index };
});

// Simplified list for timeline display (unique stops, deduplicated)
const G_LINE_STOPS_SIMPLE = [
    { name: '63rd-Girard', shortName: '63rd', isTerminal: true },
    { name: '62nd St', shortName: '62nd' },
    { name: '61st St', shortName: '61st' },
    { name: '60th St', shortName: '60th' },
    { name: '59th St', shortName: '59th' },
    { name: '57th St', shortName: '57th' },
    { name: '56th St', shortName: '56th' },
    { name: '54th St', shortName: '54th' },
    { name: '52nd St', shortName: '52nd' },
    { name: '51st St', shortName: '51st' },
    { name: '49th St', shortName: '49th' },
    { name: 'Lancaster-Girard', shortName: 'Lncstr', isTransfer: true, transferLines: ['T1'] },
    { name: 'Merion Av', shortName: 'Merion' },
    { name: 'Belmont Av', shortName: 'Belmnt' },
    { name: '42nd St', shortName: '42nd' },
    { name: '41st St', shortName: '41st' },
    { name: '40th St/Parkside', shortName: '40th' },
    { name: '39th St', shortName: '39th' },
    { name: '34th St/Zoo', shortName: '34th' },
    { name: '33rd St', shortName: '33rd' },
    { name: '31st St', shortName: '31st' },
    { name: '29th St', shortName: '29th' },
    { name: '28th St', shortName: '28th' },
    { name: '27th St', shortName: '27th' },
    { name: '26th St', shortName: '26th' },
    { name: '25th St', shortName: '25th' },
    { name: '24th St', shortName: '24th' },
    { name: 'Corinthian Av', shortName: 'Crnthn' },
    { name: '20th St', shortName: '20th' },
    { name: '19th St', shortName: '19th' },
    { name: 'Ridge Av', shortName: 'Ridge' },
    { name: '17th St', shortName: '17th' },
    { name: '16th St', shortName: '16th' },
    { name: 'Broad-Girard', shortName: 'Broad', isTransfer: true, transferLines: ['B1', 'B3'] },
    { name: '12th St', shortName: '12th' },
    { name: '11th St', shortName: '11th' },
    { name: '8th St', shortName: '8th' },
    { name: '7th St', shortName: '7th' },
    { name: '5th St', shortName: '5th' },
    { name: '4th St', shortName: '4th' },
    { name: '3rd St', shortName: '3rd' },
    { name: '2nd St', shortName: '2nd' },
    { name: 'Front-Girard', shortName: 'Front', isTransfer: true, transferLines: ['L'] },
    { name: 'Frankford Av', shortName: 'Frnk Av' },
    { name: 'Frankford-Delaware', shortName: 'Frnkfd' },
    { name: 'Columbia Av', shortName: 'Clmbia' },
    { name: 'Palmer St', shortName: 'Palmer' },
    { name: 'Berks St', shortName: 'Berks' },
    { name: 'Richmond & Girard', shortName: 'Rchmnd' },
    { name: 'Cumberland St', shortName: 'Cumb' },
    { name: 'Huntingdon St', shortName: 'Hunt' },
    { name: 'Lehigh Av', shortName: 'Lehigh' },
    { name: 'Somerset St', shortName: 'Smrst' },
    { name: 'Cambria St', shortName: 'Cmbria' },
    { name: 'Ann St', shortName: 'Ann' },
    { name: 'Clearfield St', shortName: 'Clrfld' },
    { name: 'Allegheny Av', shortName: 'Alghny' },
    { name: 'Richmond-Westmoreland', shortName: 'Wmrlnd', isTerminal: true }
];

// ---------- Where a car is, and the stops still ahead of it (2026-12-23) ----------
// SHARED: scripts/sync-g-stops.py copies this block to netlify/lib/position.js, so the page, the widget and
// the alerts always agree. Run it after any change here.
// Position comes from the car's own GPS. SEPTA's "next stop" can trail the car by several stops,
// so it is used only when the GPS point is missing or off the line.
// Longitude alone places a car: it rises at every stop from 63rd St to Westmoreland.
const STOP_LNG = G_LINE_STOPS_SIMPLE.map(({ shortName }) => {
    const same = G_LINE_STOPS_FULL.filter(stop => stop.shortName === shortName);
    return same.reduce((sum, stop) => sum + stop.lng, 0) / same.length;
});
const AT_STOP_DEGREES = 0.0005; // about 45 yards

// The trolley yard near 59th St, a block south of the line. Cars parked there still send a position and a
// destination: 3% of all readings in the tracker's history. They are not out on the line.
const inYard = (lat, lng) => Math.hypot((lat - 39.96733) * 111000, (lng + 75.23709) * 85100) < 200;

// The two directions do not make the same stops, and only some trips swing down to Frankford-Delaware
// and back (checked against SEPTA's trip lists on 2026-12-23).
const BRANCH_STOP = G_LINE_STOPS_SIMPLE.findIndex(stop => stop.shortName === 'Frnkfd');
const NOT_SERVED = { Westbound: ['Lncstr'], Eastbound: ['49th', '33rd', '4th'] };
const USUAL_ROUTE = Object.fromEntries(['Westbound', 'Eastbound'].map(direction => {
    const stops = G_LINE_STOPS_SIMPLE.map((_, i) => i)
        .filter(i => i !== BRANCH_STOP && !NOT_SERVED[direction].includes(G_LINE_STOPS_SIMPLE[i].shortName));
    return [direction, direction === 'Westbound' ? stops.reverse() : stops];
}));

// Each trip's own stops and timetable, in order, from SEPTA: trip number -> tripFrom(...).
const tripRoutes = new Map();
// Trips this page has seen down at the Frankford-Delaware loop, so their way back is not counted as the way in.
const seenAtLoop = new Set();

// stops: [[stop number, "HH:MM:SS"], ...]. route is the line's stops in the order the trip makes them. Two
// corners in a row under one name count once: reach is the first, leave is the last, in minutes of the day.
function tripFrom(stops) {
    const trip = { at: Date.now(), route: [], reach: [], leave: [], stepOf: {} };
    for (const [id, time] of stops) {
        const stop = getStopIndexFromId(id);
        if (stop < 0) continue;
        const [hours, minutes, seconds] = String(time).split(':').map(Number);
        const clock = hours * 60 + minutes + (seconds || 0) / 60;
        if (stop !== trip.route[trip.route.length - 1]) {
            trip.route.push(stop);
            trip.reach.push(clock);
        }
        trip.stepOf[String(id)] = trip.route.length - 1;
        trip.leave[trip.route.length - 1] = clock;
    }
    return trip;
}

// SEPTA's timetable sends many trips down Frankford Av to the loop and back. Buses do it. Trolleys do not:
// 0 of 925 trolley passes in 60 days of GPS (2026-12-23). So a trolley's trip is that list without the loop,
// and without the minutes the loop takes. A trip that ends at the loop is left as it is.
function withoutLoop(trip) {
    if (trip.straight) return trip.straight;
    const down = trip.route.indexOf(BRANCH_STOP - 1);
    const back = trip.route.lastIndexOf(BRANCH_STOP - 1);
    if (back <= down) return (trip.straight = trip);
    const cut = back - down;
    const saved = trip.reach[back] - trip.leave[down];
    const skip = (list, less) => [...list.slice(0, down + 1), ...list.slice(back + 1).map(value => value - less)];
    const stepOf = Object.fromEntries(Object.entries(trip.stepOf).map(([id, step]) => [id, step <= down ? step : Math.max(down, step - cut)]));
    return (trip.straight = { ...trip, route: skip(trip.route, 0), reach: skip(trip.reach, saved), leave: skip(trip.leave, saved), stepOf, loopMinutes: saved, loopAfter: down });
}
function tripOf(vehicle) {
    const trip = tripRoutes.get(String(vehicle.tripId));
    return trip && vehicle.isPCC ? withoutLoop(trip) : trip;
}

// The stops of this car's trip, in the order it makes them.
function routeOf(vehicle) {
    const own = tripOf(vehicle)?.route;
    if (own) return own;
    // No trip list: the usual stops, ending where the sign on the car says.
    const end = G_LINE_STOPS_SIMPLE.findIndex(stop => stop.name.toLowerCase() === String(vehicle.destination || '').trim().toLowerCase());
    const usual = USUAL_ROUTE[vehicle.direction];
    if (end === BRANCH_STOP) return [...usual.slice(0, usual.indexOf(BRANCH_STOP - 1) + 1), BRANCH_STOP];
    return usual.includes(end) ? usual.slice(0, usual.indexOf(end) + 1) : usual;
}

// next: the stop it reaches next (the stop itself while it is there). at: standing at that stop.
// near: the closest stop. pos: how far along the line, in stops, 0 at 63rd St.
// along: the same, in steps of its own trip. ahead: every stop still to come, in order.
function placeVehicle(vehicle) {
    vehicle.spot = null;
    vehicle.septaStopId ??= String(vehicle.nextStopId); // SEPTA's own answer, before it is replaced below
    vehicle.inYard = inYard(Number(vehicle.lat), Number(vehicle.lng));
    if (vehicle.direction === 'Unknown' || vehicle.inYard) return;
    const route = routeOf(vehicle);
    const septaStep = tripOf(vehicle)?.stepOf[vehicle.septaStopId] ?? -1;
    const west = vehicle.direction === 'Westbound';
    const x = Number(vehicle.lng);
    const y = Number(vehicle.lat);
    const lastStop = STOP_LNG.length - 1;
    const onLine = y > 39.963 && y < 39.99 && x > STOP_LNG[0] - 0.004 && x < STOP_LNG[lastStop] + 0.004;
    const set = (step, near, at, pos, along = step) => {
        // Waiting: still at the first stop of its trip, often for 15 minutes.
        vehicle.spot = { next: route[step], near, at, pos, along, waiting: at && step === 0 };
        vehicle.step = step;
        vehicle.ahead = route.slice(step);
        vehicle.endsAt = route[route.length - 1];
        // Every screen counts from the same place.
        vehicle.nextStopId = G_LINE_STOPS_FULL.find(stop => stop.shortName === G_LINE_STOPS_SIMPLE[route[step]].shortName).stopId;
    };

    if (!onLine) {
        const septa = getStopIndexFromId(vehicle.septaStopId);
        const step = septaStep >= 0 ? septaStep : route.indexOf(septa);
        if (step >= 0) set(step, septa, false, Math.min(lastStop, Math.max(0, septa + (west ? 0.5 : -0.5))), Math.max(0, step - 0.5));
        return;
    }
    // Trips by way of Frankford-Delaware pass Frankford Av twice: on the way down and on the way back.
    const corner = BRANCH_STOP - 1;
    const down = route.indexOf(corner);
    const back = route.lastIndexOf(corner);
    if (y < 39.9655 && back > down) seenAtLoop.add(String(vehicle.tripId));
    const cameBack = back > down && (septaStep >= back || (y >= 39.9675 && seenAtLoop.has(String(vehicle.tripId))));
    if (y < 39.9675 && route.includes(BRANCH_STOP)) {
        if (cameBack) set(back, corner, false, corner + 0.5, back - 0.5);
        else set(route.indexOf(BRANCH_STOP), BRANCH_STOP, true, BRANCH_STOP);
        return;
    }
    // The last stop it has already reached, then the one after. The branch has Frankford Av's own longitude, so it cannot be passed here.
    let passed = -1;
    route.forEach((stop, step) => {
        if (stop !== BRANCH_STOP && (west ? STOP_LNG[stop] >= x : STOP_LNG[stop] <= x)) passed = step;
    });
    const behind = route[Math.max(0, passed)];
    const step = Math.min(route.length - 1, passed + 1);
    const front = route[step];
    const gap = STOP_LNG[front] - STOP_LNG[behind];
    const part = gap ? Math.min(1, Math.max(0, (x - STOP_LNG[behind]) / gap)) : 0;
    const near = part < 0.5 ? behind : front;
    const pos = behind + (front - behind) * part;
    const at = Math.abs(x - STOP_LNG[near]) < AT_STOP_DEGREES || passed < 0 || passed === route.length - 1;
    if (at) set(near === corner && cameBack ? back : route.indexOf(near), near, true, near);
    else set(step, near, false, pos, step - 1 + part);
}

// Riding time from where a car is to a later step of its trip, by that trip's own timetable: the loop,
// the slow stretches and the time of day are all in it. Null when SEPTA gave no timetable.
function rideMinutes(vehicle, step) {
    const trip = tripOf(vehicle);
    const { along } = vehicle.spot;
    if (!trip || !Number.isFinite(trip.reach[step])) return null;
    const last = Math.floor(along);
    const from = along === last ? trip.leave[last] : trip.leave[last] + (along - last) * (trip.reach[last + 1] - trip.leave[last]);
    return Math.max(0, trip.reach[step] - from);
}

// How many stops until this car reaches a stop: 1 is its next stop, 0 is there now.
// Counted on the car's own trip. Nothing once it has passed, or when its trip never stops there.
function stopsUntil(vehicle, stop) {
    const step = vehicle.ahead.indexOf(stop);
    return step < 0 ? null : step + (vehicle.spot.at ? 0 : 1);
}

// Where to stand for a direction. Four stops serve one direction only: the other side boards at the closest stop.
const servesStop = (stop, direction) => stop === BRANCH_STOP || USUAL_ROUTE[direction].includes(stop);
function boardingStop(stop, direction) {
    if (stop < 0 || servesStop(stop, direction)) return stop;
    return USUAL_ROUTE[direction].reduce((best, other) => Math.abs(STOP_LNG[other] - STOP_LNG[stop]) < Math.abs(STOP_LNG[best] - STOP_LNG[stop]) ? other : best);
}

// ---------- End of the shared block ----------

// Each trip's own stops, in order, from SEPTA. Kept ten minutes, since SEPTA can skip a stop mid-trip.
async function loadTripRoutes(vehicles) {
    const old = Date.now() - 10 * 60000;
    const ids = [...new Set(vehicles.map(v => String(v.tripId)))].filter(id => /^\d{2,}$/.test(id) && !(tripRoutes.get(id)?.at > old));
    if (!ids.length) return;
    try {
        const response = await appFetch(`${CONFIG.API_BASE}?type=trips&ids=${ids.join(',')}`);
        const { trips = {} } = response.ok ? await response.json() : {};
        for (const [id, stops] of Object.entries(trips)) {
            const trip = tripFrom(stops);
            if (trip.route.length > 10) tripRoutes.set(id, trip);
        }
    } catch (error) {
        console.error('Trip stops not loaded:', error); // the usual stop order stands in
    }
}

// G Line Transfer Points - where other metro lines intersect
const G_TRANSFER_POINTS = {
    'Lancaster-Girard': {
        stopIndex: 11, // Index in G_LINE_STOPS_SIMPLE
        connectsTo: ['T1'], // Route 10 trolley
        walkTime: 2
    },
    'Broad-Girard': {
        stopIndex: 33,
        connectsTo: ['B'], // Broad Street Line
        walkTime: 3
    },
    'Front-Girard': {
        stopIndex: 42,
        connectsTo: ['L'], // Market-Frankford Line
        walkTime: 5
    }
};

// Helper: Find stop index in G_LINE_STOPS_SIMPLE from stop ID
function getStopIndexFromId(stopId) {
    // Convert to string since G_STOPS_BY_ID keys are strings but API returns numbers
    const stopInfo = G_STOPS_BY_ID[String(stopId)];
    if (!stopInfo) {
        console.log('[STOP-INDEX DEBUG] Stop ID not found in G_STOPS_BY_ID:', stopId);
        return -1;
    }

    const shortName = stopInfo.shortName;
    // Find matching stop in simplified list
    for (let i = 0; i < G_LINE_STOPS_SIMPLE.length; i++) {
        if (G_LINE_STOPS_SIMPLE[i].shortName === shortName) {
            return i;
        }
    }
    console.log('[STOP-INDEX DEBUG] Short name not found in G_LINE_STOPS_SIMPLE:', shortName);
    return -1;
}

// Broad & Girard stop info
const BROAD_GIRARD = {
    'Eastbound': { stop_id: '352', sequence: 33 },
    'Westbound': { stop_id: '343', sequence: 13 }
};

// Known stops along Route G for location context
const ROUTE_G_STOPS = {
    // Eastbound stops (heading toward Richmond/Westmoreland)
    1: '63rd & Girard (Terminal)',
    5: '60th & Girard',
    9: '56th & Girard',
    13: '52nd & Girard',
    17: '48th & Girard',
    21: '44th & Girard',
    25: '40th & Girard',
    29: '36th & Girard',
    33: 'Broad & Girard',
    37: '20th & Girard',
    41: '15th & Girard',
    45: 'Girard & Front',
    49: 'Frankford & Girard',
    53: 'Richmond & Westmoreland (Terminal)',
    // Westbound uses different sequence numbers
    // We'll estimate based on sequence
};

// ============================================
// SMART ROUTING FUNCTIONS
// Calculate routes from any origin to G pickup points
// ============================================

// State
let trolleyData = [];
let refreshTimer = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    // Native app: product name in the header, hide web-only bits, add safe-area padding (via CSS).
    if (IS_NATIVE) {
        document.body.classList.add('native');
        document.title = 'Philly Trolleys';
        const logo = document.querySelector('header .logo');
        const h1 = document.querySelector('header h1');
        const sub = document.querySelector('header .subtitle');
        if (logo) { logo.src = 'Graphics/philly-trolleys-logo.png'; logo.alt = 'Philly Trolleys'; }
        if (h1) h1.textContent = 'Philly Trolleys';
        if (sub) sub.textContent = 'Vintage PCC Trolleys on the SEPTA G Line';
        const appTitle = document.getElementById('app-title');
        if (appTitle) appTitle.textContent = 'Philly Trolleys';
        document.getElementById('band-title').textContent = 'Philly Trolleys';
        initIntroToggle();
        initAlerts();
    }

    // Show test mode indicator if enabled
    if (TEST_MODE) {
        const banner = document.createElement('div');
        banner.id = 'test-mode-banner';
        banner.innerHTML = 'TEST MODE: Showing all G line vehicles (not just PCC Trolleys)';
        banner.style.cssText = 'background: #ff6b6b; color: white; padding: 8px 16px; text-align: center; font-weight: bold; font-size: 14px; position: sticky; top: 0; z-index: 1000;';
        document.body.insertBefore(banner, document.body.firstChild);
        console.log('TEST MODE ENABLED - showing all G line vehicles');
    }

    refreshData();
    startAutoRefresh();
});

function startAutoRefresh() {
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(refreshData, CONFIG.REFRESH_INTERVAL);
}

async function refreshData() {
    const btn = document.getElementById('refresh-btn');
    btn.disabled = true;
    btn.textContent = '↻ Loading...';
    networkTrouble = false;

    try {
        const trolleys = await fetchTrolleyData();

        if (isOffline()) {
            showOfflineState();
            return;
        }

        // Each trip's own stops. A slow answer never holds up the page: the usual order stands in.
        await Promise.race([loadTripRoutes(trolleys), new Promise(done => setTimeout(done, 2500))]);
        trolleys.forEach(placeVehicle);

        trolleyData = trolleys;
        cacheSave(CACHE_KEYS.trolleys, trolleyData);
        feedState = { kind: 'live', savedAt: null };

        updateUI();
        updateLastRefresh();
    } catch (error) {
        console.error('Error refreshing data:', error);
        if (isOffline()) showOfflineState();
        else showFeedDownState();
    } finally {
        btn.disabled = false;
        btn.textContent = '↻ Refresh';
    }
}

// No network: show the last trolley list we saved, labeled with its time. Route options need
// live train times, so they stay hidden until the connection is back. (2026-08-16)
function showOfflineState() {

    const cached = cacheLoad(CACHE_KEYS.trolleys);
    if (cached && Array.isArray(cached.data)) {
        trolleyData = cached.data;
        feedState = { kind: 'saved', savedAt: cached.savedAt };
        updateTrolleyDetails();
        updateConnections();
        updateLastRefresh({ offline: true, savedAt: cached.savedAt });
        return;
    }

    showNoPositions();
    updateLastRefresh({ offline: true, savedAt: null });
}

function showNoPositions() {
    trolleyData = [];
    feedState = { kind: 'none', savedAt: null };
    updateTrolleyDetails();
    updateConnections();
}

// The phone is online but SEPTA's live feed is not answering. Keep the last positions on screen
// while they are still fresh enough to mean something, and never claim that no trolleys are running.
const FEED_DOWN_MAX_AGE_MS = 15 * 60000;
function showFeedDownState() {

    const cached = cacheLoad(CACHE_KEYS.trolleys);
    if (cached && Array.isArray(cached.data) && cached.data.length > 0 && Date.now() - cached.savedAt < FEED_DOWN_MAX_AGE_MS) {
        trolleyData = cached.data;
        feedState = { kind: 'saved', savedAt: cached.savedAt };
        updateTrolleyDetails();
        updateConnections();
        showError(`SEPTA's live feed is down • showing ${formatSavedAt(cached.savedAt)} data`);
        return;
    }

    showNoPositions();
    showError("SEPTA's live feed is down");
}

async function fetchTrolleyData() {
    try {
        const response = await appFetch(`${CONFIG.API_BASE}?type=trolleys`);
        if (!response.ok) throw new Error('API error');

        const data = await response.json();
        // Buses run on some route at every hour, so an empty list means the feed itself is broken.
        if (!Array.isArray(data.routes) || data.routes.length === 0) throw new Error('SEPTA feed returned no routes');
        const trolleys = [];

        // Debug: Log all route IDs received from API
        const allRouteIds = (data.routes || []).flatMap(r => Object.keys(r));
        console.log('[API DEBUG] All route IDs in response:', allRouteIds.filter(id => id.match(/^[TDM][0-9]|^G1|^10$|^11$|^13$|^34$|^36$|^101$|^102$/)));

        for (const route of (data.routes || [])) {
            for (const [routeId, vehicles] of Object.entries(route)) {
                // Process G1 (Girard Ave trolley)
                if (routeId === 'G1') {
                    for (const vehicle of vehicles) {
                        const label = String(vehicle.label || '');

                        // Skip invalid entries (label = 'None', '0', empty, or no stop sequence)
                        if (!label || label === 'None' || label === '0' || label === '' ||
                            vehicle.next_stop_sequence == null) {
                            continue;
                        }
                        // Skip SEPTA's schedule-based placeholders ("block_9013_schedBasedVehicle"): a scheduled
                        // trip with no real vehicle on it. Seen live on G1 on 2026-08-17; it showed up in Route
                        // Options as a "bus" with that string as its number. The other lines already filter these.
                        if (label.includes('schedBased')) {
                            continue;
                        }

                        // Always fetch all vehicles; display logic will filter based on isPCC and user preferences
                        const isPCC = label.startsWith('23') && label.length === 4;
                        const destination = (vehicle.destination || '').toUpperCase();

                        let direction = 'Unknown';
                        if (['RICHMOND', 'FISHTOWN', 'FRANKFORD', 'DELAWARE', 'WESTMORELAND'].some(d => destination.includes(d))) {
                            direction = 'Eastbound';
                        } else if (['63RD', 'PARKSIDE', '63'].some(d => destination.includes(d))) {
                            direction = 'Westbound';
                        }

                        const currentSeq = vehicle.next_stop_sequence;
                        let stopsAway = null;
                        let etaMinutes = null;

                        if (direction in BROAD_GIRARD && currentSeq != null) {
                            const broadSeq = BROAD_GIRARD[direction].sequence;
                            stopsAway = broadSeq - currentSeq;

                            if (stopsAway > 0) {
                                etaMinutes = Math.round(stopsAway * CONFIG.MINUTES_PER_STOP);
                            } else if (stopsAway === 0) {
                                etaMinutes = 0;
                            } else {
                                // Already passed - calculate how long ago
                                stopsAway = null;
                                etaMinutes = null;
                            }
                        }

                        // Get approximate location
                        const location = getApproximateLocation(currentSeq, direction);

                        trolleys.push({
                            vehicle: label,
                            destination: vehicle.destination || '',
                            direction,
                            lat: vehicle.lat,
                            lng: vehicle.lng,
                            currentSequence: currentSeq,
                            stopsAway,
                            etaMinutes,
                            location,
                            seenAt: Number(vehicle.timestamp) * 1000 || null,
                            nextStopId: vehicle.next_stop_id, // replaced by the GPS answer in placeVehicle
                            isPCC: isPCC,  // true for PCC trolleys (23xx), false for buses
                            late: vehicle.late || 0,  // Real-time offset from schedule (negative = early)
                            tripId: vehicle.trip  // Trip ID to match with schedules
                        });
                    }
                }
            }
        }

        return trolleys;
    } catch (error) {
        console.error('Trolley fetch error:', error);
        throw error; // refreshData decides what to show; an empty list would read as "none running"
    }
}

function getApproximateLocation(sequence, direction) {
    if (sequence == null) return 'Location unknown';

    // For eastbound, we can use the sequence directly
    if (direction === 'Eastbound') {
        // Find the closest known stop
        const knownStops = Object.keys(ROUTE_G_STOPS).map(Number).sort((a, b) => a - b);

        for (let i = 0; i < knownStops.length; i++) {
            if (sequence <= knownStops[i]) {
                return `Near ${ROUTE_G_STOPS[knownStops[i]]}`;
            }
        }
        return 'Near Richmond & Westmoreland';
    } else if (direction === 'Westbound') {
        // Westbound sequence is roughly inverted
        // Broad & Girard is seq 13 westbound
        if (sequence < 8) return 'Near Richmond/Westmoreland area';
        if (sequence < 13) return 'Between Front St & Broad St';
        if (sequence === 13) return 'At Broad & Girard';
        if (sequence < 20) return 'Between Broad & 40th St';
        if (sequence < 25) return 'Between 40th & 52nd St';
        return 'Near 63rd St Terminal';
    }

    return `Stop sequence ${sequence}`;
}

// Parse schedule time format "01/04/26 03:45 pm" into Date object
function parseScheduleTime(timeStr) {
    if (!timeStr) return null;

    try {
        // Format: "MM/DD/YY HH:MM am/pm"
        const match = timeStr.match(/(\d{2})\/(\d{2})\/(\d{2})\s+(\d{1,2}):(\d{2})\s*(am|pm)/i);
        if (!match) return null;

        const [, month, day, year, hours, minutes, ampm] = match;
        let hour = parseInt(hours, 10);

        // Convert to 24-hour format
        if (ampm.toLowerCase() === 'pm' && hour !== 12) {
            hour += 12;
        } else if (ampm.toLowerCase() === 'am' && hour === 12) {
            hour = 0;
        }

        // Assume 2000s for two-digit year
        const fullYear = 2000 + parseInt(year, 10);

        return new Date(fullYear, parseInt(month, 10) - 1, parseInt(day, 10), hour, parseInt(minutes, 10));
    } catch (e) {
        console.error('Error parsing schedule time:', timeStr, e);
        return null;
    }
}

// ============================================
// G LINE SCHEDULE DATA - Real-time arrival predictions
// ============================================

// Cache for G line scheduled times at pickup stops
const gLineScheduleCache = new Map();

// Stop IDs for G line pickup points (eastbound and westbound platforms)
const G_LINE_PICKUP_STOPS = {
    'Broad-Girard': { eastbound: '352', westbound: '343' },
    'Front-Girard': { eastbound: '20978', westbound: '342' },
    'Lancaster-Girard': { eastbound: '21058', westbound: '21030' }
};

// Fetch scheduled arrival times at a G line pickup point
async function fetchGLineSchedule(pickupName) {
    console.log(`[SCHEDULE] Fetching schedule for pickup: ${pickupName}`);
    const stopInfo = G_LINE_PICKUP_STOPS[pickupName];
    if (!stopInfo) {
        console.log(`[SCHEDULE] No stop info found for ${pickupName}`);
        return null;
    }
    console.log(`[SCHEDULE] Stop IDs - East: ${stopInfo.eastbound}, West: ${stopInfo.westbound}`);

    const cacheKey = pickupName;
    const cached = gLineScheduleCache.get(cacheKey);

    // Cache valid for 2 minutes
    if (cached && (Date.now() - cached.timestamp) < 120000) {
        console.log(`[SCHEDULE] Using cached data for ${pickupName}`);
        return cached.data;
    }

    try {
        // Fetch schedules for both directions
        const [eastboundRes, westboundRes] = await Promise.all([
            appFetch(`${CONFIG.API_BASE}?type=schedule&stop_id=${stopInfo.eastbound}`),
            appFetch(`${CONFIG.API_BASE}?type=schedule&stop_id=${stopInfo.westbound}`)
        ]);

        const eastboundData = eastboundRes.ok ? await eastboundRes.json() : {};
        const westboundData = westboundRes.ok ? await westboundRes.json() : {};

        console.log(`[SCHEDULE] Raw eastbound data:`, eastboundData);
        console.log(`[SCHEDULE] Raw westbound data:`, westboundData);

        const schedules = {
            eastbound: (eastboundData.G1 || []).map(s => ({
                time: parseScheduleTime(s.DateCalender),
                tripId: String(s.trip_id),
                direction: 'Eastbound',
                destination: s.DirectionDesc
            })).filter(s => s.time),
            westbound: (westboundData.G1 || []).map(s => ({
                time: parseScheduleTime(s.DateCalender),
                tripId: String(s.trip_id),
                direction: 'Westbound',
                destination: s.DirectionDesc
            })).filter(s => s.time)
        };

        console.log(`[SCHEDULE] Parsed schedules for ${pickupName}:`, {
            eastboundCount: schedules.eastbound.length,
            westboundCount: schedules.westbound.length,
            nextEastbound: schedules.eastbound[0]?.time,
            nextWestbound: schedules.westbound[0]?.time
        });

        gLineScheduleCache.set(cacheKey, { data: schedules, timestamp: Date.now() });
        return schedules;
    } catch (error) {
        console.error('[SCHEDULE] Error fetching G line schedule:', error);
        return null;
    }
}

// Minutes until a trolley reaches a pickup point, from its own scheduled trip plus its current
// lateness. Matched on SEPTA's trip number: the first arrival on the stop's list usually belongs
// to a different vehicle. Returns null when the trip is not on the list. SEPTA drops a trip once
// its scheduled time passes, even if the trolley is late and still coming.
function calculateRealTrolleyETA(trolley, pickupSchedules, now) {
    if (!pickupSchedules || !trolley.tripId) return null;

    const directionSchedules = trolley.direction === 'Eastbound'
        ? pickupSchedules.eastbound
        : pickupSchedules.westbound;
    const ownTrip = (directionSchedules || []).find(s => s.tripId === String(trolley.tripId));
    if (!ownTrip) return null;

    const lateMinutes = trolley.late || 0;
    if (Math.abs(lateMinutes) > 200) return null; // SEPTA sends 998 or 999 when it does not know
    const adjustedArrival = new Date(ownTrip.time.getTime() + lateMinutes * 60000);
    return {
        scheduledTime: ownTrip.time,
        adjustedTime: adjustedArrival,
        lateMinutes,
        etaMinutes: Math.max(0, Math.round((adjustedArrival - now) / 60000))
    };
}

// How fast trolleys really run, in minutes per stop, measured from the tracker's own GPS history.
// By direction and time of day, for four stretches: 63rd to Lancaster, to Broad, to Front, to Westmoreland.
// Learned from Jul 15 to Oct 24, 2026, then tested blind on the next 60 days: 15,219 predictions for 2,799 real
// arrivals. Typical miss 1.3 min (1.6 before), and a trolley running early comes 2+ min sooner than promised 7%
// of the time (30% before). Do not retune these by eye: see SESSION_LOG.md, 2026-12-23.
const TROLLEY_PACE = {
    Westbound: { am: [0.95, 1.16, 1.11, 0.98], mid: [0.95, 1.08, 1.12, 0.91], pm: [0.95, 1.19, 1.10, 0.89], other: [0.95, 1.04, 1.08, 0.91] },
    Eastbound: { am: [1.02, 1.06, 1.02, 0.94], mid: [1.04, 1.09, 1.16, 0.95], pm: [1.04, 1.09, 1.11, 0.94], other: [1.04, 1.04, 1.11, 0.94] }
};
// Buses, measured the same way: 63,809 reads to learn from, then a blind test on 46,722 predictions for 10,741
// real arrivals. Typical miss 1.1 min (1.4 at one average pace), and a bus comes 2+ min early 14% (27%).
const BUS_PACE = {
    Westbound: { am: [0.87, 0.97, 1.06, 0.88], mid: [0.90, 1.00, 1.10, 0.83], pm: [0.94, 1.04, 1.11, 0.82], eve: [0.78, 0.77, 0.88, 0.80], wknd: [0.84, 0.90, 0.98, 0.82] },
    Eastbound: { am: [0.93, 0.99, 1.04, 0.88], mid: [0.94, 0.98, 1.17, 0.88], pm: [0.96, 1.08, 1.22, 0.98], eve: [0.79, 0.76, 0.86, 0.86], wknd: [0.86, 0.88, 1.00, 0.84] }
};
// What the trip down Frankford Av and back adds to a bus, by GPS. (The timetable allows about 3.7 and 2.9.)
const LOOP_MINUTES = { Westbound: 2.8, Eastbound: 4.6 };
const PACE_STRETCH_ENDS = [11, 33, 42, 57];

const phillyClock = () => {
    const [day, time] = new Date().toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).split(' ');
    const [hours, minutes] = time.split(':').map(Number);
    return { weekday: !/Sat|Sun/.test(day), minutes: hours * 60 + minutes };
};
function paceBand() {
    const { weekday, minutes } = phillyClock();
    const hour = minutes / 60;
    return !weekday ? 'wknd' : hour >= 6 && hour < 9 ? 'am' : hour >= 9 && hour < 15 ? 'mid' : hour >= 15 && hour < 19 ? 'pm' : 'eve';
}

// The ride from where a car is to a later step of its trip. Trolleys and buses each go at their own
// measured speeds. A bus whose trip makes the Frankford Av loop gets the loop's minutes too.
function rideFromHere(vehicle, step) {
    const route = routeOf(vehicle);
    const table = (vehicle.isPCC ? TROLLEY_PACE : BUS_PACE)[vehicle.direction];
    const paces = table[paceBand()] || table.other; // trolleys share one set for evenings and weekends
    const trip = vehicle.isPCC ? null : tripOf(vehicle);
    const down = trip ? route.indexOf(BRANCH_STOP - 1) : -1;
    const back = trip ? route.lastIndexOf(BRANCH_STOP - 1) : -1;
    const loopStep = back > down ? LOOP_MINUTES[vehicle.direction] / (back - down) : 0;
    let minutes = 0;
    for (let k = Math.floor(vehicle.spot.along); k < step; k++) {
        const part = Math.min(1, k + 1 - vehicle.spot.along); // the first step is already partly done
        if (loopStep && k >= down && k < back) { minutes += loopStep * part; continue; }
        const [low, high] = [route[k], route[k + 1]].sort((a, b) => a - b);
        const stops = high - low - (low < BRANCH_STOP && high > BRANCH_STOP ? 1 : 0); // the loop is not a stop for it
        minutes += stops * paces[PACE_STRETCH_ENDS.findIndex(end => high <= end)] * part;
    }
    return minutes;
}

// Minutes of riding to a stop still ahead on this car's own trip, from where it is by GPS.
// Null when it does not reach the stop.
function minutesToStop(vehicle, stop) {
    const count = vehicle.ahead.indexOf(stop);
    return count < 0 ? null : minutesToStep(vehicle, vehicle.step + count);
}
function minutesToStep(vehicle, step) {
    const ride = rideFromHere(vehicle, step);
    if (!vehicle.spot.waiting) return ride;
    // A car waiting at its first stop leaves no earlier than its schedule. Cars leave late and lose more on the
    // way than the timetable says, so the slower answer is the safer one.
    return Math.max(minutesToStart(vehicle) + (rideMinutes(vehicle, step) ?? ride), ride);
}

function minutesToStart(vehicle) {
    const start = tripOf(vehicle)?.leave[0];
    if (!Number.isFinite(start)) return 0;
    const wait = ((start - phillyClock().minutes) % 1440 + 1440) % 1440; // SEPTA's day runs past midnight
    return wait < 720 ? wait : 0; // already past its start: it can go any moment
}

// Same, for a trolley that must reach the end of the line and come back.
function minutesForLoop(stops) {
    return Math.round(stops * CONFIG.MINUTES_PER_STOP + CONFIG.TURNAROUND_MINUTES);
}

function formatTime(date) {
    return date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    });
}

function updateUI() {
    updateTrolleyDetails();
    updateConnections();
}

// Helper: Get trolleys arriving at a specific pickup point
// Now uses real-time schedule data + late offset for accurate ETAs
async function getTrolleysForPickup(pickupName, trolleys) {
    console.log('=== getTrolleysForPickup ===');
    console.log('Looking for pickup:', pickupName);
    console.log('Trolleys to check:', trolleys);

    // First check if it's a known transfer point
    let pickupIndex = -1;
    const pickupInfo = G_TRANSFER_POINTS[pickupName];

    if (pickupInfo) {
        pickupIndex = pickupInfo.stopIndex;
        console.log('Found in G_TRANSFER_POINTS, index:', pickupIndex);
    } else {
        // Look up in G_LINE_STOPS_SIMPLE by name
        for (let i = 0; i < G_LINE_STOPS_SIMPLE.length; i++) {
            if (G_LINE_STOPS_SIMPLE[i].name === pickupName) {
                pickupIndex = i;
                break;
            }
        }
        console.log('Looked up in G_LINE_STOPS_SIMPLE, index:', pickupIndex);
    }

    if (pickupIndex < 0) {
        console.log('Pickup index not found, returning empty');
        return [];
    }

    // Fetch real schedule data for this pickup point
    const schedules = await fetchGLineSchedule(pickupName);
    const now = new Date();

    const results = [];

    for (const trolley of trolleys) {
        console.log('Checking trolley:', trolley.vehicle, 'direction:', trolley.direction, 'nextStopId:', trolley.nextStopId, 'late:', trolley.late);

        if (trolley.inYard) {
            console.log('  Skipping - parked in the yard near 59th St');
            continue;
        }

        if (trolley.direction === 'Unknown') {
            console.log('  Skipping - unknown direction');
            continue;
        }

        const currentIndex = getStopIndexFromId(trolley.nextStopId);
        console.log('  Current index from stopId:', currentIndex);

        if (currentIndex < 0) {
            console.log('  Skipping - could not find stop index');
            continue;
        }

        // Calculate stops to pickup
        let stopsToPickup;
        if (trolley.direction === 'Eastbound') {
            stopsToPickup = pickupIndex - currentIndex;
        } else {
            stopsToPickup = currentIndex - pickupIndex;
        }
        console.log('  Stops to pickup:', stopsToPickup, '(pickup index:', pickupIndex, ', current index:', currentIndex, ')');

        // A trip that never stops there: it ends first. Westbound cars pick up for Lancaster Av at 49th St.
        const ride = trolley.spot ? minutesToStop(trolley, boardingStop(pickupIndex, trolley.direction)) : null;
        if (trolley.spot && ride === null && stopsToPickup > 1) continue;

        // Only include trolleys approaching the pickup or at the pickup (not past it)
        if (stopsToPickup >= 0) {
            // Try to get real ETA from schedule + late offset
            const realETA = calculateRealTrolleyETA(trolley, schedules, now);

            let etaToPickup;
            let scheduledTime = null;
            let isRealTime = false;

            const base = ride ?? stopsToPickup * CONFIG.MINUTES_PER_STOP;
            const trip = trolley.isPCC ? tripOf(trolley) : null;
            if (realETA && trip?.loopMinutes && trolley.step <= trip.loopAfter && trolley.step + trolley.ahead.indexOf(boardingStop(pickupIndex, trolley.direction)) > trip.loopAfter) {
                realETA.etaMinutes = Math.max(0, realETA.etaMinutes - trip.loopMinutes); // that timetable includes a loop trolleys skip
            }
            if (realETA) {
                // Halfway between SEPTA's schedule plus lateness and the ride from the car's own GPS position:
                // closer than either alone (see SESSION_LOG.md, 2026-12-22 and 2026-12-23). A car still waiting
                // at its first stop has its whole ride ahead, so only the ride counts.
                etaToPickup = Math.round(trolley.spot?.waiting ? base : (realETA.etaMinutes + base) / 2);
                scheduledTime = realETA.scheduledTime;
                isRealTime = true;
                console.log('  ADDING with REAL ETA:', etaToPickup, 'min (scheduled:', formatTime(scheduledTime), ', late:', trolley.late, 'min)');
            } else {
                etaToPickup = Math.round(base);
                console.log('  ADDING with the ride alone:', etaToPickup, 'min for', stopsToPickup, 'stops');
            }

            results.push({
                ...trolley,
                stopsToPickup,
                etaToPickup,
                scheduledTime,
                isRealTime,
                needsLoop: false,
                lateMinutes: trolley.late || 0,
                arrivalDirection: trolley.direction  // Same direction - approaching directly
            });
        } else {
            // Trolley is heading away - calculate loop-around ETA
            const WEST_TERMINUS = 0;  // 63rd-Girard
            const EAST_TERMINUS = G_LINE_STOPS_SIMPLE.length - 1;  // Richmond-Westmoreland

            let loopStops = 0;
            let arrivalDirection;
            if (trolley.direction === 'Westbound') {
                // Heading west, will loop at west terminus and come back east
                const stopsToWestTerminus = currentIndex - WEST_TERMINUS;
                const stopsFromWestToPickup = pickupIndex - WEST_TERMINUS;
                loopStops = stopsToWestTerminus + stopsFromWestToPickup;
                arrivalDirection = 'Eastbound';  // Will arrive going east after loop
            } else {
                // Heading east, will loop at east terminus and come back west
                const stopsToEastTerminus = EAST_TERMINUS - currentIndex;
                const stopsFromEastToPickup = EAST_TERMINUS - pickupIndex;
                loopStops = stopsToEastTerminus + stopsFromEastToPickup;
                arrivalDirection = 'Westbound';  // Will arrive going west after loop
            }

            const loopETA = minutesForLoop(loopStops);
            console.log('  ADDING with LOOP ETA:', loopETA, 'min (', loopStops, 'stops + turnaround), arrival direction:', arrivalDirection);

            results.push({
                ...trolley,
                stopsToPickup: loopStops,  // Total stops including loop
                etaToPickup: loopETA,
                scheduledTime: null,
                isRealTime: false,
                needsLoop: true,
                lateMinutes: trolley.late || 0,
                arrivalDirection: arrivalDirection  // Opposite direction after loop
            });
        }
    }

    console.log('Results:', results);
    // Sort by ETA
    results.sort((a, b) => a.etaToPickup - b.etaToPickup);
    return results;
}

// ---------- First screen (2026-12-22): the count, then the whole line. ----------
// 'live'  = positions from SEPTA just now
// 'saved' = the last positions this phone kept (no connection, or SEPTA's feed is down)
// 'none'  = nothing to show
let feedState = { kind: 'loading', savedAt: null };

// The rider's own stop. Kept on this phone only. Broad St until they pick one, so the answer is never empty.
const CHOSEN_STOP_KEY = 'pcc_chosen_stop';
let chosenStop = (() => {
    const saved = parseInt(localStorage.getItem(CHOSEN_STOP_KEY), 10);
    return G_LINE_STOPS_SIMPLE[saved] ? saved : G_LINE_STOPS_SIMPLE.findIndex(stop => stop.shortName === 'Broad');
})();

const PLAIN_STOP_NAMES = {
    '63rd-Girard': '63rd St', 'Lancaster-Girard': 'Lancaster Av', '40th St/Parkside': '40th St',
    '34th St/Zoo': '34th St / Zoo', 'Broad-Girard': 'Broad St', 'Front-Girard': 'Front St',
    'Richmond & Girard': 'Richmond St', 'Richmond-Westmoreland': 'Westmoreland'
};
function plainStopName(index) {
    const name = G_LINE_STOPS_SIMPLE[index]?.name || '';
    return PLAIN_STOP_NAMES[name] || name;
}

// Cris's own trolley, and a plain bus. No transit agency logo or paint scheme ships on any screen.
const VEHICLE_ART = { pcc: 'Graphics/trolley-front.png', pccOnYellow: 'Graphics/trolley-front-dark-pole.png', bus: 'Graphics/bus-front.svg' };

// Trolleys, plus buses when the box is checked. Buses alone when no trolley is out.
function vehiclesOnScreen() {
    const out = trolleyData.filter(t => !t.inYard);
    const pcc = out.filter(t => t.isPCC);
    return pcc.length > 0 && !showBusesWithTrolleys ? pcc : out;
}

function updateTrolleyDetails() {
    const pccCount = trolleyData.filter(t => t.isPCC && !t.inYard).length;
    const hasBuses = trolleyData.some(t => !t.isPCC && !t.inYard);

    const toggle = document.getElementById('show-buses-toggle');
    if (toggle) toggle.style.display = pccCount > 0 && hasBuses ? 'flex' : 'none';

    renderHero(pccCount);
    renderNowMessage(pccCount, hasBuses);
    renderLineMap();
}

function renderHero(pccCount) {
    const el = document.getElementById('hero-count');
    if (!el) return;
    const words = (top, bottom) => `<span class="hero-words">${top}<br>${bottom}</span>`;
    const when = feedState.kind === 'saved' ? `Out at ${formatSavedAt(feedState.savedAt)}` : 'Out Now';
    if (feedState.kind === 'none') {
        el.innerHTML = isOffline() ? words('No', 'Connection') : words('Live Feed', 'Is Down');
    } else if (pccCount === 0) {
        el.innerHTML = words('No Trolleys', when);
    } else {
        el.innerHTML = `<span class="hero-number">${pccCount}</span>${words(pccCount === 1 ? 'Trolley' : 'Trolleys', when)}`;
    }
    // A bus takes the trolley's place in the picture when only buses are out.
    document.getElementById('mini-count').textContent = feedState.kind === 'none' ? '' : pccCount;
    const art = document.getElementById('hero-art');
    document.getElementById('hero')?.classList.toggle('rolling', feedState.kind === 'live' && pccCount > 0);
    const src = VEHICLE_ART[feedState.kind !== 'none' && pccCount === 0 && trolleyData.length > 0 ? 'bus' : 'pcc'];
    if (art && art.getAttribute('src') !== src) art.src = src;
}

function renderNowMessage(pccCount, hasBuses) {
    const box = document.getElementById('now-message');
    if (!box) return;
    let title = '';
    let text = '';
    if (feedState.kind === 'none') {
        title = isOffline() ? 'No Connection' : 'Live Feed Is Down';
        text = isOffline()
            ? 'No connection, and nothing saved yet. Trolley positions will appear once you are back online.'
            : 'SEPTA is not sending live positions right now, so we cannot tell which trolleys are out. This page checks again every minute.';
    } else if (pccCount === 0 && feedState.kind === 'live') { // never claimed from a saved copy
        title = 'Bummer. No PCC Trolley cars are running at this time :(';
        text = hasBuses
            ? "Until there's at least one trolley in service, you'll only see buses below."
            : 'No buses detected either. Check back later!';
    }
    box.hidden = !text;
    box.innerHTML = `<h2 class="tile-head">${title}</h2><p>${text}</p>`;
}

// From the picker, or a tap on any stop on the line.
function setChosenStop(value, tapped = null) {
    chosenStop = Number(value);
    localStorage.setItem(CHOSEN_STOP_KEY, String(chosenStop));
    // A tapped stop stays under the finger while the rows around it change size.
    holdInPlace(tapped && `.stop-row[data-stop="${tapped.dataset.stop}"]`, renderLineMap);
    renderAlerts();
}

// Whatever changes above it, this part of the page stays where the finger is.
function holdInPlace(selector, change) {
    const top = () => (selector ? document.querySelector(selector)?.getBoundingClientRect().top : undefined);
    const before = top();
    change();
    const after = top();
    if (before !== undefined && after !== undefined) window.scrollBy(0, after - before);
}

// One slim bar under the header holds the rider's stop and the next car each way. The pencil opens
// the picker, and in the iPhone app the alerts, right below it.
let myStopOpen = false;
function openMyStop(open) {
    myStopOpen = open;
    alertAsk = null;
    if (!open) localStorage.setItem(CHOSEN_STOP_KEY, String(chosenStop));
    const panel = document.getElementById('my-panel');
    panel.classList.toggle('open', open);
    panel.inert = !open;
    document.getElementById('my-card').classList.toggle('open', open);
    document.getElementById('bar-edit').setAttribute('aria-expanded', String(open));
    syncStopPicker();
    drawMyBar();
    renderAlerts();
}

// On a phone the stops scroll sideways, west on the left. Three whole names show at rest and the middle
// one is the rider's stop: the answer follows the finger, and the line below catches up once it lands.
function syncStopPicker() {
    const select = document.getElementById('chosen-stop');
    if (!select) return;
    if (!select.options.length) {
        initStopWheel();
        select.innerHTML = G_LINE_STOPS_SIMPLE.map((_, i) => `<option value="${i}">${plainStopName(i)}</option>`).join('');
    }
    select.value = String(chosenStop);
    syncWheel();
}
let wheelTimer = null;
const wheelSlot = (wheel) => wheel.clientWidth / 3;
function initStopWheel() {
    const wheel = document.getElementById('stop-wheel');
    if (!wheel || wheel.children.length) return;
    wheel.innerHTML = `<i></i>${G_LINE_STOPS_SIMPLE.map((_, i) => `<button type="button" data-stop="${i}"><span>${plainStopName(i)}</span></button>`).join('')}<i></i>`;
    wheel.addEventListener('click', (event) => {
        const name = event.target.closest('button');
        if (name) wheel.scrollTo({ left: Number(name.dataset.stop) * wheelSlot(wheel), behavior: 'smooth' });
    });
    wheel.addEventListener('scroll', () => {
        if (!wheel.clientWidth) return;
        const stop = Math.min(G_LINE_STOPS_SIMPLE.length - 1, Math.max(0, Math.round(wheel.scrollLeft / wheelSlot(wheel))));
        if (stop === chosenStop) return;
        chosenStop = stop;
        alertAsk = null;
        markWheel();
        drawMyBar();
        renderAlerts();
        clearTimeout(wheelTimer);
        wheelTimer = setTimeout(() => { wheelTimer = null; setChosenStop(chosenStop); }, 180);
    }, { passive: true });
    new ResizeObserver(syncWheel).observe(wheel); // also when its tab is shown again, or the tile opens
}
function markWheel() {
    document.querySelectorAll('#stop-wheel button').forEach(name => name.classList.toggle('on', Number(name.dataset.stop) === chosenStop));
}
function syncWheel() {
    const wheel = document.getElementById('stop-wheel');
    if (!wheel?.clientWidth || wheelTimer) return; // never pulled away from a moving finger
    markWheel();
    const left = chosenStop * wheelSlot(wheel);
    if (Math.abs(wheel.scrollLeft - left) > 2) wheel.scrollLeft = left;
}

// iPhone app: a tap on the header folds the blurb away, and it stays that way. The website always shows it.
const INTRO_KEY = 'pcc_intro_folded';
function initIntroToggle() {
    const head = document.getElementById('intro-head');
    const text = document.getElementById('intro-text');
    if (!head || !text) return;
    const show = (folded) => { text.hidden = folded; head.setAttribute('aria-expanded', String(!folded)); };
    head.setAttribute('role', 'button');
    head.tabIndex = 0;
    show(localStorage.getItem(INTRO_KEY) === '1');
    const flip = () => { show(!text.hidden); localStorage.setItem(INTRO_KEY, text.hidden ? '1' : '0'); };
    head.addEventListener('click', flip);
    head.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); flip(); } });
}

// Minutes until the next vehicle at any stop on the line, in each direction.
// The three transfer stops use SEPTA's own times too (getTrolleysForPickup); the stops between them follow
// the car's own timetable, shifted to meet those times, so minutes always climb along the trip.
async function nextArrivalsAlongLine(vehicles) {
    const known = new Map(vehicles.map(v => [v.vehicle, []]));
    const lookups = Object.entries(G_TRANSFER_POINTS).map(async ([name, { stopIndex }]) => {
        for (const t of await getTrolleysForPickup(name, vehicles)) {
            if (t.needsLoop || !t.spot) continue;
            const stop = boardingStop(stopIndex, t.direction);
            known.get(t.vehicle)?.push({ count: t.ahead.indexOf(stop), shift: t.etaToPickup - minutesToStop(t, stop) });
        }
    });
    // A slow schedule never holds up the line: after 4 seconds the ride is used alone.
    await Promise.race([Promise.all(lookups), new Promise(done => setTimeout(done, 4000))]);

    const runs = vehicles.filter(v => v.spot).map(v => {
        const points = [{ count: 0, shift: 0 }, ...known.get(v.vehicle).filter(p => p.count > 0).sort((a, b) => a.count - b.count)];
        const minutes = new Map();
        let latest = 0;
        v.ahead.forEach((stop, count) => {
            const after = points.findIndex(p => p.count >= count);
            const b = points[after < 0 ? points.length - 1 : after];
            const a = points[Math.max(0, (after < 0 ? points.length : after) - 1)];
            const part = b.count > a.count ? Math.min(1, (count - a.count) / (b.count - a.count)) : 1;
            latest = Math.max(latest, Math.round(minutesToStep(v, v.step + count) + a.shift + (b.shift - a.shift) * part));
            if (!minutes.has(stop)) minutes.set(stop, latest); // the first time it gets there
        });
        return { direction: v.direction, minutes };
    });

    return (stop, direction) => {
        // Only what is on its way there now. One that has passed may turn around or may go home.
        const coming = runs.filter(run => run.direction === direction && run.minutes.has(stop)).map(run => run.minutes.get(stop));
        return coming.length ? Math.min(...coming) : null;
    };
}

// The next car to reach a stop in one direction.
function nextCarTo(stop, direction, vehicles) {
    return vehicles.filter(v => v.direction === direction)
        .map(vehicle => ({ vehicle, stops: stopsUntil(vehicle, stop) }))
        .filter(found => found.stops !== null)
        .sort((a, b) => a.stops - b.stops)[0] || null;
}

// "Near 27th St", with the time when the car has not reported for three minutes.
function placeText({ spot, seenAt }) {
    const old = seenAt && Date.now() - seenAt > 3 * 60000 ? `, ${formatTime(new Date(seenAt))}` : '';
    return `${spot.waiting ? 'Waiting at' : spot.at ? 'At' : 'Near'} ${plainStopName(spot.near)}${old}`;
}
const carName = (vehicle) => `${vehicle.isPCC ? '' : 'Bus '}#${vehicle.vehicle}`;
let lineRun = 0;
let lineView = null;    // what is on screen now, for the scrolling stops
let lastMinutes = null; // the newest minutes, kept on screen while the next ones load
async function renderLineMap() {
    const map = document.getElementById('trolley-list');
    const card = document.getElementById('trolley-details');
    if (!map || !card) return;
    syncStopPicker();

    const run = ++lineRun;
    const vehicles = feedState.kind === 'none' ? [] : vehiclesOnScreen();
    card.hidden = vehicles.length === 0;
    // With nothing to answer, the website drops the bar. The app keeps it, since alerts can be set at any hour.
    document.getElementById('my-card').hidden = vehicles.length === 0 && !IS_NATIVE;
    if (vehicles.length === 0) {
        lastMinutes = null;
        lineView = null;
        drawMyBar();
        return;
    }

    // Stops and minutes are always for trolleys, even with buses on the line. Buses only when no trolley is out.
    const placed = vehicles.filter(v => v.spot);
    const trolleys = placed.filter(v => v.isPCC);
    const kind = vehicles.some(v => v.isPCC) ? 'Trolley' : 'Bus';
    const counted = kind === 'Trolley' ? trolleys : placed;
    // Counts only from live positions: a saved copy is already out of date.
    const live = feedState.kind === 'live';
    if (!live) lastMinutes = null;

    lineView = { counted: live ? counted : null, kind };
    document.getElementById('line-title').textContent = `${kind === 'Trolley' ? 'Trolleys' : 'Buses'} Running ${live ? 'Now' : `at ${formatSavedAt(feedState.savedAt)}`}`;
    drawEveryStop(map, placed);
    drawMyBar();
    const others = document.getElementById('map-others');
    const parked = trolleyData.filter(v => v.isPCC && v.inYard).map(v => `${carName(v)}: In the Yard Near 59th St`);
    others.textContent = [...vehicles.filter(v => !v.spot).map(v => `${carName(v)}: ${v.location || 'Location Unknown'}`), ...parked].join(', ');
    others.hidden = !others.textContent;
    if (!live) return;

    const minutes = await nextArrivalsAlongLine(counted);
    if (run !== lineRun) return;
    lastMinutes = minutes;
    drawMyBar();
}

// The bar: my stop, then the next car each way. "5 stops (~6m)". A bell marks a direction with an alert.
const BELL = '<svg class="bell" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/></svg>';
function drawMyBar() {
    const sides = { Westbound: document.getElementById('bar-west'), Eastbound: document.getElementById('bar-east') };
    if (!sides.Westbound) return;
    const picked = localStorage.getItem(CHOSEN_STOP_KEY) !== null || myStopOpen;
    document.getElementById('bar-name').textContent = picked ? plainStopName(chosenStop) : 'Choose My Stop';
    document.getElementById('bar-tag').classList.toggle('long', picked && plainStopName(chosenStop).length > 14);
    const vehicles = lineView?.counted;
    const answer = !!vehicles && picked;
    // "Next" is said once, for both sides.
    document.getElementById('bar-label').textContent = !picked ? '' : !answer ? 'My Stop' : lineView.kind === 'Bus' ? 'Next Bus at My Stop' : 'Next at My Stop';
    for (const [direction, side, short] of [['Westbound', 'west', 'WB'], ['Eastbound', 'east', 'EB']]) {
        sides[direction].hidden = !answer;
        if (!answer) continue;
        const stop = boardingStop(chosenStop, direction);
        const found = nextCarTo(stop, direction, vehicles);
        const minutes = found && lastMinutes ? lastMinutes(stop, direction) : null;
        // No time for one that has not left the end of the line yet: nobody knows when it will.
        const time = !found?.stops ? '' : found.vehicle.spot.waiting ? ' (waiting)' : minutes == null ? '' : minutes <= 0 ? ' (now)' : ` (~${minutes}m)`;
        const away = !found ? 'None' : !found.stops ? 'Here Now' : `${found.stops} ${found.stops === 1 ? 'stop' : 'stops'}`;
        const bell = IS_NATIVE && alertsWanted() && alertFor(direction, stop) ? BELL : '';
        const board = stop === chosenStop ? '' : `<small>at ${plainStopName(stop)}</small>`;
        sides[direction].innerHTML = `<small>${side === 'west' ? `&#9664; ${short}${time}${bell}` : `${bell}${short}${time} &#9654;`}</small><b>${away}</b>${board}`;
    }
}

// Every stop from 63rd St down to Westmoreland. A car rides its lane beside the stop it is at or nearest,
// drawn a little above or below when it is between two, and that stop's row lights up in the lane's color.
// Westbound runs up the gold side, eastbound runs down the green side.
function drawEveryStop(map, vehicles) {
    const lanes = '<i class="lane west"></i><i class="lane east"></i>';
    const rider = (vehicle, k) => {
        const { at, pos, near } = vehicle.spot;
        const west = vehicle.direction === 'Westbound';
        const art = !vehicle.isPCC ? VEHICLE_ART.bus : west ? VEHICLE_ART.pccOnYellow : VEHICLE_ART.pcc;
        return `<img class="rider ${west ? 'west' : 'east'}" style="--off:${at ? 0 : Math.round((pos - near) * 30)}px;--k:${k}" src="${art}" alt="${vehicle.isPCC ? 'PCC Trolley' : 'Bus'} ${vehicle.vehicle}, ${vehicle.direction}, ${placeText(vehicle)}">`;
    };
    // The number, and only what the picture cannot say: waiting at its first stop, an old position, a short trip.
    const who = (vehicle) => {
        const west = vehicle.direction === 'Westbound';
        const old = vehicle.seenAt && Date.now() - vehicle.seenAt > 3 * 60000 ? `Seen ${formatTime(new Date(vehicle.seenAt))}` : '';
        const short = vehicle.endsAt !== (west ? 0 : G_LINE_STOPS_SIMPLE.length - 1) ? (vehicle.endsAt === vehicle.spot.near ? 'Last Stop' : `To ${plainStopName(vehicle.endsAt)}`) : '';
        const more = old || short || (vehicle.spot.waiting ? 'Waiting' : '');
        return `<b>${west ? '&#9650; ' : ''}#${vehicle.vehicle}${west ? '' : ' &#9660;'}</b>${more ? `<small>${more}</small>` : ''}`;
    };
    const focused = document.activeElement?.closest?.('.stop-row')?.dataset.stop;
    map.innerHTML = `<div class="label-row">${lanes}</div>` + G_LINE_STOPS_SIMPLE.map((info, stop) => {
        const here = vehicles.filter(v => v.spot.near === stop);
        const west = here.filter(v => v.direction === 'Westbound');
        const east = here.filter(v => v.direction === 'Eastbound');
        const transfer = info.transferLines?.[0][0];
        const big = transfer || info.isTerminal;
        const none = (direction) => servesStop(stop, direction) ? '' : ' none';
        return `
            <div class="stop-row${big ? ' big' : ''}${stop === chosenStop ? ' mine' : ''}${west.length ? ' here-west' : ''}${east.length ? ' here-east' : ''}" data-stop="${stop}"><i class="lane west${none('Westbound')}"></i><i class="lane east${none('Eastbound')}"></i>
                <span class="who west" style="--more:${Math.max(0, west.length - 1)}">${west.map(who).join('')}</span>
                <button type="button" class="stop-name" aria-pressed="${stop === chosenStop}" onclick="setChosenStop(${stop}, this.closest('.stop-row'))">${plainStopName(stop)}${transfer ? `<b class="line-${transfer}">${transfer}</b>` : ''}</button>
                <span class="who east" style="--more:${Math.max(0, east.length - 1)}">${east.map(who).join('')}</span>
                ${west.map(rider).join('')}${east.map(rider).join('')}
            </div>`;
    }).join('');
    if (focused !== undefined) map.querySelector(`.stop-row[data-stop="${focused}"] .stop-name`)?.focus({ preventScroll: true });
}

// On the way down the page: the sky slides off, the yellow band sticks to the top, the app's name glides
// from its tile up into the band, and the My Stop bar sticks right below.
function dockHeader() {
    const band = document.getElementById('hero-band');
    const name = document.getElementById('app-title');
    const screen = document.body.dataset.screen;
    if (screen === 'ride') { // no sky here: the band is always the small one
        document.getElementById('band-title').style.transform = 'translate(-50%, 0) translateY(calc(27px - 50%))';
        band.style.setProperty('--docked', 1);
        document.getElementById('band-mini').inert = false;
        document.getElementById('status-bar').inert = true;
        return;
    }
    if (!band?.offsetParent && screen !== 'now') return;
    const bandBox = band.getBoundingClientRect();
    const nameBox = name.getBoundingClientRect();
    const rest = (bandBox.height - nameBox.height) / 2;
    const y = Math.max(rest, nameBox.top - bandBox.top);  // same spot as the real one until it is in place
    document.getElementById('band-title').style.transform = `translate(-50%, ${y}px)`;
    const docked = Math.min(1, Math.max(0, 1 - (y - rest) / (bandBox.height - rest)));
    band.style.setProperty('--docked', docked.toFixed(3));
    document.getElementById('band-mini').inert = docked < 0.5;
    document.getElementById('status-bar').inert = docked >= 0.5;
    document.getElementById('my-stick').classList.toggle('stuck', docked > 0 && document.getElementById('my-stick').getBoundingClientRect().top <= bandBox.bottom + 1);
    // Behind the clock: open at the very top so the wire passes overhead, then sky, then street.
    document.body.classList.toggle('at-top', window.scrollY < 20);
    document.body.classList.toggle('on-street', bandBox.top - 28 <= parseFloat(getComputedStyle(band).top));
}
let dockFrame = 0;
window.addEventListener('scroll', () => { dockFrame ||= requestAnimationFrame(() => { dockFrame = 0; dockHeader(); }); }, { passive: true });
document.addEventListener('DOMContentLoaded', () => { dockHeader(); new ResizeObserver(dockHeader).observe(document.body); });

let lineWidth = window.innerWidth;
window.addEventListener('resize', () => {
    if (window.innerWidth === lineWidth) return;
    lineWidth = window.innerWidth;
    if (feedState.kind !== 'loading') renderLineMap();
});

function updateLastRefresh(state = {}) {
    const element = document.getElementById('last-update');
    if (!element) return;
    if (state.offline) {
        const when = state.savedAt ? `showing ${formatSavedAt(state.savedAt)} data` : 'nothing saved yet';
        element.innerHTML = `
            <span class="auto-refresh offline">
                <span class="pulse"></span>
                Offline • ${when}
            </span>
        `;
        return;
    }
    const now = new Date();
    element.innerHTML = `
        <span class="auto-refresh">
            <span class="pulse"></span>
            Live • ${formatTime(now)}
        </span>
    `;
}

function showError(message) {
    // Shown in the status bar; the older #pcc-alert box no longer exists in the page. (2026-08-16)
    const element = document.getElementById('last-update');
    if (!element) return;
    element.innerHTML = `<span class="auto-refresh error">${message}</span>`;
}

// ==========================================
// Stats Dashboard Functions
// ==========================================

let statsLoaded = false;

function toggleStats() {
    const content = document.getElementById('stats-content');
    const toggle = document.querySelector('.stats-toggle');
    const isExpanded = toggle.getAttribute('aria-expanded') === 'true';

    if (isExpanded) {
        content.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
    } else {
        content.hidden = false;
        toggle.setAttribute('aria-expanded', 'true');

        // Load stats on first open
        if (!statsLoaded) {
            loadStats();
        }
    }
}

function toggleSubsection(id) {
    const sub = document.getElementById(id);
    if (!sub) return;
    const expanded = sub.classList.toggle('expanded');
    const btn = sub.querySelector('.subsection-toggle');
    if (btn) btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
}

async function loadStats(attempt = 1) {
    const loadingEl = document.getElementById('stats-loading');
    const dataEl = document.getElementById('stats-data');
    const errorEl = document.getElementById('stats-error');

    loadingEl.style.display = 'block';
    dataEl.style.display = 'none';
    errorEl.style.display = 'none';

    try {
        const response = await appFetch(`${FUNCTIONS_BASE}/pcc-stats`);
        if (!response.ok) throw new Error('Failed to fetch stats');

        const stats = await response.json();

        if (stats.totalObservations === 0) {
            loadingEl.textContent = 'No tracking data yet. Check back after trolleys have been running!';
            return;
        }

        renderStats(stats);
        cacheSave(CACHE_KEYS.stats, stats);
        loadingEl.style.display = 'none';
        dataEl.style.display = 'block';
        statsLoaded = true;

    } catch (error) {
        console.error('Stats error:', error);
        // One quiet retry covers a slow cold start; after that, show the error with a retry button. (2026-08-15)
        if (attempt === 1 && !isOffline()) {
            setTimeout(() => loadStats(2), 2000);
            return;
        }
        // Offline or the server is down: show the saved analytics if we have them. (2026-08-16)
        const cached = cacheLoad(CACHE_KEYS.stats);
        if (cached && cached.data) {
            renderStats(cached.data);
            loadingEl.textContent = `Showing saved analytics from ${formatSavedAt(cached.savedAt)}. Live numbers return when you are back online.`;
            loadingEl.style.display = 'block';
            dataEl.style.display = 'block';
            return;
        }
        loadingEl.style.display = 'none';
        errorEl.style.display = 'block';
    }
}

function renderStats(stats) {
    // Quick stats (with defensive checks for cached API responses)
    document.getElementById('stat-days-tracked').textContent = stats.allTimeDaysWithService || stats.daysWithService || '--';
    document.getElementById('stat-typical-hours').textContent = stats.typicalHoursFormatted || '--';
    const bestTimeEl = document.getElementById('stat-best-time');
    if (bestTimeEl) {
        bestTimeEl.textContent = (stats.bestDay && stats.bestHourRange)
            ? `${stats.bestDay}, ${stats.bestHourRange}`
            : '--';
    }

    // Today's Trolleys
    if (stats.todayData) {
        renderTodaySection(stats.todayData);
    }

    // Trolleys by hour (merged single chart)
    renderHourlyPatterns(stats);

    // All-Time Stats (hidden if backend views aren't available)
    renderAllTimeStats(stats);

    // PCC Trolley Roster (ranked by days in service)
    renderVehicleRoster(stats.vehicleAllTime || stats.allTimeVehicleStats || stats.vehicleStats);

    // Service history
    renderRecentDays(stats.recentDays);
}

function renderTodaySection(todayData) {
    const header = document.getElementById('today-header');
    const content = document.getElementById('today-content');
    if (!todayData) return;

    // Format date for header
    const dateObj = new Date(todayData.date + 'T12:00:00');
    const dateStr = dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
    header.textContent = `Today's Trolleys: ${dateStr}`;

    if (todayData.pccCount === 0) {
        content.innerHTML = '<p class="stats-note">No PCC service observed yet today. Tracking in progress...</p>';
        return;
    }

    // Vehicle badges
    const vehicleBadges = todayData.vehicleIds.map(id =>
        `<span class="today-vehicle-badge">#${id}</span>`
    ).join('');

    // Time range
    const timeRange = todayData.firstSeen && todayData.lastSeen
        ? `${todayData.firstSeen} to ${todayData.lastSeen}`
        : '';

    // Trip counts
    const totalTrips = todayData.totalTrips || 0;
    const tripInfo = totalTrips > 0
        ? `<div class="today-trips">${totalTrips} trip${totalTrips !== 1 ? 's' : ''} <span class="trip-breakdown">(${todayData.ebTrips || 0} EB · ${todayData.wbTrips || 0} WB)</span></div>`
        : '';

    // Hourly chart for today
    const relevantHours = todayData.hourlyBreakdown.filter(h => h.hour >= 5 && h.hour <= 23);
    const maxCount = Math.max(...relevantHours.map(h => h.vehicleCount), 1);
    const miniChart = relevantHours.map(h => {
        const heightPct = (h.vehicleCount / maxCount) * 100;
        const barClass = h.vehicleCount > 0 ? 'concurrency-bar' : 'concurrency-bar empty';
        const tooltip = h.vehicleCount > 0
            ? `${h.label}: ${h.vehicles.map(v => '#' + v).join(', ')}`
            : `${h.label}: none`;
        return `
            <div class="${barClass}" style="height: ${h.vehicleCount > 0 ? Math.max(heightPct, 15) : 5}%" title="${tooltip}">
                <span class="concurrency-count">${h.vehicleCount > 0 ? h.vehicleCount : ''}</span>
                <span class="concurrency-label">${h.label}</span>
            </div>
        `;
    }).join('');

    content.innerHTML = `
        <div class="today-summary">
            <span class="today-count">${todayData.pccCount} PCC${todayData.pccCount !== 1 ? 's' : ''}</span>
            ${timeRange ? `<span class="today-time-range">${timeRange}</span>` : ''}
        </div>
        <div class="today-vehicles">${vehicleBadges}</div>
        ${tripInfo}
        <div class="concurrency-chart" style="margin-top: 12px;">${miniChart}</div>
    `;
}

function renderHourlyPatterns(stats) {
    const container = document.getElementById('concurrency-chart');
    const subtitle = document.getElementById('hourly-subtitle');
    const peakNote = document.getElementById('peak-concurrent-note');

    // patternServiceDays is missing only from a copy of the analytics saved before 2026-12-22
    subtitle.textContent = (stats.patternServiceDays ? `Based on the last ${stats.patternServiceDays} days with PCC service. ` : '')
        + 'Each bar = avg trolleys in service during that hour.';

    const chartData = (stats.concurrencyPattern || [])
        .filter(h => h.hour >= 5 && h.hour <= 23)
        .map(h => ({
            label: h.label,
            exact: h.avgConcurrent,
            value: Math.round(h.avgConcurrent),
            tooltip: `${h.label}: avg ${h.avgConcurrent} trolley${h.avgConcurrent !== 1 ? 's' : ''}, peak ${h.maxConcurrent}`
        }));

    if (chartData.length > 0) {
        const maxVal = Math.max(...chartData.map(d => d.exact), 1);
        container.innerHTML = chartData.map(d => {
            const heightPct = (d.exact / maxVal) * 100;
            const barClass = d.value > 0 ? 'concurrency-bar' : 'concurrency-bar empty';
            return `
                <div class="${barClass}" style="height: ${d.value > 0 ? Math.max(heightPct, 15) : 5}%" title="${d.tooltip}">
                    <span class="concurrency-count">${d.value > 0 ? d.value : ''}</span>
                    <span class="concurrency-label">${d.label}</span>
                </div>
            `;
        }).join('');
    }

    // Peak concurrent note
    if (stats.peakConcurrent > 0) {
        peakNote.textContent = `All-time peak: ${stats.peakConcurrent} trolley${stats.peakConcurrent !== 1 ? 's' : ''} at once`;
    }
}

// Roster state for the shared detail panel
let rosterData = [];
let selectedRosterVehicle = null;

function renderVehicleRoster(vehicleStats) {
    const container = document.getElementById('vehicle-roster');

    if (!vehicleStats || vehicleStats.length === 0) {
        container.innerHTML = '<p class="stats-note">No vehicles tracked yet.</p>';
        return;
    }

    // Already sorted by daysActive desc from the backend; sort defensively.
    rosterData = [...vehicleStats].sort((a, b) => (b.daysActive || 0) - (a.daysActive || 0));
    selectedRosterVehicle = null;

    container.innerHTML = rosterData.map((v, i) => `
        <div class="roster-vehicle" data-vehicle="${v.vehicleId}" onclick="toggleRosterDetail('${v.vehicleId}')">
            <span class="roster-rank">${i + 1}</span>
            <img src="Graphics/EB_PCC_App_Logo.svg" alt="PCC Trolley" class="roster-vehicle-icon">
            <span class="roster-vehicle-id">#${v.vehicleId}</span>
        </div>
    `).join('');
}

function formatRosterDate(dateStr) {
    if (!dateStr) return null;
    const d = new Date(dateStr + 'T12:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatLastRan(dateStr) {
    if (!dateStr) return null;
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const fmt = (d) => d.toLocaleDateString('en-CA'); // YYYY-MM-DD local
    if (dateStr === fmt(today)) return 'Today';
    if (dateStr === fmt(yesterday)) return 'Yesterday';
    return formatRosterDate(dateStr);
}

function toggleRosterDetail(vehicleId) {
    const panel = document.getElementById('roster-detail');
    if (!panel) return;

    // Tap the selected trolley again: close the panel
    if (selectedRosterVehicle === vehicleId) {
        panel.style.display = 'none';
        selectedRosterVehicle = null;
        document.querySelectorAll('.roster-vehicle.selected').forEach(el => el.classList.remove('selected'));
        return;
    }

    const idx = rosterData.findIndex(v => String(v.vehicleId) === String(vehicleId));
    if (idx === -1) return;
    const v = rosterData[idx];
    selectedRosterVehicle = vehicleId;

    document.querySelectorAll('.roster-vehicle.selected').forEach(el => el.classList.remove('selected'));
    document.querySelector(`.roster-vehicle[data-vehicle="${vehicleId}"]`)?.classList.add('selected');

    // Stats lines: only show what the data supports (fallback path lacks trips)
    const lines = [];
    lines.push(`${v.daysActive} day${v.daysActive !== 1 ? 's' : ''} in service${v.daysPerWeek ? ` &middot; ${v.daysPerWeek} days/week` : ''}`);
    if (typeof v.totalTrips === 'number') {
        lines.push(`${v.totalTrips.toLocaleString()} trip${v.totalTrips !== 1 ? 's' : ''} all-time`);
    }
    const firstSeen = formatRosterDate(v.firstSeen);
    const lastRan = formatLastRan(v.lastSeen);
    if (firstSeen) lines.push(`First seen ${firstSeen}`);
    if (lastRan) lines.push(`Last ran: ${lastRan}`);

    panel.innerHTML = `
        <div class="roster-detail-header">
            <span class="roster-detail-rank">#${idx + 1} of ${rosterData.length}</span>
            <span class="roster-detail-id">Trolley #${v.vehicleId}</span>
        </div>
        <div class="roster-detail-stats">
            ${lines.map(l => `<div class="roster-detail-line">${l}</div>`).join('')}
        </div>
    `;
    panel.style.display = 'block';
}

function renderAllTimeStats(stats) {
    const container = document.getElementById('alltime-stats');
    const subsection = document.getElementById('subsection-alltime');
    if (!container || !subsection) return;

    const r = stats.allTimeRecords;
    if (!r) {
        subsection.style.display = 'none';
        return;
    }
    subsection.style.display = '';

    const fmtDate = (dateStr) => new Date(dateStr + 'T12:00:00')
        .toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

    const rows = [];

    // 1. Workhorse trolley
    const wd = r.workhorse.mostDays;
    const wt = r.workhorse.mostTrips;
    if (String(wd.vehicleId) === String(wt.vehicleId)) {
        rows.push({
            label: 'Workhorse Trolley',
            value: `#${wd.vehicleId}`,
            detail: `${wd.daysActive} days in service &middot; ${wd.totalTrips.toLocaleString()} trips`
        });
    } else {
        rows.push({
            label: 'Workhorse Trolley',
            value: `#${wd.vehicleId} / #${wt.vehicleId}`,
            detail: `Most days: #${wd.vehicleId} (${wd.daysActive}) &middot; Most trips: #${wt.vehicleId} (${wt.totalTrips.toLocaleString()})`
        });
    }

    // 2. Newest trolley
    rows.push({
        label: 'Newest Trolley',
        value: `#${r.newest.vehicleId}`,
        detail: `First seen ${fmtDate(r.newest.firstSeen)}`
    });

    // 3. Biggest day (tappable -> hourly detail)
    rows.push({
        label: 'Biggest Day',
        value: `${r.biggestDay.totalTrips} trips`,
        detail: `${fmtDate(r.biggestDay.date)} (${r.biggestDay.ebTrips} EB &middot; ${r.biggestDay.wbTrips} WB). Tap for hourly detail`,
        onclick: `toggleRecordDayDetail('${r.biggestDay.date}')`
    });

    // 4. Most trolleys in one day
    rows.push({
        label: 'Most Trolleys in One Day',
        value: `${r.mostVehiclesDay.count} trolleys`,
        detail: `${fmtDate(r.mostVehiclesDay.date)}: ${r.mostVehiclesDay.vehicleIds.map(v => '#' + v).join(', ')}`
    });

    // 5. True trolley days (only when bus data exists)
    if (r.trueTrolleyDays !== null) {
        rows.push({
            label: 'True Trolley Days',
            value: `${r.trueTrolleyDays} days`,
            detail: 'Days mostly served by trolleys, not buses (tracked since Feb 2026)'
        });
    }

    // 6. Total all-time trips
    rows.push({
        label: 'Total Trips Recorded',
        value: r.totalTrips.toLocaleString(),
        detail: 'Across all tracked days'
    });

    container.innerHTML = rows.map(row => `
        <div class="alltime-stat-row${row.onclick ? ' tappable' : ''}"${row.onclick ? ` onclick="${row.onclick}"` : ''}>
            <div class="alltime-stat-text">
                <span class="alltime-stat-label">${row.label}</span>
                <span class="alltime-stat-detail">${row.detail}</span>
            </div>
            <span class="alltime-stat-value">${row.value}</span>
        </div>
    `).join('') + `<div id="record-day-detail" class="recent-day-detail" style="display: none;"></div>`;
}

async function toggleRecordDayDetail(date) {
    const el = document.getElementById('record-day-detail');
    if (!el) return;
    if (el.style.display !== 'none') {
        el.style.display = 'none';
        return;
    }
    el.style.display = 'block';
    if (dayDetailCache[date]) {
        renderDayDetailInto(el, dayDetailCache[date]);
        return;
    }
    el.innerHTML = '<div class="day-detail-loading">Loading hourly detail...</div>';
    try {
        const response = await appFetch(`${FUNCTIONS_BASE}/pcc-day-detail?date=${date}`);
        if (!response.ok) throw new Error('Failed to fetch');
        const data = await response.json();
        dayDetailCache[date] = data;
        renderDayDetailInto(el, data);
    } catch (error) {
        console.error('Record day detail error:', error);
        el.innerHTML = '<p class="day-detail-empty">Unable to load detail.</p>';
    }
}

// Day detail accordion state
const dayDetailCache = {};
let expandedDay = null;

function renderRecentDays(recentDays) {
    const container = document.getElementById('recent-days');

    if (!recentDays || recentDays.length === 0) {
        container.innerHTML = '<p class="stats-note">No recent data.</p>';
        return;
    }

    const fmtTime = (t) => {
        if (!t) return '';
        if (t.includes('AM') || t.includes('PM') || t.includes('am') || t.includes('pm')) return t;
        const [h, m] = t.split(':').map(Number);
        const ampm = h >= 12 ? 'pm' : 'am';
        const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
        return `${h12}:${String(m).padStart(2, '0')}${ampm}`;
    };

    // Group days into weeks (Mon-Sun). First week = current week, always expanded.
    const weeks = [];
    let currentWeek = null;

    for (const day of recentDays) {
        const date = new Date(day.date + 'T12:00:00');
        // Get Monday of this day's week
        const dow = date.getDay();
        const mondayOffset = dow === 0 ? -6 : 1 - dow; // Sunday is end of week
        const monday = new Date(date);
        monday.setDate(monday.getDate() + mondayOffset);
        const weekKey = monday.toISOString().split('T')[0];

        if (!currentWeek || currentWeek.key !== weekKey) {
            currentWeek = { key: weekKey, days: [], monday };
            weeks.push(currentWeek);
        }
        currentWeek.days.push(day);
    }

    function renderDayRow(day) {
        const date = new Date(day.date + 'T12:00:00');
        const dateStr = day.isToday
            ? 'Today'
            : date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        const hasService = day.observations > 0;
        const vehicleCount = day.vehicles.length;

        let timeRange = '';
        if (hasService && day.firstSeen && day.lastSeen) {
            timeRange = `${fmtTime(day.firstSeen)} to ${fmtTime(day.lastSeen)}`;
        }

        const tripCount = day.totalTrips || 0;
        const tripInfo = tripCount > 0
            ? `<span class="trip-count-sm">${tripCount} trip${tripCount !== 1 ? 's' : ''}</span>`
            : '';

        let statusText;
        if (hasService) {
            statusText = `${vehicleCount} PCC${vehicleCount !== 1 ? 's' : ''}${timeRange ? ' \u00b7 ' + timeRange : ''}`;
        } else if (day.isToday) {
            statusText = 'Tracking...';
        } else {
            statusText = 'No service';
        }

        return `
            <div class="recent-day-row ${hasService ? 'has-service' : (day.isToday ? 'is-today' : 'no-service')}"
                 data-date="${day.date}"
                 ${hasService ? `onclick="toggleDayDetail('${day.date}')"` : ''}>
                <div class="recent-day-header">
                    <span class="recent-day-date">${dateStr}</span>
                    <span class="recent-day-summary">
                        ${statusText}
                        ${tripInfo}
                    </span>
                    ${hasService ? '<span class="recent-day-expand">&#9654;</span>' : ''}
                </div>
                <div class="recent-day-detail" id="day-detail-${day.date}" style="display:none;"></div>
            </div>
        `;
    }

    // Group weeks into months (by the Monday's month).
    // Current month open showing weeks (current week expanded);
    // earlier months collapsed with a summary.
    const months = [];
    let currentMonth = null;
    for (const week of weeks) {
        const mKey = `${week.monday.getFullYear()}-${week.monday.getMonth()}`;
        if (!currentMonth || currentMonth.key !== mKey) {
            currentMonth = {
                key: mKey,
                label: week.monday.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
                weeks: []
            };
            months.push(currentMonth);
        }
        currentMonth.weeks.push(week);
    }

    function renderWeek(week, isCurrentWeek) {
        const weekEnd = new Date(week.monday);
        weekEnd.setDate(weekEnd.getDate() + 6);
        const weekLabel = isCurrentWeek ? 'This Week'
            : `${week.monday.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} to ${weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
        const serviceDaysInWeek = week.days.filter(d => d.observations > 0).length;
        const weekSummary = `${serviceDaysInWeek}/${week.days.length} days with service`;

        return `
            <div class="week-group ${isCurrentWeek ? 'expanded' : ''}">
                <div class="week-header" onclick="this.parentElement.classList.toggle('expanded')">
                    <span class="week-label">${weekLabel}</span>
                    <span class="week-summary">${weekSummary}</span>
                    <span class="week-toggle-icon">▼</span>
                </div>
                <div class="week-days">
                    ${week.days.map(renderDayRow).join('')}
                </div>
            </div>
        `;
    }

    let html = '';
    months.forEach((month, mIdx) => {
        const isCurrentMonth = mIdx === 0;
        const allDays = month.weeks.flatMap(w => w.days);
        const serviceDays = allDays.filter(d => d.observations > 0).length;
        const totalTrips = allDays.reduce((sum, d) => sum + (d.totalTrips || 0), 0);
        const monthSummary = `${serviceDays} service day${serviceDays !== 1 ? 's' : ''}${totalTrips > 0 ? ` · ${totalTrips.toLocaleString()} trips` : ''}`;

        html += `
            <div class="month-group ${isCurrentMonth ? 'expanded' : ''}">
                <div class="month-header" onclick="this.parentElement.classList.toggle('expanded')">
                    <span class="month-label">${month.label}</span>
                    <span class="month-summary">${monthSummary}</span>
                    <span class="week-toggle-icon">▼</span>
                </div>
                <div class="month-weeks">
                    ${month.weeks.map((w, wIdx) => renderWeek(w, mIdx === 0 && wIdx === 0)).join('')}
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

async function toggleDayDetail(date) {
    const detailEl = document.getElementById(`day-detail-${date}`);
    if (!detailEl) return;

    const row = detailEl.closest('.recent-day-row');
    const isCurrentlyExpanded = detailEl.style.display !== 'none';

    // Collapse any currently expanded day
    if (expandedDay && expandedDay !== date) {
        const prevDetail = document.getElementById(`day-detail-${expandedDay}`);
        if (prevDetail) {
            prevDetail.style.display = 'none';
            prevDetail.closest('.recent-day-row')?.classList.remove('expanded');
        }
    }

    if (isCurrentlyExpanded) {
        detailEl.style.display = 'none';
        row.classList.remove('expanded');
        expandedDay = null;
        return;
    }

    // Expand this day
    detailEl.style.display = 'block';
    row.classList.add('expanded');
    expandedDay = date;

    // Check cache first
    if (dayDetailCache[date]) {
        renderDayDetail(date, dayDetailCache[date]);
        return;
    }

    // Fetch from API
    detailEl.innerHTML = '<div class="day-detail-loading">Loading hourly detail...</div>';

    try {
        const response = await appFetch(`${FUNCTIONS_BASE}/pcc-day-detail?date=${date}`);
        if (!response.ok) throw new Error('Failed to fetch');

        const data = await response.json();
        dayDetailCache[date] = data;
        renderDayDetail(date, data);
    } catch (error) {
        console.error('Day detail error:', error);
        detailEl.innerHTML = '<p class="day-detail-empty">Unable to load detail.</p>';
    }
}

function renderDayDetail(date, data) {
    const detailEl = document.getElementById(`day-detail-${date}`);
    if (!detailEl) return;
    renderDayDetailInto(detailEl, data);
}

function renderDayDetailInto(detailEl, data) {

    if (data.totalObservations === 0) {
        detailEl.innerHTML = '<p class="day-detail-empty">No PCC Trolleys observed this day.</p>';
        return;
    }

    // Filter to relevant hours (5am-11pm)
    const relevantHours = data.hourlyBreakdown.filter(h => h.hour >= 5 && h.hour <= 23);
    const maxCount = Math.max(...relevantHours.map(h => h.vehicleCount), 1);

    // Mini hourly chart
    const miniChart = relevantHours.map(h => {
        const heightPct = (h.vehicleCount / maxCount) * 100;
        const barClass = h.vehicleCount > 0 ? 'day-detail-bar' : 'day-detail-bar empty';
        const tooltip = h.vehicleCount > 0
            ? `${h.label}: ${h.vehicles.map(v => '#' + v).join(', ')}`
            : `${h.label}: none`;
        return `
            <div class="${barClass}" style="height: ${h.vehicleCount > 0 ? Math.max(heightPct, 20) : 5}%" title="${tooltip}">
                <span class="day-detail-bar-count">${h.vehicleCount > 0 ? h.vehicleCount : ''}</span>
                <span class="day-detail-bar-label">${h.label}</span>
            </div>
        `;
    }).join('');

    // Vehicle list with time ranges and trip counts
    const vehicleList = data.vehicleTimelines.map(v => {
        const trips = v.trips || 0;
        return `
            <div class="day-detail-vehicle-row">
                <span class="day-detail-vehicle-id">#${v.vehicleId}</span>
                <span class="day-detail-vehicle-time">${v.firstSeen} to ${v.lastSeen}</span>
                <span class="day-detail-vehicle-trips">${trips} trip${trips !== 1 ? 's' : ''}</span>
            </div>
        `;
    }).join('');

    // Total trips for the day
    const totalTrips = data.totalTrips || 0;
    const tripSummary = totalTrips > 0
        ? `<p class="stats-note" style="margin-top: 8px;">${totalTrips} total trip${totalTrips !== 1 ? 's' : ''} (${data.ebTrips || 0} EB · ${data.wbTrips || 0} WB):</p>`
        : '<p class="stats-note" style="margin-top: 8px;">Vehicles active this day:</p>';

    detailEl.innerHTML = `
        <div class="day-detail-chart">${miniChart}</div>
        ${tripSummary}
        <div class="day-detail-vehicles">${vehicleList}</div>
    `;
}

// ==========================================
// Trolley alerts (iPhone app only). Added 2026-08-15, redesigned 2026-08-16.
// Talks to the Capacitor PushNotifications plugin, which the native shell exposes on
// window.Capacitor.Plugins. The website never runs this.
//
// Alerts live behind the pencil in the My Stop bar.
//   first  Day's First PCC Trolley             -> push_subscriptions.alert_mode 'first'
//   each   Each New PCC Trolley                -> alert_mode 'each' (covers the first car too)
//   a stop and a direction, from "Alert Me"    -> push_stop_alerts (many per phone)
// Notifications are on while anything is set. (Redesigned 2026-12-23.)
// ==========================================

const ALERT_PREF_KEY = 'pcc_alert_start';      // 'on' | 'off'
const ALERT_OPTIONS_KEY = 'pcc_alert_options'; // JSON { first, each, stop }
const PUSH_TOKEN_KEY = 'pcc_push_token';
const SAVED_STOPS_KEY = 'pcc_saved_stops';     // JSON [{ id, direction, stopIndex, stopsAway }]

function getPushPlugin() {
    const cap = window.Capacitor;
    return (cap && cap.Plugins && cap.Plugins.PushNotifications) || null;
}

function alertsWanted() {
    return localStorage.getItem(ALERT_PREF_KEY) === 'on';
}

function alertOptions() {
    try {
        const o = JSON.parse(localStorage.getItem(ALERT_OPTIONS_KEY) || 'null');
        if (o && typeof o === 'object') return { first: !!o.first, each: !!o.each, stop: !!o.stop };
    } catch (e) { /* fall through */ }
    // Phones that turned alerts on before there were options get the day's first trolley.
    return { first: alertsWanted(), each: false, stop: false };
}

function saveAlertOptions(o) {
    localStorage.setItem(ALERT_OPTIONS_KEY, JSON.stringify({ first: !!o.first, each: !!o.each, stop: !!o.stop }));
}

// What the server should send for the daily alerts. "each" includes the first car, so it wins.
function alertMode() {
    const o = alertOptions();
    if (o.each) return 'each';
    if (o.first) return 'first';
    return 'none';
}

function setAlertStatus(text, isError = false) {
    const el = document.getElementById('alert-status');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('error', !!isError);
}

const ALERTS_OFF_IN_SETTINGS = 'Notifications are turned off for this app in iPhone Settings. Turn them on there, then open the app again.';
function anyAlertSet() {
    const o = alertOptions();
    return o.first || o.each || savedStops().length > 0;
}

const alertFor = (direction, stop) => savedStops().find(saved => saved.direction === direction && saved.stopIndex === stop);

// Behind the pencil: Alert Me each way for the chosen stop, the two daily switches, and alerts at other stops.
function renderAlerts() {
    const list = document.getElementById('alert-list');
    if (!IS_NATIVE || !list) return;
    const on = alertsWanted();
    const o = on ? alertOptions() : { first: false, each: false };
    document.getElementById('alert-ways').innerHTML = [['Westbound', 'west', 'WB'], ['Eastbound', 'east', 'EB']].map(([direction, side, short]) => {
        const set = on && alertFor(direction, boardingStop(chosenStop, direction));
        return `<button type="button" class="${side}${set ? ' set' : ''}" aria-expanded="${alertAsk === direction}" onclick="askAlert('${direction}')">${BELL}${short}: ${set ? `At ${set.stopsAway} Stops` : 'Alert Me'}</button>`;
    }).join('');
    const switches = [['first', "Day's First PCC Trolley", o.first && !o.each], ['each', 'Each New PCC Trolley', o.each]].map(([which, name, isOn]) => `
        <li><b>${name}</b><input type="checkbox" role="switch" aria-label="${name}" ${isOn ? 'checked' : ''} onchange="setDailyAlert('${which}', this.checked)"></li>`);
    const others = (on ? savedStops() : []).filter(saved => saved.stopIndex !== boardingStop(chosenStop, saved.direction)).map(({ id, direction, stopIndex, stopsAway }) => `
        <li><b>${plainStopName(stopIndex)}, ${direction === 'Westbound' ? 'WB' : 'EB'} at ${stopsAway} Stops</b><button type="button" onclick="removeStopAlert('${id}')">Remove</button></li>`);
    list.innerHTML = [...others, ...switches].join('');
    drawAlertAsk();
    drawMyBar();
}

let tokenArrived = null;
async function initAlerts() {
    if (!document.getElementById('alert-list')) return;
    renderAlerts();
    const push = getPushPlugin();
    if (!push) return;

    push.addListener('registration', async (token) => {
        await saveSubscription(token.value, alertsWanted());
        tokenArrived?.(token.value);
    });
    push.addListener('registrationError', (err) => {
        console.error('Push registration error:', err);
        tokenArrived?.(null);
        setAlertStatus('Could not set up alerts on this phone. Try again later.', true);
    });
    // A tap on an alert, or an alert arriving while the app is open: refresh the live data.
    push.addListener('pushNotificationReceived', () => refreshData());
    push.addListener('pushNotificationActionPerformed', () => { showTab('now'); refreshData(); });

    if (alertsWanted()) {
        // Re-register on every launch so the phone's token stays current.
        try {
            const perm = await push.checkPermissions();
            if (perm.receive === 'granted') await push.register();
            else setAlertStatus(ALERTS_OFF_IN_SETTINGS, true);
        } catch (e) {
            console.error('Alert init error:', e);
        }
    }
}

// Asks for permission the first time anything is set. True once this phone can get alerts.
async function turnOnAlerts() {
    const push = getPushPlugin();
    if (!push) { setAlertStatus('Alerts work in the iPhone app.', true); return false; }
    try {
        let perm = await push.checkPermissions();
        if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') perm = await push.requestPermissions();
        if (perm.receive !== 'granted') { setAlertStatus(ALERTS_OFF_IN_SETTINGS, true); return false; }
        if (alertsWanted() && localStorage.getItem(PUSH_TOKEN_KEY)) return true;
        if (!alertsWanted()) saveAlertOptions({ first: false, each: false, stop: false }); // starting fresh
        localStorage.setItem(ALERT_PREF_KEY, 'on');
        const token = new Promise((done) => { tokenArrived = done; setTimeout(() => done(null), 10000); });
        await push.register(); // the 'registration' listener saves the token
        if (await token) return true;
        setAlertStatus('Could not set up alerts on this phone. Try again later.', true);
    } catch (e) {
        console.error('Alert setup error:', e);
        setAlertStatus('Could not set up alerts. Try again later.', true);
    }
    if (!anyAlertSet()) localStorage.setItem(ALERT_PREF_KEY, 'off');
    return false;
}

// Day's first trolley, or each new one. Each new one covers the first, so only one is on.
async function setDailyAlert(which, on) {
    setAlertStatus('');
    if (on && !(await turnOnAlerts())) { renderAlerts(); return; }
    saveAlertOptions({ first: on && which === 'first', each: on && which === 'each', stop: savedStops().length > 0 });
    renderAlerts();
    await sendAlertChoice();
}

// Tells the server what this phone wants, and turns alerts off once nothing is set.
async function sendAlertChoice() {
    const any = anyAlertSet();
    localStorage.setItem(ALERT_PREF_KEY, any ? 'on' : 'off');
    const token = localStorage.getItem(PUSH_TOKEN_KEY);
    if (token) await saveSubscription(token, any);
}

async function saveSubscription(token, enabled) {
    localStorage.setItem(PUSH_TOKEN_KEY, token);
    try {
        const res = await fetch(`${FUNCTIONS_BASE}/push-subscription`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, platform: 'ios', enabled, alertMode: alertMode() })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (e) {
        console.error('Subscription save error:', e);
        setAlertStatus('Could not reach the server to save your alert setting. It will retry next time you open the app.', true);
    }
}

// ---------- Saved stops (option 3). Many per phone: any direction, any stop. ----------

function savedStops() {
    try { const l = JSON.parse(localStorage.getItem(SAVED_STOPS_KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; }
}

function setSavedStops(list) {
    localStorage.setItem(SAVED_STOPS_KEY, JSON.stringify(list));
}

// Readable stop name for the picker: prefer the "Girard Av & ..." entry for that stop.
function stopDisplayName(index) {
    const simple = G_LINE_STOPS_SIMPLE[index];
    if (!simple) return '';
    const matches = G_LINE_STOPS_FULL.filter(st => st.shortName === simple.shortName);
    const preferred = matches.find(st => /Girard/.test(st.name)) || matches[0];
    return preferred ? preferred.name : simple.name;
}

// "Alert Me" on one direction asks one thing: how many stops away. The answer saves it.
let alertAsk = null;
let alertSaving = false;
function askAlert(direction) {
    alertAsk = alertAsk === direction ? null : direction;
    renderAlerts();
}
function drawAlertAsk(message = '') {
    const box = document.getElementById('alert-ask');
    if (!box) return;
    box.hidden = !alertAsk;
    if (box.hidden) return;
    const stop = boardingStop(chosenStop, alertAsk);
    const saved = alertFor(alertAsk, stop);
    box.className = `alert-ask ${alertAsk === 'Westbound' ? 'west' : 'east'}`;
    box.innerHTML = `<p>${message || `How many stops from ${plainStopName(stop)}?`}</p>
        <div>${[3, 5, 8, 10].map(n => `<button type="button" class="${saved?.stopsAway === n ? 'on' : ''}" ${alertSaving ? 'disabled' : ''} onclick="saveStopAlert('${alertAsk}', ${n})">${n}</button>`).join('')}</div>
        ${saved ? `<button type="button" class="off" onclick="removeStopAlert('${saved.id}')">Turn Off</button>` : ''}`;
}

async function saveStopAlert(direction, stopsAway) {
    const stopIndex = boardingStop(chosenStop, direction);
    alertSaving = true;
    drawAlertAsk('Saving...');
    const ready = await turnOnAlerts();
    let problem = ready ? '' : (document.getElementById('alert-status').textContent || 'Could not save right now. Try again in a moment.');
    if (ready) {
        try {
            const res = await fetch(`${FUNCTIONS_BASE}/push-stop-alert`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: localStorage.getItem(PUSH_TOKEN_KEY), direction, stopIndex, stopName: stopDisplayName(stopIndex), stopsAway, enabled: true })
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const saved = await res.json();
            const others = savedStops().filter(st => !(st.direction === direction && st.stopIndex === stopIndex));
            setSavedStops([...others, { id: String(saved.id || `${direction}:${stopIndex}`), direction, stopIndex, stopsAway }]);
            await sendAlertChoice();
        } catch (e) {
            console.error('Stop alert save error:', e);
            problem = 'Could not save right now. Try again in a moment.';
        }
    }
    alertSaving = false;
    if (problem) { drawAlertAsk(problem); return; }
    alertAsk = null;
    renderAlerts();
    setTimeout(() => openMyStop(false), 700); // long enough to see it set, then out of the way
}

async function removeStopAlert(id) {
    const token = localStorage.getItem(PUSH_TOKEN_KEY);
    const target = savedStops().find(st => String(st.id) === String(id));
    setSavedStops(savedStops().filter(st => String(st.id) !== String(id)));
    alertAsk = null;
    renderAlerts();
    if (!token || !target) return;
    try {
        await fetch(`${FUNCTIONS_BASE}/push-stop-alert`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, direction: target.direction, stopIndex: target.stopIndex, enabled: false })
        });
    } catch (e) {
        console.error('Stop alert remove error:', e);
    }
    await sendAlertChoice();
}

// ---------- App promo on the website (added 2026-08-16). Shows once the App Store listing exists. ----------
(function () {
    if (IS_NATIVE) return;
    const promo = document.getElementById('app-promo');
    if (!promo) return;
    const CACHE = 'pcc_app_live';
    if (localStorage.getItem(CACHE) === 'yes') { promo.hidden = false; return; }
    // Apple's public lookup answers with the app record only when it is live in the store.
    // 2026-08-19: country must be uppercase US. Lowercase "us" answered 0 results for hours after release while "US" answered 1, so the button stayed hidden. Do not lowercase this.
    fetch('https://itunes.apple.com/lookup?id=6802036569&country=US')
        .then(r => r.json())
        .then(d => {
            if (d && d.resultCount > 0) {
                localStorage.setItem(CACHE, 'yes');
                promo.hidden = false;
            }
        })
        .catch(() => { /* not live yet, or offline: stay hidden */ });
})();

// ---------- Share (added 2026-08-16). Native share sheet in the app; Web Share or copy link on the site. ----------
const APP_STORE_URL = 'https://apps.apple.com/app/id6802036569';
const SHARE_TEXT = "Philly Trolleys: see where SEPTA's vintage PCC Trolleys are running right now, and get alerts when they roll out.";

async function sharePhillyTrolleys() {
    const status = document.getElementById('share-status');
    const say = (t) => { if (status) status.textContent = t; };
    const cap = window.Capacitor;
    const sharePlugin = cap && cap.Plugins && cap.Plugins.Share;
    try {
        if (IS_NATIVE && sharePlugin) {
            await sharePlugin.share({ title: 'Philly Trolleys', text: SHARE_TEXT, url: APP_STORE_URL, dialogTitle: 'Share Philly Trolleys' });
            return;
        }
        if (navigator.share) {
            await navigator.share({ title: 'Philly Trolleys', text: SHARE_TEXT, url: APP_STORE_URL });
            return;
        }
        await navigator.clipboard.writeText(`${SHARE_TEXT} ${APP_STORE_URL}`);
        say('Link copied. Paste it anywhere.');
    } catch (e) {
        if (e && (e.name === 'AbortError' || /cancel/i.test(String(e.message || '')))) return; // user closed the sheet
        console.error('Share error:', e);
        say(`Share this link: ${APP_STORE_URL}`);
    }
}

// ---------- Tabs along the bottom (website 2026-09-16, iPhone app 2026-12-22). ----------
// One screen per job. Fellow Trackers shows only on the website. Alerts sit in the Choose a Stop tile in the iPhone app.
const TAB_KEY = 'site_tab';
function showTab(name) {
    document.querySelectorAll('[data-tab]').forEach((el) => {
        if (el.classList.contains('site-tab')) {
            const on = el.dataset.tab === name;
            el.classList.toggle('active', on);
            el.setAttribute('aria-selected', on ? 'true' : 'false');
        } else {
            el.classList.toggle('tab-visible', el.dataset.tab.split(' ').includes(name));
        }
    });
    if (name === 'stats') {
        const content = document.getElementById('stats-content');
        if (content) content.hidden = false;
        if (!statsLoaded) loadStats();
    }
    document.body.dataset.screen = name;
    window.scrollTo(0, 0);
    // The first screen has a light sky behind the clock and battery, Directions the yellow band; the others are dark.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', name === 'now' ? '#cfe6ea' : name === 'ride' ? '#f5ce02' : '#0D2818');
    const bars = window.Capacitor?.Plugins?.SystemBars; // iPhone app only
    if (bars) bars.setStyle({ style: name === 'now' || name === 'ride' ? 'LIGHT' : 'DARK' }).catch(() => {});
    dockHeader();
    try { localStorage.setItem(TAB_KEY, name); } catch (_) {}
}
(function initTabs() {
    const bar = document.getElementById('site-tabs');
    if (!bar) return;
    document.body.classList.add('tabbed');
    bar.hidden = false;
    if (IS_NATIVE) { // the app always opens on what is running now
        showTab('now');
        return;
    }
    // Website: analytics subsections start collapsed so the tab is not a wall.
    ['subsection-usual', 'subsection-history'].forEach((id) => {
        const sub = document.getElementById(id);
        if (!sub) return;
        sub.classList.remove('expanded');
        const btn = sub.querySelector('.subsection-toggle');
        if (btn) btn.setAttribute('aria-expanded', 'false');
    });
    let saved = null;
    try { saved = localStorage.getItem(TAB_KEY); } catch (_) {}
    showTab(['now', 'ride', 'stats', 'fellow'].includes(saved) ? saved : 'now');
})();

// ---------- Fellow Philly Trolley Trackers (added 2026-09-16). WEB ONLY. ----------
// Shows live visitor counts from this site's own visit log (visitor-stats
// function, cached an hour) and shares the free tracker's URL. The native app
// never runs this: IS_NATIVE returns early and body.native hides the card.
const FELLOW_SHARE_TEXT = "Free Philly Trolley Tracker: see where SEPTA's vintage PCC Trolleys are running right now.";

function renderFellowTrackers(s) {
    const n = (v) => (v == null ? '--' : Number(v).toLocaleString('en-US'));
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('fellow-visits-all', n(s.visitsAllTime));
    set('fellow-people-all', n(s.visitorsAllTime));
    set('fellow-visits-30', n(s.visits30Days));
    set('fellow-people-30', n(s.visitors30Days));
    set('fellow-per-day', s.visitsPerDay30 == null ? '--' : Number(s.visitsPerDay30).toFixed(1));
    set('fellow-returning', n(s.returningVisitors));
    set('fellow-returning-pct', s.returningSharePct == null ? '--' : `${Math.round(s.returningSharePct)}%`);
    const card = document.getElementById('fellow-card');
    if (card) card.hidden = false;
}

async function shareFreeTracker() {
    const status = document.getElementById('fellow-share-status');
    const say = (t) => { if (status) status.textContent = t; };
    try {
        if (navigator.share) {
            await navigator.share({ title: 'Philly Trolley Tracker', text: FELLOW_SHARE_TEXT, url: WEB_ORIGIN });
            return;
        }
        await navigator.clipboard.writeText(`${FELLOW_SHARE_TEXT} ${WEB_ORIGIN}`);
        say('Link copied. Paste it anywhere.');
    } catch (e) {
        if (e && (e.name === 'AbortError' || /cancel/i.test(String(e.message || '')))) return;
        say(`Share this link: ${WEB_ORIGIN}`);
    }
}

(function loadFellowTrackers() {
    if (IS_NATIVE) return;
    fetch(`${FUNCTIONS_BASE}/visitor-stats`)
        .then((r) => (r.ok ? r.json() : null))
        .then((s) => { if (s && s.visitsAllTime > 0) renderFellowTrackers(s); })
        .catch(() => { /* stays hidden */ });
})();

// ==========================================
// Simple Analytics - Log page visits
// ==========================================

(function() {
    // The native app does not log visits; the App Store reports its own usage. (2026-08-15)
    if (IS_NATIVE) return;

    // Only log once per session to avoid over-counting refreshes
    if (sessionStorage.getItem('visit_logged')) return;

    // Get or create a persistent visitor ID (anonymous, just for counting uniques)
    let visitorId = localStorage.getItem('visitor_id');
    if (!visitorId) {
        visitorId = crypto.randomUUID();
        localStorage.setItem('visitor_id', visitorId);
    }

    // Log the visit (fire and forget, don't wait for response)
    fetch('/.netlify/functions/log-visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorId })
    })
        .then(() => sessionStorage.setItem('visit_logged', 'true'))
        .catch(() => {}); // Silently ignore errors
})();
