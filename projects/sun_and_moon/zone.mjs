// The time zone of a point, worked out in the browser: the position is sent nowhere.
// Approximate near a border (the table is small), so the page keeps the drop-down to correct it.
import lookup from './vendor/tz-lookup.mjs?v=0.11.3';

// Null when the browser does not know the zone.
export function known(zone) { try { return zone ? (new Intl.DateTimeFormat('en', { timeZone: zone }), zone) : null; } catch { return null; } }
export function zoneAt(lat, lon) { try { return known(lookup(lat, lon)) || 'UTC'; } catch { return 'UTC'; } }
export const deviceZone = () => known(Intl.DateTimeFormat().resolvedOptions().timeZone);
