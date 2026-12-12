# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow", "numpy", "opencv-python-headless"]
# ///
"""uv run scripts/bake-race-photos.py --fetch  (only the first bake needs network)."""
import hashlib
import json
import sys
from pathlib import Path
from urllib.request import Request, urlopen

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "scratch" / "race-photos"
OUT = ROOT / "public" / "race"
CACHE.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)


def fetch(url, path, md5=None):
    if not path.exists():
        if "--fetch" not in sys.argv:
            raise FileNotFoundError(f"Missing {path}. Run again with --fetch.")
        req = Request(url, headers={"User-Agent": "F1Kart-asset-baker/1.0"})
        with urlopen(req, timeout=90) as response:
            data = response.read()
        if md5 and hashlib.md5(data).hexdigest() != md5:
            raise ValueError(f"Checksum mismatch for {url}")
        path.write_bytes(data)
    if md5 and hashlib.md5(path.read_bytes()).hexdigest() != md5:
        raise ValueError(f"Invalid cached asset: {path}")
    return path


def asset(key, channel):
    files = json.loads(fetch(f"https://api.polyhaven.com/files/{key}", CACHE / f"{key}.json").read_text())
    source = files[channel]["4k"]["hdr"] if channel == "hdri" else files[channel]["1k"]["jpg"]
    path = fetch(source["url"], CACHE / source["url"].split("/")[-1], source["md5"])
    print(key, channel, source["md5"], flush=True)
    return path


def tree(key, name):
    files = json.loads(fetch(f"https://api.polyhaven.com/files/{key}", CACHE / f"{key}.json").read_text())
    model = files["blend"]["1k"]["blend"]
    (CACHE / "textures").mkdir(exist_ok=True)
    fetch(model["url"], CACHE / f"{name}.blend", model["md5"])
    for path, texture in model["include"].items():
        if Path(path).parent != Path("textures"):
            raise ValueError(f"Unexpected image path: {path}")
        fetch(texture["url"], CACHE / path, texture["md5"])


def sky(key, name, exposure):
    # Upper hemisphere only. Preserve hue in the highlights; avoid separately
    # clipping RGB channels or baking a second display transform into the sky.
    path = asset(key + "_puresky", "hdri")
    hdr = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    rgb = cv2.resize(hdr[:len(hdr)//2, :, ::-1], (3072, 768), interpolation=cv2.INTER_AREA)
    lum = rgb @ np.array([.2126, .7152, .0722], dtype=np.float32)
    rgb *= exposure / max(np.median(lum), 1e-9)
    rgb /= 1 + rgb.max(axis=2, keepdims=True) * .76
    photo = Image.fromarray(np.uint8(np.clip(rgb, 0, 1) ** (1/2.2) * 255))
    photo.save(OUT / f"{name}.webp", quality=89)
    photo.thumbnail((800, 200))
    photo.save(CACHE / f"{name}.jpg")


def scan(key, name, target, contrast):
    # Grayscale tiles modulate circuit-specific linear albedos at runtime.
    raw = np.asarray(Image.open(asset(key, "Diffuse")).convert("L"), dtype=np.float32)
    pixels = np.clip((raw - raw.mean()) * (contrast / raw.std()) + target, 0, 255)
    Image.fromarray(np.uint8(pixels)).save(OUT / f"{name}.webp", quality=81)


if __name__ == "__main__":
    if "--tree" in sys.argv:
        tree("tree_small_02", "broadleaf")
        tree("fir_sapling_medium", "fir")
        sys.exit(0)
    scan("asphalt_track", "tarmac", 175, 29)
    scan("grass_ground", "turf", 170, 41)
    scan("coast_sand_04", "sand", 188, 22)
    scan("concrete_wall_003", "concrete", 195, 24)
    sky("kloofendal_48d_partly_cloudy", "clear", .58)
    sky("farm_field", "cloud", .55)
    sky("qwantani_dusk_2", "dusk", .23)
    sky("qwantani_night", "night", .024)
