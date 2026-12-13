// Observable Plot charts. Each function clears its container and draws a
// fresh SVG sized to it; Plot is fast enough at this data size that
// redrawing on every scroll tick is simpler than updating marks in place.

import { FUELS, FUEL } from "./fuels.js";
import { START, END } from "./model.js";

const INK = "#1c2530";
const INK_SOFT = "#56616c";
const PAPER = "#f7f9fa";
const Y_MAX = 240; // fixed so all three paths are comparable
const CO2_MAX = 32;
const KEYS = FUELS.map((f) => f.key);

const baseStyle = {
  fontFamily: '"Barlow Condensed", "Arial Narrow", sans-serif',
  fontSize: "15px",
  color: INK_SOFT,
  background: "transparent",
  overflow: "visible",
};

const fmt1 = (x) => x.toFixed(1);
const yearTick = (d) => String(d);

// Rows up to a (possibly fractional) year. The last point is interpolated so
// the area's leading edge moves smoothly instead of jumping a year at a time.
function clipRows(rows, upTo) {
  const out = rows.filter((r) => r.year <= upTo);
  const next = rows.find((r) => r.year > upTo);
  const prev = out[out.length - 1];
  if (next && prev && upTo > prev.year) {
    const t = (upTo - prev.year) / (next.year - prev.year);
    const mid = { year: upTo };
    for (const k of [...KEYS, "total", "co2"]) mid[k] = prev[k] + t * (next[k] - prev[k]);
    out.push(mid);
  }
  return out;
}

// Spread labels apart so none are closer than `gap` (in data units),
// keeping them inside [lo, hi].
function nudge(items, gap, lo, hi) {
  items.sort((a, b) => a.y - b.y);
  for (let i = 1; i < items.length; i++) items[i].y = Math.max(items[i].y, items[i - 1].y + gap);
  const top = items[items.length - 1];
  if (top && top.y > hi) {
    top.y = hi;
    for (let i = items.length - 2; i >= 0; i--) items[i].y = Math.min(items[i].y, items[i + 1].y - gap);
  }
  for (const it of items) it.y = Math.max(lo, it.y);
  return items;
}

function size(el, fallbackHeight) {
  return { width: Math.max(280, el.clientWidth), height: Math.max(220, el.clientHeight || fallbackHeight) };
}

function mixTip(r) {
  const lines = [...FUELS].reverse().map((f) => `${f.label}: ${fmt1(r[f.key])} TWh`);
  return `${r.year}\n${lines.join("\n")}\nTotal: ${fmt1(r.total)} TWh`;
}

// Stacked area of the seven sources for one path. `single` draws only the
// 2025 column as a bar, because an area with one point has no width.
export function mixChart(el, scn, { upTo = END, markYear = null, single = false } = {}) {
  const { width, height } = size(el, 420);
  const narrow = width < 520;
  const marginTop = 26, marginBottom = 32;
  const rows = single ? scn.rows.slice(0, 1) : clipRows(scn.rows, upTo);
  const last = rows[rows.length - 1];
  const long = rows.flatMap((r) => KEYS.map((k) => ({ year: r.year, fuel: k, twh: r[k] })));

  // Label every band at the leading edge, skipping slivers.
  const gap = (Y_MAX * 17) / (height - marginTop - marginBottom);
  let acc = 0;
  const labels = [];
  for (const f of FUELS) {
    const v = last[f.key];
    if (v >= 2.5) labels.push({ y: acc + v / 2, text: f.label });
    acc += v;
  }
  nudge(labels, gap, gap / 2, Y_MAX - gap / 2);
  const labelX = single ? START + 1.6 : last.year;

  const marks = [
    single
      ? Plot.rectY(long, { x1: START, x2: START + 1.4, y: "twh", fill: "fuel", order: KEYS, stroke: PAPER, strokeWidth: 1 })
      : Plot.areaY(long, { x: "year", y: "twh", fill: "fuel", z: "fuel", order: KEYS, curve: "linear" }),
    Plot.ruleY([0], { stroke: INK, strokeWidth: 1.5 }),
    Plot.text(labels, { x: labelX, y: "y", text: "text", textAnchor: "start", dx: 6, fill: INK, fontWeight: 600, fontSize: narrow ? 13 : 15 }),
  ];
  if (markYear != null) marks.push(Plot.ruleX([markYear], { stroke: INK, strokeWidth: 2 }));
  const tipRows = single ? rows : rows.filter((r) => Number.isInteger(r.year));
  marks.push(Plot.tip(tipRows, Plot.pointerX({ x: single ? () => START + 0.7 : "year", y: "total", title: mixTip, fontSize: 14 })));

  const svg = Plot.plot({
    width, height, marginTop, marginBottom, marginLeft: 44, marginRight: narrow ? 58 : 72,
    style: baseStyle,
    x: { domain: [START, END], ticks: narrow ? 3 : 6, tickFormat: yearTick, label: null },
    y: { domain: [0, Y_MAX], ticks: 6, grid: true, label: "TWh per year", labelAnchor: "top", labelArrow: "none" },
    color: { domain: KEYS, range: KEYS.map((k) => FUEL[k].color) },
    marks,
  });
  el.replaceChildren(svg);
}

// Short names keep right-edge labels from running off narrow charts.
const SHORT = { trends: "Current Trends", plan: "State Plan", fast: "Accelerated" };

// CO2 lines for all three paths. `selected` makes one heavier; `markYear`
// adds a dot on it.
export function co2Chart(el, scenarios, { upTo = END, selected = null, markYear = null, compact = false } = {}) {
  const { width, height } = size(el, compact ? 200 : 420);
  const marginTop = 26, marginBottom = 30;
  const marks = [Plot.ruleY([0], { stroke: INK, strokeWidth: 1.5 })];
  const labels = [];
  const tipData = [];

  for (const s of scenarios) {
    const rows = clipRows(s.rows, upTo);
    const heavy = selected == null || selected === s.id;
    marks.push(Plot.line(rows, {
      x: "year", y: "co2", z: null, stroke: s.color,
      strokeWidth: selected == null ? 3 : heavy ? 3.5 : 1.75,
      strokeOpacity: heavy ? 1 : 0.55,
    }));
    const last = rows[rows.length - 1];
    labels.push({ y: last.co2, x: last.year, text: SHORT[s.id], color: s.color });
    for (const r of rows) if (Number.isInteger(r.year)) tipData.push({ year: r.year, co2: r.co2, name: s.name });
  }
  const gap = (CO2_MAX * (compact ? 15 : 18)) / (height - marginTop - marginBottom);
  nudge(labels, gap, gap / 2, CO2_MAX);
  marks.push(Plot.text(labels, { x: "x", y: "y", text: "text", textAnchor: "start", dx: 6, fill: INK, fontWeight: 600, fontSize: compact ? 13 : 15 }));

  if (markYear != null && selected) {
    const s = scenarios.find((d) => d.id === selected);
    const r = s.rows.find((d) => d.year === markYear);
    marks.push(Plot.ruleX([markYear], { stroke: INK, strokeOpacity: 0.35 }));
    marks.push(Plot.dot([r], { x: "year", y: "co2", r: 5, fill: s.color, stroke: PAPER, strokeWidth: 2 }));
  }
  marks.push(Plot.tip(tipData, Plot.pointer({
    x: "year", y: "co2", fontSize: 14,
    title: (d) => `${d.name}, ${d.year}\n${fmt1(d.co2)} million tons of CO₂`,
  })));

  const svg = Plot.plot({
    width, height, marginTop, marginBottom, marginLeft: 36, marginRight: compact ? 84 : 110,
    style: { ...baseStyle, fontSize: compact ? "13px" : "15px" },
    x: { domain: [START, END], ticks: compact ? 3 : 6, tickFormat: yearTick, label: null },
    y: { domain: [0, CO2_MAX], ticks: compact ? 4 : 6, grid: true, label: "million tons of CO₂", labelAnchor: "top", labelArrow: "none" },
    marks,
  });
  el.replaceChildren(svg);
}

