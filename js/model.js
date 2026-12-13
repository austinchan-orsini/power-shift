// Scenario math. Milestones are only given every five years, so the years in
// between are straight-line interpolations. Gas is never stored: it is
// whatever demand is left after every other source, which is how a grid
// operator actually uses it.

import { FUELS } from "./fuels.js";

export const START = 2025;
export const END = 2050;
export const YEARS = Array.from({ length: END - START + 1 }, (_, i) => START + i);

let co2Factors = { gas: 0.3924, oil: 0.8 };
let scenarios = [];

export function setScenarios(json) {
  co2Factors = { gas: json.co2.gas_t_per_mwh, oil: json.co2.oil_t_per_mwh };
  scenarios = json.scenarios.map((s) => ({ ...s, rows: YEARS.map((y) => yearRow(s, json.years, y)) }));
  return scenarios;
}

export const getScenarios = () => scenarios;
export const getScenario = (id) => scenarios.find((s) => s.id === id);

function lerp(milestoneYears, values, year) {
  const i = Math.min(milestoneYears.findIndex((y) => y >= year), milestoneYears.length - 1);
  if (i <= 0) return values[0];
  const [y0, y1] = [milestoneYears[i - 1], milestoneYears[i]];
  const t = (year - y0) / (y1 - y0);
  return values[i - 1] + t * (values[i] - values[i - 1]);
}

function yearRow(scn, milestoneYears, year) {
  const m = Object.fromEntries(
    Object.entries(scn.milestones).map(([k, v]) => [k, lerp(milestoneYears, v, year)])
  );
  const nonGas = m.nuclear + m.imports + m.hydro + m.wind + m.solar + m.bio + m.oil + m.other;
  const gas = Math.max(0, m.demand - nonGas);
  const total = nonGas + gas; // equals demand unless clean sources overshoot it
  const carbonFree = m.nuclear + m.imports + m.hydro + m.wind + m.solar;
  return {
    year,
    demand: m.demand,
    total,
    // The seven chart bands. "other" folds trash, wood, oil and the rest together.
    nuclear: m.nuclear,
    imports: m.imports,
    hydro: m.hydro,
    wind: m.wind,
    solar: m.solar,
    other: m.bio + m.oil + m.other,
    gas,
    oil: m.oil,
    carbonFreeShare: carbonFree / total,
    gasShare: gas / total,
    // TWh x t/MWh = million tonnes, because 1 TWh is a million MWh.
    co2: gas * co2Factors.gas + m.oil * co2Factors.oil,
  };
}

export const rowFor = (scn, year) => scn.rows[Math.round(year) - START];

// Long format for Plot's stacked area: one record per year per band.
export function longRows(scn, upTo = END) {
  const out = [];
  for (const r of scn.rows) {
    if (r.year > upTo) break;
    for (const f of FUELS) out.push({ year: r.year, fuel: f.key, twh: r[f.key], scenario: scn.id });
  }
  return out;
}
