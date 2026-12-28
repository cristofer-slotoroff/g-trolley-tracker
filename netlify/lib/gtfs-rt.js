// gtfs-rt.js - Reads SEPTA's realtime feed files (GTFS Realtime, protocol buffers), without a package. Added 2026-12-28.
// Only the fields the page needs. Field numbers are from https://gtfs.org/documentation/realtime/proto/

const text = new TextDecoder();

// Every field of one message: [number, value]. A value is a number, or the bytes of a string or an inner message.
function* fieldsOf(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let at = 0;
    const varint = () => {
        let value = 0;
        let scale = 1;
        for (;;) {
            const byte = bytes[at++];
            value += (byte & 127) * scale;
            if (byte < 128) return value;
            scale *= 128;
        }
    };
    while (at < bytes.length) {
        const key = varint();
        const kind = key % 8;
        const number = Math.floor(key / 8);
        if (kind === 0) yield [number, varint()];
        else if (kind === 2) { const size = varint(); yield [number, bytes.subarray(at, at + size)]; at += size; }
        else if (kind === 5) { yield [number, view.getFloat32(at, true)]; at += 4; }
        else if (kind === 1) { yield [number, view.getFloat64(at, true)]; at += 8; }
        else throw new Error(`Unknown field kind ${kind}`);
    }
}
const first = (bytes, wanted) => { for (const [number, value] of fieldsOf(bytes)) if (number === wanted) return value; return undefined; };
const string = (value) => (value instanceof Uint8Array ? text.decode(value) : '');

function* entities(bytes, kind) {
    for (const [number, entity] of fieldsOf(bytes)) {
        if (number !== 2) continue;
        const inner = first(entity, kind);
        if (inner) yield inner;
    }
}
function readTrip(bytes) {
    const trip = Object.fromEntries(fieldsOf(bytes));
    return { id: string(trip[1]), route: string(trip[5]), canceled: trip[4] === 3 };
}

// The TripUpdates file: [{ id, route, canceled, car, stops: [[stop number, time in seconds], ...] }], the stops still ahead.
export function readTripUpdates(bytes, wanted) {
    const trips = [];
    for (const update of entities(bytes, 3)) {
        const trip = readTrip(first(update, 1) || new Uint8Array());
        if (!wanted(trip.route)) continue;
        const stops = [];
        let car = '';
        for (const [number, value] of fieldsOf(update)) {
            if (number === 3) car = string(first(value, 1));
            if (number !== 2) continue;
            const stop = Object.fromEntries(fieldsOf(value));
            if (stop[5]) continue; // skipped, or no data
            const when = [stop[2], stop[3]].map(event => event && first(event, 2)).find(Boolean);
            if (when) stops.push([string(stop[4]), when]);
        }
        trips.push({ ...trip, car, stops });
    }
    return trips;
}

// The VehiclePositions file: { car number: { trip, stop, at, seen } }. stop is where it is, or the one it reaches next.
export function readVehicles(bytes, wanted) {
    const cars = {};
    for (const vehicle of entities(bytes, 4)) {
        const parts = Object.fromEntries(fieldsOf(vehicle));
        const trip = readTrip(parts[1] || new Uint8Array());
        if (!wanted(trip.route)) continue;
        const number = parts[8] && string(first(parts[8], 1));
        if (number) cars[number] = { trip: trip.id, stop: string(parts[7]), at: parts[4] === 1, seen: parts[5] || 0 };
    }
    return cars;
}
