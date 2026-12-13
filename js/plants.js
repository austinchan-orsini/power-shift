// Power plant data and the Leaflet pieces both maps share: basemap,
// state outlines, circle markers sized by capacity, and popups.

import { FUEL, colorFor, explainFuel } from "./fuels.js";

export const NEW_ENGLAND_BOUNDS = [[40.95, -73.75], [47.46, -66.9]];
export const BOSTON_VIEW = { center: [42.345, -71.08], zoom: 12 };

// Every small rooftop system in Boston added together, drawn as one circle.
// Placed near the middle of the city; it isn't a real location.
export const BOSTON_ROOFTOP = {
  id: "boston-rooftop",
  name: "Boston rooftop solar",
  latlng: [42.318, -71.085],
  mw: 38.6, // estimate, see sources.html
  potentialMw: 2271, // Mapdwell high-yield rooftop potential
};

// Since Sept. 2026 CARTO only serves its basemap with a (free) key. Request
// one at carto.com/basemaps/apikey (pick non-commercial) and paste it here.
// Without a key, the maps fall back to OpenStreetMap's tiles, faded to gray.
export const CARTO_KEY = "";

const OSM_CREDIT = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function basemap() {
  if (CARTO_KEY) {
    return L.tileLayer(`https://{s}.basemaps.cartocdn.com/rastertiles/light_nolabels/{z}/{x}/{y}{r}.png?key=${CARTO_KEY}`, {
      subdomains: "abcd",
      maxZoom: 18,
      attribution: `${OSM_CREDIT} &copy; <a href="https://carto.com/attributions">CARTO</a>`,
    });
  }
  return L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    className: "tiles--fallback",
    attribution: OSM_CREDIT,
  });
}

export const reducedMotion =() => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export async function loadPlants() {
  const [plants, states] = await Promise.all([
    fetch("data/plants.geojson").then((r) => r.json()),
    fetch("data/new-england.geojson").then((r) => r.json()),
  ]);
  return { plants: plants.features.map((f) => ({ ...f.properties, latlng: [f.geometry.coordinates[1], f.geometry.coordinates[0]] })), states };
}

// Area, not radius, tracks MW, so a plant with twice the capacity looks twice as big.
export const radiusFor = (mw, scale = 1) => Math.max(2, Math.sqrt(mw) * 0.5 * scale);

// Circles grow a little as the map zooms in, so city-level plants stay visible.
export const zoomScale = (map) => Math.min(2.6, Math.pow(2, (map.getZoom() - 7.5) * 0.35));

export function makeMap(el, options = {}) {
  const map = L.map(el, {
    zoomSnap: 0.25,
    attributionControl: true,
    preferCanvas: true,
    ...options,
  });
  // Leaflet's default prefix includes a flag icon; plain text keeps the credit.
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  basemap().addTo(map);
  map.fitBounds(NEW_ENGLAND_BOUNDS, { animate: false });
  return map;
}

// The outline is low-detail, so it gets hidden once you zoom to city level.
export function addStates(map, states) {
  const layer = L.geoJSON(states, {
    interactive: false,
    style: { color: "#56616c", weight: 1, fill: false, opacity: 0.7 },
  });
  const sync = () => (map.getZoom() >= 9 ? layer.remove() : layer.addTo(map));
  map.on("zoomend", sync);
  sync();
  return layer;
}

export function markerStyle(p) {
  if (p.status === "closed") {
    return { radius: radiusFor(p.mw), color: "#8f8f8f", weight: 2, dashArray: "4 3", fillColor: "#8f8f8f", fillOpacity: 0.15, opacity: 1 };
  }
  return { radius: radiusFor(p.mw), color: "#f7f9fa", weight: 1, fillColor: colorFor(p), fillOpacity: 0.78, opacity: 1 };
}

const fmtMW = (mw) => (mw >= 10 ? Math.round(mw).toLocaleString("en-US") : mw.toFixed(1));

function fmtClosed(s) {
  const [y, m, d] = s.split("-").map(Number);
  if (!m) return String(y);
  const month = new Date(y, m - 1, 1).toLocaleString("en-US", { month: "long" });
  return d ? `${month} ${d}, ${y}` : `${month} ${y}`;
}

export function popupHtml(p) {
  const closed = p.status === "closed";
  const dot = `<span class="dot${closed ? " dot--closed" : ""}" style="background:${colorFor(p)}"></span>`;
  const fuel = closed ? `${p.fuel} (closed)` : p.fuel;
  const parts = [p.state, `${fmtMW(p.mw)} MW`];
  if (p.category === "imports") parts[1] = `${fmtMW(p.mw)} MW line`;
  if (p.year) parts.push(p.category === "imports" ? `since ${p.year}` : `opened ${p.year}`);
  if (closed) parts.push(`closed ${fmtClosed(p.closed)}`);
  return `
    <div class="popup__fuel">${dot}${fuel}</div>
    <div class="popup__name">${p.name}</div>
    <p class="popup__meta">${parts.join(", ")}</p>
    ${p.note ? `<p class="popup__note">${p.note}</p>` : ""}
    <p class="popup__explain">${explainFuel(p.fuel)}</p>`;
}

export function fuelLabel(cat) {
  return FUEL[cat].label;
}
