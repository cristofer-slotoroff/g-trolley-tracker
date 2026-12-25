// stop-alerts.js - Every minute: is a PCC trolley as close to a rider's stop as they asked? Added 2026-12-25.
// Reads SEPTA's small G Line feed and leaves the database alone unless a trolley is out.

import { createClient } from '@supabase/supabase-js';
import { runStopAlerts, trolleysIn } from '../lib/alerts.js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

export const handler = async () => {
    try {
        const response = await fetch('https://www3.septa.org/api/TransitView/index.php?route=G1', {
            headers: { 'Accept': 'application/json', 'User-Agent': 'PCC-Trolley-Tracker/1.0' }, signal: AbortSignal.timeout(8000)
        });
        if (!response.ok) throw new Error(`SEPTA answered ${response.status}`);
        const vehicles = trolleysIn((await response.json()).bus || []);
        await runStopAlerts({ supabase, vehicles, observedAt: new Date() });
        return { statusCode: 200, body: JSON.stringify({ trolleys: vehicles.length }) };
    } catch (error) {
        console.error('Stop alerts: this minute was skipped:', error.message);
        return { statusCode: 500, body: '' };
    }
};

export const config = { schedule: '* * * * *' };
