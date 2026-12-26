import postcards from '../data/deliveryPostcards.json';
import itinerary from '../data/santaItinerary.json';
import additions2027 from '../data/santaItinerary2027Additions.json';
import cityPostcards2027 from '../data/deliveryPostcards2027.json';
import { getCurrentStop, getChristmasEveYear } from './santaRoute';
import { getStopDepartureDate } from '../data/santaRouteStops';

/** Geographic jokes only appear during the matching stop's delivery window. */
export function getDeliveryPostcards(now: Date) {
  const stop = getCurrentStop(now);
  const year = getChristmasEveYear(now);
  const place = stop && now < getStopDepartureDate(stop, year)
    ? (year >= 2027 ? [...itinerary, ...additions2027] : itinerary).find(p => p.id === stop.id) : undefined;
  const general = postcards.filter(p => !p.countryCode && !p.region).map(p => p.message);
  if (!place) return { key: 'transit', messages: general };
  const city = year >= 2027 ? cityPostcards2027.filter(p => p.stopId === place.id).map(p => p.message) : [];
  const local = [...city, ...postcards.filter(p => p.countryCode === place.countryCode || p.region === place.mapRegion).map(p => p.message)];
  // Alternate local colour with general delivery antics, retaining every eligible line.
  const messages: string[] = [];
  for (let i = 0; i < Math.max(local.length, general.length); i++) {
    if (local[i]) messages.push(local[i]);
    if (general[i]) messages.push(general[i]);
  }
  return { key: year >= 2027 ? `${place.id}:${place.countryCode}:${place.mapRegion}` : `${place.countryCode}:${place.mapRegion}`, messages };
}
