// The map view: Leaflet, clustering, and the three-state "where I am" button.
// It draws whatever list app.js hands it; it never decides what passes a filter.

import { t } from './i18n.js?v=0.12.0';

let map = null, layer = null, markers = new Map(), onPick = () => {}, pendingFit = null;

export function initMap(pick) {
  onPick = pick;
  map = L.map('map', { worldCopyJump: true }).setView([40, -3], 5);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; OpenStreetMap contributors',
  }).addTo(map);
  layer = L.markerClusterGroup({
    maxClusterRadius: 42, showCoverageOnHover: false,
    iconCreateFunction(cluster) {
      const n = cluster.getChildCount(), size = n >= 20 ? 44 : n >= 5 ? 37 : 32;
      // A heart hidden inside a cluster would be invisible until you zoomed in: the number wears the ring.
      const hearted = cluster.getAllChildMarkers().some(marker => marker.options.hearted);
      return L.divIcon({ className: `cluster-marker${hearted ? ' hearted' : ''}`, html: `<span>${n}</span>`, iconSize: [size, size] });
    },
  }).addTo(map);
  // A map born in a hidden tab or pane measures zero, and a fit computed on zero lands on zoom 0
  // showing the whole world. So the size is recomputed whenever the box changes, and a fit that
  // could not be done yet is kept and done the moment the map has a real size.
  new ResizeObserver(() => { map.invalidateSize(); applyFit(); }).observe(document.getElementById('map'));
  map.on('dragstart', () => { if (meWatch != null && meFollow) { meFollow = false; meState(); } });
  document.getElementById('locate').addEventListener('click', toggleMe);
  meState();
}

// colorOf already paints a crossed item grey; markOf adds the red ring of a heart.
export function drawMap(items, colorOf, fit = false, markOf = () => '') {
  layer.clearLayers(); markers.clear();
  const placed = items.filter(it => it.lat != null && it.lon != null);
  for (const it of placed) {
    const marker = L.marker([it.lat, it.lon], {
      title: it.name, hearted: markOf(it) === 'heart',
      icon: L.divIcon({ className: 'pin', html: `<span class="${markOf(it)}" style="background:${colorOf(it)}"></span>`, iconSize: [18, 18], iconAnchor: [9, 9] }),
    });
    marker.bindTooltip(it.name, { direction: 'top', offset: [0, -8] });
    marker.on('click', () => onPick(it.id));
    markers.set(it.id, marker); layer.addLayer(marker);
  }
  if (fit && placed.length) { pendingFit = L.latLngBounds(placed.map(it => [it.lat, it.lon])).pad(0.1); applyFit(); }
  return placed.length;
}

function applyFit() {
  const size = map.getSize();
  if (!pendingFit || !size.x || !size.y) return;
  map.fitBounds(pendingFit, { animate: false });
  pendingFit = null;
}

export function focusItem(id) {
  const marker = markers.get(id);
  if (marker) layer.zoomToShowLayer(marker, () => map.setView(marker.getLatLng(), Math.max(map.getZoom(), 14)));
}

// --- where I am ---------------------------------------------------------------
// Three states, because two was a lie: off, following, and watching without chasing (you panned
// away to look at something). The button says which one it is in and what the next tap will do.
let meWatch = null, meDot = null, meHalo = null, meFollow = false;

function meState() {
  const btn = document.getElementById('locate');
  btn.textContent = '📍 ' + (meWatch == null ? t('Where I am') : meFollow ? t('Following') : t('Re-centre'));
  btn.classList.toggle('active', meWatch != null);
}
export const relabelMap = meState;   // the language changed: say the same thing in the other one
function stopMe() {
  navigator.geolocation.clearWatch(meWatch);
  meWatch = null; meFollow = false;
  if (meDot) { map.removeLayer(meDot); map.removeLayer(meHalo); }
  meDot = meHalo = null; meState();
}
function toggleMe() {
  const btn = document.getElementById('locate');
  // Panned away with the dot still live: the obvious next tap is "take me back", not "stop".
  if (meWatch != null && !meFollow && meDot) { meFollow = true; map.setView(meDot.getLatLng(), Math.max(map.getZoom(), 14)); return meState(); }
  if (meWatch != null) return stopMe();
  if (!navigator.geolocation) { btn.textContent = '📍 ' + t('Not available'); return; }
  btn.textContent = '📍 ' + t('Locating…');
  let first = true, last = null;
  meFollow = true;
  meWatch = navigator.geolocation.watchPosition(pos => {
    const { latitude: lat, longitude: lon, accuracy } = pos.coords;
    if (!meDot) {
      meHalo = L.circle([lat, lon], { radius: accuracy || 0, color: '#2f6fd0', weight: 1, fillOpacity: .12, interactive: false }).addTo(map);
      meDot = L.circleMarker([lat, lon], { radius: 7, color: '#fff', weight: 3, fillColor: '#2f6fd0', fillOpacity: 1 }).addTo(map);
    } else { meDot.setLatLng([lat, lon]); meHalo.setLatLng([lat, lon]).setRadius(accuracy || 0); }
    meHalo.setStyle({ color: '#2f6fd0', fillColor: '#2f6fd0' });
    meState();
    if (first) { first = false; last = [lat, lon]; return map.fitBounds(L.latLng(lat, lon).toBounds(4000)); }
    // Walking: follow only after 20 m, a phone reports a position every second.
    if (meFollow && map.distance(last, [lat, lon]) > 20) { last = [lat, lon]; map.panTo(last); }
  }, err => {
    // Only a refusal ends it. In the street the GPS times out all the time; the last dot stays
    // and its halo turns grey to say it is not current.
    if (err.code === 1) { stopMe(); btn.textContent = '📍 ' + t('Permission denied'); }
    else if (meHalo) meHalo.setStyle({ color: '#9a958a', fillColor: '#9a958a' });
  }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 });
}
