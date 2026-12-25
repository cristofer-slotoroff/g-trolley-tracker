// stop-alerts-now.js - The same look as stop-alerts.js, on request. Added 2026-12-25.
// The database's timer asks every 20 seconds while a trolley is out (supabase/stop-alerts-timer.sql), because a
// Netlify schedule cannot go below a minute. Anyone may ask: it only does what the schedule does, and answers with a count.

import { createClient } from '@supabase/supabase-js';
import { lookAtTheLine } from '../lib/alerts.js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
const LEAST_GAP_MS = 10000;
let lastLook = 0;

export const handler = async () => {
    if (Date.now() - lastLook < LEAST_GAP_MS) return { statusCode: 200, body: '{"skipped":true}' };
    lastLook = Date.now();
    return lookAtTheLine(supabase, 0.2);
};
