"use client";

import { useState, useEffect, useCallback, useRef, Suspense, type ReactNode } from "react";
import { getDashboardData, isHolidaySeason, isRouteResearchSeason, isDecemberVisitSeason, getRandomDecemberTrackerVisit, getRouteResearchCopy, isChristmasInJuly, getRandomHoliday, type DecemberTrackerVisit, type HolidayDestination } from "@/lib/santaRoute";

import { additionalChristmasFacts } from "@/data/christmasFacts";
import {
  type PreviewState,
  getEffectiveTime,
  activatePreview,
  loadPreviewState,
  getDefaultPreviewState,
} from "@/lib/santaPreview";
import SantaMap from "./SantaMap";
import { loadTrackerStages } from "../lib/trackerStageSettings";
import SantaStats from "./SantaStats";
import SantaStory from "./SantaStory";
import SantaTimeline from "./SantaTimeline";
import SantaPreviewPanel from "./SantaPreviewPanel";

const funFacts = [
  "In Iceland, 13 Yule Lads visit children on the 13 nights before Christmas, each leaving a gift in shoes left on windowsills.",
  "A Ukrainian Christmas folktale inspires spider-web tree ornaments, which some families use as symbols of good luck.",
  "A Norwegian Christmas Eve folk belief tells of hiding brooms so witches cannot take them for a ride.",
  "Roller-skating to early Christmas services is a festive tradition associated with Caracas in Venezuela.",
  "In Catalonia, some families keep a Tió de Nadal, a decorated log that is playfully encouraged to produce small gifts.",
  "In Japan, a Christmas fried-chicken meal has become a popular seasonal custom, with some orders placed well in advance.",
  "In the Czech Republic, single women throw a shoe over their shoulder on Christmas Eve. If it lands pointing toward the door, they'll marry within the year.",
  "Australians often celebrate Christmas with a BBQ on the beach, and Santa sometimes arrives by surfboard!",
  "In Finland, families visit saunas on Christmas Eve before the celebrations begin, a tradition dating back centuries.",
  "Traditional Greenlandic festive foods can include mattak, whale skin with blubber, and kiviak, a fermented bird dish; customs vary between communities.",
  ...additionalChristmasFacts,
];

interface SantaTrackerProps {
  mapOnly?: boolean;
  showPreview?: boolean;
  heading?: ReactNode;
  introCopy?: ReactNode;
}

function TrackerHero({ children }: { children: ReactNode }) {
  return (
    <section className="tracker-hero relative overflow-hidden pt-24 pb-16 sm:pt-32 sm:pb-20">
      <div className="absolute inset-0 star-field" />
      <div className="tracker-hero-wash absolute inset-0" />
      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 text-center">
        {children}
      </div>
    </section>
  );
}

function SantaTrackerInner({ showPreview = false, heading, introCopy, mapOnly = false }: SantaTrackerProps) {
  const forcedPreviewYear = showPreview && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("year") === "2027" ? 2027 : undefined;

  const [previewState, setPreviewState] = useState<PreviewState>(getDefaultPreviewState);
  const [effectiveTime, setEffectiveTime] = useState<Date | null>(null);
  const [mounted, setMounted] = useState(false);
  const [currentFactIndex, setCurrentFactIndex] = useState(0);
  const [holiday, setHoliday] = useState<HolidayDestination | null>(null);
  const [decemberVisit, setDecemberVisit] = useState<DecemberTrackerVisit | null>(null);
  const decemberVisitRef = useRef<DecemberTrackerVisit | null>(null);
  const holidaySeason = effectiveTime !== null && isHolidaySeason(effectiveTime);
  const decemberVisitSeason = effectiveTime !== null && isDecemberVisitSeason(effectiveTime);
  const travellingSeason = holidaySeason || (effectiveTime !== null && isRouteResearchSeason(effectiveTime)) || decemberVisitSeason;

  useEffect(() => {
    setMounted(true);
    void loadTrackerStages().then(() => setEffectiveTime(current => current ? new Date(current.getTime()) : current));
    const postcardPreview = showPreview && new URLSearchParams(window.location.search).get("postcards") === "1";
    // The private 2027 preview is an isolated simulated clock, not a change to
    // the public tracker or the visitor's real-time journey.
    const futurePreview: PreviewState | undefined = forcedPreviewYear ? {
      enabled: true, activatedAtRealMs: Date.now(),
      simulatedStartMs: Date.UTC(2027, 11, 24, 10, 0, 0),
      speedMultiplier: 0, jumpTarget: "route-start",
    } : undefined;
    const initialPreview = futurePreview ?? (postcardPreview ? activatePreview("route-start", 0) : showPreview ? loadPreviewState() : getDefaultPreviewState());
    setPreviewState(initialPreview);
    setEffectiveTime(showPreview ? getEffectiveTime(initialPreview) : new Date());
  }, [showPreview, forcedPreviewYear]);

  useEffect(() => {
    if (!effectiveTime) return;
    setHoliday(travellingSeason ? previous => previous ?? getRandomHoliday() : null);
  }, [travellingSeason]);

  useEffect(() => {
    if (!effectiveTime) return;
    if (isDecemberVisitSeason(effectiveTime)) {
      if (decemberVisitRef.current === null) {
        const visit = getRandomDecemberTrackerVisit();
        decemberVisitRef.current = visit;
        setDecemberVisit(visit);
      }
    } else if (decemberVisitRef.current !== null) {
      decemberVisitRef.current = null;
      setDecemberVisit(null);
    }
  }, [effectiveTime]);

  useEffect(() => {
    const interval = setInterval(() => {
      setEffectiveTime(showPreview ? getEffectiveTime(previewState) : new Date());
    }, showPreview && previewState.enabled && previewState.speedMultiplier > 10 ? 50 : 1000);
    return () => clearInterval(interval);
  }, [previewState, showPreview]);

  useEffect(() => {
    if (mapOnly) return;
    const interval = setInterval(() => {
      setCurrentFactIndex((prev) => (prev + 1) % funFacts.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [mapOnly]);

  useEffect(() => {
    if (mounted && effectiveTime && showPreview && new URLSearchParams(window.location.search).get("postcards") === "1") {
      document.getElementById("tracker-postcards")?.scrollIntoView({ block: "start" });
    }
  }, [mounted, showPreview, effectiveTime === null]);

  const handlePreviewChange = useCallback((state: PreviewState) => {
    setPreviewState(state);
    setEffectiveTime(getEffectiveTime(state));
  }, []);

  if (!mounted || !effectiveTime) {
    return <TrackerSkeleton heading={heading} introCopy={introCopy} mapOnly={mapOnly} />;
  }

  const data = getDashboardData(effectiveTime);
  const isLive = data.mode === "LIVE";
  const isComplete = data.mode === "COMPLETE";
  const northPoleVisit = decemberVisitSeason && decemberVisit?.kind === "NORTH_POLE";
  const decemberResearching = decemberVisitSeason && decemberVisit?.kind === "ROUTE_RESEARCH";
  const onHoliday = !decemberVisitSeason && data.mode === "OFF_SEASON" && holidaySeason && holiday !== null;
  const researching = decemberVisitSeason ? decemberResearching : data.mode === "ROUTE_RESEARCH";
  const onTrip = (onHoliday || researching) && holiday !== null;
  const inJuly = data.mode === "OFF_SEASON" && isChristmasInJuly(effectiveTime);
  const showStatusMessage = !heading || isLive || isComplete || onTrip || northPoleVisit;

  if (northPoleVisit && decemberVisit?.kind === "NORTH_POLE") {
    data.statusHeadline = "Back at the North Pole";
    data.statusSubtext = decemberVisit.message;
    data.currentStopName = "North Pole";
    data.currentStopFlag = "🎅";
    data.currentStopRegion = "Arctic";
  }

  if (onTrip && holiday) {
    data.holiday = holiday;
    data.statusHeadline = researching ? `Prepping the route in ${holiday.name}` : inJuly
      ? `🎄 Celebrating Christmas in July in ${holiday.name}`
      : `🏖️ Santa is on holiday in ${holiday.name}`;
    data.statusSubtext = researching ? getRouteResearchCopy(holiday) : holiday.activity;
    data.currentStopName = holiday.name;
    data.currentStopFlag = researching ? "🧭" : inJuly ? "🎄" : "🏖️";
    data.currentStopRegion = holiday.country;
    const x = ((holiday.lng + 180) / 360) * 100;
    const y = ((90 - holiday.lat) / 180) * 100;
    data.mapPosition = { lat: holiday.lat, lng: holiday.lng, x, y };
  }

  const statusColor =
    isLive
      ? "bg-green-500"
      : isComplete
      ? "bg-santa-gold"
      : data.mode === "PREPARING"
      ? "bg-santa-gold"
      : onHoliday && inJuly
      ? "bg-green-500"
      : onHoliday
      ? "bg-santa-gold"
      : "bg-green-500";

  const statusLabel =
    isLive
      ? "Delivering Now"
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

  const statusMessage = showStatusMessage && <p className="tracker-copy tracker-status-message mt-4 max-w-2xl mx-auto text-sm sm:text-base leading-relaxed">
    {isLive || isComplete || data.mode === "PREPARING"
      ? data.statusSubtext
      : northPoleVisit
      ? data.statusSubtext
      : researching
      ? holiday ? getRouteResearchCopy(holiday) : data.statusSubtext
      : onHoliday && inJuly && holiday
      ? `It's Christmas in July! Santa's celebrating mid-year festivities while ${holiday.activity.charAt(0).toLowerCase()}${holiday.activity.slice(1)}. Festive fun doesn't stop just because it's summer!`
      : onHoliday && holiday
      ? `Santa's taking a well-earned break! He's currently ${holiday.activity.charAt(0).toLowerCase()}${holiday.activity.slice(1)}. Route-research trips begin on 10 November, with visits back to the North Pole between trips.`
      : `Follow Santa as Christmas Eve midnight sweeps across the globe. From Kiritimati to Honolulu, watch his estimated ${data.totalStops}-stop journey unfold in real time.`}
  </p>;

  const santaInfo = {
    title: onTrip && holiday ? `${holiday.name}, ${holiday.country}` : data.currentStopName || "The North Pole",
    description: researching && holiday ? getRouteResearchCopy(holiday)
      : onHoliday && holiday ? `Santa’s taking a well-earned break! He’s currently ${holiday.activity.charAt(0).toLowerCase()}${holiday.activity.slice(1)}.`
      : [data.statusSubtext, isLive ? data.currentActivity : ""].filter(Boolean).join(" "),
  };
  const map = <SantaMap chimeSpeed={showPreview && previewState.enabled ? previewState.speedMultiplier : 1} chimeResetKey={showPreview && previewState.enabled ? previewState.activatedAtRealMs : 0} santaInfo={santaInfo} autoCycleView={mapOnly} effectiveTime={effectiveTime} mapPosition={data.mapPosition} onHoliday={onHoliday} researchDestination={researching ? holiday : null} northPoleVisitMessage={northPoleVisit ? data.statusSubtext : undefined} liveStatusLabel={!mapOnly && isLive ? statusLabel : undefined} />;
  if (mapOnly) return map;

  return (
    <div className="tracker-shell min-h-screen text-white">
      {showPreview && previewState.enabled && (
        <div className="bg-santa-gold/10 border-b border-santa-gold/20 px-4 py-2 text-center mt-16 sm:mt-20">
          <span className="text-xs text-santa-gold font-medium uppercase tracking-wider">
            Preview Mode Active: Simulated Tracker Date{forcedPreviewYear ? " · Christmas 2027 (350 stops)" : ""}
          </span>
        </div>
      )}

      <TrackerHero>
          {heading ?? <h1 className="tracker-heading text-3xl sm:text-4xl lg:text-5xl tracking-tight">
            Track Santa&apos;s Journey
            <br />
            <span className="tracker-heading-accent">Around the World</span>
          </h1>}

          <div className="tracker-stage mt-8 w-full">
          <div className="tracker-stage-map w-full">
            {map}
          </div>
          <div className="tracker-stage-body">

          {!isLive && <div className="tracker-status inline-flex items-center gap-2 rounded-full px-4 py-1.5 mt-3 mb-6">
            <span className={`w-2 h-2 rounded-full ${statusColor} animate-pulse`} />
            <span className="text-xs font-medium uppercase tracking-wider">
              {statusLabel}
            </span>
          </div>}

          {researching ? <div className="tracker-inline-report text-left"><SantaStory effectiveTime={effectiveTime} holiday={holiday} routeResearch /></div> : onTrip && statusMessage}

          {onTrip && introCopy && showStatusMessage && (
            <div className="tracker-copy-divider" aria-hidden="true">
              <span className="tracker-copy-divider-flourish" />
            </div>
          )}

          {introCopy}

          {introCopy && showStatusMessage && (
            <div className="tracker-copy-divider" aria-hidden="true">
              <span className="tracker-copy-divider-flourish" />
            </div>
          )}

          {!onTrip && statusMessage}

          {(isLive || isComplete) && (
            <div className="tracker-card mt-6 inline-flex items-center gap-4 rounded-xl px-6 py-3">
              <div className="text-center">
                <div className="tracker-progress-value text-2xl tabular-nums">
                  {data.progressPercent.toFixed(1)}%
                </div>
                <div className="tracker-countdown-label text-[10px] uppercase tracking-wider">
                  Journey Progress
                </div>
              </div>
              <div className="w-px h-8 bg-white/10" />
              <div className="text-center">
                <div className="text-2xl font-bold text-santa-gold tabular-nums">
                  {data.visitedCount}/{data.totalStops}
                </div>
                <div className="tracker-countdown-label text-[10px] uppercase tracking-wider">
                  Destinations Visited
                </div>
              </div>
            </div>
          )}
          </div>

          <section className="tracker-stage-stats text-left" aria-labelledby="tracker-dashboard-title">
            <h2 id="tracker-dashboard-title" className="tracker-section-title text-lg sm:text-xl mb-4">
              Updating Estimated Dashboard
            </h2>
            <SantaStats effectiveTime={effectiveTime} holiday={onTrip ? holiday : undefined} northPoleVisit={northPoleVisit} />
          </section>
          </div>
      </TrackerHero>

      <section id="tracker-postcards" className="tracker-story-section px-4 sm:px-6 pb-12">
        {showPreview && <div className="max-w-6xl mx-auto mb-4"><h2 className="tracker-section-title">Christmas Eve Postcard Preview</h2><p className="tracker-copy">Choose a destination, pause to read its postcards, or run the journey to watch them change. This preview does not change the live tracker.</p></div>}
        <div className={`max-w-6xl mx-auto ${showPreview ? "tracker-postcard-preview-layout" : ""}`}>
          {showPreview && <SantaPreviewPanel previewState={previewState} onPreviewChange={handlePreviewChange} effectiveTime={effectiveTime} previewYear={forcedPreviewYear} />}
          <SantaStory effectiveTime={effectiveTime} holiday={onTrip ? holiday : undefined} preview={showPreview} />
        </div>
      </section>

      <section className="px-4 sm:px-6 pb-12">
        <div className="max-w-6xl mx-auto">
          <h2 className="tracker-section-title text-lg sm:text-xl mb-2 text-center">
            Santa&apos;s Estimated Journey Timeline
          </h2>
          <p className="tracker-copy text-center text-xs mb-6">
            The journey runs from 10:00 UTC on 24 December to 11:20 UTC on 25 December.
          </p>
          <SantaTimeline effectiveTime={effectiveTime} />
        </div>
      </section>

      <section className="px-4 sm:px-6 pb-12">
        <div className="max-w-3xl mx-auto">
          <h2 className="tracker-section-title text-lg sm:text-xl mb-4 text-center">
            Christmas Around the World
          </h2>
          <div className="tracker-story-card relative p-6 min-h-[80px]">
            <span className="text-santa-gold text-2xl mr-2">🎄</span>
            <p className="inline tracker-copy text-sm leading-relaxed">
              {funFacts[currentFactIndex]}
            </p>
          </div>
        </div>
      </section>


    </div>
  );
}

function TrackerSkeleton({ heading, introCopy, mapOnly }: Pick<SantaTrackerProps, "heading" | "introCopy" | "mapOnly">) {
  if (mapOnly) return <div className="tracker-capture-loading" role="status">Loading Santa Tracker...</div>;
  if (heading) {
    return (
      <div className="tracker-shell min-h-screen text-white">
        <TrackerHero>
          {/* Reserve the existing status badge's space without inventing a status. */}
          <div aria-hidden="true" className="h-8 mb-6" />
          {heading}
          {introCopy}
          <div role="status" className="tracker-meta mt-8 text-sm">
            Loading Santa Tracker...
          </div>
        </TrackerHero>
      </div>
    );
  }
  return (
    <div className="tracker-shell min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="text-4xl mb-4">🎅</div>
        <div className="tracker-meta text-sm">Loading Santa Tracker...</div>
      </div>
    </div>
  );
}

export default function SantaTrackerClient({ showPreview = false, heading, introCopy, mapOnly = false }: SantaTrackerProps) {
  return (
    <Suspense fallback={<TrackerSkeleton heading={heading} introCopy={introCopy} mapOnly={mapOnly} />}>
      <SantaTrackerInner showPreview={showPreview} heading={heading} introCopy={introCopy} mapOnly={mapOnly} />
    </Suspense>
  );
}
