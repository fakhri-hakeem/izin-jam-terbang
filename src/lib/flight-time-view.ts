import type { Flight } from '#lib/db/types.ts';
import { isCompletedFlight } from '#lib/utils/data/flight-timeline.ts';

export const FLIGHT_TIME_VIEWS = ['all', 'upcoming', 'past'] as const;

export type FlightTimeView = (typeof FLIGHT_TIME_VIEWS)[number];

export const FLIGHT_TIME_VIEW_KEY = 'airtrail:flight-time-view';

export const FLIGHT_TIME_VIEW_COPY: Record<
  FlightTimeView,
  { tab: string; heading: string; empty: string }
> = {
  upcoming: {
    tab: 'Mendatang',
    heading: 'Penerbangan mendatang',
    empty:
      'Penerbangan yang belum Anda jalani akan tampil di sini hingga tiba.',
  },
  past: {
    tab: 'Lampau',
    heading: 'Penerbangan lampau',
    empty: 'Penerbangan akan tampil di sini setelah mendarat.',
  },
  all: { tab: 'Semua', heading: 'Semua penerbangan', empty: '' },
};

export const isFlightTimeView = (value: unknown): value is FlightTimeView =>
  FLIGHT_TIME_VIEWS.includes(value as FlightTimeView);

/**
 * Whether a flight belongs in the view, by the flight list's own rule: a
 * flight stays upcoming until it lands.
 */
export const matchesTimeView =
  (view: FlightTimeView, now: Date) =>
  (flight: { raw: Flight }): boolean => {
    if (view === 'all') return true;
    const completed = isCompletedFlight(flight.raw, now);
    return view === 'past' ? completed : !completed;
  };

export const readFlightTimeView = (): FlightTimeView => {
  try {
    const stored = localStorage.getItem(FLIGHT_TIME_VIEW_KEY);
    return isFlightTimeView(stored) ? stored : 'all';
  } catch {
    // Storage can be unavailable, e.g. in private mode.
    return 'all';
  }
};

export const writeFlightTimeView = (view: FlightTimeView): void => {
  try {
    localStorage.setItem(FLIGHT_TIME_VIEW_KEY, view);
  } catch {
    // Storage can be unavailable, e.g. in private mode.
  }
};
