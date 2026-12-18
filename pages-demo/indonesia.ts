import snapshot from './data/indonesia.json';
import { distanceKm, type Airport, type Flow } from './analysis';

export const indonesia = snapshot;
const catalog: Record<string, Airport> = snapshot.airports;

export function officialNetwork(
  kind: string,
  carrier: string,
  destination = '',
) {
  const records = snapshot.routes.filter(
    (row) =>
      (!kind || row.kind === kind) &&
      (!carrier || row.airline === carrier) &&
      (!destination || row.airport === destination),
  );
  const labels = new Map<string, string>();
  const locations = new Map<string, Airport>();
  const flows: Flow[] = [];
  const cgk = catalog.CGK!;
  for (const record of records) {
    if (!record.airport || record.airport === cgk.id) continue;
    const airport = catalog[record.airport];
    if (!airport || locations.has(airport.id)) continue;
    locations.set(airport.id, airport);
    labels.set(airport.id, record.destination);
    // A single edge is a catalog connection, independent of carrier count.
    flows.push({
      origin: cgk.id,
      dest: airport.id,
      km: distanceKm(cgk, airport),
      count: 1,
    });
  }
  const hubs = [...locations.values()].map(({ id }) => ({
    id,
    neighbors: new Set([cgk.id]),
  }));
  hubs.push({ id: cgk.id, neighbors: new Set(locations.keys()) });
  locations.set(cgk.id, cgk);
  return { records, labels, flows, hubs, locations: [...locations.values()] };
}
