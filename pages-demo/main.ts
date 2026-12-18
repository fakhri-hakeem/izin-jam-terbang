import {
  airportOptions,
  airports,
  airlines,
  filterFlights,
  flights,
  summarize,
  years,
} from './analysis';
import type { Filters } from './analysis';
import './style.css';

const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id)! as T;
const select = (id: string) => byId<HTMLSelectElement>(id);
const number = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const date = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});
const months = new Intl.DateTimeFormat('id-ID', {
  month: 'short',
  timeZone: 'UTC',
});
const monthLabels = Array.from({ length: 12 }, (_, i) =>
  months.format(new Date(Date.UTC(2024, i, 1))),
);
const option = (id: string, value: string, label = value) =>
  select(id).add(new Option(label, value));
const carriers: Record<string, string> = {
  AFR: 'Air France',
  BAW: 'British Airways',
  DLH: 'Lufthansa',
  EZY: 'easyJet',
  FIN: 'Finnair',
  IBE: 'Iberia',
  ICE: 'Icelandair',
  KLM: 'KLM',
  NOZ: 'Norwegian',
  QTR: 'Qatar Airways',
  RYR: 'Ryanair',
  SAS: 'SAS',
  SIA: 'Singapore Airlines',
  SWR: 'Swiss',
  TAP: 'TAP Air Portugal',
  THY: 'Turkish Airlines',
  UAE: 'Emirates',
  UAL: 'United Airlines',
};
years.forEach((year) => option('year', year));
airlines.forEach((airline) =>
  option('airline', airline, carriers[airline] ?? airline),
);
airportOptions.forEach((airport) =>
  option('airport', airport.id, airport.id + ' · ' + airport.name),
);

const make = (tag: string, value: string) => {
  const el = document.createElement(tag);
  el.textContent = value;
  return el;
};
const row = (...cells: string[]) => {
  const tr = document.createElement('tr');
  tr.append(...cells.map((cell) => make('td', cell)));
  return tr;
};
const format = (n: number) => number.format(n);
const readFilters = (): Filters => ({
  year: select('year').value,
  airline: select('airline').value,
  airport: select('airport').value,
  radius: Number(select('radius').value),
});
const labels = {
  flow: 'Lengkungan lingkaran besar. Garis lebih tebal menunjukkan lebih banyak penerbangan searah.',
  network: 'Ukuran simpul menunjukkan jumlah bandara yang terhubung langsung.',
  routes: 'Garis menunjukkan jalur lingkaran besar antara bandara.',
  official:
    'Jaringan terdaftar DJPU dari CGK · lengkungan estimasi lingkaran besar.',
};
let official: typeof import('./indonesia') | undefined;
let loadingOfficial = false;
const officialData = () =>
  official?.officialNetwork(
    select('official-kind').value,
    select('official-carrier').value,
  );
let view:
  | {
      update: () => void;
      fit: () => void;
      focus: (airport: string) => void;
      changeTheme: () => void;
      focusIndonesia: () => void;
    }
  | undefined;
const getMode = () => select('layer').value as keyof typeof labels;
const selectAirport = (id: string) => {
  select('airport').value = id;
  select('radius').value = '0';
  render();
  view?.focus(id);
};

function render() {
  const filters = readFilters();
  select('radius').disabled = !filters.airport;
  const selected = filterFlights(filters);
  const stats = summarize(selected);
  const metrics = [
    ['Penerbangan', format(selected.length)],
    ['Rute searah', format(stats.flows.length)],
    ['Bandara', format(stats.hubs.length)],
    ['Total jarak', format(stats.km) + ' km'],
  ];
  byId('metrics').replaceChildren(
    ...metrics.map(([label, value]) => {
      const div = document.createElement('div');
      div.append(make('dt', label!), make('dd', value!));
      return div;
    }),
  );
  byId('legend').textContent = labels[getMode()];
  byId('rank').replaceChildren(
    ...stats.flows.slice(0, 5).map((flow) => {
      const li = document.createElement('li');
      const button = make('button', flow.origin + ' → ' + flow.dest);
      button.addEventListener('click', () => {
        byId('selection').textContent =
          flow.origin +
          ' → ' +
          flow.dest +
          ' · ' +
          format(flow.count) +
          ' penerbangan · ' +
          format(flow.km) +
          ' km per rute';
        view?.focus(flow.origin);
      });
      li.append(button, make('span', format(flow.count)));
      return li;
    }),
  );
  if (!selected.length)
    byId('rank').append(make('li', 'Tidak ada rute yang cocok.'));
  byId('selection').textContent =
    getMode() === 'official'
      ? 'Jaringan resmi CGK. Penyaring jaringan berada di panel Data Indonesia.'
      : selected.length
        ? 'Pilih bandara atau rute untuk melihat rincian.'
        : 'Tidak ada penerbangan yang cocok dengan penyaring.';
  const max = Math.max(1, ...stats.months);
  byId('months').replaceChildren(
    ...stats.months.map((count, index) => {
      const bar = document.createElement('div');
      bar.className = 'bar';
      bar.setAttribute('role', 'listitem');
      bar.setAttribute(
        'aria-label',
        monthLabels[index] + ': ' + count + ' penerbangan',
      );
      const column = document.createElement('span');
      column.className = 'column';
      column.style.height = (100 * count) / max + '%';
      const track = document.createElement('span');
      track.className = 'track';
      track.append(column);
      bar.append(
        make('b', format(count)),
        track,
        make('small', monthLabels[index]!),
      );
      return bar;
    }),
  );
  byId('month-caption').textContent = filters.year
    ? 'Penerbangan pada tahun ' + filters.year + '.'
    : 'Gabungan bulan kalender dari seluruh tahun terpilih.';
  const peak = Math.max(...stats.months);
  const peakMonths = monthLabels.filter((_, i) => stats.months[i] === peak);
  byId('peak').textContent = peak
    ? 'Bulan tersibuk: ' +
      peakMonths.join(', ') +
      ' · ' +
      format(peak) +
      ' penerbangan.'
    : 'Tidak ada penerbangan pada periode terpilih.';
  byId('components').textContent = stats.components
    ? format(stats.components) +
      ' kelompok jaringan terhubung dalam pilihan saat ini.'
    : 'Tidak ada kelompok jaringan dalam pilihan ini.';
  byId('hubs').replaceChildren(
    ...stats.hubs.map((hub) => {
      const tr = row(
        '',
        format(hub.neighbors.size),
        format(hub.departures),
        format(hub.arrivals),
      );
      const button = make('button', hub.id);
      button.setAttribute(
        'aria-label',
        'Saring berdasarkan ' + airports[hub.id]!.name,
      );
      button.addEventListener('click', () => selectAirport(hub.id));
      tr.firstElementChild!.append(button);
      return tr;
    }),
  );
  byId('journal-count').textContent =
    format(selected.length) +
    ' dari ' +
    format(flights.length) +
    ' penerbangan contoh.';
  byId('journal').replaceChildren(
    ...selected.map((flight) =>
      row(
        date.format(new Date(flight.date + 'T00:00:00Z')),
        flight.number,
        flight.origin,
        flight.dest,
        format(flight.km) + ' km',
      ),
    ),
  );
  view?.update();
}

byId('filters').addEventListener('submit', (event) => event.preventDefault());
byId('filters').addEventListener('change', () => {
  if (!select('airport').value) select('radius').value = '0';
  render();
});
byId('filters').addEventListener('reset', () => setTimeout(render));
select('layer').addEventListener('change', render);
function renderOfficial() {
  const data = officialData();
  if (!data) return;
  byId('official-count').textContent =
    format(data.records.length) +
    ' entri rute dan maskapai · ' +
    format(data.flows.length) +
    ' tujuan pada peta.';
  byId('official-rows').replaceChildren(
    ...data.records.map((record) =>
      row(
        record.destination + (record.airport ? ' · ' + record.airport : ''),
        record.airline,
        record.kind === 'domestik' ? 'Domestik' : 'Internasional',
        record.frequency.join(' / '),
      ),
    ),
  );
  view?.update();
}
byId<HTMLDetailsElement>('official-panel').addEventListener(
  'toggle',
  async (event) => {
    if (
      !(event.currentTarget as HTMLDetailsElement).open ||
      official ||
      loadingOfficial
    )
      return;
    loadingOfficial = true;
    byId('official-time').textContent = 'Memuat jaringan resmi…';
    try {
      official = await import('./indonesia');
      const carriers = [
        ...new Set(official.indonesia.routes.map((row) => row.airline)),
      ].sort((a, b) => a.localeCompare(b, 'id'));
      for (const carrier of carriers) option('official-carrier', carrier);
      select('layer').querySelector<HTMLOptionElement>(
        'option[value="official"]',
      )!.disabled = false;
      byId('official-content').hidden = false;
      byId('official-time').textContent =
        'Diambil ' +
        new Intl.DateTimeFormat('id-ID', {
          dateStyle: 'long',
          timeStyle: 'short',
          timeZone: 'Asia/Jakarta',
        }).format(new Date(official.indonesia.retrievedAt)) +
        ' WIB';
      renderOfficial();
    } catch {
      byId('official-time').textContent =
        'Data belum dapat dimuat. Tutup dan buka kembali panel untuk mencoba lagi.';
    } finally {
      loadingOfficial = false;
    }
  },
);
byId('official-filters').addEventListener('submit', (event) =>
  event.preventDefault(),
);
byId('official-filters').addEventListener('change', renderOfficial);
byId('official-show').addEventListener('click', () => {
  select('layer').value = 'official';
  render();
  view?.focusIndonesia();
  byId('atlas').scrollIntoView();
});
byId('fit').addEventListener('click', () => view?.fit());
const dark = () => document.documentElement.dataset.theme === 'dark';
const applyTheme = (enabled: boolean) => {
  document.documentElement.dataset.theme = enabled ? 'dark' : 'light';
  byId('theme').setAttribute('aria-pressed', String(enabled));
};
applyTheme(window.matchMedia('(prefers-color-scheme: dark)').matches);
byId('theme').addEventListener('click', () => {
  applyTheme(!dark());
  view?.update();
  view?.changeTheme();
});
render();

void import('./map')
  .then(({ createMap }) => {
    view = createMap({
      element: byId('map'),
      message: byId('map-message'),
      data: () => summarize(filterFlights(readFilters())),
      mode: getMode,
      official: officialData,
      dark,
      filters: readFilters,
      selectAirport,
      describe: (text) => {
        byId('selection').textContent = text;
      },
    });
  })
  .catch(() => {
    byId('map-message').textContent =
      'Peta tidak dapat dimuat. Penyaring, tabel, dan grafik tetap tersedia.';
    byId<HTMLButtonElement>('fit').disabled = true;
  });
