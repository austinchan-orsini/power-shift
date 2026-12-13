# Power Shift

An interactive scroll story about where Boston's electricity comes from today, and how that could change by 2050 under three different paths.

Final project for ENVS 3340 (Alternative Energy), Fall 2026, by Austin.

It's a static site: plain HTML, CSS, and JavaScript, with no build step and no framework. All libraries and fonts are stored in the repo, so the site doesn't depend on a CDN.

## Run it locally

The page loads its data with `fetch()` and its code as ES modules. Browsers block both when you open `index.html` straight from your file system, so you need a small local web server.

From inside the `power-shift` folder:

```
python -m http.server 8000
```

(On Mac or Linux, use `python3` instead of `python`.)

Then open <http://localhost:8000> in a browser. Press Ctrl+C in the terminal to stop the server.

## Turn on the CARTO basemap

Since September 2026, CARTO only serves its map tiles to sites with an API key. The key is free for non-commercial use and doesn't need an account.

1. Request a key at <https://carto.com/basemaps/apikey> (choose non-commercial / education).
2. Open `js/plants.js` and paste it into `CARTO_KEY = ""` near the top.

Without a key, both maps use OpenStreetMap's standard tiles, faded to gray, so the site still works.

## Rebuild the power plant data

`data/plants.geojson` is generated from the EIA-860M monthly generator inventory. To refresh it with a newer EIA file:

```
python scripts/build_plants.py
```

It needs the `openpyxl` package (`pip install openpyxl`). With no arguments it downloads the newest EIA-860M into `scripts/raw/` (which git ignores); you can also pass the path of a file you downloaded yourself. It prints plant counts, MW by fuel and state, and the list of closed plants.

## Deploy to GitHub Pages

1. Create a new repository on GitHub named `power-shift`. Leave it empty (no README or license).
2. From inside the `power-shift` folder:
   ```
   git init
   git add .
   git commit -m "First version of Power Shift"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/power-shift.git
   git push -u origin main
   ```
3. On GitHub, open the repo, then go to **Settings > Pages**.
4. Under "Build and deployment", set **Source** to "Deploy from a branch", pick branch **main** and folder **/ (root)**, then click **Save**.
5. After a minute or two the site will be live at `https://YOUR-USERNAME.github.io/power-shift/`.

The empty `.nojekyll` file tells GitHub Pages to serve the files as they are instead of running them through Jekyll.

## Folder layout

| Path | What it is |
|------|------------|
| `index.html` | The story page |
| `sources.html` | Every source, plus how the 2050 scenarios were built |
| `css/style.css` | All styles. Colors are CSS custom properties at the top. |
| `js/main.js` | Loads the data and starts each part of the page |
| `js/fuels.js` | Fuel list, colors, labels, explanations, 2025 mix numbers |
| `js/model.js` | Scenario math: filling in years, gas as the remainder, CO2 |
| `js/charts.js` | Chart functions (stacked area, CO2 lines) |
| `js/plants.js` | Loads plants, builds the Leaflet map, markers, and popups |
| `js/guess.js` | Opening guess bar |
| `js/story.js` | Scroll story controller and the pinned stage |
| `js/sandbox.js` | "Try it yourself" controls |
| `js/explore.js` | "Find any power plant" map and table |
| `data/` | Power plants, New England state outlines, scenario numbers |
| `scripts/build_plants.py` | Turns the raw EIA file into `data/plants.geojson` |
| `lib/` | Leaflet, d3, Observable Plot, Scrollama (licenses in `lib/licenses/`) |
| `fonts/` | Barlow Condensed and Source Serif 4 (SIL Open Font License) |
| `DESIGN.md` | Color, type, and layout rules |

## Libraries

| Library | Version | File |
|---------|---------|------|
| Leaflet | 1.9.4 | `lib/leaflet/` |
| d3 | 7.9.2 | `lib/d3.min.js` |
| Observable Plot | 0.6.19 | `lib/plot.min.js` |
| Scrollama | 3.2.0 | `lib/scrollama.min.js` |
| Barlow Condensed | @fontsource 5.3.1 | `fonts/barlow-condensed-*.woff2` |
| Source Serif 4 | @fontsource 5.3.2 | `fonts/source-serif-4-*.woff2` |

Map tiles (CARTO `light_nolabels` with a key, OpenStreetMap without one) are loaded from the internet, so the maps need a connection. Everything else works offline.
