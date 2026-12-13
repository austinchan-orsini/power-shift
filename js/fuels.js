// Fuel categories, colors, and the 2025 mix. Everything that draws a fuel
// reads from here so a color or label only ever changes in one place.
// Colors must match the --fuel-* custom properties in css/style.css.

// Stack order, bottom to top. Carbon-free sources sit under the fossil ones,
// so the gas band on top is what shrinks as the paths diverge.
export const FUELS = [
  { key: "nuclear", label: "Nuclear", color: "#6a4ce2", carbonFree: true },
  { key: "imports", label: "Imports", color: "#ee7fac", carbonFree: true },
  { key: "hydro",   label: "Hydro",   color: "#257de0", carbonFree: true },
  { key: "wind",    label: "Wind",    color: "#008a17", carbonFree: true },
  { key: "solar",   label: "Solar",   color: "#f2a600", carbonFree: true },
  { key: "other",   label: "Other",   color: "#00b894", carbonFree: false },
  { key: "gas",     label: "Gas",     color: "#f47230", carbonFree: false },
];

export const FUEL = Object.fromEntries(FUELS.map((f) => [f.key, f]));
export const CLOSED_COLOR = "#8f8f8f";

// ISO-NE, 2025 net energy for load by source (GWh), published Feb. 12, 2026.
// The rows add up to a bit more than NEL because ISO-NE subtracts the energy
// used to charge pumped storage and batteries; its percentages are of NEL.
export const NEL_2025 = 117744;
export const MIX_2025_ROWS = [
  { source: "Natural gas", gwh: 60447, cat: "gas" },
  { source: "Nuclear", gwh: 27620, cat: "nuclear" },
  { source: "Net imports", gwh: 8146, cat: "imports" },
  { source: "Hydro", gwh: 7060, cat: "hydro" },
  { source: "Solar", gwh: 4836, cat: "solar" },
  { source: "Wind", gwh: 4618, cat: "wind" },
  { source: "Refuse", gwh: 2563, cat: "other" },
  { source: "Wood", gwh: 2012, cat: "other" },
  { source: "Oil", gwh: 1147, cat: "other" },
  { source: "Other", gwh: 704, cat: "other" },
  { source: "Landfill gas", gwh: 339, cat: "other" },
  { source: "Coal", gwh: 268, cat: "other" },
  { source: "Methane", gwh: 21, cat: "other" },
  { source: "Price-responsive demand", gwh: 10, cat: "other" },
];

// One row per map category, in the order the guess bar draws them:
// gas first so it lines up with the reader's guess on the left.
export const MIX_2025 = ["gas", "nuclear", "imports", "hydro", "solar", "wind", "other"].map((cat) => {
  const gwh = MIX_2025_ROWS.filter((r) => r.cat === cat).reduce((s, r) => s + r.gwh, 0);
  return { cat, gwh, share: gwh / NEL_2025 };
});
export const ROWS_TOTAL_2025 = MIX_2025_ROWS.reduce((s, r) => s + r.gwh, 0);
export const GAS_SHARE_2025 = MIX_2025[0].share;

// One plain sentence per fuel, shown in map popups.
const EXPLAIN = {
  "Natural gas": "Burns gas piped in from other states or shipped in as LNG to spin a turbine. Can ramp up and down quickly, and gives off carbon dioxide.",
  Nuclear: "Splits uranium atoms to boil water into steam. Runs day and night with no carbon dioxide, but takes years and billions of dollars to build.",
  Hydro: "Water flowing downhill through a dam spins a turbine. No fuel to burn, but output drops in dry years.",
  Wind: "Wind turns the blades, which spin a generator. No fuel and no emissions, but it only makes power when the wind blows.",
  Solar: "Panels turn sunlight straight into electricity. Nothing burns, but output follows the sun and the weather.",
  "Imports (Quebec hydro)": "A high-voltage line carrying power from dams in Quebec. The power plant is in Canada, but the electricity gets used here.",
  Oil: "Burns oil or kerosene. These plants mostly sit idle and only run on the coldest or hottest days, when gas is scarce or demand peaks.",
  Coal: "Burns coal to boil water into steam. The dirtiest way to make electricity, and New England has now stopped using it.",
  "Trash (refuse)": "Burns garbage to boil water into steam. Shrinks what goes to landfills but still gives off carbon dioxide.",
  Wood: "Burns wood chips, often leftovers from logging and sawmills, to boil water into steam.",
  "Landfill gas": "Captures the methane that rotting garbage gives off and burns it in an engine.",
  "Battery storage": "Doesn't make power. It charges when power is cheap and plentiful and sends it back when demand is high.",
  "Pumped storage": "Doesn't make power. It pumps water uphill when power is cheap and lets it run back down through turbines when demand is high.",
  Other: "A smaller or unusual fuel that doesn't fit the other groups.",
};
export const explainFuel = (fuel) => EXPLAIN[fuel] ?? EXPLAIN.Other;

// Popups say "Oil" rather than "Other", but the dot keeps the category color
// so the map and table always agree.
export const colorFor = (props) => (props.status === "closed" ? CLOSED_COLOR : FUEL[props.category].color);
