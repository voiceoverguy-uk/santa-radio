# Santa Radio Christmas 2027 — 350-stop tracker

## Release scope

- **2026 Christmas Eve remains 290 stops**, with the same route and scheduled arrival calculations.
- **2027 Christmas Eve has 350 stops**: the existing 290 plus 60 newly added destinations.
- Delivery remains **24 December 10:00 UTC → 25 December 11:20 UTC**.
- The 60 new cities are primarily in Santa Radio's UK and USA audience markets, followed by Canada, Australia, Germany, France, Ireland, Croatia, Italy, Sweden, Brazil, India, Spain and New Zealand.
- Each of the 60 new cities has an original delivery postcard; existing country, region and general postcards continue to apply.
- The public tracker, homepage map, timeline, progress statistics, and protected preview are updated to use the chosen Christmas year's route.

## Source of truth

- Existing cities: `src/tracker/data/santaItinerary.json` (290 records).
- New 2027 cities: `src/tracker/data/santaItinerary2027Additions.json` (60 records).
- Original 2027 city postcards: `src/tracker/data/deliveryPostcards2027.json`.
- Routing and deterministic arrival/departure calculations: `src/tracker/data/santaRouteStops.ts` and `src/tracker/lib/santaRoute.ts`.
- Native-compatible published schedule: `public/tracker/2027/route.json`.
- Regression checks: `src/tracker/scripts/itinerary350.test.cjs`.

**The original 290-city data must not be overwritten.** New editions are added as separate files and selected by Christmas year. Do not switch to 400 for 2028 unless a reviewed dataset exists.

## Preview

The existing access-controlled route `/santa-tracker/preview?year=2027` opens an isolated simulated Christmas 2027 clock at 24 December, 10:00 UTC. The preview's destination list and jump controls use the 350-stop schedule. It does **not** change the public real-time clock.

Public website visitors continue to see their appropriate annual route: 290 in 2026, 350 starting with the 2027 edition.

## Native app handover (iOS, Android, tvOS)

The mobile/TV apps historically have separately compiled tracker content. **Updating GitHub's website does not automatically replace an installed native application's bundled tracker.** For the 2027 native releases:

1. Load or bundle `https://www.santaradio.co.uk/tracker/2027/route.json` (after production deployment), or export the equivalent version-controlled schedule during the app build.
2. Decode each stop's `id`, `number`, `name`, `lat`, `lng`, `timeZone`, `arrivalUtc`, `departureUtc`, `region`, `countryCode` and optional `cityPostcard`.
3. Use the exact UTC timestamps from this manifest rather than independently rebalancing the route or changing the 25h20m window.
4. Preserve radio stream playback, volume/mute, remote focus, CarPlay/AirPlay, and existing store signing identifiers.
5. Compare corresponding website and app results at: 2027-12-24T10:00Z, 2027-12-24T16:00Z, 2027-12-25T05:00Z, 2027-12-25T10:00Z, 2027-12-25T11:20Z. Check current location, next stop, visited count, progress and marker position.
6. Test the new 60 city-specific postcards, date-line wrapping, 2026 history, loading and offline behaviour.
7. Do not submit a native update to App Store Connect or Google Play without the owner's separate approval.

## Verification

```bash
node --test src/tracker/scripts/itinerary290.test.cjs src/tracker/scripts/itinerary350.test.cjs src/tracker/scripts/route-expansion.test.cjs
npx tsc --project src/tracker/tsconfig.json --noEmit
npm run build
```

The newly added JSON dataset was checked for unique IDs, valid latitude/longitude values, supported IANA time zones and exactly one original postcard per new city. City coordinate precision and native app builds still require final geographic and device QA before the 2027 launch.

## Future annual growth

Keep every year's itinerary versioned and explicit; do not automatically increase stop counts as a gimmick. Consider a vetted 400-city Christmas 2028 edition only once quality, location requests and mobile/TV performance justify it.
