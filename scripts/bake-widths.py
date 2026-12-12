# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy"]
# ///
"""Register historic TUM widths against our independent closed geographic traces.
uv run scripts/bake-widths.py [--fetch]  (fetch original files once with gh)
"""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "public" / "race" / "widths"
REVISION = "e59595d1f3573b30d1ded6a08984935b957688e0"
# Outer limits are guard rails, not measurements of individual corners.
# See docs/tracks/width-runoff-audit-2026.md. Silverstone publishes a mean.
CONFIG = {
    "monza": ("Monza", 10, 12),
    "spa": ("Spa", 10, 14),
    "silverstone": ("Silverstone", 13, 17),
    "suzuka": ("Suzuka", 10, 16),
    "interlagos": ("SaoPaulo", 12, 15),
    "bahrain": ("Sakhir", 14, 22),
    "cota": ("Austin", 12.802, 15.85),
}


def obtain(path):
    output = SOURCE / Path(path).name
    if not output.exists() and "--fetch" in sys.argv:
        url = f"repos/TUMFTM/racetrack-database/contents/{path}?ref={REVISION}"
        data = subprocess.check_output(["gh", "api", url, "-H", "Accept: application/vnd.github.raw+json"])
        output.write_bytes(data)
    return output


def stations(xy):
    distance = np.cumsum(np.r_[0, abs(np.diff(np.r_[xy, xy[0]]))])
    return distance[:-1] / distance[-1], distance[-1]


def resample(points, fractions):
    xy = np.interp(fractions, stations(points)[0], points, period=1)
    return xy - xy.mean()


def profile(track, key, low, high):
    data = json.loads((ROOT / "src" / "track" / "data" / f"{track}-2026.json").read_text())
    positions = np.array(data["points"])
    trace = positions[:, 0] - 1j*positions[:, 2]
    source = np.loadtxt(obtain(f"tracks/{key}.csv"), delimiter=",")
    xy = source[:, 0] + 1j*source[:, 1]
    # Maximise absolute complex correlation: invariant to rotation, translation
    # and start offset, but NOT reflection or driving direction.
    f = np.arange(8192) / 8192
    target, ref = resample(trace, f), resample(xy, f)
    correlation = np.fft.ifft(np.fft.fft(target) * np.conj(np.fft.fft(ref)))
    offset = int(np.argmax(abs(correlation)))
    aligned = np.roll(ref, offset) * correlation[offset] / abs(correlation[offset])
    residual = abs(target-aligned)
    if np.median(residual) > 12 or residual.max() > 55:
        raise ValueError(f"{track}: poor trace fit {np.median(residual):.1f} / {residual.max():.1f} m")
    # Keep our centreline. The two offsets from the historical, smoothed
    # centreline are not meaningful individually in the game's frame.
    distance, length = stations(xy)
    widths = np.sum(source[:, 2:4], axis=1)
    samples = np.arange(round(length/10)) / round(length/10)
    values = np.interp(samples - offset/len(f), distance, widths, period=1)
    values = np.median([np.roll(values, i) for i in range(-2, 3)], axis=0)
    # Historical scans often exclude both margin strips and undershoot the
    # published minimum by ~1-2 m. Preserve variation instead of flattening
    # those entire straights to the minimum. Silverstone has a published mean.
    if track == "silverstone":
        values += 15 - values.mean()
    else:
        values += np.clip(low - np.percentile(values, 10), 0, 2)
    values = np.clip(values, low, high)
    for _ in range(4):
        values = (.25*np.roll(values, 1) + .5*values + .25*np.roll(values, -1))
    print(f"{track:12} fit median/max {np.median(residual):5.1f}/{residual.max():5.1f} m, "
          f"start shift {offset/len(f)*length:6.1f} m, "
          f"width min/avg/max {values.min():.1f}/{values.mean():.1f}/{values.max():.1f} m")
    return np.round(values * 100).astype(int).tolist()


if __name__ == "__main__":
    SOURCE.mkdir(parents=True, exist_ok=True)
    obtain("LICENSE")
    obtain("README.md")
    if "--fetch" in sys.argv:
        (SOURCE / "GPL-3.txt").write_bytes(Path("/usr/share/common-licenses/GPL-3").read_bytes())
    result = {track: profile(track, *config) for track, config in CONFIG.items()}
    (SOURCE / "profiles.json").write_text(json.dumps(result, separators=(",", ":")) + "\n")
