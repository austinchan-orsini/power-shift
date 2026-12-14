// Scroll story. Scrollama tells us which step is in view and, for the tall
// steps, how far through it the reader has scrolled. That progress becomes
// the year, so the charts grow from 2025 to 2050 as you scroll.

import {
  makeMap, addStates, markerStyle, radiusFor, zoomScale, reducedMotion,
  NEW_ENGLAND_BOUNDS, BOSTON_VIEW, BOSTON_ROOFTOP,
} from "./plants.js";
import { mixChart, co2Chart } from "./charts.js";
import { getScenarios, getScenario, rowFor, START, END } from "./model.js";
import { FUEL, FUELS } from "./fuels.js";

const SEABROOK = "6115", MILLSTONE = "566", MYSTIC = "1588-closed";
const KENDALL = "1595", MATEP = "10883";
const VINEYARD = "63093", REVOLUTION = "65500", NECEC = "necec";

// What the map shows at each step. `focus` decides which circles stay at full
// strength; everything else fades so the eye goes to the right place.
const MAP_STEPS = {
  region: { bounds: NEW_ENGLAND_BOUNDS, focus: () => true },
  nuclear: { bounds: [[41.15, -72.6], [43.1, -70.5]], focus: (p) => p.category === "nuclear", labels: [SEABROOK, MILLSTONE] },
  gas: { bounds: NEW_ENGLAND_BOUNDS, focus: (p) => p.category === "gas" },
  mystic: { center: [42.375, -71.075], zoom: 12, focus: (p) => p.id === MYSTIC, labels: [MYSTIC], showClosed: [MYSTIC] },
  boston: { ...BOSTON_VIEW, focus: (p) => [KENDALL, MATEP, BOSTON_ROOFTOP.id].includes(p.id), labels: [KENDALL, MATEP, BOSTON_ROOFTOP.id], rooftop: true },
  new: { bounds: [[40.9, -71.6], [44.3, -69.6]], focus: (p) => [VINEYARD, REVOLUTION, NECEC].includes(p.id), labels: [VINEYARD, REVOLUTION, NECEC] },
};

const SHORT_LABEL = {
  [MILLSTONE]: "Millstone", [SEABROOK]: "Seabrook", [MYSTIC]: "Mystic (closed)",
  [KENDALL]: "Kendall Square Station", [MATEP]: "Medical Area plant",
  [VINEYARD]: "Vineyard Wind 1", [REVOLUTION]: "Revolution Wind", [NECEC]: "NECEC line",
  [BOSTON_ROOFTOP.id]: "Boston rooftop solar (est.)",
};

export function initStory({ plants, states }) {
  const stage = document.getElementById("stage");
  const caption = { year: document.getElementById("caption-year"), line: document.getElementById("caption-line") };
  const mixEl = document.getElementById("story-mix");
  const co2El = document.getElementById("story-co2");
  mixEl.classList.add("chart");
  co2El.classList.add("chart");
  buildKey(document.getElementById("stage-key"));

  // ---------- Map ----------
  const map = makeMap(document.getElementById("story-map"), {
    zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false,
    boxZoom: false, keyboard: false, touchZoom: false,
  });
  addStates(map, states);

  const markers = plants.map((p) => {
    const m = L.circleMarker(p.latlng, { ...markerStyle(p), interactive: false });
    m.plant = p;
    if (p.status === "operating") m.addTo(map);
    return m;
  });
  const rooftop = {
    plant: { id: BOSTON_ROOFTOP.id, category: "solar", status: "operating", mw: BOSTON_ROOFTOP.mw },
    marker: L.circleMarker(BOSTON_ROOFTOP.latlng, { radius: 4, color: "#1c2530", weight: 1, fillColor: FUEL.solar.color, fillOpacity: 1, interactive: false }),
    potential: L.circleMarker(BOSTON_ROOFTOP.latlng, { radius: 40, color: FUEL.solar.color, weight: 2, dashArray: "5 4", fill: false, interactive: false }),
  };
  rooftop.marker.plant = rooftop.plant;

  function resize() {
    const s = zoomScale(map);
    for (const m of markers) m.setRadius(radiusFor(m.plant.mw, s));
    rooftop.marker.setRadius(radiusFor(BOSTON_ROOFTOP.mw, s));
    rooftop.potential.setRadius(radiusFor(BOSTON_ROOFTOP.potentialMw, s));
    refreshLabels();
  }
  map.on("zoomend", resize);

  let mapStep = null;
  function refreshLabels() {
    const cfg = MAP_STEPS[mapStep];
    for (const m of [...markers, rooftop.marker]) {
      m.unbindTooltip();
      if (cfg?.labels?.includes(m.plant.id)) {
        m.bindTooltip(SHORT_LABEL[m.plant.id] ?? m.plant.name, {
          permanent: true, direction: "right", className: "plant-label",
          // The rooftop label sits outside the dashed "potential" circle around it.
          offset: [(m === rooftop.marker ? rooftop.potential.getRadius() : m.getRadius()) + 2, 0],
        }).openTooltip();
      }
    }
  }

  function showMapStep(key) {
    if (key === mapStep) return;
    mapStep = key;
    const cfg = MAP_STEPS[key];
    for (const m of markers) {
      const p = m.plant;
      const visible = p.status === "operating" || cfg.showClosed?.includes(p.id);
      if (!visible) { m.remove(); continue; }
      m.addTo(map);
      const base = markerStyle(p);
      const k = cfg.focus(p) ? 1 : 0.1;
      m.setStyle({ fillOpacity: base.fillOpacity * k, opacity: base.opacity * k });
      if (k === 1) m.bringToFront();
    }
    if (cfg.rooftop) { rooftop.potential.addTo(map); rooftop.marker.addTo(map); }
    else { rooftop.potential.remove(); rooftop.marker.remove(); }

    const animate = !reducedMotion();
    const opts = { animate, duration: 1.6, padding: [30, 30] };
    if (cfg.bounds) animate ? map.flyToBounds(cfg.bounds, opts) : map.fitBounds(cfg.bounds, opts);
    else animate ? map.flyTo(cfg.center, cfg.zoom, opts) : map.setView(cfg.center, cfg.zoom, { animate: false });
    resize();
  }

  // ---------- Charts ----------
  const state = { layer: "map", step: "region", year: START };
  let frame = 0;
  function draw() {
    frame = 0;
    if (state.layer === "mix") {
      const scn = getScenario(state.scenario ?? "trends");
      const single = state.step === "start";
      mixChart(mixEl, scn, { upTo: single ? START : state.year, single });
      const r = rowFor(scn, Math.floor(state.year));
      caption.year.textContent = single ? "2025" : Math.floor(state.year);
      caption.line.innerHTML = single
        ? `Today: ${pct(r.carbonFreeShare)} carbon-free, ${r.co2.toFixed(1)} million tons of CO<sub>2</sub>`
        : `${scn.name}: ${pct(r.carbonFreeShare)} carbon-free, ${r.co2.toFixed(1)} million tons of CO<sub>2</sub>`;
    } else if (state.layer === "co2") {
      const all = getScenarios();
      co2Chart(co2El, all, { upTo: state.year });
      const y = Math.floor(state.year);
      const vals = all.map((s) => rowFor(s, y).co2);
      caption.year.textContent = y;
      caption.line.innerHTML = `Gap between the paths: ${(Math.max(...vals) - Math.min(...vals)).toFixed(1)} million tons of CO<sub>2</sub>`;
    }
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };

  // ---------- Scroll ----------
  const scroller = scrollama();
  const phone = () => window.matchMedia("(max-width: 860px)").matches;

  function enter({ element, direction }) {
    const { step, layer, scenario } = element.dataset;
    state.step = step;
    state.layer = layer;
    state.scenario = scenario;
    stage.dataset.layer = layer;
    if (layer === "map") showMapStep(step);
    if (element.classList.contains("step--tall")) state.year = direction === "up" ? END : START;
    else state.year = START;
    schedule();
  }

  function progress({ element, progress: p }) {
    if (!element.classList.contains("step--tall")) return;
    // Reach 2050 a little before the step ends so the finished chart gets a moment on screen.
    const t = Math.min(1, Math.max(0, (p - 0.04) / 0.78));
    state.year = START + t * (END - START);
    schedule();
  }

  scroller
    .setup({ step: ".story .step", offset: phone() ? 0.78 : 0.6, progress: true })
    .onStepEnter(enter)
    .onStepProgress(progress);

  showMapStep("region");

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      scroller.resize();
      map.invalidateSize();
      const cfg = MAP_STEPS[mapStep];
      if (cfg.bounds) map.fitBounds(cfg.bounds, { animate: false, padding: [30, 30] });
      else map.setView(cfg.center, cfg.zoom, { animate: false });
      schedule();
    }, 150);
  });
}

const pct = (x) => `${Math.round(x * 100)}%`;

// Fuel key for the story map, so readers can tell the circle colors apart.
// Gas goes first because it's the color the story talks about most.
function buildKey(el) {
  const order = ["gas", "nuclear", "hydro", "imports", "wind", "solar", "other"];
  const items = order.map((k) => `<li><span class="dot" style="background:${FUEL[k].color}"></span>${FUEL[k].label}</li>`);
  items.push(`<li><span class="dot dot--closed"></span>Closed</li>`);
  el.innerHTML = items.join("");
}
