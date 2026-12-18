import airportsJson from './airports.json';
import flightsJson from './flights.json';

export type Airport = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  country: string;
};
export const airports: Record<string, Airport> = airportsJson;
export const airportOptions = Object.values(airports).sort((a, b) =>
  a.id.localeCompare(b.id),
);

export function distanceKm(a: Airport, b: Airport) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) *
      Math.cos(b.lat * rad) *
      Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export const flights = flightsJson
  .map((flight) => ({
    ...flight,
    km: distanceKm(airports[flight.origin]!, airports[flight.dest]!),
  }))
  .sort((a, b) => b.date.localeCompare(a.date));

export const years = [
  ...new Set(flights.map((flight) => flight.date.slice(0, 4))),
].sort();
export const airlines = [
  ...new Set(flights.map((flight) => flight.airline)),
].sort();

export type Flight = (typeof flights)[number];
export type Flow = { origin: string; dest: string; count: number; km: number };
export type Filters = {
  year: string;
  airline: string;
  airport: string;
  radius: number;
};

export function filterFlights(filters: Filters, rows = flights) {
  const center = airports[filters.airport];
  const nearby =
    center && filters.radius > 0
      ? new Set(
          airportOptions
            .filter((airport) => distanceKm(center, airport) <= filters.radius)
            .map((airport) => airport.id),
        )
      : null;
  return rows.filter(
    (flight) =>
      (!filters.year || flight.date.startsWith(filters.year + '-')) &&
      (!filters.airline || flight.airline === filters.airline) &&
      (!center ||
        (nearby
          ? nearby.has(flight.origin) || nearby.has(flight.dest)
          : flight.origin === center.id || flight.dest === center.id)),
  );
}

export function summarize(rows: Flight[]) {
  const byRoute = new Map<string, Flow>();
  const byAirport = new Map<
    string,
    { id: string; arrivals: number; departures: number; neighbors: Set<string> }
  >();
  const months = Array<number>(12).fill(0);
  const touch = (id: string) => {
    const node = byAirport.get(id) ?? {
      id,
      arrivals: 0,
      departures: 0,
      neighbors: new Set<string>(),
    };
    byAirport.set(id, node);
    return node;
  };
  let km = 0;
  for (const row of rows) {
    const key = row.origin + ':' + row.dest;
    const route = byRoute.get(key) ?? {
      origin: row.origin,
      dest: row.dest,
      count: 0,
      km: row.km,
    };
    route.count++;
    byRoute.set(key, route);
    const origin = touch(row.origin);
    const dest = touch(row.dest);
    origin.departures++;
    dest.arrivals++;
    origin.neighbors.add(row.dest);
    dest.neighbors.add(row.origin);
    const month = Number(row.date.slice(5, 7)) - 1;
    months[month] = months[month]! + 1;
    km += row.km;
  }
  const hubs = [...byAirport.values()].sort(
    (a, b) => b.neighbors.size - a.neighbors.size || a.id.localeCompare(b.id),
  );
  const seen = new Set<string>();
  let components = 0;
  for (const hub of hubs) {
    if (seen.has(hub.id)) continue;
    components++;
    const pending = [hub.id];
    while (pending.length) {
      const id = pending.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      for (const neighbor of byAirport.get(id)!.neighbors) {
        if (!seen.has(neighbor)) pending.push(neighbor);
      }
    }
  }
  return {
    km,
    months,
    hubs,
    components,
    locations: hubs.map((hub) => airports[hub.id]!),
    flows: [...byRoute.values()].sort(
      (a, b) =>
        b.count - a.count ||
        a.origin.localeCompare(b.origin) ||
        a.dest.localeCompare(b.dest),
    ),
  };
}
