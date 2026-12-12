# Circuit environments from the driver's seat

For each track, the reference is the **official Formula 1 2025 qualifying
onboard** linked below. The comparison used samples of the real footage
from the videos' public storyboard frames, not a continuous playback or a
simulator lap. The game views use the chase and onboard cameras at fixed
distances on the built spline. A wide shot from the chase camera shows
terrain and buildings that are outside the race camera's field of view.

| Circuit and footage | What stands out at speed | What changed in the game |
| --- | --- | --- |
| [Monza](https://www.youtube.com/watch?v=wgZdpFRpZCs) | Alternating yellow and dark green barriers, a solid wall of foliage around the Lesmos, thin green strips and exposed guardrail. | Layered deciduous stands, bushes at fence height, tricolour panels and occupied viewing areas at Rettifilo, Roggia, Ascari and Alboreto. |
| [Suzuka](https://www.youtube.com/watch?v=puWsv5-4ELg) | The red straight gives way to open terraced banks, red/white/green blocks and a wooded western sector. | Crowds along the climb through the S curves, Japanese flags, more planting around Degner and Spoon, clear views across the figure eight. |
| [Spa-Francorchamps](https://www.youtube.com/watch?v=dO7UdNWjtsw) | Crowds on the left of the descent to Eau Rouge, red and yellow at the climb, open steel rail and deep forest beyond. | Stepped and roofed viewing sections, Belgian flags, coloured edges at Raidillon, denser groups around existing aerial vegetation anchors. Mapped pits and the existing grandstand are retained. |
| [Silverstone](https://www.youtube.com/watch?v=ooeujTa2-k8) | Black and white kerbs, broad green and blue edges, low stands with open sky between them. | New edge palette, the National Pits straight complex, Brooklands clubhouse, occupied stands and temporary hospitality. |
| [Austin](https://www.youtube.com/watch?v=lqDFtwA7EKQ) | A flag above the Turn 1 crest, crowds over the brow and emphatic red, white and blue aprons. | Flags, climbing spectator lawns, Grand Plaza wheel, RV camping along the back straight and striped edges through the esses. |
| [Interlagos](https://www.youtube.com/watch?v=4Z3y6mYDJgM) | Green and yellow beside the road, steep spectator banks above the bowl and pale apartment towers behind them. | Senna S and Reta Oposta seating, a layered skyline, water tower, Brazilian flag and green and blue accents. |
| [Monaco](https://www.youtube.com/watch?v=_5Lr6fDIZG8) | Close steel rails, balconies and sunshades alternate with views of the harbour; the tunnel breaks that rhythm. | Projecting loggias and shutters, canvas shades, quay marquees and selected fence sections. No signage across the chicane escape or inside the Fairmont tunnel. |
| [Singapore](https://www.youtube.com/watch?v=UsYE6ctkLEg) | Continuous lines of light along the fence, saturated colour blocks, and darker trees under the skyline. | Linked lights, clustered office windows, promenade trees, kiosks and blue/yellow paint at the first complex. |
| [Jeddah](https://www.youtube.com/watch?v=yArPBLg2ZKI) | Green and white kerbs, high-contrast walls, cool highlights and gaps along the waterfront. | Corrected kerb palette, lit palms, apartment slabs, waterfront arcades and the Al Rahmah dome. |
| [Bahrain](https://www.youtube.com/watch?v=9eqwVgd65Fc) | Stacked lamps outline the track; the green pit edge contrasts with blue and sand-coloured runoff. | Additional light banks, limestone cuts on the approach to Turn 4, sail-roof stands, ochre ridges and colour strips. The game retains dusk rather than the video's full darkness. |
| [Lusail](https://www.youtube.com/watch?v=j63gdbihAF8) | Hot pink near the grid, orange through the opening sector, then turquoise, violet and lime under dense floodlighting. | Sector-specific bands on the shoulders and tinted gravel, open crowd banks, radial plaza shades and a denser sequence of white lights. |

## Interpretation and placement

The sampled footage informs colour, relative density and sightlines. The
[street](street-environments.md), [desert](desert-environments.md) and
[Grand Prix venue](grand-prix-environments.md) notes cover complementary
still-photo references for architecture outside the close onboard crop.
See also the [earlier map and landmark review](photo-review-2026.md).
No production asset contains a downloaded broadcast, reference still or
copied sponsor graphic. The race panels use original game and venue graphics.
Signs, structures, spectators, vegetation, their exact dimensions and
the changeover points between colours are interpretations, not a 2026 survey.

Wall graphics follow the same segmented runs as the existing barriers.
The printed faces and gantries use one atlas and one batch of support beams.
The [active verges](corner-verges.md) still take precedence over the cosmetic
paint: even brightly coloured gravel has gravel grip. Neither the visual
edges nor the scenery change road heights, wall distances, timing IDs,
drivability, the bridge lift or the chicane escape. The far ground is now
a ring outside the road area so it cannot cover the racing surface up close.

## Checks

Run `npm test` and `npm run build`. With the preview on port 5199, run
`node scripts/check-tracks.mjs`, `node scripts/check-circuit-previews.mjs`
and `node scripts/check-track-switching.mjs`. Useful **in-game** stations
for checking the new scenery, measured from the start:

- Monza 510, 1600 and 2320 m; Suzuka 940 m; Spa 785 m.
- Silverstone 2050 and 3440 m; Austin 270 and 1000 m; Interlagos 730 m.
- Monaco 970 and 2490 m; Singapore 980 m; Jeddah 350 and 990 m.
- Sakhir 1260 m; Lusail 1070, 3710 and 4530 m.

Use high graphics and the onboard camera at Monza 1600 m and Lusail 4530 m.
These views exercise the bloom filter's rejection of non-finite samples
and the horizon ring respectively. The asphalt should stay visible.
