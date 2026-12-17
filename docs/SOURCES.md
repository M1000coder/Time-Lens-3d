# Sources, licences and honest limits

Research date: 2026-12-17. Coverage: 14 web searches across official docs, wikis, forums and project pages. No video was watched in full.

| Source | Use in app | Access | Licence / rule |
|---|---|---|---|
| OpenStreetMap + Nominatim | Place search on submit only | No key | ODbL, attribution, max 1 req/s, no autocomplete/bulk |
| Overpass API | Stream buildings/roads/water/parks/trees/lamps by zone around the camera | No key | ODbL; public instance fair use, cache locally |
| OpenFreeMap | Modern vector basemap | No key | OpenMapTiles/OSM attribution |
| OpenHistoricalMap | Historical vector style filtered by `start_decdate`/`end_decdate` | No key | Public domain unless noted; landmasses ODbL |
| IGN Géoplateforme WMTS | France aerial 1950–1965, 1965–1980, 1980–1995, current aerial, Plan IGN | Public tiles, no key | Licence Ouverte 2.0, cite IGN + period |
| Wikimedia Commons | Geolocated dated photos | No key | Per-file licence shown on card |
| Gallica / BnF | Official archive portal link | SRU open, reuse per document | Metadata open licence; document rights vary |
| Europeana | Optional archive search | Free personal/project key | Metadata CC0; media rights per item, open filter used |
| Mapillary | Optional street-level images | Free client token | CC BY-SA 4.0 imagery |
| OpenAerialMap | Official portal link | Imagery mostly open | Per-image licence, often CC BY |
| USGS / NASA | Documented future terrain/archive route | Some downloads need account | Mostly public domain / NASA open data |
| Google Maps / Street View / Earth | Official outbound links for today only | No scraping, no embedded key | Google terms |
| MapLibre GL JS | 3D map renderer | CDN | BSD-3-Clause |
| CesiumJS / Three.js | Documented alternatives, not bundled | — | Apache-2.0 / MIT |

## What is real, reconstructed, or unknown?

- **Real evidence:** IGN aerial tiles, archive photo cards, OpenHistoricalMap features with dates.
- **Reconstruction:** camera-first procedural street scene anchored to GPS/search place from streamed OSM geometry; estimated heights, façades/windows/doors/roofs, era palettes, trees/lamps/vehicles/people, sun/fog/season, fallback example scene.
- **Streaming/performance:** zone queue prioritised by camera heading and physical GPS movement, small LRU + light local cache, distance LOD, auto quality by FPS. Public Overpass/Nominatim fair-use limits still apply, so very dense areas can load progressively or fall back.
- **Unknown:** places/dates without archive coverage, demolished buildings absent from OSM/OHM, exact façades, interiors, demolished streets, and whether a procedural vehicle/person/tree stood at that exact spot.

The app never presents AI text as an archive. Optional AI must separate verified sources, plausible reconstruction and unknown.
