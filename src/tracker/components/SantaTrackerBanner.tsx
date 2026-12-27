"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import HomepageSectionHeading from "../../components/HomepageSectionHeading.jsx";
import trackerLogo from "../../assets/home/santa-tracker-logo.webp";
import { getSeasonalTrackerMode, getCurrentStopId, getInterpolatedMapPosition, getJourneySleighDirection, getDashboardData, getVisitedStops, getChristmasEveYear, getPublishedRouteYear, isHolidaySeason, isRouteResearchSeason, isDecemberVisitSeason, getRandomDecemberTrackerVisit, getRouteResearchCopy, isChristmasInJuly, getRandomHoliday, type DecemberTrackerVisit, type HolidayDestination } from "@/lib/santaRoute";
import { getJumpTime } from "../lib/santaPreview";
import { worldMapPaths } from "@/data/worldMapPaths";
import { santaStops, getSantaStops, getStopArrivalDate } from "@/data/santaRouteStops";
import { MAP_PALETTE, mapLandColor } from "./mapPalette";
import { getSantaMarkerArtwork } from "../lib/santaMarker";
import SantaMarker from "./SantaMarker";
import SantaMap from "./SantaMap";
import { loadTrackerStages } from "../lib/trackerStageSettings";
import MapGeographyLabels from "./MapGeographyLabels";
import MapPlaceTooltip, { useMapPlaceTooltip } from "./MapPlaceTooltip";
import { getNightOverlayPath, getSolarPosition } from "./solarLighting";

export default function SantaTrackerBanner() {
  const [sneakPeek, setSneakPeek] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [holiday, setHoliday] = useState<HolidayDestination | null>(null);
  const [decemberVisit, setDecemberVisit] = useState<DecemberTrackerVisit | null>(null);
  const decemberVisitRef = useRef<DecemberTrackerVisit | null>(null);
  const holidaySeason = now !== null && isHolidaySeason(now);
  const decemberVisitSeason = now !== null && isDecemberVisitSeason(now);
  const travellingSeason = holidaySeason || (now !== null && isRouteResearchSeason(now)) || decemberVisitSeason;

  useEffect(() => {
    setNow(new Date());
    void loadTrackerStages().then(() => setNow(new Date()));
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!now) return;
    setHoliday(travellingSeason ? previous => previous ?? getRandomHoliday() : null);
  }, [travellingSeason]);

  useEffect(() => {
    if (!now) return;
    if (isDecemberVisitSeason(now)) {
      if (decemberVisitRef.current === null) {
        const visit = getRandomDecemberTrackerVisit();
        decemberVisitRef.current = visit;
        setDecemberVisit(visit);
      }
    } else if (decemberVisitRef.current !== null) {
      decemberVisitRef.current = null;
      setDecemberVisit(null);
    }
  }, [now]);

  if (!now) {
    return (
      <section className="tracker-banner relative overflow-hidden" aria-label="Santa Tracker">
        <div className="absolute inset-0 star-field opacity-60" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <TrackerBannerHeading />
        </div>
      </section>
    );
  }

  const data = getDashboardData(now);
  const publishedYear = getPublishedRouteYear(now);
  const stops = getSantaStops(publishedYear);
  const isLive = data.mode === "LIVE";
  const isComplete = data.mode === "COMPLETE";
  const northPoleVisit = decemberVisitSeason && decemberVisit?.kind === "NORTH_POLE";
  const decemberResearching = decemberVisitSeason && decemberVisit?.kind === "ROUTE_RESEARCH";
  const onHoliday = !decemberVisitSeason && data.mode === "OFF_SEASON" && holidaySeason && holiday !== null;
  const researching = decemberVisitSeason ? decemberResearching : data.mode === "ROUTE_RESEARCH";
  const inJuly = data.mode === "OFF_SEASON" && isChristmasInJuly(now);

  if (northPoleVisit && decemberVisit?.kind === "NORTH_POLE") {
    data.statusHeadline = "Back at the North Pole";
    data.statusSubtext = decemberVisit.message;
    data.currentStopName = "North Pole";
    data.currentStopFlag = "🎅";
    data.currentStopRegion = "Arctic";
  }
  if (researching && holiday) {
    data.statusHeadline = `Prepping the route in ${holiday.name}`;
    data.statusSubtext = getRouteResearchCopy(holiday);
    data.currentStopName = holiday.name;
    data.currentStopFlag = "🧭";
    data.currentStopRegion = holiday.country;
    const x = ((holiday.lng + 180) / 360) * 100;
    const y = ((90 - holiday.lat) / 180) * 100;
    data.mapPosition = { lat: holiday.lat, lng: holiday.lng, x, y };
  }

  const statusLabel = isLive
    ? data.state === "UK_SPECIAL_WINDOW"
      ? data.approachingUK ? "🇬🇧 Approaching the UK!" : "🇬🇧 Delivering in the UK Now!"
      : `Delivering in ${data.currentStopRegion}`
    : isComplete
    ? data.statusHeadline
    : northPoleVisit
    ? "At the North Pole with Head Elf"
    : researching
    ? holiday ? `Prepping the route in ${holiday.name}` : "Prepping the route"
    : data.mode === "PREPARING"
    ? "Getting ready at the North Pole"
    : onHoliday && inJuly && holiday
    ? `🎄 Christmas in July — ${holiday.name}`
    : onHoliday && holiday
    ? `🏖️ On Holiday in ${holiday.name}`
    : "At the North Pole";

  const dotColor = isLive
    ? data.state === "UK_SPECIAL_WINDOW"
      ? "bg-santa-red animate-pulse"
      : "bg-green-400 animate-pulse"
    : isComplete
    ? "bg-santa-gold"
    : onHoliday && inJuly
    ? "bg-green-400"
    : onHoliday
    ? "bg-santa-gold"
    : "bg-green-400";

  const statusBadge = (
    <div className={`tracker-status inline-flex items-center gap-2 rounded-full px-3 py-1.5${sneakPeek ? " tracker-status--sneak-peek" : ""}`}>
      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${dotColor}`} />
      <span className="text-xs font-medium text-gray-200 uppercase tracking-wider">
        {sneakPeek ? "Christmas Eve Sneak Peak" : statusLabel}
      </span>
    </div>
  );

  return (
    <section className={`tracker-banner ${isLive ? "tracker-banner--live " : ""}relative overflow-hidden`} aria-label="Santa Tracker">
      <div className="absolute inset-0 star-field opacity-60" />
      <div className={`relative ${isLive ? "max-w-[1440px]" : "max-w-6xl"} mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14`}>
        <TrackerBannerHeading />
        <div className={`tracker-banner-map-layout tracker-banner-content flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-8`}>

          <div className="tracker-banner-copy flex-1 text-center lg:text-left lg:max-w-lg">
            <Link to="/santa-tracker" className="tracker-banner-logo-link" aria-label="Open the Santa Tracker">
            <img
              className="tracker-banner-logo"
              src={trackerLogo}
              alt="Santa Tracker — Santa Radio"
              width={980}
              height={560}
              loading="lazy"
              decoding="async"
            />
            </Link>
            {(isLive || isComplete) && <div className="mb-4">{statusBadge}</div>}
            {publishedYear === 2027 && (
              <p className="text-xs font-semibold uppercase tracking-wider text-santa-gold mt-2">
                New for Christmas 2027 · 350 destinations · 60 new stops
              </p>
            )}

            <p className="mt-3 text-gray-300 text-sm sm:text-base leading-relaxed max-w-lg mx-auto lg:mx-0">
              {isLive
                ? `Follow Santa's estimated ${stops.length}-stop Christmas Eve journey, from Kiritimati to Honolulu, Hawaii, including Antarctic research stations. The estimated journey finishes at 11:20 UTC on Christmas Day.`
                : isComplete
                ? data.statusSubtext
                : northPoleVisit
                ? data.statusSubtext
                : researching
                ? holiday ? `Santa’s on a quick research trip to ${holiday.name}, scouting the Christmas Eve route before returning to the North Pole.` : data.statusSubtext
                : data.mode === "PREPARING"
                ? data.statusSubtext
                : onHoliday && inJuly && holiday
                ? `It's Christmas in July! Santa's celebrating mid-year festivities while ${holiday.activity.charAt(0).toLowerCase()}${holiday.activity.slice(1)}. Only ${Math.ceil((new Date(now.getFullYear(), 11, 25).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))} days until the real thing!`
                : onHoliday && holiday
                ? `Santa's on holiday! He's currently ${holiday.activity.charAt(0).toLowerCase()}${holiday.activity.slice(1)}. Route-research trips begin on 10 November.`
                : "Follow Santa's Christmas Eve journey in real time. Live route updates, fun facts, a countdown, and the full itinerary."}
            </p>


          </div>

          <div className="tracker-banner-visual flex-shrink-0 w-full lg:w-auto">
            <div className="tracker-banner-map-group">
              <MiniMap onSneakPeekChange={setSneakPeek} completedData={isLive || isComplete || data.mode === "PREPARING" ? data : undefined} time={now} holiday={onHoliday || researching ? holiday : null} researching={researching} northPoleVisitMessage={northPoleVisit ? data.statusSubtext : undefined} />
              {statusBadge}
              {isLive && <div className="tracker-banner-live-stats w-full"><LiveStats data={data} /></div>}
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}

function TrackerBannerHeading() {
  return (
    <HomepageSectionHeading
      eyebrow="THE ENTIRE JOURNEY"
      title="THE SANTA TRACKER"
      subtitle="Follow Santa not just at Christmas, but the whole year!"
      supportingLine=""
      titleId="tracker-banner-title"
      className="tracker-banner-heading"
      eyebrowClassName="tracker-banner-eyebrow"
      titleClassName="tracker-banner-title"
      subtitleClassName="tracker-banner-tagline"
    />
  );
}

function LiveStats({ data }: { data: ReturnType<typeof getDashboardData> }) {
  const stats = [
    { label: "Journey Progress", value: `${data.progressPercent.toFixed(1)}%` },
    { label: "Regions Visited", value: `${data.visitedCount} / ${data.totalStops}` },
    {
      label: "Gifts Delivered",
      value:
        data.estimatedGifts >= 1_000_000_000
          ? `${(data.estimatedGifts / 1_000_000_000).toFixed(1)}B`
          : `${(data.estimatedGifts / 1_000_000).toFixed(0)}M`,
    },
    { label: "Current Location", value: `${data.currentStopFlag} ${data.currentStopName}` },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full">
      {stats.map((s) => (
        <div
          key={s.label}
          className="tracker-card p-3 text-center"
        >
          <div className="text-santa-cream font-medium text-sm sm:text-base tabular-nums break-words">
            {s.value}
          </div>
          <div className="text-santa-gold/75 text-[10px] uppercase tracking-wider mt-0.5">
            {s.label}
          </div>
        </div>
      ))}
    </div>
  );
}

function MiniMap({ time, holiday, researching = false, northPoleVisitMessage, completedData, onSneakPeekChange }: { onSneakPeekChange: (active: boolean) => void; completedData?: ReturnType<typeof getDashboardData>; time: Date; holiday: HolidayDestination | null; researching?: boolean; northPoleVisitMessage?: string }) {
  const places = useMapPlaceTooltip();
  const mapRef = useRef<HTMLAnchorElement>(null);
  const expandButtonRef = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const lastPreviewCity = useRef<string | null>(null);
  const [previewTime, setPreviewTime] = useState<Date | null>(null);
  const isSneakPeek = previewTime !== null;
  useEffect(() => { onSneakPeekChange(isSneakPeek); }, [isSneakPeek, onSneakPeekChange]);
  useEffect(() => {
    if (completedData) { setPreviewTime(null); return; }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
      setPreviewTime(null);
    };
    const start = () => {
      stop();
      if (!visible || document.hidden || motion.matches) return;
      const began = performance.now();
      // Local display clock only: never activate or save the private preview.
      // New Year party destinations, plus Honolulu for a Pacific glimpse.
      const cities = ["london", "sydney", "newyork", "paris", "berlin", "tokyo", "hongkong", "singapore", "bangkok", "dubai", "capetown", "riodejaneiro", "lasvegas", "edinburgh", "auckland", "melbourne", "seoul", "amsterdam", "barcelona", "rome", "lisbon", "losangeles", "miami", "buenosaires", "honolulu"];
      let cycle = -1;
      let routeStart = 0;
      timer = setInterval(() => {
        const elapsed = performance.now() - began;
        // Fifteen-second glimpses, separated by 35 seconds of current status.
        const phase = (elapsed - 8000) % 50000;
        const nextCycle = Math.floor((elapsed - 8000) / 50000);
        if (elapsed >= 8000 && nextCycle !== cycle) {
          cycle = nextCycle;
          const choices = cities.filter(city => city !== lastPreviewCity.current);
          const city = choices[Math.floor(Math.random() * choices.length)];
          lastPreviewCity.current = city;
          routeStart = getJumpTime(`city:${city}`).getTime() - 60_000;
        }
        setPreviewTime(elapsed >= 8000 && phase < 15000
          ? new Date(routeStart + phase * 60) : null);
      }, 50);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      start();
    }, { threshold: 0.5 });
    if (mapRef.current) observer.observe(mapRef.current);
    document.addEventListener('visibilitychange', start);
    motion.addEventListener('change', start);
    return () => {
      clearInterval(timer);
      observer.disconnect();
      document.removeEventListener('visibilitychange', start);
      motion.removeEventListener('change', start);
    };
  }, [Boolean(completedData)]);
  const previewPosition = completedData ? completedData.mapPosition : previewTime ? getInterpolatedMapPosition(previewTime) : null;
  const mapTime = previewTime ?? time;
  const stops = getSantaStops(getPublishedRouteYear(mapTime));
  const solarMinute = Math.floor(mapTime.getTime() / 60_000);
  const solarTime = new Date(solarMinute * 60_000);
  const nightPath = useMemo(() => getNightOverlayPath(solarTime), [solarMinute]);
  const solarPosition = useMemo(() => getSolarPosition(solarTime), [solarMinute]);
  // The homepage used to show only delivery pins. Reuse the main tracker's
  // visited-stop route, with dateline splits, so both maps tell the same story.
  const routeSegments = useMemo(() => {
    if (getSeasonalTrackerMode(mapTime) !== "LIVE") return [];
    const visited = getVisitedStops(mapTime);
    const year = getChristmasEveYear(mapTime);
    const ordered = [...getSantaStops(year)].sort((a, b) =>
      getStopArrivalDate(a, year).getTime() - getStopArrivalDate(b, year).getTime(),
    ).filter(stop => visited.has(stop.id));
    const project = (stop: typeof santaStops[number]) => ({
      x: ((stop.lng + 180) / 360) * 1000,
      y: ((90 - stop.lat) / 180) * 500,
    });
    const segments: string[] = [];
    for (let i = 1; i < ordered.length; i++) {
      const a = project(ordered[i - 1]);
      const b = project(ordered[i]);
      if (Math.abs(b.x - a.x) > 500) {
        const bx = b.x < a.x ? b.x + 1000 : b.x - 1000;
        const edge = bx > a.x ? 1000 : 0;
        const fraction = (edge - a.x) / (bx - a.x);
        const y = a.y + (b.y - a.y) * fraction;
        segments.push(`M${a.x},${a.y}L${edge},${y}`);
        segments.push(`M${1000 - edge},${y}L${b.x},${b.y}`);
      } else {
        segments.push(`M${a.x},${a.y}L${b.x},${b.y}`);
      }
    }
    return segments;
  }, [Math.floor(mapTime.getTime() / 60000)]);

  const artwork = completedData
    ? getSantaMarkerArtwork(completedData.mode, previewPosition?.lng ?? 0, "left", mapTime)
    : previewTime && previewPosition
    ? getSantaMarkerArtwork("LIVE", previewPosition.lng, getJourneySleighDirection(previewTime))
    : holiday ? getSantaMarkerArtwork(researching ? "ROUTE_RESEARCH" : "OFF_SEASON", holiday.lng)
      : getSantaMarkerArtwork(getSeasonalTrackerMode(mapTime), 0, "left", mapTime);
  const santaX = previewPosition ? previewPosition.x * 10 : holiday
    ? ((holiday.lng + 180) / 360) * 1000
    : ((0 + 180) / 360) * 1000;
  const santaY = previewPosition ? previewPosition.y * 5 : holiday
    ? ((90 - holiday.lat) / 180) * 500
    : ((90 - 90) / 180) * 500;

  const previewSecond = previewTime ? Math.floor(previewTime.getTime() / 1000) : null;
  const previewLabel = useMemo(() => {
    if (previewSecond === null) return '';
    const date = new Date(previewSecond * 1000);
    const dashboard = getDashboardData(date);
    const schedule = [...getSantaStops(getChristmasEveYear(date))].sort((a, b) => getStopArrivalDate(a, getChristmasEveYear(date)).getTime() - getStopArrivalDate(b, getChristmasEveYear(date)).getTime());
    const currentId = getCurrentStopId(date);
    const index = schedule.findIndex(stop => stop.id === currentId);
    const from = schedule[index]?.region;
    const to = schedule[index + 1]?.region;
    const countries = from === to ? from : [from, to].filter(Boolean).join(' → ');
    return `${countries ?? dashboard.currentStopRegion} · ${dashboard.currentStopName}`;
  }, [previewSecond]);
  const caption = completedData ? completedData.statusHeadline : previewTime ? `Christmas Eve sneak peek · ×60 simulation · ${previewLabel}` : researching && holiday
    ? `Santa's route research location: ${holiday.name}`
    : holiday
    ? `Santa's holiday location`
    : northPoleVisitMessage
    ? "Santa is helping Head Elf at the North Pole"
    : getSeasonalTrackerMode(time) === "PREPARING"
    ? "Getting ready at the North Pole"
    : "Santa's at the North Pole";

  return (
    <div ref={places.containerRef} className="relative">
    <Link
      ref={mapRef}
      data-sneak-peek={previewTime ? "true" : "false"}
      to="/santa-tracker"
      aria-label={`Open the Santa Tracker: ${caption}${researching && holiday ? `. ${getRouteResearchCopy(holiday)} Research locations are separate from Christmas Eve delivery stops.` : northPoleVisitMessage ? `. ${northPoleVisitMessage}` : ""}`}
      className="tracker-map tracker-banner-map block w-full rounded-lg border overflow-hidden"
    >
      <svg
        viewBox={previewTime ? `${santaX - 100} ${santaY - 50} 200 100` : artwork ? "-84 -42 1168 584" : "0 0 1000 500"}
        className="w-full"
        style={{ aspectRatio: "2 / 1" }}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <rect width="1000" height="500" fill={MAP_PALETTE.ocean} />
        <g stroke={MAP_PALETTE.coastline} strokeWidth={previewTime ? "0.25" : "0.85"} strokeLinejoin="round">
          {worldMapPaths.map((d, i) => (
            <path key={i} d={d} fill={mapLandColor(i)} />
          ))}
        </g>
        <path
          data-night-overlay=""
          data-solar-time={mapTime.toISOString()}
          data-declination={solarPosition.declinationDeg.toFixed(3)}
          data-subsolar-longitude={solarPosition.subsolarLongitudeDeg.toFixed(3)}
          d={nightPath}
          fill="#081e17"
          fillOpacity="0.25"
          pointerEvents="none"
        />
        <MapGeographyLabels scale={previewTime ? 0.28 : 1} />
        {routeSegments.length > 0 && (
          <g data-homepage-journey-route="" fill="none" pointerEvents="none">
            <path d={routeSegments.join("")} stroke={MAP_PALETTE.routeOutline} strokeWidth={3.4} strokeDasharray="5 3" strokeLinecap="round" />
            <path d={routeSegments.join("")} stroke={MAP_PALETTE.route} strokeWidth={1.7} strokeDasharray="5 3" strokeLinecap="round" />
          </g>
        )}
        <g data-route-stops="">
          {stops.map((stop) => {
            const x = ((stop.lng + 180) / 360) * 1000;
            const y = ((90 - stop.lat) / 180) * 500;
            const size = previewTime ? 1.5 : 6;
            return <g key={stop.id} data-stop-id={stop.id}
              onPointerEnter={event => { if (event.pointerType !== "touch") places.show(stop, event.currentTarget); }}
              onPointerLeave={places.hide}>
              <image href="/images/tracker/mince-pie.png" x={x - size / 2} y={y - size / 2}
                width={size} height={size} preserveAspectRatio="xMidYMid meet" pointerEvents="none" />
              <circle cx={x} cy={y} r={size} fill="transparent" />
            </g>;
          })}
        </g>
        {!previewTime && <circle cx={santaX} cy={santaY} r="18" fill="#D4AF37" opacity="0.3">
          <animate attributeName="r" values="12;22;12" dur="2s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.3;0.1;0.3" dur="2s" repeatCount="indefinite" />
        </circle>}
        <g data-santa-location="" data-santa-lat={previewPosition?.lat ?? holiday?.lat ?? 90} data-santa-lng={previewPosition?.lng ?? holiday?.lng ?? 0} transform={`translate(${santaX} ${santaY})`}>
        {artwork ? (
          <SantaMarker artwork={artwork} scale={previewTime ? 0.65 : 2} />
        ) : <text
          x={0}
          y={0}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="28"
          className="select-none"
        >
          🎅
        </text>}
        </g>
      </svg>
      <div className="tracker-map-caption" aria-hidden="true">
        {caption}
      </div>
    </Link>
    <MapPlaceTooltip tooltip={places} />
    <button ref={expandButtonRef} type="button" className="tj-fullscreen-button"
      aria-label="Expand homepage map" title="Expand map"
      onClick={() => setExpanded(true)}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M9 3H3v6m12 12h6v-6M3 3l6 6m12 12-6-6" />
      </svg>
    </button>
    {expanded && <SantaMap initiallyExpanded
      christmasPreviewSpeed={previewTime ? 60 : undefined}
      chimeSpeed={previewTime ? 60 : 1}
      onExpandedClose={() => {
        setExpanded(false);
        requestAnimationFrame(() => expandButtonRef.current?.focus());
      }}
      effectiveTime={mapTime}
      mapPosition={{ lat: previewPosition?.lat ?? holiday?.lat ?? 90, lng: previewPosition?.lng ?? holiday?.lng ?? 0, x: santaX / 10, y: santaY / 5 }}
      onHoliday={!!holiday && !researching && !previewTime}
      researchDestination={researching && !previewTime ? holiday : null}
      northPoleVisitMessage={northPoleVisitMessage}
      santaInfo={{ title: previewTime ? "Christmas Eve preview" : completedData?.currentStopName ?? holiday?.name ?? "North Pole", description: completedData?.statusSubtext ?? caption }}
    />}
    </div>
  );
}
