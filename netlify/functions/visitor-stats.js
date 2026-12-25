// visitor-stats.js - public visitor counts for the "Fellow Philly Trolley
// Trackers" card on the WEBSITE, now Trolley Riders (added 2026-09-16). Reads one row from the
// visitor_public_stats view (supabase/analytics-views.sql). Counts only, no
// per-person data. Cached an hour at the edge.

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);

// Average number of different visitors in a day, over the last 30 days, Philadelphia time.
async function visitorsPerDay() {
    const since = new Date(Date.now() - 30 * 86400000).toISOString();
    const seen = new Set();
    for (let from = 0; ; from += 1000) { // the database hands over 1,000 rows at a time
        const { data, error } = await supabase.from('page_views').select('visitor_id, visited_at')
            .gte('visited_at', since).not('visitor_id', 'is', null).order('visited_at').range(from, from + 999);
        if (error) throw error;
        for (const row of data) seen.add(`${row.visitor_id} ${new Date(row.visited_at).toLocaleDateString('en-CA', { timeZone: 'America/New_York' })}`);
        if (data.length < 1000) return Math.round(seen.size / 3) / 10;
    }
}

export const handler = async (event) => {
    const headers = {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=3600'
    };
    if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
    try {
        const [{ data, error }, visitorsPerDay30] = await Promise.all([
            supabase.from('visitor_public_stats').select('*').single(),
            visitorsPerDay().catch((e) => { console.error('visitor-stats, per day:', e.message); return null; })
        ]);
        if (error) throw error;
        return {
            statusCode: 200, headers,
            body: JSON.stringify({
                visitsAllTime: data.visits_all_time,
                visitorsAllTime: data.visitors_all_time,
                visits30Days: data.visits_30_days,
                visitors30Days: data.visitors_30_days,
                visitsPerDay30: data.visits_per_day_30,
                visitorsPerDay30,
                returningVisitors: data.returning_visitors,
                returningSharePct: data.returning_share_pct
            })
        };
    } catch (e) {
        console.error('visitor-stats error:', e.message);
        return { statusCode: 500, headers: { ...headers, 'Cache-Control': 'no-store' }, body: JSON.stringify({ error: 'unavailable' }) };
    }
};
