# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=10,<13"]
# ///
"""Derive a clean, approximate ground palette from the licensed SPW crop.

The source orthophoto stays intact. This visual land-cover heuristic removes
baked aerial shadows/roof detail at driving distance; it is not a survey.
Run: uv run scripts/bake-spa-surfaces.py
"""
from pathlib import Path
from PIL import Image, ImageFilter

root = Path(__file__).resolve().parents[1]
image = Image.open(root / "src/track/data/spa-ortho-2026.jpg").convert("RGB")
reference = image.filter(ImageFilter.GaussianBlur(4))
colors = []
pixels = reference.get_flattened_data() if hasattr(reference, "get_flattened_data") else reference.getdata()
for r, g, b in pixels:
    brightness = (r + g + b) / 3
    if brightness < 90:
        color = (79, 101, 58)  # forest floor
    elif g > r * 1.015 and g > b * 1.025:
        color = (101, 124, 65)  # mown/rough grass
    elif brightness > 181 and min(r, g, b) > 168:
        color = (172, 164, 139)  # pale gravel and earth
    elif max(r, g, b) - min(r, g, b) < 15 and brightness > 112:
        color = (120, 123, 116)  # neutral paved/service surfaces
    else:
        color = (101, 124, 65)  # leafless spring vegetation gets a clean grass tint
    # Only broad variation survives; detail is supplied in physical metres.
    tint = 0.96 + min(1, brightness / 255) * 0.08
    colors.append(tuple(round(c * tint) for c in color))
surface = Image.new("RGB", image.size)
surface.putdata(colors)
surface = surface.filter(ImageFilter.GaussianBlur(2))
output = root / "src/track/data/spa-surface-2026.jpg"
surface.save(output, quality=90)
print(f"Baked approximate surface colours: {output.name} ({output.stat().st_size} bytes)")
