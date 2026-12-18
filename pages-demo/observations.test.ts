import { expect, test } from 'bun:test';
import { activeAircraft, type Observations } from './observations';

test('cuplikan ADS-B hanya menampilkan posisi ketika masih berlaku', () => {
  const observedAt = '2026-12-18T01:05:00Z';
  const time = Date.parse(observedAt);
  const snapshot: Observations['adsb'] = { observedAt, aircraft: [] };
  expect(activeAircraft(snapshot, time)).toBe(snapshot.aircraft);
  expect(activeAircraft(snapshot, time + 89 * 60_000)).toBe(snapshot.aircraft);
  expect(activeAircraft(snapshot, time + 90 * 60_000)).not.toBe(
    snapshot.aircraft,
  );
  expect(activeAircraft(snapshot, time - 61_000)).not.toBe(snapshot.aircraft);
});
