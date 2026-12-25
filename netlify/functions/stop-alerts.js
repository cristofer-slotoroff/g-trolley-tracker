// stop-alerts.js - Every minute: is a PCC trolley as close to a rider's stop as they asked? Added 2026-12-25.
// Also the backup for stop-alerts-now.js. A car is never announced twice: see push_stop_alerts_sent.

import { createClient } from '@supabase/supabase-js';
import { lookAtTheLine } from '../lib/alerts.js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

export const handler = () => lookAtTheLine(supabase, 0.5);

export const config = { schedule: '* * * * *' };
