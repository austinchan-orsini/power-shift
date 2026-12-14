// Entry point: load the data once, then start each part of the page.

import { setScenarios, getScenario, rowFor } from "./model.js";
import { loadPlants } from "./plants.js";
import { initGuess } from "./guess.js";
import { initStory } from "./story.js";
import { initSandbox } from "./sandbox.js";
import { initExplore } from "./explore.js";

// Declared before the await below, because fillNumbers() runs during it.
const CAR_TONS_PER_YEAR = 4.6;

// The guess bar needs no data files, so it works even if a fetch fails.
initGuess();

const [scenarioJson, plantData] = await Promise.all([
  fetch("data/scenarios.json").then((r) => r.json()),
  loadPlants(),
]);
setScenarios(scenarioJson);
fillNumbers(plantData.plants);

initStory(plantData);
initSandbox();
initExplore(plantData);

// Numbers in the story text come from the data, so the words can't drift
// away from the map and charts if the data is rebuilt.
function fillNumbers(plants) {
  const operating = plants.filter((p) => p.status === "operating" && p.category !== "imports");
  const mystic = plants.find((p) => p.id === "1588-closed");
  const trends = rowFor(getScenario("trends"), 2050);
  const fast = rowFor(getScenario("fast"), 2050);
  const gap = trends.co2 - fast.co2;
  const values = {
    plantCount: operating.length.toLocaleString("en-US"),
    gasCount: operating.filter((p) => p.category === "gas").length,
    mysticMW: (Math.round(mystic.mw / 100) * 100).toLocaleString("en-US"),
    co2Today: Math.round(rowFor(getScenario("trends"), 2025).co2),
    co2Gap: Math.round(gap),
    // EPA: a typical passenger car gives off about 4.6 metric tons of CO2 a year.
    co2GapCars: Math.round(gap / CAR_TONS_PER_YEAR),
  };
  for (const el of document.querySelectorAll("[data-fill]")) {
    if (values[el.dataset.fill] != null) el.textContent = values[el.dataset.fill];
  }
}
