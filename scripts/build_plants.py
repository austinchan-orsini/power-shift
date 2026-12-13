"""Build data/plants.geojson from the EIA-860M monthly generator inventory.

Usage (from the power-shift folder):
    pip install openpyxl
    python scripts/build_plants.py                      # downloads the newest EIA-860M it can find
    python scripts/build_plants.py path/to/file.xlsx    # or use a file you already downloaded

EIA-860M lists every generator of 1 MW or more. This script keeps the six
New England states, groups generators into plants by EIA plant ID, sorts each
plant into one of seven map categories, and then applies the hand updates
listed in HAND_UPDATES and EXTRA_POINTS (each one has a source in sources.html).

A plant can produce two map points: one for its operating units and one for
units that closed. That matters for Merrimack and Schiller, where the coal
units are gone but small oil peakers still run.
"""

import datetime
import json
import sys
import urllib.request
from collections import defaultdict
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "scripts" / "raw"
OUT = ROOT / "data" / "plants.geojson"

NEW_ENGLAND = {"ME", "NH", "VT", "MA", "RI", "CT"}

# Closed plants older than this are left off the map. 2014 keeps the closures
# people still talk about (Vermont Yankee, Brayton Point, Pilgrim, Mystic).
CLOSED_SINCE = 2014

# EIA energy source code -> (map category, plain-language fuel name).
# Pumped storage is handled separately because EIA files it under WAT.
FUELS = {
    "NG": ("gas", "Natural gas"),
    "NUC": ("nuclear", "Nuclear"),
    "WAT": ("hydro", "Hydro"),
    "WND": ("wind", "Wind"),
    "SUN": ("solar", "Solar"),
    "DFO": ("other", "Oil"), "RFO": ("other", "Oil"), "JF": ("other", "Oil"),
    "KER": ("other", "Oil"), "WO": ("other", "Oil"),
    "BIT": ("other", "Coal"), "SUB": ("other", "Coal"), "LIG": ("other", "Coal"),
    "MSW": ("other", "Trash (refuse)"),
    "WDS": ("other", "Wood"), "BLQ": ("other", "Wood"), "AB": ("other", "Wood"),
    "OBS": ("other", "Wood"),
    "LFG": ("other", "Landfill gas"), "OBG": ("other", "Landfill gas"),
    "MWH": ("other", "Battery storage"),
    "TDF": ("other", "Other"), "PUR": ("other", "Other"), "OTH": ("other", "Other"),
    "OG": ("other", "Other"),
}

# Facts from news and company sources that EIA-860M (Oct 2026) doesn't show yet,
# or shows differently. Keyed by EIA plant ID.
HAND_UPDATES = {
    1588: {  # EIA has these units retiring "6/2024"; the plant shut May 31, 2024.
        "name": "Mystic Generating Station",
        "closed_date": "2024-05-31",
        "note": "Closed May 31, 2024. It burned gas shipped in as LNG to the terminal next door.",
    },
    2364: {  # EIA still lists unit 1 as operating on coal.
        "name": "Merrimack Station",
        "retire_codes": {"BIT"},
        "closed_date": "2025-09-12",
        "note": "New England's last coal plant. The coal units stopped on Sept. 12, 2025. Two small kerosene turbines are kept for peak demand.",
    },
    2367: {
        "name": "Schiller Station",
        "note": "The coal and wood units closed in October 2025. One small jet-fuel turbine is kept for peak demand.",
    },
    63093: {  # EIA lists 800 MW; the project is 806 MW.
        "mw": 806,
        "note": "62 turbines about 15 miles south of Martha's Vineyard. Fully running since Oct. 29, 2026.",
    },
    65500: {  # EIA lists 715 MW; Orsted reports 704 MW.
        "mw": 704,
        "note": "Offshore wind south of Rhode Island. Fully running since November 2026. Sends 400 MW to Rhode Island and 304 MW to Connecticut.",
    },
    6115: {"name": "Seabrook Station", "note": "New England's largest single reactor. Runs around the clock."},
    566: {"name": "Millstone Power Station", "note": "Two reactors. Together with Seabrook, close to a quarter of the region's electricity."},
    1595: {"note": "Also makes steam that heats buildings in Cambridge and Boston."},
    10883: {"note": "Makes power, heat, and cooling for the hospitals in the Longwood Medical Area."},
}

# Power that comes in over transmission lines from Quebec. These aren't in
# EIA-860 because they aren't generators.
EXTRA_POINTS = [
    {
        "id": "necec",
        "name": "New England Clean Energy Connect (NECEC)",
        "state": "ME", "lat": 44.0770, "lon": -70.1950,
        "mw": 1200, "year": 2026, "fuel": "Imports (Quebec hydro)",
        "note": "A 145-mile line from the Quebec border to Lewiston, Maine. Power started flowing Jan. 16, 2026.",
    },
    {
        "id": "phase2",
        "name": "Hydro-Quebec Phase II line (Sandy Pond)",
        "state": "MA", "lat": 42.5600, "lon": -71.5560,
        "mw": 2000, "year": 1990, "fuel": "Imports (Quebec hydro)",
        "note": "A direct-current line from James Bay, Quebec, that ends at the Sandy Pond converter in Ayer, Mass.",
    },
]

MONTHS = ["january", "february", "march", "april", "may", "june", "july",
          "august", "september", "october", "november", "december"]


def download_latest():
    """Try the current month and walk backwards until EIA has a file."""
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    today = datetime.date.today()
    y, m = today.year, today.month
    for _ in range(14):
        name = f"{MONTHS[m - 1]}_generator{y}.xlsx"
        dest = RAW_DIR / name
        if dest.exists():
            return dest
        for folder in ("xls", "archive/xls"):
            url = f"https://www.eia.gov/electricity/data/eia860m/{folder}/{name}"
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "power-shift-build"})
                data = urllib.request.urlopen(req, timeout=120).read()
            except Exception:
                continue
            if data[:2] == b"PK":  # a real xlsx; missing files come back as an HTML page
                dest.write_bytes(data)
                print(f"Downloaded {url}")
                return dest
        m -= 1
        if m == 0:
            y, m = y - 1, 12
    sys.exit("Could not download EIA-860M. Download it by hand from eia.gov/electricity/data/eia860m/ and pass the path.")


def read_sheet(wb, sheet):
    rows = wb[sheet].iter_rows(values_only=True)
    next(rows)
    next(rows)
    header = list(next(rows))
    for r in rows:
        rec = dict(zip(header, r))
        if rec.get("Plant State") in NEW_ENGLAND:
            yield rec


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return 0.0


def fuel_of(gen):
    code = gen["Energy Source Code"]
    if code == "WAT" and gen["Prime Mover Code"] == "PS":
        return ("other", "Pumped storage")
    return FUELS.get(code, ("other", "Other"))


def capacity(gen):
    # Net summer capacity is what a plant can actually deliver on a hot day.
    # Fall back to nameplate when EIA leaves it blank.
    return num(gen["Net Summer Capacity (MW)"]) or num(gen["Nameplate Capacity (MW)"])


def feature(plant, gens, status, extra):
    by_fuel = defaultdict(float)
    for g in gens:
        by_fuel[fuel_of(g)] += capacity(g)
    (category, fuel), _ = max(by_fuel.items(), key=lambda kv: kv[1])
    mw = sum(by_fuel.values())
    years = [int(g["Operating Year"]) for g in gens if g.get("Operating Year")]
    props = {
        "id": f"{plant['id']}{'-closed' if status == 'closed' else ''}",
        "eia_id": plant["id"],
        "name": extra.get("name", plant["name"]),
        "state": plant["state"],
        "category": category,
        "fuel": fuel,
        "mw": round(extra.get("mw", mw), 1),
        "year": min(years) if years else None,
        "status": status,
    }
    if status == "closed":
        last = max(gens, key=lambda g: (int(g["Retirement Year"]), int(g.get("Retirement Month") or 0)))
        month = int(last.get("Retirement Month") or 0)
        props["closed"] = extra.get("closed_date") or (
            f"{int(last['Retirement Year'])}-{month:02d}" if month else str(int(last["Retirement Year"])))
    if extra.get("note"):
        props["note"] = extra["note"]
    return {
        "type": "Feature",
        "geometry": {"type": "Point", "coordinates": [round(plant["lon"], 5), round(plant["lat"], 5)]},
        "properties": props,
    }


def main():
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else download_latest()
    wb = openpyxl.load_workbook(src, read_only=True)
    print(f"Reading {src.name}: {wb['Operating'].cell(1, 1).value}")

    plants = {}
    operating = defaultdict(list)
    retired = defaultdict(list)

    def remember(g):
        pid = int(g["Plant ID"])
        if pid not in plants and g.get("Latitude") not in (None, ""):
            plants[pid] = {"id": pid, "name": g["Plant Name"], "state": g["Plant State"],
                           "lat": num(g["Latitude"]), "lon": num(g["Longitude"])}
        return pid

    for g in read_sheet(wb, "Operating"):
        pid = remember(g)
        retire = HAND_UPDATES.get(pid, {}).get("retire_codes", set())
        if g["Energy Source Code"] in retire:
            g["Retirement Year"] = int(HAND_UPDATES[pid]["closed_date"][:4])
            retired[pid].append(g)
        else:
            operating[pid].append(g)
    for g in read_sheet(wb, "Retired"):
        retired[remember(g)].append(g)

    features = []
    for pid, plant in plants.items():
        extra = HAND_UPDATES.get(pid, {})
        if operating[pid]:
            features.append(feature(plant, operating[pid], "operating", extra))
        if retired[pid]:
            last = max(int(g["Retirement Year"]) for g in retired[pid])
            # A plant counts as closed if nothing there runs anymore, or if a hand
            # update says its main units closed (Merrimack, Schiller).
            forced = pid in (2364, 2367)
            if last >= CLOSED_SINCE and (not operating[pid] or forced):
                # Only the units that shut in the final closure year, so Mystic
                # shows its last two units and not ones that closed years before.
                final = [g for g in retired[pid] if int(g["Retirement Year"]) == last]
                closed_extra = {k: v for k, v in extra.items() if k != "mw"}
                if operating[pid]:
                    closed_extra["name"] = extra.get("name", plant["name"])
                features.append(feature(plant, final, "closed", closed_extra))
                if operating[pid]:
                    # The operating peakers get a plain note; the story lives on the closed point.
                    features[-2]["properties"].pop("note", None)

    for p in EXTRA_POINTS:
        features.append({
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [p["lon"], p["lat"]]},
            "properties": {"id": p["id"], "eia_id": None, "name": p["name"], "state": p["state"],
                           "category": "imports", "fuel": p["fuel"], "mw": p["mw"],
                           "year": p["year"], "status": "operating", "note": p["note"]},
        })

    # Big circles first so small ones draw on top and stay clickable.
    features.sort(key=lambda f: -f["properties"]["mw"])
    OUT.parent.mkdir(parents=True, exist_ok=True)
    out = {"type": "FeatureCollection",
           "metadata": {"source": f"EIA-860M, {src.stem.replace('_generator', ' ')}, plus hand updates",
                        "capacity": "net summer capacity (MW)",
                        "built": datetime.date.today().isoformat()},
           "features": features}
    OUT.write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")

    summarize(features)


def summarize(features):
    op = [f["properties"] for f in features if f["properties"]["status"] == "operating"]
    closed = [f["properties"] for f in features if f["properties"]["status"] == "closed"]
    print(f"\nWrote {OUT.relative_to(ROOT)}: {len(op)} operating points, {len(closed)} closed")
    for label, key in (("category", "category"), ("state", "state")):
        totals = defaultdict(lambda: [0, 0.0])
        for p in op:
            totals[p[key]][0] += 1
            totals[p[key]][1] += p["mw"]
        print(f"\nOperating MW by {label}:")
        for k, (n, mw) in sorted(totals.items(), key=lambda kv: -kv[1][1]):
            print(f"  {k:<9} {n:>5} plants {mw:>9,.0f} MW")
    print("\nClosed plants:")
    for p in sorted(closed, key=lambda p: p["closed"], reverse=True):
        print(f"  {p['closed']:<10} {p['name']:<40} {p['state']}  {p['fuel']:<14} {p['mw']:>7,.0f} MW")


if __name__ == "__main__":
    main()
