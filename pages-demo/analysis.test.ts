import { describe, expect, test } from 'bun:test';
import {
  airports,
  distanceKm,
  filterFlights,
  flights,
  summarize,
} from './analysis';

describe('Analisis penerbangan statis', () => {
  test('seluruh dataset sintetis memiliki bandara dan jarak yang valid', () => {
    expect(flights).toHaveLength(65);
    expect(summarize(flights).locations).toHaveLength(28);
    expect(
      flights.every((flight) => Number.isFinite(flight.km) && flight.km > 0),
    ).toBe(true);
  });

  test('arus searah serta total bulanan mempertahankan jumlah penerbangan', () => {
    const all = summarize(flights);
    expect(all.flows.reduce((total, flow) => total + flow.count, 0)).toBe(65);
    expect(all.months.reduce((total, count) => total + count, 0)).toBe(65);
    expect(
      all.flows.some((flow) => flow.origin === 'CPH' && flow.dest === 'LHR'),
    ).toBe(true);
    expect(
      all.flows.some((flow) => flow.origin === 'LHR' && flow.dest === 'CPH'),
    ).toBe(true);
  });

  test('penyaring tahun, maskapai, dan radius dapat digabungkan', () => {
    const filters = { year: '2019', airline: 'BAW', airport: 'CPH', radius: 0 };
    expect(
      filterFlights(filters)
        .map((f) => f.number)
        .sort(),
    ).toEqual(['BA811', 'BA818']);
    const center = airports.CPH!;
    const withRadius = filterFlights({
      ...filters,
      year: '',
      airline: '',
      radius: 1000,
    });
    expect(withRadius.length).toBeGreaterThan(
      filterFlights({ ...filters, year: '', airline: '' }).length,
    );
    expect(
      withRadius.every((flight) =>
        [flight.origin, flight.dest].some(
          (id) => distanceKm(center, airports[id]!) <= 1000,
        ),
      ),
    ).toBe(true);
  });

  test('jaringan menghitung komponen terhubung tanpa arah dan hasil kosong', () => {
    expect(summarize([]).components).toBe(0);
    const base = flights[0]!;
    const sample = [
      { ...base, origin: 'CPH', dest: 'LHR' },
      { ...base, origin: 'LHR', dest: 'CPH' },
      { ...base, origin: 'JFK', dest: 'CDG' },
    ];
    const result = summarize(sample);
    expect(result.components).toBe(2);
    expect(result.hubs.every((airport) => airport.neighbors.size === 1)).toBe(
      true,
    );
  });
});
