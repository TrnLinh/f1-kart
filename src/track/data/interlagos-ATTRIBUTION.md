# Interlagos source notice

2026 target; layout for the event unverified. Older metre-scale MIT trace,
inherited coarse Mapzen elevation profile, synthetic off-road terrain and
procedural architecture/vegetation. No imagery or GeoSampa LAZ is included.

Centerline: Copyright (c) 2019-2025 Tomislav Bacinger.
https://github.com/bacinger/f1-circuits — MIT.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

Elevation: inherited Open Topo Data Mapzen cache.
https://www.opentopodata.org/datasets/mapzen/
https://github.com/tilezen/joerd/blob/master/docs/attribution.md
Mapzen / Open Topo Data. Global SRTM and GMTED2010 terrain data courtesy of the
U.S. Geological Survey. Global ETOPO1 terrain data courtesy of the U.S. National
Oceanic and Atmospheric Administration. The cache does not identify its local
component, vertical datum or acquisition date. Service documentation records
Mapzen v1.1 downloaded May 2020 and nominal 1 arc-second output, including some
interpolation from lower-resolution sources. Component attribution is retained
conservatively; this does not establish a local acquisition date or survey
accuracy. The road profile is median/mean filtered, shifted to a local height
origin, and resampled by lap fraction. Terrain away from it is a synthetic IDW
extension with procedural hills. Buildings/stands/trees are original code
estimates; widths, barriers, kerbs and start/finish remain approximate.

Reference facts: municipal official circuit description, checked 2026-10-01.
https://autodromodeinterlagos.prefeitura.sp.gov.br/circuito
No official artwork is redistributed. Source organisations do not endorse this
unofficial game. Input hashes and coordinate frame are in interlagos-2026.json.

2026-10-02 width audit: original uniform 11m estimate corrected to the municipal
operator's published 12m minimum within its 12–15m range:
https://autodromodeinterlagos.prefeitura.sp.gov.br/pistaoficial
No operator artwork or local surveyed edge data is bundled. Local widths remain
unverified; timing uses a separate width-v2 namespace.

## Primary photo and setting review — 2026-10-02

[FIA's 2025 race preview and historical race photograph](https://www.fia.com/news/f1-2025-sao-paulo-grand-prix-preview)
inform the yellow/green kerb treatment. The
[5 November 2025 FIA circuit map](https://www.fia.com/system/files/decision-document/2025_sao_paulo_grand_prix_-_event_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_quarantine_zone_and_red_zones_map.pdf)
is a reference-only comparison of unchanged broad GP topology. The municipal
[May 2025 works description](https://autodromodeinterlagos.prefeitura.sp.gov.br/w/com-investimento-de-r-163-6-milh%C3%B5es-e-pista-totalmente-recapeada-prefeitura-apresenta-aut%C3%B3dromo-mais-moderno)
and [October 2025 update](https://prefeitura.sp.gov.br/web/obras/w/prefeitura-investe-quase-r-500-milh%C3%B5es-e-transforma-interlagos-em-palco-global-do-automobilismo-e-dos-festivais)
inform an original estimated three-floor hospitality centre behind the paddock.
Dimensions, facade, location and new terrain-following foundations are estimates;
no published floor area, surveyed footprint or 2026 completion status is claimed.
Reference art and imagery are not redistributed. Foundations follow the existing
synthetic terrain. Existing horizontal CRS, unresolved vertical datum, coarse
height cache and width-v2 timing namespace are unchanged.
