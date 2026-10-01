# Qatar / Lusail source and reconstruction notice

Lusail centerline data is derived from **Tomislav Bacinger,
bacinger/f1-circuits**, under the **MIT licence**. The full copyright,
permission and warranty notice is retained verbatim in
`qatar-source-LICENSE.txt`; retain that notice in distributed track-data
credits when integrating this circuit. It applies to `qatar-source.geojson`
and the derived centerline in `qatar-2026.json`.

The exact source is [qa-2004.geojson at commit
54d2ad3d1cbe7a122b7e55698da350988e569adf](https://github.com/bacinger/f1-circuits/blob/54d2ad3d1cbe7a122b7e55698da350988e569adf/circuits/qa-2004.geojson),
committed **2025-07-25** and acquired **2026-10-02**.
GeoJSON SHA-256: `961a8c50ce500ed83446ce32e5947ce594706a7d8d7ae4fcffc60b78a38f822b`.
Licence-file SHA-256: `f093960027c8ebcc3220000b8316ec29cc6f9149b7625ebad02524bf44ebf2f3`.

Transformations: WGS84 longitude/latitude to EPSG:32639 metres; relative to
the first point; northing reversed into game z; closed uniform approximately
10 m resampling; all y values are **synthetic zero**, with no measured vertical
datum. The original geographic size is retained without scaling to a lap target.
The numerical decimals do not imply surveyed accuracy.

Target season is **2026**. [Formula 1's 2026 Qatar event page](https://www.formula1.com/en/racing/2026/qatar)
confirms Lusail and the **5.419 km** reference length. The
[FIA's 2025 circuit map](https://www.fia.com/system/files/decision-document/2025_lusail_event_-_circuit_map_-_qatar_2025.pdf),
dated **2025-11-27**, is previous-season topology evidence. Neither reference
establishes that this community trace reproduces every 2026 race-day detail.
These references are linked, not redistributed.

[The circuit operator's venue information](https://beta.lcsc.qa/circuit-and-venue-hire)
lists a nominal **12 m** track width. [Its facility page](https://beta.lcsc.qa/lusail-international-circuit-about-us)
describes the **402.1 m** pit building and **50** pit boxes. Constant road width,
35 m gameplay runoff, continuous barriers, the decorative pit lane, start/finish,
equal-third sectors, stand placements, roof profiles, all building heights,
landscaping and lighting are estimates in **original code-native geometry**.
The main grandstand/pit complex general setting is inspired by the documented
venue; these are not measured building models.

No source imagery or measured terrain is distributed. The flat desert terrain,
night sky, sand detail, painted runoff and vegetation are visual approximations.
The high tier adds facade frames, individual seats, palms/scrub, stars and sparse
illustrative light pools; lamp emission is illustrative, not calibrated lux.
This reconstruction is not affiliated with Formula 1, the FIA, or the venue.
