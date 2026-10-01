# /// script
# requires-python = ">=3.11"
# dependencies = ["pyproj>=3.6,<4", "requests>=2.31,<3", "pillow>=10,<13"]
# ///
"""Bake Spa at geographic scale. Run with uv run scripts/bake-spa.py [--fetch].

Network access is opt-in. Cached numeric samples are coordinate-fingerprinted;
missing, reordered, partial, or non-finite service responses fail the bake.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import random
import time

from pyproj import Transformer
import requests
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "scratch/spa-2026"
OUTPUT = ROOT / "src/track/data/spa-2026.json"
SERVICE = "https://geoservices.wallonie.be/arcgis/rest/services/RELIEF/WALLONIE_MNT_2021_2022/MapServer"
BBOX = [762720, 625030, 764600, 627690]
CELL = 10
VERTICAL_ORIGIN = 350
BATCH = 200


def numeric_samples(points, fetch):
    def batch_sample(batch):
        key = hashlib.sha256(json.dumps([SERVICE, batch], separators=(",", ":")).encode()).hexdigest()[:20]
        path = CACHE / f"elevation-{key}.json"
        if path.exists():
            record = json.loads(path.read_text())
        else:
            if not fetch:
                raise RuntimeError(f"Missing cache {path.name}; run with --fetch")
            params = {
                "f": "json", "geometryType": "esriGeometryMultipoint",
                "geometry": json.dumps({"points": batch, "spatialReference": {"wkid": 3812}}),
                "sr": 3812, "tolerance": 0, "mapExtent": ",".join(map(str, BBOX)),
                "imageDisplay": "1880,2660,96", "layers": "all:0",
                "returnGeometry": "true", "returnUnformattedValues": "true",
            }
            for attempt in range(3):
                try:
                    response = requests.post(SERVICE + "/identify", data=params, timeout=(10, 45))
                    response.raise_for_status()
                    data = response.json()
                    if "error" in data or data.get("exceededTransferLimit"):
                        raise RuntimeError(str(data.get("error", "Transfer limit exceeded")))
                    results = data.get("results", [])
                    if len(results) != len(batch):
                        raise RuntimeError(f"Expected {len(batch)} heights; got {len(results)}")
                    values = []
                    for point, result in zip(batch, results):
                        geom = result["geometry"]
                        if math.dist(point, [geom["x"], geom["y"]]) > 0.01:
                            raise RuntimeError("Elevation response coordinate/order mismatch")
                        values.append(float(result["attributes"]["Stretch.Pixel Value"]))
                    if not all(math.isfinite(v) and 200 < v < 800 for v in values):
                        raise RuntimeError("Missing or implausible terrain heights")
                    record = {"service": SERVICE, "retrievedAt": datetime.now(timezone.utc).isoformat(),
                              "points": batch, "values": values}
                    path.write_text(json.dumps(record, separators=(",", ":")))
                    print(f"Cached {len(batch)} heights ({path.name})", flush=True)
                    break
                except (requests.RequestException, RuntimeError) as exc:
                    if attempt == 2:
                        raise
                    print(f"Retrying elevation batch: {exc}", flush=True)
                    time.sleep(2 * (attempt + 1))
        if record["points"] != batch or len(record["values"]) != len(batch):
            raise RuntimeError(f"Invalid cache: {path}")
        if not all(math.isfinite(v) for v in record["values"]):
            raise RuntimeError(f"Non-finite cached height: {path}")
        return record["values"]

    batches = [points[i:i+BATCH] for i in range(0, len(points), BATCH)]
    # Two concurrent requests keep the public service load modest.
    with ThreadPoolExecutor(max_workers=2) as pool:
        return [v for result in pool.map(batch_sample, batches) for v in result]


def resample(points, spacing=10):
    lengths = [math.dist(a, b) for a, b in zip(points, points[1:] + points[:1])]
    total = sum(lengths)
    count = round(total / spacing)
    out = []
    segment, accumulated = 0, 0
    for k in range(count):
        distance = k * total / count
        while accumulated + lengths[segment] < distance:
            accumulated += lengths[segment]
            segment += 1
        a, b = points[segment], points[(segment + 1) % len(points)]
        fraction = (distance - accumulated) / lengths[segment]
        out.append([round(a[j] + (b[j] - a[j]) * fraction, 3) for j in range(2)])
    return out, total


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fetch", action="store_true", help="fetch missing elevation cache batches")
    args = parser.parse_args()
    CACHE.mkdir(parents=True, exist_ok=True)
    source = ROOT / "scratch/be-1925.geojson"
    coords = json.loads(source.read_text())["features"][0]["geometry"]["coordinates"]
    if coords[0] == coords[-1]:
        coords = coords[:-1]
    project = Transformer.from_crs(4326, 3812, always_xy=True)
    projected = [list(project.transform(*p)) for p in coords]
    origin = projected[0]
    road, trace_length = resample(projected)
    heights = numeric_samples(road, args.fetch)
    # A 3-point circular median removes isolated terrain-query artifacts. No
    # horizontal/vertical compression and no invented bridge lift for Spa.
    clean = [sorted([heights[(i-1) % len(heights)], h, heights[(i+1) % len(heights)]])[1]
             for i, h in enumerate(heights)]
    points = [[round(e-origin[0], 3), round(h-VERTICAL_ORIGIN, 3), round(origin[1]-n, 3)]
              for (e, n), h in zip(road, clean)]
    min_e, min_n, max_e, max_n = BBOX
    columns = (max_e-min_e)//CELL + 1
    rows = (max_n-min_n)//CELL + 1
    grid_points = [[min_e + col*CELL, max_n - row*CELL]
                   for row in range(rows) for col in range(columns)]
    grid_heights = numeric_samples(grid_points, args.fetch)
    image_path = ROOT / "src/track/data/spa-ortho-2026.jpg"
    if not image_path.exists():
        if not args.fetch:
            raise RuntimeError("Missing orthophoto; run with --fetch")
        response = requests.get("https://geoservices.wallonie.be/arcgis/rest/services/IMAGERIE/ORTHO_2026_PRINTEMPS/MapServer/export",
            params={"f": "image", "bbox": "762725,625036,764598,627684", "bboxSR": 3812,
                    "imageSR": 3812, "size": "1873,2648", "format": "jpg", "dpi": 96}, timeout=(10, 45))
        response.raise_for_status()
        if not response.headers.get("Content-Type", "").startswith("image/"):
            raise RuntimeError("Orthophoto service returned no image")
        image_path.parent.mkdir(parents=True, exist_ok=True)
        image_path.write_bytes(response.content)
    image = Image.open(image_path).convert("RGB")
    if image.size != (1873, 2648):
        raise RuntimeError("Unexpected orthophoto export dimensions")
    # Conservative dark-green image mask supports background scattering;
    # this is a visual heuristic, not a land-use or individual-tree survey.
    rng = random.Random(2026)
    vegetation = []
    for _ in range(18000):
        px, py = rng.randrange(10, image.width-10), rng.randrange(10, image.height-10)
        colors = [image.getpixel((px+dx, py+dy)) for dx,dy in [(-3,-3),(3,3),(-3,3),(3,-3),(0,0)]]
        if all(18 < g < 105 and 18 < r < 95 and 18 < b < 110 and
               max(r,g,b)-min(r,g,b) < 50 and g > r*0.8 for r,g,b in colors):
            vegetation.append([round(762725+px-origin[0], 2), round(origin[1]-(627684-py), 2),
                               round(rng.uniform(1, 1.8), 2)])
        if len(vegetation) == 3200:
            break
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    data = {
        "id": "spa", "targetSeason": 2026, "revision": "spa-2026-geography-v1",
        "referenceLength": 7004, "tracedPolylineLength": round(trace_length, 3),
        "coordinates": {"horizontalCrs": "EPSG:3812", "verticalCrs": "EPSG:5710",
                        "originEasting": origin[0], "originNorthing": origin[1],
                        "originHeight": VERTICAL_ORIGIN, "metresPerUnit": 1,
                        "axes": "x=easting-originEasting; y=height-originHeight; z=originNorthing-northing"},
        "points": points,
        "terrain": {"columns": columns, "rows": rows, "cellSize": CELL,
                    "minX": min_e-origin[0], "minZ": origin[1]-max_n,
                    "heights": [round(v-VERTICAL_ORIGIN, 2) for v in grid_heights],
                    "sourceResolution": 0.5, "sourceAcquisition": "2021-2022"},
        "imagery": {"bounds": [762725-origin[0], origin[1]-627684,
                               764598-origin[0], origin[1]-625036],
                    "acquisition": "2026-03-02/2026-04-24", "exportSize": [1873, 2648],
                    "sha256": hashlib.sha256(image_path.read_bytes()).hexdigest()},
        "vegetation": vegetation,
        "sources": [
            {"name": "bacinger/f1-circuits", "license": "MIT", "url": "https://github.com/bacinger/f1-circuits",
             "sha256": hashlib.sha256(source.read_bytes()).hexdigest()},
            {"name": "SPW — MNT 50cm 2021-2022", "license": "CC BY 4.0",
             "url": "https://geoportail.wallonie.be/catalogue/a004e570-99d6-4fe5-b83d-49b774409278.html",
             "service": SERVICE, "modifications": "numeric 10m grid, 10m road sampling, local origin, rounded heights"},
            {"name": "SPW — Orthophotos 2026 Printemps", "license": "CC BY 4.0",
             "url": "https://geoportail.wallonie.be/catalogue/0757bc5d-d918-47f4-8e70-8600c9286be5.html",
             "modifications": "cropped, reprojected to EPSG:3812, exported at 1m/pixel as JPEG"},
            {"name": "Formula 1 — Belgian GP 2026", "url": "https://www.formula1.com/en/racing/2026/belgium",
             "usage": "reference length only; no artwork redistributed"},
        ],
    }
    OUTPUT.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    attribution = ROOT / "public/track-data-attribution.txt"
    attribution.parent.mkdir(parents=True, exist_ok=True)
    attribution.write_text((ROOT / "src/track/data/ATTRIBUTION.md").read_text())
    print(f"Baked {len(points)} road points; {columns}×{rows} terrain grid; "
          f"road elevation {min(clean):.1f}–{max(clean):.1f}m; traced length {trace_length:.1f}m", flush=True)


if __name__ == "__main__":
    main()
