#!/usr/bin/env python3
"""Offline Lusail bake. No download, scale fitting, height inference or shared edits.

Input is pinned MIT GeoJSON; coordinates are transformed from WGS84 longitude,
latitude into EPSG:32639 metres. The short-series Transverse Mercator equations
below are accurate to considerably better than a millimetre in this local crop.
The generated centimetre digits are numerical rounding, not source accuracy.
"""
import hashlib
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "src/track/data/qatar-source.geojson"
DEST = ROOT / "src/track/data/qatar-2026.json"
SHA256 = "961a8c50ce500ed83446ce32e5947ce594706a7d8d7ae4fcffc60b78a38f822b"
COMMIT = "54d2ad3d1cbe7a122b7e55698da350988e569adf"


def utm39(lon, lat):
    a, f, k0 = 6378137.0, 1 / 298.257223563, 0.9996
    e2 = f * (2 - f)
    ep2 = e2 / (1 - e2)
    phi, lam = math.radians(lat), math.radians(lon - 51)
    n = a / math.sqrt(1 - e2 * math.sin(phi) ** 2)
    t, c = math.tan(phi) ** 2, ep2 * math.cos(phi) ** 2
    aa = math.cos(phi) * lam
    m = a * ((1 - e2 / 4 - 3 * e2**2 / 64 - 5 * e2**3 / 256) * phi
             - (3 * e2 / 8 + 3 * e2**2 / 32 + 45 * e2**3 / 1024) * math.sin(2 * phi)
             + (15 * e2**2 / 256 + 45 * e2**3 / 1024) * math.sin(4 * phi)
             - 35 * e2**3 / 3072 * math.sin(6 * phi))
    east = 500000 + k0 * n * (aa + (1 - t + c) * aa**3 / 6
                              + (5 - 18 * t + t*t + 72 * c - 58 * ep2) * aa**5 / 120)
    north = k0 * (m + n * math.tan(phi) * (aa**2 / 2
                 + (5 - t + 9 * c + 4 * c*c) * aa**4 / 24
                 + (61 - 58 * t + t*t + 600 * c - 330 * ep2) * aa**6 / 720))
    return east, north


def bake():
    raw = SOURCE.read_bytes()
    if hashlib.sha256(raw).hexdigest() != SHA256:
        raise SystemExit("Source hash differs; verify new provenance before rebaking.")
    coords = json.loads(raw)["features"][0]["geometry"]["coordinates"]
    projected = [utm39(*p[:2]) for p in coords]
    e0, n0 = projected[0]
    frame = [(e - e0, n0 - n) for e, n in projected]
    distances = [0.0]
    for a, b in zip(frame, frame[1:]):
        distances.append(distances[-1] + math.dist(a, b))
    length = distances[-1]
    count = math.ceil(length / 10)
    points, segment = [], 0
    for i in range(count):
        d = length * i / count
        while distances[segment + 1] < d:
            segment += 1
        t = (d - distances[segment]) / (distances[segment + 1] - distances[segment])
        p, q = frame[segment], frame[segment + 1]
        points.append([round(p[0] + (q[0] - p[0]) * t, 3), 0,
                       round(p[1] + (q[1] - p[1]) * t, 3)])
    data = {
        "id": "qatar", "revision": "qatar-2026-metric-v1", "targetSeason": 2026,
        "units": "metres", "officialLengthM": 5419,
        "coordinateSystem": {
            "source": "EPSG:4326 (GeoJSON longitude,latitude)",
            "horizontal": "EPSG:32639", "name": "WGS 84 / UTM zone 39N",
            "origin": {"easting": round(e0, 6), "northing": round(n0, 6)},
            "axes": "[easting-E0, synthetic 0, N0-northing]",
            "verticalDatum": None, "verticalAccuracy": "Unknown; flat synthetic zero, no surveyed heights",
            "crsReference": "https://epsg.io/32639",
        },
        "centerline": {"sourcePointCount": len(coords), "spacingM": length / count,
                       "projectedPolylineLengthM": round(length, 3), "scaleFactor": 1,
                       "operations": ["WGS84 to UTM39N", "first point is origin/start",
                                      "closed uniform 10m linear resample", "synthetic y=0"],
                       "accuracy": "Community trace; neither surveyed edges nor a verified 2026 race-day layout"},
        "reconstruction": {
            "label": "Metric community trace · flat terrain · estimated structures",
            "layoutVerifiedForTargetSeason": False,
            "layoutEvidence": "F1 2026 confirms Lusail and 5.419km; reviewed 2025 FIA circuit map topology only",
            "terrain": "Flat synthetic surface; no licensed measured height or aerial raster is distributed",
            "architecture": "Original code geometry; general documented facilities, estimated siting/heights/roof profiles",
            "roadWidth": "12m nominal operator width; constant gameplay approximation",
            "boundary": "35m approximate gameplay runoff; not real barrier or paved runoff edges",
            "startFinish": "Community trace first point; approximate, not digitized from race-day timing documentation",
            "timing": "Equal thirds are gameplay sectors, not FIA sector lines",
        },
        "sources": [
            {"kind": "centerline", "author": "Tomislav Bacinger", "licence": "MIT",
             "url": f"https://raw.githubusercontent.com/bacinger/f1-circuits/{COMMIT}/circuits/qa-2004.geojson",
             "commit": COMMIT, "sourceCommitDate": "2025-07-25", "acquired": "2026-10-02",
             "localFile": "qatar-source.geojson", "sha256": SHA256,
             "notice": "qatar-source-LICENSE.txt"},
            {"kind": "target-season-reference-only", "url": "https://www.formula1.com/en/racing/2026/qatar",
             "checked": "2026-10-02", "redistributed": False},
            {"kind": "previous-season-map-reference-only", "sourceDate": "2025-11-27",
             "url": "https://www.fia.com/system/files/decision-document/2025_lusail_event_-_circuit_map_-_qatar_2025.pdf",
             "checked": "2026-10-02", "redistributed": False},
            {"kind": "facility-reference-only", "url": "https://beta.lcsc.qa/lusail-international-circuit-about-us",
             "checked": "2026-10-02", "redistributed": False},
            {"kind": "width-reference-only", "url": "https://beta.lcsc.qa/circuit-and-venue-hire",
             "checked": "2026-10-02", "redistributed": False},
        ],
        "points": points,
    }
    DEST.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    print(f"Lusail: {count} controls, projected polyline {length:.3f}m; no scale fitting")


if __name__ == "__main__":
    bake()
