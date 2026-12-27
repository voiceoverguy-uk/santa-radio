import { getDeviceDateParts, getNewYearCity, getRestCaption, getPreparationCaption, getNewYearCaption, isNewYearCelebration } from "./postChristmas";
import { readTrackerStages } from "./trackerStageSettings";
import {
  santaStops,
  getSantaStops,
  TRACKER_CONSTANTS,
  getStopArrivalDate,
  getStopUtcOffset,
  getScheduledStops,
  getStopDepartureDate,
  type SantaStop,
  type ScheduledStop,
} from "@/data/santaRouteStops";
import { holidayDestinations, type HolidayDestination } from "@/data/santaHolidays";

export type SeasonalMode = "OFF_SEASON" | "ROUTE_RESEARCH" | "PREPARING" | "LIVE" | "COMPLETE";

export type TrackerState =
  | "OFF_SEASON"
  | "ROUTE_RESEARCH"
  | "PREPARING"
  | "LIVE_AT_STOP"
  | "IN_TRANSIT"
  | "UK_SPECIAL_WINDOW"
  | "COMPLETE";

export type DecemberTrackerVisit =
  | { kind: "NORTH_POLE"; message: string }
  | { kind: "ROUTE_RESEARCH" };

export const decemberNorthPoleMessages = [
  "Santa’s back at the North Pole, helping Head Elf check the big-day list while the workshop team gets everything ready.",
  "A quick stop at the North Pole! Santa’s lending Head Elf a hand with the final checks—and making sure the team has plenty of cocoa.",
  "Santa has popped back to the North Pole to help the elves sort the sleigh supplies and prepare for Christmas Eve.",
  "Back at the North Pole, Santa and Head Elf are comparing notes while the workshop team puts the finishing touches on preparations.",
  "Santa’s at the North Pole for a little teamwork: helping Head Elf organise the workshop and cheering on the busy crew.",
] as const;

export interface MapPosition {
  lat: number;
  lng: number;
  x: number;
  y: number;
}

export interface CountdownValues {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
}

export interface DashboardData {
  mode: SeasonalMode;
  state: TrackerState;
  currentStopName: string;
  currentStopFlag: string;
  currentStopRegion: string;
  localTimeAtStop: string;
  localClockPlace: string;
  nextStopName: string;
  nextStopFlag: string;
  etaText: string;
  etaMs: number;
  progressPercent: number;
  visitedCount: number;
  totalStops: number;
  remainingCount: number;
  estimatedGifts: number;
  estimatedDistanceKm: number;
  speedLabel: string;
  statusHeadline: string;
  statusSubtext: string;
  approachingUK: boolean;
  mapPosition: MapPosition;
  countdownToChristmasEve: CountdownValues;
  countdownToUK: CountdownValues;
  currentFunFact: string;
  currentActivity: string;
  activityPlace: string;
  holiday: HolidayDestination | null;
}

export function isHolidaySeason(now: Date): boolean {
  return getSeasonalTrackerMode(now) === "OFF_SEASON";
}

export function isRouteResearchSeason(now: Date): boolean {
  const month = now.getUTCMonth();
  const day = now.getUTCDate();
  const stages = readTrackerStages();
  return (month === 10 && day >= stages.researchDay) || (month === 11 && day < stages.preparationDay);
}

export function isDecemberVisitSeason(now: Date): boolean {
  return now.getUTCMonth() === 11 && now.getUTCDate() >= 1 && now.getUTCDate() < readTrackerStages().preparationDay;
}

/** Make one stable per-page choice, with an optional random source for deterministic tests. */
export function getRandomDecemberTrackerVisit(random: () => number = Math.random): DecemberTrackerVisit {
  if (random() >= 0.25) return { kind: "ROUTE_RESEARCH" };
  const messageIndex = Math.min(
    decemberNorthPoleMessages.length - 1,
    Math.floor(random() * decemberNorthPoleMessages.length),
  );
  return { kind: "NORTH_POLE", message: decemberNorthPoleMessages[messageIndex] };
}

export function getRouteResearchCopy(destination: HolidayDestination): string {
  const activity = destination.name === "Split"
    ? "exploring Diocletian’s Palace (and claiming he built it)"
    : destination.activity.charAt(0).toLowerCase() + destination.activity.slice(1);
  return `Santa’s making a quick research trip to ${destination.name}. He’s currently ${activity}, then popping back to the North Pole between trips to get the route ready for Christmas Eve.`;
}

export function isDecemberPrep(now: Date): boolean {
  const month = now.getUTCMonth();
  const day = now.getUTCDate();
  return month === 11 && day === readTrackerStages().preparationDay;
}

export function isChristmasInJuly(now: Date): boolean {
  return now.getUTCMonth() === 6;
}

export function getRandomHoliday(): HolidayDestination {
  const index = Math.floor(Math.random() * holidayDestinations.length);
  return holidayDestinations[index];
}

export function getChristmasEveYear(now: Date): number {
  if (Number.isFinite(now.getTime())) {
    const local = getDeviceDateParts(now);
    if (local.month === 12 && local.day >= 25) return local.year;
    if (local.month === 1 && local.day === 1) return local.year - 1;
  }
  const year = now.getUTCFullYear();
  const journeyStart = new Date(Date.UTC(year, 11, 24, TRACKER_CONSTANTS.journeyStartUtcHour, 0, 0));
  const journeyEnd = getJourneyEndTime(year);

  if (now >= journeyStart && now <= journeyEnd) return year;

  const prevYearEnd = getJourneyEndTime(year - 1);
  if (now <= prevYearEnd) return year - 1;

  return year;
}

/**
 * Public catalogue edition: announce the *next* Christmas itinerary as soon
 * as this year's delivery window ends. The replay clock and completed journey
 * continue to use getChristmasEveYear instead, preserving 2026 history.
 */
export function getPublishedRouteYear(now: Date): number {
  const year = now.getUTCFullYear();
  return now.getTime() >= getJourneyEndTime(year).getTime() ? year + 1 : year;
}

function getJourneyStartTime(year: number): Date {
  return new Date(Date.UTC(year, 11, 24, TRACKER_CONSTANTS.journeyStartUtcHour, 0, 0));
}

export function getJourneyEndTime(year: number): Date {
  return new Date(Date.UTC(year, 11, 24) + TRACKER_CONSTANTS.journeyEndUtcHour * 3600000);
}

function getStopArrivals(year: number): ScheduledStop[] {
  return getScheduledStops(year);
}

export function getSeasonalTrackerMode(now: Date): SeasonalMode {
  if (!Number.isFinite(now.getTime())) return "OFF_SEASON";
  const year = getChristmasEveYear(now);
  const journeyStart = getJourneyStartTime(year);
  const journeyEnd = getJourneyEndTime(year);

  const prepStart = new Date(Date.UTC(year, 11, readTrackerStages().preparationDay, 0, 0, 0));

  if (now >= journeyStart && now < journeyEnd) return "LIVE";
  if (now >= prepStart && now < journeyStart) return "PREPARING";
  const local = getDeviceDateParts(now);
  if ((local.month === 12 && local.day >= 25 && now >= getJourneyEndTime(local.year))
    || (local.month === 1 && local.day === 1)) return "COMPLETE";
  return isRouteResearchSeason(now) ? "ROUTE_RESEARCH" : "OFF_SEASON";
}

export function getSantaTrackerState(now: Date): TrackerState {
  const mode = getSeasonalTrackerMode(now);
  if (mode === "OFF_SEASON") return "OFF_SEASON";
  if (mode === "ROUTE_RESEARCH") return "ROUTE_RESEARCH";
  if (mode === "PREPARING") return "PREPARING";
  if (mode === "COMPLETE") return "COMPLETE";

  const year = getChristmasEveYear(now);
  const arrivals = getStopArrivals(year);
  const ukStop = arrivals.find((a) => a.stop.milestoneType === "uk");

  if (ukStop) {
    const ukArrival = ukStop.arrival.getTime();
    const windowMs = TRACKER_CONSTANTS.ukSpecialWindowHours * 60 * 60 * 1000;
    const nowMs = now.getTime();
    if (nowMs >= ukArrival - windowMs && nowMs < getStopDepartureDate(ukStop.stop, year).getTime()) {
      return "UK_SPECIAL_WINDOW";
    }
  }

  // State must describe the same selected destination as the clock, map and
  // activity, including shared arrivals and closely spaced quarter-hours.
  const current = getCurrentStop(now);
  if (current && now < getStopDepartureDate(current, year)) return "LIVE_AT_STOP";

  return "IN_TRANSIT";
}

export function getCurrentStop(now: Date): SantaStop | null {
  const mode = getSeasonalTrackerMode(now);
  if (mode !== "LIVE") return null;

  const year = getChristmasEveYear(now);
  const arrivals = getStopArrivals(year);
  const nowMs = now.getTime();

  for (let i = arrivals.length - 1; i >= 0; i--) {
    if (nowMs >= arrivals[i].arrival.getTime()) {
      return arrivals[i].stop;
    }
  }

  return getSantaStops(year)[0];
}

export function getNextStop(now: Date): SantaStop | null {
  const mode = getSeasonalTrackerMode(now);
  if (mode === "COMPLETE") return null;
  if (mode !== "LIVE") return getSantaStops(getChristmasEveYear(now))[0];

  const year = getChristmasEveYear(now);
  const arrivals = getStopArrivals(year);
  const nowMs = now.getTime();

  for (let i = 0; i < arrivals.length; i++) {
    if (nowMs < arrivals[i].arrival.getTime()) {
      return arrivals[i].stop;
    }
  }

  return null;
}

export function getPreviousStop(now: Date): SantaStop | null {
  const year = getChristmasEveYear(now);
  const arrivals = getStopArrivals(year);
  const nowMs = now.getTime();

  for (let i = arrivals.length - 1; i >= 0; i--) {
    if (nowMs >= arrivals[i].arrival.getTime()) {
      return i > 0 ? arrivals[i - 1].stop : null;
    }
  }

  return null;
}

export function getJourneyProgress(now: Date): number {
  if (getSeasonalTrackerMode(now) === "COMPLETE") return 100;
  const year = getChristmasEveYear(now);
  const start = getJourneyStartTime(year).getTime();
  const end = getJourneyEndTime(year).getTime();
  const nowMs = now.getTime();

  if (nowMs <= start) return 0;
  if (nowMs >= end) return 100;

  return ((nowMs - start) / (end - start)) * 100;
}

function latLngToXY(lat: number, lng: number): { x: number; y: number } {
  return {
    x: ((lng + 180) / 360) * 100,
    y: ((90 - lat) / 180) * 100,
  };
}

export function getInterpolatedMapPosition(now: Date): MapPosition {
  const mode = getSeasonalTrackerMode(now);

  if (mode === "OFF_SEASON" || mode === "ROUTE_RESEARCH" || mode === "PREPARING") {
    return { lat: 90, lng: 0, ...latLngToXY(90, 0) };
  }

  if (mode === "COMPLETE") {
    const place = isNewYearCelebration(now) ? getNewYearCity(now) : { lat: 90, lng: 0 };
    return { lat: place.lat, lng: place.lng, ...latLngToXY(place.lat, place.lng) };
  }
  const year = getChristmasEveYear(now);
  const arrivals = getStopArrivals(year);
  const nowMs = now.getTime();

  let currentIdx = 0;
  for (let i = arrivals.length - 1; i >= 0; i--) {
    if (nowMs >= arrivals[i].arrival.getTime()) {
      currentIdx = i;
      break;
    }
  }

  if (currentIdx >= arrivals.length - 1) {
    const last = arrivals[arrivals.length - 1].stop;
    return { lat: last.lat, lng: last.lng, ...latLngToXY(last.lat, last.lng) };
  }

  const currentArrival = arrivals[currentIdx];
  const dwellEndMs = getStopDepartureDate(currentArrival.stop, year).getTime();

  if (nowMs <= dwellEndMs) {
    return {
      lat: currentArrival.stop.lat,
      lng: currentArrival.stop.lng,
      ...latLngToXY(currentArrival.stop.lat, currentArrival.stop.lng),
    };
  }

  const nextArrival = arrivals[currentIdx + 1];
  const segmentStart = dwellEndMs;
  const segmentEnd = nextArrival.arrival.getTime();
  const t = Math.max(0, Math.min(1, (nowMs - segmentStart) / (segmentEnd - segmentStart)));

  const lat = currentArrival.stop.lat + (nextArrival.stop.lat - currentArrival.stop.lat) * t;

  const lngDiff = shortestLongitudeDelta(currentArrival.stop.lng, nextArrival.stop.lng);
  let lng = currentArrival.stop.lng + lngDiff * t;
  if (lng > 180) lng -= 360;
  if (lng < -180) lng += 360;

  return { lat, lng, ...latLngToXY(lat, lng) };
}

/** The same date-line convention used by the estimated position interpolation. */
export function shortestLongitudeDelta(from: number, to: number): number {
  const delta = to - from;
  return Math.abs(delta) > 180 ? delta + (delta > 0 ? -360 : 360) : delta;
}

/**
 * Hold the incoming leg's direction throughout a stop, then use the outgoing
 * leg after departure. No frame history: preview jumps give the same result.
 */
export function getJourneySleighDirection(now: Date): "left" | "right" {
  if (getSeasonalTrackerMode(now) !== "LIVE") return "left";
  const schedule = getStopArrivals(getChristmasEveYear(now));
  const currentId = getCurrentStopId(now);
  const index = schedule.findIndex(entry => entry.stop.id === currentId);
  if (index < 0) return "left";
  const dwelling = now.getTime() <= schedule[index].departure.getTime();
  const from = schedule[dwelling ? index - 1 : index]?.stop;
  const to = schedule[dwelling ? index : index + 1]?.stop;
  return from && to && shortestLongitudeDelta(from.lng, to.lng) > 0 ? "right" : "left";
}

function msToCountdown(ms: number): CountdownValues {
  if (ms <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, totalMs: 0 };
  return {
    days: Math.floor(ms / (1000 * 60 * 60 * 24)),
    hours: Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
    minutes: Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60)),
    seconds: Math.floor((ms % (1000 * 60)) / 1000),
    totalMs: ms,
  };
}

export function getCountdownToStart(now: Date): CountdownValues {
  const year = now.getUTCFullYear();
  let target = new Date(Date.UTC(year, 11, 24, TRACKER_CONSTANTS.journeyStartUtcHour, 0, 0));
  if (now.getTime() > target.getTime()) {
    target = new Date(Date.UTC(year + 1, 11, 24, TRACKER_CONSTANTS.journeyStartUtcHour, 0, 0));
  }
  return msToCountdown(target.getTime() - now.getTime());
}

export function getCountdownToUK(now: Date): CountdownValues {
  const year = getChristmasEveYear(now);
  const ukStop = getSantaStops(year).find((s) => s.milestoneType === "uk");
  if (!ukStop) return msToCountdown(0);
  const ukArrival = getStopArrivalDate(ukStop, year);
  return msToCountdown(Math.max(0, ukArrival.getTime() - now.getTime()));
}

export function getCountdownToNextStop(now: Date): CountdownValues {
  const next = getNextStop(now);
  if (!next) return msToCountdown(0);
  const year = getChristmasEveYear(now);
  const arrival = getStopArrivalDate(next, year);
  return msToCountdown(Math.max(0, arrival.getTime() - now.getTime()));
}

function formatLocalTime(utcOffset: number, now: Date): string {
  const localMs = now.getTime() + utcOffset * 60 * 60 * 1000;
  const localDate = new Date(localMs);
  const h = localDate.getUTCHours();
  const m = localDate.getUTCMinutes();
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

function formatNumber(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(Math.round(n));
}

function getStatusTexts(state: TrackerState, current: SantaStop | null, next: SantaStop | null, count: number = 290): { headline: string; subtext: string } {
  switch (state) {
    case "ROUTE_RESEARCH":
      return {
        headline: "Prepping the route",
        subtext: "Santa returns to the North Pole between quick research trips to prepare for Christmas Eve.",
      };
    case "OFF_SEASON":
      return {
        headline: "Santa is at the North Pole",
        subtext: "Checking his lists, feeding the reindeer, and preparing for the big night",
      };
    case "PREPARING":
      return {
        headline: "Final Preparations Underway",
        subtext: "The sleigh is loaded, the reindeer are ready — Santa departs soon!",
      };
    case "UK_SPECIAL_WINDOW":
      if (current && current.milestoneType === "uk") {
        return {
          headline: "Santa is Delivering in the UK!",
          subtext: "He's here! Santa is flying across Britain right now — stockings are being filled!",
        };
      }
      return {
        headline: "Santa is Approaching the UK!",
        subtext: `Estimated deliveries in ${current?.name || "Europe"} — the UK window starts at midnight UTC`,
      };
    case "LIVE_AT_STOP":
      return {
        headline: `Delivering in ${current?.name || "..."}`,
        subtext: `Santa is flying across ${current?.region || "the region"}, spreading festive magic and filling stockings`,
      };
    case "IN_TRANSIT":
      return {
        headline: next ? `En Route to ${next.name}` : "Completing deliveries",
        subtext: current
          ? `Just finished ${current.name} — heading ${next ? `to ${next.region}` : "home"}`
          : "Santa's sleigh is on the move!",
      };
    case "COMPLETE":
      return {
        headline: "Journey Complete!",
        subtext: `Santa has finished his estimated ${count}-stop route in Honolulu, Hawaii. Merry Christmas!`,
      };
  }
}

export function getDashboardData(now: Date): DashboardData {
  const mode = getSeasonalTrackerMode(now);
  const state = getSantaTrackerState(now);
  const celebrating = mode === "COMPLETE" && isNewYearCelebration(now);
  const current = celebrating ? getNewYearCity(now) : getCurrentStop(now);
  const next = getNextStop(now);
  const progress = getJourneyProgress(now);
  const mapPosition = getInterpolatedMapPosition(now);
  const countdownToStart = getCountdownToStart(now);
  const countdownToUK = getCountdownToUK(now);
  const { headline, subtext } = getStatusTexts(state, current, next, getSantaStops(getChristmasEveYear(now)).length);

  const year = getChristmasEveYear(now);
  const arrivals = getStopArrivals(year);
  const nowMs = now.getTime();
  const visitedCount = mode === "COMPLETE" ? arrivals.length : mode === "LIVE" ? arrivals.filter((a) => nowMs >= a.arrival.getTime()).length : 0;
  const remainingCount = arrivals.length - visitedCount;

  const progressFraction = progress / 100;
  const estimatedGifts = Math.round(TRACKER_CONSTANTS.totalEstimatedGifts * progressFraction);
  const estimatedDistanceKm = Math.round(TRACKER_CONSTANTS.totalEstimatedDistanceKm * progressFraction);

  const nextCountdown = getCountdownToNextStop(now);
  const etaMs = nextCountdown.totalMs;
  let etaText = "—";
  if (next && etaMs > 0) {
    if (nextCountdown.hours > 0) {
      etaText = `${nextCountdown.hours}h ${nextCountdown.minutes}m`;
    } else {
      etaText = `${nextCountdown.minutes}m ${nextCountdown.seconds}s`;
    }
  }

  const ukStop = getSantaStops(year).find((s) => s.milestoneType === "uk");
  const ukArrival = ukStop ? getStopArrivalDate(ukStop, year) : null;
  const approachingUK =
    mode === "LIVE" &&
    ukArrival !== null &&
    nowMs < ukArrival.getTime() &&
    ukArrival.getTime() - nowMs <= TRACKER_CONSTANTS.ukSpecialWindowHours * 60 * 60 * 1000;

  const speedLabel = mode === "LIVE" ? "6,650,000 mph" : "—";

  return {
    mode,
    state,
    currentStopName: mode === "COMPLETE" && !celebrating ? "North Pole grotto" : state === "IN_TRANSIT" && next ? `En route to ${next.name}` : (current?.name || "North Pole"),
    currentStopFlag: state === "IN_TRANSIT" && next ? "✈️" : (current?.flag || "🎅"),
    currentStopRegion: state === "IN_TRANSIT" && next ? next.region : (current?.region || "Arctic"),
    localTimeAtStop: current ? formatLocalTime(getStopUtcOffset(current, now.getUTCFullYear()), now) : "—",
    localClockPlace: current?.name || "North Pole",
    nextStopName: next?.name || "—",
    nextStopFlag: next?.flag || "",
    etaText,
    etaMs,
    progressPercent: Math.round(progress * 10) / 10,
    visitedCount,
    totalStops: arrivals.length,
    remainingCount,
    estimatedGifts,
    estimatedDistanceKm,
    speedLabel,
    statusHeadline: mode === "PREPARING" ? "Getting ready at the North Pole" : mode === "COMPLETE" ? celebrating ? `Ringing in the New Year in ${current!.name}` : "Resting at the North Pole grotto" : headline,
    statusSubtext: mode === "PREPARING" ? getPreparationCaption() : mode === "COMPLETE" ? celebrating ? getNewYearCaption(current!.name) : getRestCaption() : subtext,
    approachingUK,
    mapPosition,
    countdownToChristmasEve: countdownToStart,
    countdownToUK: countdownToUK,
    currentFunFact: mode === "COMPLETE" ? celebrating ? `Santa is ringing in the New Year in ${current!.name}.` : "Santa is taking a well-earned rest at his North Pole grotto." : current?.funFact || "Santa is busy preparing at the North Pole!",
    currentActivity: mode === "COMPLETE" ? celebrating ? "Ringing in the New Year" : "Taking a well-earned rest at the grotto" : current?.activity || "",
    activityPlace: current?.name || "",
    holiday: null,
  };
}

export function getVisitedStops(now: Date): Set<string> {
  const mode = getSeasonalTrackerMode(now);
  if (mode === "COMPLETE") return new Set(getSantaStops(getChristmasEveYear(now)).map(stop => stop.id));
  if (mode !== "LIVE") return new Set();

  const year = getChristmasEveYear(now);
  const arrivals = getStopArrivals(year);
  const nowMs = now.getTime();
  const visited = new Set<string>();

  for (const { stop, arrival } of arrivals) {
    if (nowMs >= arrival.getTime()) {
      visited.add(stop.id);
    }
  }

  return visited;
}

export function getCurrentStopId(now: Date): string | null {
  const current = getCurrentStop(now);
  return current?.id || null;
}

export { santaStops, formatNumber };
export type { HolidayDestination };
