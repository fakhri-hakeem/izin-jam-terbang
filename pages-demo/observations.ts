export type AircraftPosition = {
  id: string;
  lat: number;
  lon: number;
  age: number;
  callsign: string;
  altitude: number | 'ground' | null;
};

type Flight = {
  takeoff: number;
  landing: number;
  origin: string | null;
  destination: string | null;
  callsign: string;
};

export type Observations = {
  adsb?: { observedAt: string; aircraft: AircraftPosition[] } | null;
  djpu?: {
    retrievedAt: string;
    departures: {
      date: string;
      kind: string;
      airport: string;
      count: number;
    }[];
  } | null;
  opensky?: {
    retrievedAt: string;
    from: string;
    until: string;
    flights: Flight[];
  } | null;
};

const dayMs = 86_400_000;
const wib = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: 'Asia/Jakarta',
});
const wibDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' });
const fmt = new Intl.NumberFormat('id-ID');
const fmtDensity = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

export function activeAircraft(adsb: Observations['adsb'], now = Date.now()) {
  if (!adsb) return [];
  const age = now - Date.parse(adsb.observedAt);
  return age >= -60_000 && age < 90 * 60_000 ? adsb.aircraft : [];
}

const read = (id: string) => document.getElementById(id)!;
const select = (id: string) => read(id) as HTMLSelectElement;
const value = (id: string) => select(id).value;
const set = (id: string, text: string) => {
  read(id).textContent = text;
};
const dateLabel = (stamp: string | number) =>
  wib.format(new Date(stamp)) + ' WIB';
const kindLabel = (kind: string) =>
  kind === 'domestik' ? 'Domestik' : 'Internasional';
const row = (...cells: string[]) => {
  const tr = document.createElement('tr');
  for (const content of cells) {
    const td = tr.insertCell();
    td.textContent = content;
  }
  return tr;
};

function options(id: string, items: string[], label = (key: string) => key) {
  const control = select(id);
  const selected = control.value;
  control.length = 1;
  for (const item of [...new Set(items)].filter(Boolean).sort()) {
    control.add(new Option(label(item), item));
  }
  control.value = items.includes(selected) ? selected : '';
}

function operator(callsign: string) {
  return callsign.match(/^([A-Z]{3})[0-9]/)?.[1] ?? '';
}

export function setupObservations(config: {
  airportNames: ReadonlyMap<
    string,
    { id: string; name: string; country: string }
  >;
  onUpdate: () => void;
}) {
  let snapshot: Observations = {};
  let loaded = false;
  let failed = false;
  let pending = false;

  function renderReported() {
    const djpu = snapshot.djpu;
    const end = wibDate.format(new Date());
    const days = Number(value('reported-period'));
    const start = wibDate.format(new Date(Date.now() - (days - 1) * dayMs));
    const rows =
      djpu?.departures.filter(
        (day) =>
          (!days || (day.date >= start && day.date <= end)) &&
          day.airport === value('reported-airport') &&
          (!value('reported-kind') || day.kind === value('reported-kind')),
      ) ?? [];
    set(
      'reported-time',
      djpu
        ? 'Diambil ' + dateLabel(djpu.retrievedAt)
        : 'Laporan belum tersedia.',
    );
    const count = rows.reduce((total, day) => total + day.count, 0);
    set(
      'reported-status',
      rows.length
        ? fmt.format(count) +
            ' keberangkatan tercatat pada ' +
            fmt.format(new Set(rows.map((day) => day.date)).size) +
            ' tanggal yang tersedia.'
        : 'Tidak ada laporan yang tersedia untuk pilihan ini.',
    );
    read('reported-rows').replaceChildren(
      ...rows
        .reverse()
        .map((day) =>
          row(day.date, kindLabel(day.kind), fmt.format(day.count)),
        ),
    );
  }

  function renderHistory() {
    const data = snapshot.opensky;
    read('historical-content').hidden = !data;
    if (!data) {
      set(
        'historical-status',
        'Riwayat OpenSky belum tersedia. Publikasi memerlukan lisensi operasional dan akses OpenSky Network.',
      );
      return;
    }
    const from = Math.max(
      Date.parse(data.from),
      Date.parse(data.until) - Number(value('historical-days')) * dayMs,
    );
    const directionFilter = value('historical-direction');
    const airportFilter = value('historical-airport');
    const carrierFilter = value('historical-carrier');
    const kindFilter = value('historical-kind');
    set(
      'historical-status',
      'Cakupan OpenSky ' +
        dateLabel(data.from) +
        ' hingga ' +
        dateLabel(data.until) +
        ' · diambil ' +
        dateLabel(data.retrievedAt) +
        '. Bandara diperkirakan dari pengamatan ADS-B dan dapat kosong.',
    );
    const results = data.flights
      .flatMap((flight) => {
        const inbound = flight.destination === 'WIII';
        const opposite = inbound ? flight.origin : flight.destination;
        const country = opposite
          ? config.airportNames.get(opposite)?.country
          : undefined;
        const kind =
          country === 'ID' ? 'domestik' : country ? 'internasional' : '';
        const time = (inbound ? flight.landing : flight.takeoff) * 1000;
        if (
          time < from ||
          time >= Date.parse(data.until) ||
          (directionFilter && directionFilter !== (inbound ? 'in' : 'out')) ||
          (airportFilter && airportFilter !== opposite) ||
          (carrierFilter && carrierFilter !== operator(flight.callsign)) ||
          (kindFilter && kindFilter !== kind)
        )
          return [];
        return [{ flight, inbound, time, opposite }];
      })
      .sort((a, b) => b.time - a.time);
    const arrivals = results.filter((entry) => entry.inbound).length;
    const destinations = new Set(
      results.flatMap((entry) => (entry.opposite ? [entry.opposite] : [])),
    );
    const frequencies = new Map<string, number>();
    for (const { flight } of results) {
      if (!flight.origin || !flight.destination) continue;
      const route = flight.origin + ' → ' + flight.destination;
      frequencies.set(route, (frequencies.get(route) ?? 0) + 1);
    }
    const busiest = [...frequencies].sort((a, b) => b[1] - a[1])[0];
    set(
      'historical-count',
      fmt.format(results.length - arrivals) +
        ' keberangkatan · ' +
        fmt.format(arrivals) +
        ' kedatangan · ' +
        fmt.format(destinations.size) +
        ' bandara pasangan teridentifikasi.' +
        (busiest
          ? ' Rute paling sering teramati: ' +
            busiest[0] +
            ' (' +
            fmt.format(busiest[1]) +
            ').'
          : '') +
        (results.length > 200 ? ' Tabel menampilkan 200 hasil terbaru.' : ''),
    );
    read('historical-rows').replaceChildren(
      ...results
        .slice(0, 200)
        .map(({ flight, time }) =>
          row(
            dateLabel(time),
            flight.callsign || '—',
            flight.origin || '—',
            flight.destination || '—',
          ),
        ),
    );
  }

  function adsbText() {
    const feed = snapshot.adsb;
    if (!loaded) return 'Memeriksa cuplikan posisi…';
    if (!feed) return 'Cuplikan posisi ADS-B.lol belum tersedia.';
    const count = activeAircraft(feed).length;
    const recorded = 'Cuplikan ' + dateLabel(feed.observedAt) + '. ';
    if (Date.now() - Date.parse(feed.observedAt) >= 90 * 60_000)
      return (
        recorded + 'Cuplikan sudah terlalu lama, sehingga titik disembunyikan.'
      );
    return (
      recorded +
      fmt.format(count) +
      ' posisi terpantau. ' +
      'Kepadatan teramati ' +
      fmtDensity.format((count * 1000) / (Math.PI * (60 * 1.852) ** 2)) +
      ' posisi per 1.000 km².'
    );
  }

  function render() {
    renderReported();
    renderHistory();
    set(
      'adsb-status',
      adsbText() + (failed ? ' Pembaruan terakhir gagal.' : ''),
    );
    config.onUpdate();
  }

  async function refresh() {
    if (pending) return;
    pending = true;
    try {
      const response = await fetch(
        import.meta.env.BASE_URL + 'data/observations.json',
        {
          cache: 'no-cache',
          signal: AbortSignal.timeout(12_000),
        },
      );
      if (!response.ok) throw Error('observations');
      const data = (await response.json()) as Observations;
      // Each independent source can fail without erasing the previous in-session update.
      snapshot = {
        adsb: data.adsb ?? snapshot.adsb,
        djpu: data.djpu ?? snapshot.djpu,
        opensky: data.opensky,
      };
      const previousAirport = value('reported-airport');
      options(
        'reported-airport',
        snapshot.djpu?.departures
          .filter(({ airport }) => airport !== 'CGK' && airport !== 'ID')
          .map(({ airport }) => airport) ?? [],
      );
      const airportMenu = select('reported-airport');
      airportMenu.add(new Option('Total posko nasional', 'ID'), 1);
      if (previousAirport === 'ID' || previousAirport === 'CGK')
        airportMenu.value = previousAirport;
      if (snapshot.opensky) {
        options(
          'historical-airport',
          snapshot.opensky.flights.flatMap(({ origin, destination }) =>
            [origin, destination].filter(
              (code): code is string => !!code && code !== 'WIII',
            ),
          ),
          (code) =>
            code + ' · ' + (config.airportNames.get(code)?.name ?? code),
        );
        options(
          'historical-carrier',
          snapshot.opensky.flights.map(({ callsign }) => operator(callsign)),
        );
      }
      failed = false;
    } catch {
      failed = true;
    } finally {
      pending = false;
      loaded = true;
      render();
    }
  }

  for (const [id, callback] of [
    ['reported-filters', renderReported],
    ['historical-filters', renderHistory],
  ] as const) {
    read(id).addEventListener('submit', (event) => event.preventDefault());
    read(id).addEventListener('change', callback);
  }
  setInterval(() => {
    if (!document.hidden) void refresh();
  }, 5 * 60_000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void refresh();
  });
  void refresh();
  return { aircraft: () => activeAircraft(snapshot.adsb), adsbText };
}
