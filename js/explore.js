// "Find any power plant": a free-roaming map plus a table that doubles as
// the legend and the filter. The table's two bars carry the lesson: how
// much capacity each fuel has versus how much electricity it actually made.

import { makeMap, addStates, markerStyle, radiusFor, zoomScale, popupHtml, NEW_ENGLAND_BOUNDS, BOSTON_VIEW, reducedMotion } from "./plants.js";
import { FUELS, MIX_2025, MIX_2025_ROWS, NEL_2025 } from "./fuels.js";

export function initExplore({ plants, states }) {
  const el = document.getElementById("explore-map");
  const map = makeMap(el, { scrollWheelZoom: false });
  addStates(map, states);

  // Scroll-wheel zoom only once the reader has clicked into the map, so
  // scrolling down the page doesn't get hijacked.
  map.on("click focus", () => map.scrollWheelZoom.enable());
  el.addEventListener("focus", () => map.scrollWheelZoom.enable());
  map.on("mouseout blur", () => map.scrollWheelZoom.disable());
  el.addEventListener("blur", () => map.scrollWheelZoom.disable());

  const groups = Object.fromEntries(FUELS.map((f) => [f.key, L.layerGroup().addTo(map)]));
  const closedGroup = L.layerGroup();

  const markers = plants.map((p) => {
    const m = L.circleMarker(p.latlng, markerStyle(p)).bindPopup(popupHtml(p), { maxWidth: 280 });
    m.plant = p;
    (p.status === "closed" ? closedGroup : groups[p.category]).addLayer(m);
    return m;
  });
  const resize = () => markers.forEach((m) => m.setRadius(radiusFor(m.plant.mw, zoomScale(map))));
  map.on("zoomend", resize);
  resize();

  const operating = plants.filter((p) => p.status === "operating");
  const totalMW = operating.reduce((s, p) => s + p.mw, 0);
  const share2025 = Object.fromEntries(MIX_2025.map((m) => [m.cat, m.share]));

  // Table rows in the same order as the 2025 mix (biggest first), which
  // makes the capacity-versus-electricity contrast easy to scan.
  const order = MIX_2025.map((m) => m.cat);
  const tbody = document.querySelector("#fuel-table tbody");
  for (const key of order) {
    const f = FUELS.find((d) => d.key === key);
    const these = operating.filter((p) => p.category === key);
    const cap = these.reduce((s, p) => s + p.mw, 0) / totalMW;
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td class="fuel-cell"><label><input type="checkbox" checked data-fuel="${key}">
        <span class="dot" style="background:${f.color}"></span>${f.label}</label></td>
      <td class="n">${these.length.toLocaleString("en-US")}</td>
      <td>${bar(cap, f.color)}</td>
      <td>${bar(share2025[key], f.color)}</td>`;
    tbody.append(tr);
  }

  // Oil hides inside "Other", but it's the clearest case of capacity that
  // barely runs, so it gets its own indented row.
  const oil = operating.filter((p) => p.fuel === "Oil");
  const oilGwh = MIX_2025_ROWS.find((r) => r.source === "Oil").gwh;
  const sub = document.createElement("tr");
  sub.className = "subrow";
  sub.innerHTML = `
    <td class="fuel-cell"><span class="subrow__label">of which oil</span></td>
    <td class="n">${oil.length}</td>
    <td>${bar(oil.reduce((s, p) => s + p.mw, 0) / totalMW, FUELS.find((f) => f.key === "other").color)}</td>
    <td>${bar(oilGwh / NEL_2025, FUELS.find((f) => f.key === "other").color)}</td>`;
  tbody.append(sub);

  tbody.addEventListener("change", (e) => {
    const key = e.target.dataset.fuel;
    if (!key) return;
    if (e.target.checked) groups[key].addTo(map);
    else groups[key].remove();
  });

  document.getElementById("show-closed").addEventListener("change", (e) => {
    if (e.target.checked) {
      closedGroup.addTo(map);
      // Behind live plants, so a working peaker at a closed site stays clickable.
      closedGroup.eachLayer((l) => l.bringToBack());
    } else closedGroup.remove();
  });

  const animate = !reducedMotion();
  document.getElementById("show-all").addEventListener("click", () => {
    animate ? map.flyToBounds(NEW_ENGLAND_BOUNDS, { duration: 1.2 }) : map.fitBounds(NEW_ENGLAND_BOUNDS, { animate: false });
  });
  document.getElementById("zoom-boston").addEventListener("click", () => {
    animate ? map.flyTo(BOSTON_VIEW.center, 11, { duration: 1.2 }) : map.setView(BOSTON_VIEW.center, 11, { animate: false });
  });

  new ResizeObserver(() => map.invalidateSize()).observe(el);
}

function bar(share, color) {
  const pct = share * 100;
  const label = pct < 1 ? "<1%" : `${Math.round(pct)}%`;
  return `<span class="share"><span class="share__track"><span class="share__bar" style="display:block;width:${pct}%;background:${color}"></span></span><span class="share__val">${label}</span></span>`;
}
