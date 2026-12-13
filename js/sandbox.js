// "Try it yourself": pick a path and a year, and everything on the right
// (readout sentence, charts, table) follows.

import { getScenarios, getScenario, rowFor, START, END } from "./model.js";
import { mixChart, co2Chart } from "./charts.js";
import { FUELS } from "./fuels.js";

// Fits after "In 2040, ..." in the readout sentence.
const CLAUSE = {
  trends: "if nothing new gets decided",
  plan: "if Massachusetts sticks to its 2050 plan",
  fast: "if wind and solar get built faster than the plan",
};

const MILESTONES = [2025, 2030, 2035, 2040, 2045, 2050];

export function initSandbox() {
  const radios = [...document.querySelectorAll('input[name="path"]')];
  const slider = document.getElementById("year-slider");
  const yearOut = document.getElementById("year-out");
  const play = document.getElementById("play-button");
  const readout = document.getElementById("readout");
  const summary = document.getElementById("path-summary");
  const needs = document.getElementById("path-needs");
  const mixEl = document.getElementById("sandbox-mix");
  const co2El = document.getElementById("sandbox-co2");
  mixEl.classList.add("chart");
  co2El.classList.add("chart");

  const state = { id: radios.find((r) => r.checked).value, year: +slider.value };
  let timer = null;

  function render({ pathChanged = false } = {}) {
    const scn = getScenario(state.id);
    const r = rowFor(scn, state.year);
    yearOut.textContent = state.year;
    readout.innerHTML = sentence(scn, r);
    mixChart(mixEl, scn, { markYear: state.year });
    co2Chart(co2El, getScenarios(), { selected: scn.id, markYear: state.year, compact: true });
    if (pathChanged) {
      summary.textContent = scn.summary;
      needs.replaceChildren(...scn.needs.map((t) => Object.assign(document.createElement("li"), { textContent: t })));
      fillTable(scn);
    }
  }

  radios.forEach((r) => r.addEventListener("change", () => {
    state.id = r.value;
    render({ pathChanged: true });
  }));
  slider.addEventListener("input", () => {
    state.year = +slider.value;
    render();
  });

  function stop() {
    clearInterval(timer);
    timer = null;
    play.textContent = "Play";
    play.setAttribute("aria-pressed", "false");
  }
  play.addEventListener("click", () => {
    if (timer) return stop();
    if (state.year >= END) state.year = START;
    play.textContent = "Pause";
    play.setAttribute("aria-pressed", "true");
    const tick = () => {
      slider.value = state.year;
      render();
      if (state.year >= END) return stop();
      state.year += 1;
    };
    tick();
    timer = setInterval(tick, 350);
  });

  let resizeTimer;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => render(), 100);
  }).observe(mixEl);

  render({ pathChanged: true });
}

function sentence(scn, r) {
  const n = (x) => `<span class="num">${x}</span>`;
  const twh = Math.round(r.total);
  const cf = Math.round(r.carbonFreeShare * 100);
  const gas = Math.round(r.gasShare * 100);
  const co2 = r.co2 < 1 ? r.co2.toFixed(2) : r.co2.toFixed(1);
  if (r.year === START) {
    return `In ${n(2025)}, New England used ${n(twh + " TWh")} of electricity. ${n(cf + "%")} was carbon-free, gas supplied ${n(gas + "%")}, and power plants put out about ${n(co2)} million tons of carbon dioxide.`;
  }
  return `In ${n(r.year)}, ${CLAUSE[scn.id]}, New England would use ${n(twh + " TWh")} of electricity. ${n(cf + "%")} would be carbon-free, gas would supply ${n(gas + "%")}, and power plants would put out about ${n(co2)} million tons of carbon dioxide.`;
}

function fillTable(scn) {
  const table = document.getElementById("numbers-table");
  document.getElementById("numbers-caption").textContent = `${scn.name}: milestone years`;
  const cols = [
    { label: "Year", get: (r) => r.year },
    { label: "Demand", get: (r) => r.total.toFixed(1), n: true },
    ...FUELS.map((f) => ({ label: f.label, get: (r) => r[f.key].toFixed(1), n: true })),
    { label: "Carbon-free", get: (r) => `${Math.round(r.carbonFreeShare * 100)}%`, n: true },
    { label: "CO₂", get: (r) => r.co2.toFixed(1), n: true },
  ];
  table.tHead.innerHTML = `<tr>${cols.map((c) => `<th scope="col"${c.n ? ' class="n"' : ""}>${c.label}</th>`).join("")}</tr>`;
  table.tBodies[0].innerHTML = MILESTONES.map((y) => {
    const r = rowFor(scn, y);
    return `<tr>${cols.map((c, i) => (i === 0 ? `<th scope="row">${c.get(r)}</th>` : `<td class="n">${c.get(r)}</td>`)).join("")}</tr>`;
  }).join("");
}
