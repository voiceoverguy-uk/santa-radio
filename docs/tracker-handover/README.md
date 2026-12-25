# START HERE — Santa Radio tracker handover: Apple TV (tvOS)

**Updated 25 December 2026 — covers the website through 24 December 2026, 22:27:25 UTC.**

- Source of truth: [website source at `39ec69a`](https://github.com/voiceoverguy-uk/santa-radio/tree/39ec69a397630b49028ba9bb621804c21a7e6dae) (full SHA: `39ec69a397630b49028ba9bb621804c21a7e6dae`).
- Visual references: [Santa Tracker](https://www.santaradio.co.uk/santa-tracker) and [Santa Radio homepage](https://www.santaradio.co.uk/). These are the preferred public URLs, not Replit development previews; the current commit is the source reference, not a guarantee of deployed production parity.
- Goal: bring the existing Santa Radio **Apple TV** tracker up to the website's standard using native Swift/SwiftUI, while keeping the existing radio player working exactly as before. Do not create a replacement app, embed a web page, or modify the other platform targets.
- Scope of this handover update: documentation and source inspection only. Only this README is being updated. No app code, website runtime code or radio configuration is changed; no manual deployment or store submission is requested. Normal repository automation may run on a documentation commit.

> **Important: the October ZIP and its guide are historical.** They describe 44 stops, an earlier 10:00 finish, a 50-minute UK dwell, emoji artwork and older seasonal rules. The website now has **290 destinations, a 25-hour 20-minute journey, a different schedule and original illustrated markers**. Use this README and the pinned December source first. Do not apply the historical calculations or World-default screenshots to the new native tracker.

## 1. What changed on 24 December

| Website change | Source commit(s) | What to carry across to tvOS |
| --- | --- | --- |
| Restore the large interactive homepage map during the live journey, alongside live statistics; fix the first-render placeholder/large layout | [`d2b98d4`](https://github.com/voiceoverguy-uk/santa-radio/commit/d2b98d4cd48bce0a6a10052da7488ba856c9842b), [`94f5f77`](https://github.com/voiceoverguy-uk/santa-radio/commit/94f5f775f4d0704e6ced66c1e11214d55485e6fe), [`cd46d04`](https://github.com/voiceoverguy-uk/santa-radio/commit/cd46d0400d5cfb7ea40b3a672320113dbdd89e2b), [`ba0ff74`](https://github.com/voiceoverguy-uk/santa-radio/commit/ba0ff74e5d4124a7e33c89340ee523a0cc71c84e) | Map is the main attraction, not an afterthought below a statistics-only screen. Use a large map and legible live dashboard together. |
| Restore the travelled line on the homepage | [`5829127`](https://github.com/voiceoverguy-uk/santa-radio/commit/5829127b5e9d0782498ed1e659431b5f1f5a7040) | Sort visited destinations by scheduled arrival, draw the gold/outlined dashed route, split at the date line. Use one route renderer for overview and full tracker. |
| Original chimney artwork and two falling presents | [`890ebab`](https://github.com/voiceoverguy-uk/santa-radio/commit/890ebab38b0e38c16a3b7012e9bf177477ae0e3d), [`b7a8f14`](https://github.com/voiceoverguy-uk/santa-radio/commit/b7a8f14db2c0519a39594f26c55e0e12c9069e88), [`2fccfd8`](https://github.com/voiceoverguy-uk/santa-radio/commit/2fccfd8aef5f9cc2e2b6d4ecbaf01cc699dfb30a) | Short, geographically anchored delivery flourish at each estimated arrival, with reduced-motion fallback. |
| Default to close-up **Follow Santa**, not World | [`d374221`](https://github.com/voiceoverguy-uk/santa-radio/commit/d374221264ccb73b6ed4fa92b97db0a854db6526) | Open in Follow mode. Keep World, region browsing and a minimap available; manual changes must not be overridden by clock ticks. |
| Subtle sleigh sparkles and timed destination toast | [`5e496c3`](https://github.com/voiceoverguy-uk/santa-radio/commit/5e496c33816196fa1924ae760ad09764575b899d), [`69ce87b`](https://github.com/voiceoverguy-uk/santa-radio/commit/69ce87b55950f6a67156cca5e06b43db348a6b2c), [`7275d53`](https://github.com/voiceoverguy-uk/santa-radio/commit/7275d53f02926b9448698494c848c8ce80794474), [`39ec69a`](https://github.com/voiceoverguy-uk/santa-radio/commit/39ec69a397630b49028ba9bb621804c21a7e6dae) | Sample actual route history in transit, render lights using the same camera transform, and show “Santa has arrived in [place]!” briefly at arrival. The final two fixes matter: calculate the trail after camera/projection setup and use readable notification typography. |

The main map is the authoritative visual reference. The homepage's ordinary mini-map remains a world overview; its expanded view uses the full map. Do not confuse the homepage preview with a new independent tracking engine. Website-only navigation highlighting, SEO, quizzes, greeting offers and other Christmas Eve editorial changes are outside this Apple TV task.

## 2. Reuse inventory — exact source paths

All paths below are in the pinned December website revision, **not** the October export. Start with [src/tracker](https://github.com/voiceoverguy-uk/santa-radio/tree/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker) and [the tracker artwork directory](https://github.com/voiceoverguy-uk/santa-radio/tree/39ec69a397630b49028ba9bb621804c21a7e6dae/public/images/tracker).

| Reusable data or reference | Source | Native approach |
| --- | --- | --- |
| 290 destinations, stable IDs, names, ISO country codes, map regions, lat/lng, IANA zones, GeoNames IDs | [`src/tracker/data/santaItinerary.json`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/data/santaItinerary.json) | Copy the original JSON into a tvOS bundle resource unchanged; decode with Codable. Do not create a shortened list or use an old 44-stop data file. |
| Geographic attribution and timing explanation | [`src/tracker/data/itinerary-sources.md`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/data/itinerary-sources.md) | Retain attribution, including GeoNames CC BY 4.0 and source/modification notes, in accessible credits or accompanying legal documentation. See that file for station-coordinate sources. |
| Stop models, flag, fictional antics, offset and annual scheduling | [`src/tracker/data/santaRouteStops.ts`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/data/santaRouteStops.ts), [`trackerConstants.ts`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/data/trackerConstants.ts) | Translate the logic to Foundation Swift. JSON is reusable; TypeScript is reference logic, not compiled native source. |
| State, annual year selection, current/next/visited stop, position, direction, counters, clocks, countdowns | [`src/tracker/lib/santaRoute.ts`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/lib/santaRoute.ts), [`src/lib/ukDates.js`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/lib/ukDates.js) | Pure deterministic Swift route engine with injected date and device timezone; parity fixtures from the actual website. |
| Holidays, route research, post-Christmas rest, party, stats and stories | `src/tracker/data/santaHolidays.ts`, `santaActivities.ts`, `santaRouteExtras.ts`, `christmasFacts.ts`, `src/tracker/lib/postChristmas.ts`, `seasonalStats.ts`, `deliveryPostcards.ts`, `postcardSeason.ts`; `data/deliveryPostcards.json`, `data/seasonalPostcards.json` | Bundle JSON where available; export the TS arrays to data at build time or translate deliberately. Keep chosen holiday/research destination consistent across map, text and activity. Preserve provenance. |
| Map geometry, projection, palette and camera | [`src/tracker/data/worldMapPaths.ts`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/data/worldMapPaths.ts), [`components/trackerCamera.ts`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/components/trackerCamera.ts), [`components/mapPalette.ts`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/components/mapPalette.ts), `components/MapGeographyLabels.tsx` | Convert paths once to a vector resource or native paths; redraw overlays in common map coordinates. Copy palette/region bounds and labels, not browser SVG elements. |
| Day/night shading | [`src/tracker/components/solarLighting.ts`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/components/solarLighting.ts) | Port the UTC solar declination/subsolar longitude and night polygon algorithm; cache per effective minute. No web tiles or geocoder. |
| Core map, route line, sparkles, arrival overlay, art viewer, controls | [`src/tracker/components/SantaMap.tsx`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/components/SantaMap.tsx), [`SantaArrivalDelivery.tsx`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/components/SantaArrivalDelivery.tsx), [`src/tracker/tracker-journey.css`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/tracker-journey.css), `tracker.css` | SwiftUI Canvas/Path and normal native controls. Recreate the original artwork using Paths/shapes, or export its static elements as native-ready image resources; implement movement and opacity natively. |
| Direction and seasonal sprite selection | [`src/tracker/lib/santaMarker.ts`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/lib/santaMarker.ts), [`components/SantaMarker.tsx`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/components/SantaMarker.tsx) | Reuse the actual PNGs, keep aspect ratio and transparency. Centre artwork on coordinate; mirror the image only, never the map or camera. |
| Homepage overview, main screen, stats/story/timeline | [`src/tracker/components/SantaTrackerBanner.tsx`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/components/SantaTrackerBanner.tsx), `SantaTrackerClient.tsx`, `SantaStats.tsx`, `SantaStory.tsx`, `SantaTimeline.tsx`, `MapPlaceTooltip.tsx` (same components directory) | One shared native route snapshot; adapt for a ten-foot interface, destination details and accessible focusable itinerary. |
| Preview controls and effective clock | [`src/tracker/lib/santaPreview.ts`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/lib/santaPreview.ts), `components/SantaPreviewPanel.tsx` | Debug-only injectable clock, pause/1×/10×/60×/300×, city jumps and full-run controls. Public production uses actual time. |
| Optional arrival chime | [`src/tracker/lib/arrivalChime.ts`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/src/tracker/lib/arrivalChime.ts), `components/useArrivalChime.ts`, [`public/audio/tracker/arrived.mp3`](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/public/audio/tracker/arrived.mp3) | Separate opt-in one-shot effect, only if safe with the existing player. Not part of the core tracker or radio stream. |

### Artwork to copy (original files, not screenshots)

From `public/images/tracker/`:

- `santa-sleigh.png` (right-facing) and `santa-sleigh-left.png`.
- `santa-traditional-front.png` (North Pole preparation).
- `santa-holiday.png`, `santa-holiday-front.png`.
- `santa-route-scout.png`, `santa-route-scout-front.png`.
- `santa-shattered.png`, `santa-armchair.png`, `santa-party.png`.
- `mince-pie.png` (destination pin).

Other optional branding: `src/assets/home/santa-tracker-logo.webp`, `public/images/santa-post-stamp.png` for postcards (where supported), `public/images/santa-tracker-share.png` (web social card) and `public/images/santa-radio-logo.png`. Keep the existing Apple TV app icon/brand assets unchanged. Confirm artwork/map/font reuse permissions and relevant attribution before distribution. Import only needed resources into the tvOS target, preserve alpha and use the original art. Do not upscale a screenshot of the website; do not fetch external branding or imagery. The new chimney scene is **source inline SVG**, not a missing PNG or video.

Artwork selection: live direction uses the two separate sleigh PNGs (48×32 logical map display units at base scale); direction is computed from the shortest longitude delta on the incoming leg during dwell and the outgoing leg after departure, default left. Holiday/scout images (36×40) use the original at negative longitude, horizontally mirrored at positive longitude and front-facing at precisely Greenwich. Prep uses traditional front. After completion, tired Santa gives way to armchair after eight hours (40×44); New Year party has its own image (36×40). Use the exact `santaMarker.ts` branches; follow view increases artwork scale by 1.5. Maintain the centre anchor and aspect ratio, including when the image changes.

## 3. The tracker model — no external position service

The word “live” refers to a clock-driven **fictional estimated journey**. Bundled locations and calculations drive it; there is no GPS, Google/NORAD feed, map tile API, personal location, tracking API key, database, radio metadata dependency or original Replit server requirement. The radio stream itself is separate and still needs its existing network connection. Keep estimates labelled as estimates.

### Exact annual schedule

- Build from the 290-row JSON in its original order; all IDs are unique. Keep all three Antarctic research stations. No American Samoa stop; the last destination is Honolulu, not a return flight.
- For each stop use its IANA timezone offset on **25 December 00:00 UTC in the route year** (including DST, :15/:30/:45 offsets). Implement with Foundation Calendar in UTC plus `TimeZone(identifier:)` and `secondsFromGMT(for:)`; invalid IDs should be reported rather than silently treated as UTC. Device timezone is used for the seasonal rest/party rules below, not for delivery scheduling.
- Group stops by offset, descending (+14 to −10). Within a band, prefer the same map region as the previous stop if any candidates remain; otherwise consider all remaining. Choose the nearest by `1 − (sin(latA)sin(latB) + cos(latA)cos(latB)cos(lngA−lngB))` in radians. Strict less-than comparison retains source order on ties. Initial anchor is Kiritimati; London must be the first stop in the UTC-zero band. Carry the previous selected stop through bands exactly as in `getScheduledStops`.
- Let base = 24 December 00:00 UTC; band start hour = 24 − offsetHours; following hour = next band's start or 35 + 20/60 for the final band. Let slotMilliseconds = min(1, followingHour − bandStartHour) × 3,600,000 / bandStopCount. Arrival = base + bandStartHour × 3,600,000 + round(index × slotMilliseconds). Departure = arrival + min(480,000 ms, 0.6 × slotMilliseconds). Match JS integer Date truncation and rounding, not Swift integer division; cache a year's ordered schedule. The default two-minute dwell field is a fallback, not the actual scheduled dwell. The TS module also sorts its exported `santaStops` into the initial current-UTC-year schedule; preserve stable source tie order and check cross-year parity rather than relying on dictionary ordering.
- **LIVE = 24 December 10:00 UTC inclusive to 25 December 11:20 UTC exclusive.** First arrival Kiritimati; last Honolulu arrives earlier than the end and stays the marker's last LIVE location. Do not shorten to a 24-hour journey.
- Current = last arrival at or before effective time; next = first arrival strictly after it; visited = IDs whose arrival is at or before time. State is at-stop before departure, in-transit otherwise (UK special state can override the status). At exact departure the source state can switch to transit while position/direction still hold until the instant has passed. During dwell use exact stop coordinates. After departure interpolate latitude linearly and longitude by the short arc; normalise across ±180°. Never interpolate between arbitrary screen points. Arrival timestamps, marker, dashboard, facts, ETA and visited route must be derived from the same snapshot.
- London anchors midnight UTC. UK special window starts two hours before London's arrival and ends at **London's calculated departure**, not 00:50. `approachingUK` is true only before London arrival; it does not pin Santa in Britain before then (or throughout the band). `getCurrentStop`/position follow the actual schedule.
- Progress is elapsed fraction of the whole 25h20m window (clamp 0…1, 100% on completion; dashboard rounds percent to one decimal). Estimated gifts = round(2,500,000,000 × fraction), km = round(510,000,000 × fraction); show rounded miles using 0.621371. Live speed is the fictional fixed 6,650,000 mph, not a computed actual vehicle speed. Use 64-bit counts and Double; do not infer population/households. Show meaningful region/city, local clock (last stop while travelling if appropriate), next stop and ETA, travelled/remaining counts, progress and gifts/distance.
- The source shows 290 visited in COMPLETE at the data level but **clears live line and visited styling on the map** immediately on completion; post-Christmas is a different scene, not a frozen Honolulu path.

### Year-round and post-Christmas rules

Replicate `getSeasonalTrackerMode`, `getChristmasEveYear` and `postChristmas.ts` instead of a simplistic December 24-only conditional.

| Phase | Rule at the current source revision |
| --- | --- |
| Holidays | Engine OFF_SEASON outside other phases; roughly 2 January local through 9 November UTC, including January/February. July has its own copy. A randomly selected bundled holiday persists during the visible phase. |
| Route research | 10 November UTC through 22 December UTC. Choose a destination from the holiday list with research copy. From 1–23 December the UI has a stable per-session 25% North Pole visit choice (five possible messages), otherwise research presentation where appropriate; preserve this separate UI override, and the December override can also affect 23 December even though the engine is PREPARING. |
| Preparation | Engine PREPARING from 23 December 00:00 UTC until takeoff; use traditional marker unless source presentation override applies. |
| Christmas Eve/day LIVE | Absolute UTC start/end above. |
| Completion/rest | At 25 December 11:20 UTC, COMPLETE where the device's local calendar meets the `getSeasonalTrackerMode` condition (25–31 December local after the route ends, and 1 January local). Map normally returns to North Pole grotto with fictional rest activities. First eight hours after end use tired sprite. |
| New Year | In COMPLETE, local 31 December 18:00 through 1 January 02:59:59 is party presentation. Tour holds a shuffled city for ten local-clock minutes, continuous through midnight. Then rest on 1 January, holidays on 2 January. Use prior Christmas route year locally on 1 January. |

Mix of UTC and viewer-local calendar is intentional in this version; test in GMT, USA and Pacific timezones around midnight/year rollover. Random selections/caption order can vary per session; inject a seed/clock for tests. Source captions sometimes rotate using real wall time, while delivery values use effective time; do not let a cosmetic ticker move the actual route. Dashboard seasonal activities and postcard content should use their source rules rather than old delivery counters year-round.

### Preview and lifecycle

Use a debug/simulator-only preview configuration, clearly labelled **Simulation — not live**. Have a single clock interface with real-time and simulated implementations. Effective time = simulatedStart + (realNow − activationRealTime) × speed. Pause is 0×; changing speed must rebase on the current simulated instant. City jumps use the generated schedule, including London's actual midnight, Kathmandu's offset and Honolulu. Full-run speed = (25h20m in ms)/(selected duration in ms) (2/5/10 minutes). A debug reset must cleanly restore real time; don't share preview state with the radio player or production tracker. Older "American Samoa" and "holiday resumes" legacy jump keys in web source are not current itinerary or seasonal truth; omit misleading shortcuts, keep actual boundary tests. At 300× some 9-second arrival windows will be skipped; allow a paused/1× arrival preview rather than replaying a backlog of invented events.

A single timer/snapshot per visible tracker, absolute time rather than accumulating ticks, on foreground/resume immediately recompute. Keep radio alive independently of scene lifecycle. Cancel only tracker timers/effects on exit. Offline tracking continues from bundled data and the device clock; inaccurate device clocks and differences in OS timezone database versions can affect parity.

## 4. Native SwiftUI rendering guide

**Recommended architecture** (suggested names, not claimed to exist in your app):

| Suggested component | Responsibility |
| --- | --- |
| `TrackerStop`, `ScheduledStop`, `TrackerRouteEngine` | Codable itinerary, Foundation dates/calendar and pure calculations. No player, networking or SwiftUI dependency. |
| `TrackerSnapshot`, `TrackerClock` | Immutable state for one effective Date, test injection; publish per second for counters. |
| `TrackerViewModel` | Main-actor state, selected camera/region, selected story/stop, debug time and presentation flags. Existing app/player owner remains outside. |
| `TrackerMapCanvas`, `TrackerMapProjection`, `TrackerCamera` | Cached world geometry, wraps, solar lighting, visited route, active leg, markers. |
| `SleighMarker`, `ArrivalDeliveryView`, `ArrivalToast`, `SparkleTrail` | Original artwork and bounded native effects derived from snapshot time. |
| `TrackerScreen`, `TrackerDashboard`, `TrackerItineraryView` | TV-friendly map and stats, remote controls, accessible destination details and optional fullscreen map. |

Use SwiftUI [Canvas](https://developer.apple.com/documentation/swiftui/canvas) or native Path/CoreGraphics for the map, normal SwiftUI views for text and interaction. Choose supported APIs for the existing tvOS target/SDK, not an assumed new minimum deployment version. Canvas itself does not provide individual accessibility or focus; add normal native buttons and an accessible itinerary list. Do not use WKWebView, DOM, browser SVG/CSS timers, JavaScript runtime bridging, web hover, localStorage, Safari fullscreen APIs, html-to-image or browser share/download flows.

### Map projection, layers and camera

- Preserve the website's equirectangular 1000×500 coordinate plane: x = (longitude + 180)/360 × 1000; y = (90 − latitude)/180 × 500. Convert `worldMapPaths.ts` (SVG path strings) to a bundle JSON of points/path commands or a build-time native vector representation. Parse supported commands correctly once, not every frame. Preserve paths, coastline, original aspect ratio and per-path land palette. Do not replace with Apple Maps or online tiles if visual parity is the goal.
- Palette: ocean #2F83B7; coastline #F1D6A3; grid #C6E7F2; land cycle #78A967, #91B777, #568B59, #A8B77B, #B89A68, #C58C62; route outline #17334A, route gold #FFD36F, active leg #FFF8E7. Match website layering and original mince-pie pins.
- Draw ocean → land → night overlay (dark #081e17 at 25%) → grid/geography labels → visited route and current leg → pins/now-next labels → sparkles/chimney → centred Santa → native overlay/dashboard. Calculate night shading from effective UTC date with the source 720 half-degree columns; update per minute and duplicate consistently in wrapped view.
- Follow opens by default; source camera width = 200 map units (5× World); center exactly on Santa even at poles. Use the World camera center (500,250), width 1000, and source region boxes/padding from `trackerCamera.ts`. For aspect-fit 2:1 viewport map space, scale s = 1000 / cameraWidth, translate to (500 − cx×s, 250 − cy×s), then scale for the actual TV frame. Apply the same transform to every layer. Keep the map clipped within its frame, but plot labels/UI in safe area. Make manual World and region choices sticky for the current view; no forced auto-cycling except optional explicit presentation/capture mode (website can alternate every 15 seconds).
- Pacific mode, or Follow near projected x < 100 or x > 900: shift points with x < 500 by +1000; draw duplicated world/night geometry and geography labels (use the source wrap convention throughout). In a route segment where projected |dx| > 500, unwrap b by +/-1000, intersect with edge (0 or 1000, or 500/1500 with Pacific wrap), finish at the opposite edge and continue. Interpolate edge y with the same fraction. Use separate Move/Line subpaths rather than a long diagonal. For current-leg segments the website suppresses cross-seam straight joins; a native split is an acceptable improvement if parity tests verify the geographic result. Keep route and camera independent.
- Visited route is LIVE-only and ordered by actual arrival; use outlined gold dashes 5/3 in map-sized units (3.4 outline, 1.7 inner stroke, scaled for camera). Draw current/next leg in thinner pale dashed style. Distinguish visited/current/next both by symbol and text, not colour alone. Show current/next labels and a world inset with camera rectangle whenever zoomed. Use actual `regionCamera` logic (including Pacific) to keep regional pins visible.
- Marker anchor must be computed from the same snapshot as camera and line. Do not animate camera and marker in competing implicit animations: the web explicitly removed CSS transform tweening to prevent drift on time jumps and accelerated previews. If smoother playback is desired, sample the engine at render time ([TimelineView](https://developer.apple.com/documentation/swiftui/timelineview)) while counters update once per second; redraw both from that same sample, snap on discontinuities. Cache the annual schedule, static paths, decoded artwork and solar overlay; limit decorative updates to visible/needed frames for Apple TV performance.

### Christmas Eve animations — exact gates and native translation

Read `SantaMap.tsx`, `SantaArrivalDelivery.tsx` and the latest `tracker-journey.css` together.

| Effect | Actual website rule | Native implementation |
| --- | --- | --- |
| Sleigh sparkles | Only LIVE, current stop exists, effective time strictly after current stop's departure. 7 history samples at effectiveNow − 7,14,…49 seconds; project onto the same wrapped plane; keep only samples whose distance from Santa is strictly >0.12 and <100 map units. Use alternating pale gold/cream circles, larger cross-twinkles at indices 0,3,6, decreasing opacity, 1.8s alternate twinkle and stagger −0.23s × index. | Compute locations from route engine after camera/wrap selection, never from stale screen-space history; clamp to seven lights, clip to map. Use source radii 3.3/2 scaled by k, opacity 0.85−index×0.09. Avoid particles spawning during dwell; if final leg has no movement the filter naturally removes them. |
| Chimney & parcel drop | LIVE + current stop, arrival age 0 ≤ age < 9,000 ms, anchored at the scheduled stop; scene fades over 8.5s; artwork offset (27,−12), scale = pixelFactor/s × 1.3. Original red roof/bricks/chimney and two red/green presents with gold ribbon, twinkling stars. Each gift falls over 2.4 seconds, delays 0.45s and 2.8s; move from −18 to +24, rotate a little, shrink/fade into chimney, twinkle 1.3s. | Native Path/Shape or bundled separate static artwork layers plus transforms/opacity. Use (journeyYear, stopID) identity and elapsed arrival age so re-entry doesn't invent or endlessly restart arrivals. Derive visibility from effective time; at normal 1× use matching durations and fade. |
| Arrival toast | Same 9-second gate; hidden when artwork viewer is open; top-centred pill with gold border #e6ce86, dark green #092b21ed, cream #fff7dc; “🎁 Santa has arrived in [displayLabel]!” 8.5s fade/slide (9–78% fully visible). | TV-safe overlay with large text, non-interactive (no focus stealing); reserve space away from selected controls. Reopening a screen at late arrival age should display only remaining time, not restart full animation. |

Reduce Motion: honour SwiftUI's [accessibilityReduceMotion](https://developer.apple.com/documentation/swiftui/environmentvalues/accessibilityreducemotion). Disable twinkling, drop translation/rotation, slides, pulsing and decorative camera animation; use a static chimney, static toast and optionally static/faded or no trail. Keep arrival/location text and all statistics available. No flashes or focus changes on arrivals. Keep route timing unchanged. Source CSS disables animations and hides moving gifts in reduced motion; the slightly stricter static/native behaviour is deliberate.

### Ten-foot TV experience (proposed presentation)

- Maintain current Santa Radio navigation and its working player. Open the tracker in a large landscape map-first layout on 16:9 displays; keep a compact now-playing/play-pause surface accessible in the existing location/pattern. Use legible high contrast gold/cream text on dark festive surfaces, readable from a sofa. Provide a dedicated expanded map view if it fits the existing navigation; never trap the user in it.
- A reachable focus row: Follow Santa (default selection), World, Regions, Itinerary/details and an optional chime toggle. Native focusable Button controls and a stable [FocusState](https://developer.apple.com/documentation/swiftui/focusstate/); use remote directional navigation + Select to activate. Back/Menu must dismiss overlays first, then return using existing app navigation, restoring previous focus. Play/Pause must keep the radio behaviour, not toggle debug or map animation. Keep animation layers non-focusable; don't build a 290-item map focus maze. Offer grouped/scrollable destination list (past/current/upcoming) and searchable itinerary if appropriate to the existing UI.
- Let system focus styling work, reserve room for focused scaling, respect safe area/overscan and 1080p/4K; keep high-contrast labels, current/next ETA and stop count visible. VoiceOver should announce meaningful current/next text when inspected, not read every tick or sparkle. Avoid high-frequency live announcements and show status in words as well as colour. Reference [Apple focus and selection](https://developer.apple.com/design/human-interface-guidelines/focus-and-selection/).
- Holiday/research, preparation, rest and party use the same native map and seasonal artwork year-round. Postcards may be viewed as native cards; browser download/share is not a requirement for tvOS. Do not add message ordering, paid offers, signup forms or unnecessary website chrome, tracking permissions, data collection, or store features in this tracker task.

## 5. Radio is a hard regression boundary

**The tracker is an additional visual experience inside the existing app, not a new radio app.**

Before changing anything in the receiving project, identify the single owner of the current player (AVPlayer or whatever the project actually uses), global player state, audio session, stream and metadata configuration, remote/Now Playing command handling and routing/navigation. Keep all existing instances, streams/URLs, metadata, artwork, reconnect/failure handling, volume controls, audio route/AirPlay where supported, interruptions and state persistence. Do not reinitialise radio player in tracker view init/onAppear, stop it on tracker dismissal, replace a shared root view, register competing remote commands, change entitlements, app/bundle ID, signing, build number, store settings or audio-session category/activation as a side effect of animations. Do not port website radio providers, stream URLs or website service code.

Optional arrival chime: only using the included authorised asset if appropriate and if playback is isolated from radio; default OFF. Follow `arrivalChime.ts` continuous-arrival guard: key delivery:year:stopID, require prior sample, changed arrival key, unchanged reset key/speed, 1× or 10× only, real elapsed >0 and <5s, positive advance no greater than elapsed×speed +1.5s; throttle 2.5s; reset baseline on jumps, speed change, view exit and resume. Website toggle previews a quiet chime (volume 0.45); if previewing audio in tvOS, do so only upon explicit action. Use the app's existing audio-session policy/owner and a separate lightweight effect player; never duck, pause, restart or compete with the live radio. Do not change global AVAudioSession even to force mixing; coordinate with the existing implementation. If coexistence is not demonstrably safe, omit/disable the effect rather than risk the radio. Visual flourishes work identically without audio.

## 6. Receiving project — what is still needed

Read-only repository inventory on 25 December: the accessible [santa-radio-ios repository](https://github.com/voiceoverguy-uk/santa-radio-ios/tree/43ef94aaf20c0245afcdd4c0978a61e7193a59e6) contains Expo/mobile tracker sources, an iPhone Xcode project at `artifacts/santa-radio-mobile/ios/SantaRadio.xcodeproj` and Apple Watch sources; no identifiable native Apple TV/tvOS target, Swift tracker view or tvOS scheme was found there. The website repository also has iPhone artefacts, not the known receiving Apple TV source. This is a statement about the two inspected trees, **not** a claim that the owner's Mac has no TV app. Search of connected repository names did not identify a separate tvOS repository. The actual Apple TV Xcode project, branch and target are not available to this handover.

**Guy: open the existing Santa Radio Apple TV project folder in Codex on the Mac (not the website or iOS/Watch folder).** If sharing files instead, provide a sanitised repository or ZIP preserving the Xcode folder structure. Do not supply signing secrets or private keys. Ask for only the missing items after inventory:

- [ ] The actual tvOS `.xcodeproj/project.pbxproj` and/or workspace, shared tvOS scheme, applicable `.xcconfig`, package manifest/lockfiles, resource references and target membership.
- [ ] Existing Apple TV app entry point and root navigation, main screen and existing tracker Swift view(s), map/route files, timers and assets.
- [ ] Existing radio owner/player/controller, stream configuration and metadata/album-art services, audio session/interruption management, Now Playing and remote-command handling, player views and any storage dependencies.
- [ ] tvOS-specific `Assets.xcassets`, existing tracker resources and fonts, Info.plist and entitlement files if any, deployment target, current supported Xcode/tvOS version and relevant public dependencies. Redact secrets/credentials. Do not send profiles/certificates or account API keys.
- [ ] Existing unit/UI test targets, build scheme and known-working screenshots/video of Apple TV's current radio and tracker (if available).
- [ ] Confirm the desired existing tracker entry, whether there is a separate view for full-screen tracking, and whether the optional chime is wanted (default off).
- [ ] Verified read access to pinned website source and artwork above (not just the October ZIP). If Codex lacks GitHub access, provide only the listed data/reference/native asset files from the pinned revision with commit SHA, and retain geographic/licence notices.

Do not guess filenames, target identifiers, audio implementations or signing configuration. Do not generate a brand-new Xcode project just because a target is missing. Stop and ask for the actual receiving project if it cannot be located.

## 7. Verification plan and handover limitations

Read-only inspection checked the latest main commit, actual updated map/style files, itinerary/schedule code, asset directory and iOS repository file tree. The original October verification is historical. No website build, native compile, device test, audio playback test or deployed-production screenshot was performed for this December documentation update.

The JSON inventory was parsed (290 destinations, 290 unique IDs); a schedule calculation using the inspected algorithm and available IANA offsets produced the following 2026 UTC reference values (cross-check against actual pinned TS functions in the receiving environment, then generate machine-readable golden fixtures). These are estimated Santa timings, not external tracking information.

| Instant or stop | Expected reference |
| --- | --- |
| 23 Dec 00:00 | PREPARING (engine) |
| 24 Dec 09:59:59.999 / 10:00:00 | PREPARING → LIVE, Kiritimati arrival, 0% |
| Kiritimati | 24 Dec 10:00:00 arrival; 10:08:00 departure |
| Kathmandu | 24 Dec 18:15:00 arrival (UTC+5:45) |
| 24 Dec 22:00 | UK approach begins, not UK delivery |
| 24 Dec 22:40 | 50.0% of 25h20m journey, 1.25B gifts, 255M km |
| London | 25 Dec 00:00:00 arrival; 00:02:15 departure (derived for 2026), UK special state ends at that departure |
| Honolulu | 25 Dec 10:00:00 arrival; 10:08:00 scheduled departure, remains last position while LIVE |
| 25 Dec 11:19:59.999 / 11:20:00 | LIVE → COMPLETE (GMT device), completed count 290 and delivery route clears; North Pole rest artwork |
| 31 Dec 17:59:59 / 18:00 local | Rest → New Year party |
| 1 Jan 02:59:59 / 03:00 / 2 Jan 00:00 local | Party → rest → holiday, with previous Christmas year until after local 1 January |

Source suite references: `src/tracker/scripts/itinerary290.test.cjs`, `route-expansion.test.cjs`, `marker-artwork.test.cjs`, `postcard-seasons.test.cjs`, `tests/tracker-290.spec.js`, `tests/tracker-motion.spec.js`, `tests/tracker-artwork.spec.js`, `tests/tracker-preview-controls.spec.js`, `tests/santa-tracker.spec.js`. Use as test oracles; some existing assertions are stale (particularly World-default and stats-instead-of-map tests). Do not blindly copy them or change web tests in this task. Run relevant pinned route tests with existing website dependencies if available; record new results and failures truthfully. The computed table above is a read-only cross-check, not a reported website-suite pass.

Checklist for future implementation:

- [ ] Same ordered 290 IDs and arrival/departure timestamps as web, all timezone bands including Nepal and India, DST and fractional offsets, stable ties, two different route years. Generate fixture JSON from `getScheduledStops` and compare ordered IDs/times with native XCTest. Validate missing/invalid resource/timezone failure handling.
- [ ] At dwell start/end and next arrival, current/next/visited, coordinates, direction, flags, clock, ETA, local status and progress agree; no jump across world at ±180°, marker stays anchored in follow and during camera changes; no invented UK 50-minute dwell.
- [ ] Follow is default on normal entry; World/region selectable, world inset aligned, map prominent and visited route visible only LIVE. 290 pins including Antarctica; accessible itinerary without focus traps.
- [ ] Test arrival at 0 ms, 8,999 ms, 9,000 ms; two gift drops, no replay after reload/exit/clock jump; destination toast disappears, no persistent focus change. Trail at seven sampled time points only when in transit; no off-season effect or stale particles across date line/preview changes. Test reduced motion and non-colour states.
- [ ] Verify 1×, paused, 10×, 60×, 300×, full-run/skipped arrivals, reset and foreground/resume. Test dates/timezones around November/December transitions, completion, December visits, New Year and January across local/UTC midnight. Validate that no debug preview leaks into shipping tracker or other screens.
- [ ] Build existing tvOS scheme for simulator using actual scheme/target from `xcodebuild -list`; run XCTest and if feasible native UI tests; compare the pinned website with fixed time screenshots. Check 1080p and 4K on a real Apple TV, Siri Remote focus, Back/Menu, VoiceOver and Reduce Motion. No claims of hardware validation from simulator alone.
- [ ] Radio regression baseline before edit and after: start audio → navigate to tracker → change camera/region → open/close place detail/fullscreen → trigger several arrivals → leave/re-enter repeatedly; same player instance, uninterrupted stream, correct metadata, remote play/pause, normal reconnect/interruption and output routing. Start, pause and resume from tracker and original screen. Test chime OFF and, only if implemented, opt-in without interruption; simulate stream/network loss and recovery; tracker continues offline. No new remote-command registrations or audio-session mutation. No regression to the main radio experience.
- [ ] Report exact changed files, build/test commands/results, remaining differences and any hardware-only checks. No version increment, archive, release, deployment, signing change, upload, TestFlight or App Store submission without separate explicit instruction.

## 8. Ready-to-use Codex prompt — paste into the Apple TV project

Copy the whole block below into Codex **with the existing Santa Radio Apple TV Xcode project open on your Mac**. It is a future implementation prompt; this README update is not authorisation to modify or submit an app now.

```text
I own Santa Radio. I want to modernise the EXISTING native Santa Radio Apple TV
(tvOS) tracker to match my latest Santa Radio website, not rebuild the radio app.

Source of truth:
https://github.com/voiceoverguy-uk/santa-radio/blob/main/docs/tracker-handover/README.md
Pinned website code: https://github.com/voiceoverguy-uk/santa-radio/tree/39ec69a397630b49028ba9bb621804c21a7e6dae
Public visual reference: https://www.santaradio.co.uk/santa-tracker
The 27 October export/44-stop guide is historical. Use the pinned December code.

FIRST, inventory the local folder, git status (preserve my work), project/workspace,
actual tvOS target, scheme, deployment version, existing tracker, app navigation,
radio player owner, stream/metadata/audio-session/remote-control code and assets.
Read the README's receiving-project checklist. If this is not the actual Apple TV
project, or files/resources/access are missing, stop and tell me exactly what
folder or files you need. Do not invent a target, replace the app or edit iOS/Watch.
Show me the proposed scope and baseline radio test/build results before edits.

After I explicitly approve implementation, make the smallest focused change in
the existing tvOS target. Native Swift/SwiftUI only; no embedded webpage, WebView,
external tracking API, key or online map. Import the exact 290-city JSON and
original tracker PNGs, credits and optional licensed resources; convert the
world map SVG paths to native vector data. Port the current source calculations
to a testable pure Foundation engine, not the old route. Generate parity fixtures
from the pinned TypeScript schedule. Preserve 10:00 UTC 24 Dec to 11:20 UTC 25 Dec
(exclusive end), IANA offset bands with fractional offsets, ordered geographic
nearest-stop slots, London anchor and calculated dwell, Honolulu last, post-
Christmas rest/party/holiday/research phases and estimates. Use one effective
clock and snapshot for map and data; debug simulation must stay isolated.

Make the large screen feel like the website: default close-up Follow Santa,
World and region views, world minimap, bright land/ocean palette, day/night
shading, dateline-safe travelled gold dashed route, mince-pie pins, original
directional Santa sleigh/seasonal sprites, next-stop ETA, estimated progress,
gifts, miles, speed and itinerary. Use a shared 1000x500 projection/camera.
Sleigh and camera must never drift apart. Implement the original chimney/two
dropping gifts at scheduled arrivals for <9 seconds, transient "Santa has
arrived in [place]!" celebration, and seven route-anchored subtle sparkles
sampled every 7 seconds behind Santa only in transit. Match the source timings,
art layers, wrap and reduced-motion alternatives in the README; no fake
arrivals on debug jumps or repeated effects while dwelling. Do not copy Google
or NORAD assets. Keep the screen readable across the living room, with native
Siri Remote focus, Back/Menu behaviour, accessible itinerary, safe areas and
VoiceOver. No unnecessary UI or paid promotions.

PRESERVE RADIO: use the existing player and shared state unchanged. Keep stream,
Now Playing/metadata/artwork, remote controls, audio session, output routing,
reconnect and existing navigation working. Audio must continue while tracking,
switching camera, opening/dismissing overlays and returning to radio. No new
player owner, no stream restart, no audio-session reconfiguration, no unrelated
dependency/entitlement/signing/bundle ID/build number changes. Optional existing
arrival chime must be opt-in, safe with ongoing radio; skip if uncertain. Radio
failure must not stop the offline tracker and tracker exit must not stop radio.

Run the actual existing tvOS scheme's build and tests. Add native route fixtures
and tests for boundary times, 290 stops, UK arrival/dwell, date-line, camera,
sprites, arrival window and skipped preview, accessibility and radio regressions.
Record anything not testable without real Apple TV. Report changed files, test
results, any intentional native adaptations, and outstanding hardware checks.

DO NOT distribute, archive, upload, submit, bump version, change signing, modify
other apps or deploy the website. Stop after local implementation/testing and
wait for my separate instruction for any release. If only reviewing this
handover, make no app changes at all.
```

## 9. Historical October website export (not the tvOS brief)

The original handover was a sanitised source snapshot with no production changes. For provenance see the [previous README](https://github.com/voiceoverguy-uk/santa-radio/blob/39ec69a397630b49028ba9bb621804c21a7e6dae/docs/tracker-handover/README.md), [TRACKER-GUIDE.md](TRACKER-GUIDE.md), [VERIFICATION.md](VERIFICATION.md), [DOWNLOAD-INSTRUCTIONS.md](DOWNLOAD-INSTRUCTIONS.md) and [RECEIVING-AGENT-MESSAGE.txt](RECEIVING-AGENT-MESSAGE.txt). They describe the 27 October 2026 ZIP, not a regenerated December archive. The ZIP's generated `EXPORT-SCOPE.json`, `FILE-MANIFEST.json` and external checksum describe only that export. Do not mix checksums or label October test results as December/native results. No new ZIP has been generated here. The old ZIP remains useful for historical full-site sources, but use pinned December paths for tracking.

If working on the website rather than the TV app: retain the pinned lockfile, inspect package scripts and use the existing Node/React/Vite build workflow (`npm ci`, `npm run dev`, `npm run build`, `npm start`, as appropriate). The historical website guide documents browser aliases, styles, SSR and full-site dependencies. Those are not requirements for a native tracker. Radio playback/metadata, history DB, Clerk/staff access, greeting generation, FTPS, Brevo, analytics and external media are separate services. Do not copy secrets, private data, provider credentials or production configuration into this app or turn on unrelated services just to display the map. No change to SantaGuy's tracker is requested.
