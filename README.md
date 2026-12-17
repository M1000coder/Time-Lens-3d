# Time Lens 3D — historical camera

![Time Lens 3D hero](assets/hero.svg)

**Problem:** you are standing somewhere and want to know what this exact place looked like in another year. Archives exist, but they are scattered across portals and hard to feel from street level.

**Result:** Time Lens is **not a game**. It is a historical camera for where you stand. Open it, allow location, turn the phone landscape, and the view is anchored to your GPS position and heading. Physically walk and the streamed scene follows. Drag the huge date dial — or use the mouse wheel — and the same place changes year around you.

**Try it:** open `index.html`, or publish the folder with GitHub Pages (`Settings → Pages → main / root`). No account and no API key are required for the core camera.

## Camera first

- **One-tap opening:** the first screen asks for the browser permissions that cannot be granted silently — fullscreen/landscape, geolocation and motion. A place search and a Paris preview remain available if you refuse GPS.
- **Anchored to where you are:** GPS position, heading and accuracy stay in a minimal HUD with place, year and archive source. Position is smoothed, poor fixes are held, and the local 3D origin recentres only after a large move.
- **Move the phone, look around:** gyroscope with consent, or drag the scene. Physically walking updates the streamed streets and buildings around you.
- **Huge date dial:** year slider 1700–2026, presets **1900 / 1950 / 1980 / 2010 / Today**, play mode, mouse-wheel year change and arrow keys. Known buildings appear/disappear at construction/demolition dates.
- **Photo and video:** shutter saves a PNG; record saves a WebM of the historical scene when the browser supports `MediaRecorder`. Files are named with place + year.
- **Secondary virtual walk:** joystick, WASD, collision and mini-map are hidden behind the 🚶 button. They are a fallback for exploring from a chair, not the main experience.
- Before/after swipe, archive-ghost opacity, share place+date and local favorites remain in the discreet archives drawer.

## Streaming, not stored

Nothing massive is bundled and no city is stored in the repo. Map tiles and archive imagery stream from their public services. Street geometry streams zone by zone from OpenStreetMap Overpass around the camera, prioritised toward the heading, with request queueing, a small in-memory LRU and light browser cache. Level of detail and render resolution adapt automatically to FPS on mobile.

## Real archives + honest reconstruction

- France: IGN aerial archive layers **1950–1965, 1965–1980, 1980–1995**, current IGN aerial imagery and Plan IGN via public WMTS.
- World: OpenHistoricalMap vector style filtered by year, OpenFreeMap/OpenStreetMap today.
- Nearby dated photos from Wikimedia Commons, sorted by closeness to the selected year, with author and licence on every card.
- Official portals for IGN Remonter le temps, Gallica, Europeana, Mapillary, OpenAerialMap, Google Maps/Street View/Earth today.
- Era reconstruction: façades with windows/doors, roofs/materials/colours by period and region, trees, lamps, roads/sidewalks, carts/classic/modern vehicles, people silhouettes, sun/shadows/fog, time of day and season.
- Optional free keys, stored only in the browser: Europeana, Mapillary, OpenRouter free AI era brief. AI output is never treated as an archive.

> This is not a time-travel photograph and not historical Street View everywhere. Archive coverage is incomplete by place and date, demolished buildings may be absent, and heights/façades/vehicles/people are a labelled procedural reconstruction. Archive layers and photo cards are the evidence.

## Quick start

1. Open `index.html` or the GitHub Pages URL and rotate the phone landscape.
2. Tap **🎥 Open camera here** and allow location + motion.
3. Turn the phone to look. Walk physically; GPS updates the scene.
4. Drag the huge date dial, tap a preset, or scroll the mouse wheel to change the year of this place.
5. Tap ● for a photo or ⏺ for video. Open ▤ only when you want archives and sources.

Examples: Paris 1950, Lille 1900, Rome 1850, New York 1930 — see [examples](examples/PLACES.md).

## Sources, licences, limits

See [docs/SOURCES.md](docs/SOURCES.md). Core stack: MapLibre GL JS (BSD-3-Clause), OpenFreeMap/OpenMapTiles/OpenStreetMap (ODbL), OpenHistoricalMap, IGN Licence Ouverte 2.0, Wikimedia Commons per-file licences. Google imagery is linked officially, never scraped or embedded without a key.

## Development

```bash
node tests/test_core.js
python3 -m http.server 8000
```

MIT licence. No personal data is collected by this project; geolocation and optional keys stay in the browser unless the user calls the corresponding public service.
