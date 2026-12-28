// metro-live.js - Live cars on the T, D and M lines, for Directions. Added 2026-12-28. What it holds: see lib/metro.js.

import { liveTrips } from '../lib/metro.js';

export const handler = async () => {
    const headers = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' };
    try {
        const trips = await liveTrips();
        return { statusCode: 200, headers: { ...headers, 'Cache-Control': 'public, max-age=15' }, body: JSON.stringify({ ok: true, trips }) };
    } catch (error) {
        console.error('Live cars:', error.message);
        return { statusCode: 200, headers: { ...headers, 'Cache-Control': 'no-store' }, body: JSON.stringify({ ok: false, trips: {} }) };
    }
};
