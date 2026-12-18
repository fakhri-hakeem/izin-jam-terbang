import { expect, test } from 'bun:test';
import { indonesia, officialNetwork } from './indonesia';

test('snapshot DJPU memisahkan cakupan dan mengenali CGK / WIII', () => {
  expect(indonesia.airports.CGK.icao).toBe('WIII');
  const domestic = officialNetwork('domestik', '');
  const international = officialNetwork('internasional', '');
  expect(domestic.records.length).toBeGreaterThan(20);
  expect(international.records.length).toBeGreaterThan(20);
  expect(domestic.locations.every((airport) => airport.country === 'ID')).toBe(
    true,
  );
  expect(
    international.locations.every(
      (airport) => airport.id === 'CGK' || airport.country !== 'ID',
    ),
  ).toBe(true);
  expect(
    officialNetwork('domestik', '').flows.some((flow) => flow.dest === 'DPS'),
  ).toBe(true);
  expect(international.flows.some((flow) => flow.dest === 'SIN')).toBe(true);
});

test('jaringan menduplikasi nol garis untuk tujuan sama dan filter kosong tetap aman', () => {
  const all = officialNetwork('', '');
  expect(new Set(all.flows.map((flow) => flow.dest)).size).toBe(
    all.flows.length,
  );
  expect(all.records.length).toBeGreaterThan(all.flows.length);
  expect(all.flows.every((flow) => flow.origin === 'CGK' && flow.km > 0)).toBe(
    true,
  );
  const none = officialNetwork('domestik', 'maskapai yang tidak terdaftar');
  expect(none.flows).toEqual([]);
  expect(none.locations.map((airport) => airport.id)).toEqual(['CGK']);
});

test('penyaring tujuan dan cakupan dapat digabung tanpa menghilangkan CGK', () => {
  const domestic = officialNetwork('domestik', '', 'DPS');
  expect(domestic.flows.map(({ dest }) => dest)).toEqual(['DPS']);
  expect(domestic.records.every(({ airport }) => airport === 'DPS')).toBe(true);
  expect(
    officialNetwork('internasional', '', 'DPS').locations.map(({ id }) => id),
  ).toEqual(['CGK']);
});
