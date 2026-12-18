<script lang="ts">
  import { Plus, PlaneTakeoff } from '@o7/icon/lucide';

  import { RouteArrow } from '#lib/components/display/index.ts';
  import { Button } from '#lib/components/ui/button/index.ts';
  import type { Airline } from '#lib/db/types.ts';
  import {
    FLIGHT_TIME_VIEW_COPY,
    type FlightTimeView,
  } from '#lib/flight-time-view.ts';
  import { emptyFlightsKind } from './empty-flights-state';

  type PreviewAirport = {
    iata: string | null;
    icao: string | null;
    municipality: string | null;
    name: string;
  };
  type PreviewFlight = {
    id: number;
    from: PreviewAirport | null;
    to: PreviewAirport | null;
    airline: Airline | null;
  };

  let {
    flights = [],
    hasTempFilters = false,
    hasFilters = false,
    timeView,
    timeViewHasFlights = true,
    onShowAllFlights,
    onShowAllTimes,
    onAddFlight,
  }: {
    flights?: PreviewFlight[];
    hasTempFilters?: boolean;
    hasFilters?: boolean;
    timeView?: FlightTimeView;
    timeViewHasFlights?: boolean;
    onShowAllFlights?: () => void;
    onShowAllTimes?: () => void;
    onAddFlight?: () => void;
  } = $props();

  const previewFlights = $derived.by(() => {
    if (flights.length > 0) {
      return flights.slice(0, 5);
    }

    return [
      {
        id: 1,
        from: {
          iata: 'JFK',
          icao: null,
          municipality: 'New York',
          name: 'John F Kennedy',
        },
        to: {
          iata: 'LHR',
          icao: null,
          municipality: 'London',
          name: 'Heathrow',
        },
        airline: null,
      },
      {
        id: 2,
        from: {
          iata: 'HND',
          icao: null,
          municipality: 'Tokyo',
          name: 'Haneda',
        },
        to: {
          iata: 'SIN',
          icao: null,
          municipality: 'Singapore',
          name: 'Changi',
        },
        airline: null,
      },
      {
        id: 3,
        from: {
          iata: 'SFO',
          icao: null,
          municipality: 'San Francisco',
          name: 'San Francisco',
        },
        to: {
          iata: 'SEA',
          icao: null,
          municipality: 'Seattle',
          name: 'Seattle-Tacoma',
        },
        airline: null,
      },
      {
        id: 4,
        from: {
          iata: 'CDG',
          icao: null,
          municipality: 'Paris',
          name: 'Charles de Gaulle',
        },
        to: {
          iata: 'FCO',
          icao: null,
          municipality: 'Rome',
          name: 'Fiumicino',
        },
        airline: null,
      },
      {
        id: 5,
        from: {
          iata: 'LAX',
          icao: null,
          municipality: 'Los Angeles',
          name: 'Los Angeles',
        },
        to: { iata: 'NRT', icao: null, municipality: 'Tokyo', name: 'Narita' },
        airline: null,
      },
    ] as PreviewFlight[];
  });

  // Duplicate for infinite scroll illusion
  const scrollCards = $derived([...previewFlights, ...previewFlights]);

  const kind = $derived(
    emptyFlightsKind({
      hasFlights: flights.length > 0,
      hasTempFilters,
      hasFilters,
      timeView,
      timeViewHasFlights,
    }),
  );
  const viewing = $derived(
    timeView && timeView !== 'all' ? timeView : undefined,
  );
  const title = $derived.by(() => {
    if (kind === 'none') return 'Belum ada penerbangan';
    if (kind === 'time-view' && viewing) {
      return viewing === 'upcoming'
        ? 'Belum ada penerbangan mendatang'
        : 'Belum ada penerbangan lampau';
    }
    return 'Penerbangan tidak ditemukan';
  });
  const description = $derived.by(() => {
    if (kind === 'none') {
      return 'Catat penerbangan Anda untuk melihat rute, maskapai, dan pola perjalanan.';
    }
    if (kind === 'temp') {
      return 'Tidak ada penerbangan yang cocok dengan bandara atau rute ini. Tampilkan semua penerbangan atau ubah penyaring.';
    }
    if (kind === 'time-view' && viewing) {
      return FLIGHT_TIME_VIEW_COPY[viewing].empty;
    }
    if (viewing) {
      return `Tidak ada penerbangan ${viewing} yang cocok dengan penyaring saat ini.`;
    }
    return 'Tidak ada penerbangan yang cocok dengan penyaring saat ini. Sesuaikan penyaring untuk melihat hasil.';
  });
  const showAll = $derived(
    kind === 'temp'
      ? onShowAllFlights
      : kind === 'time-view'
        ? onShowAllTimes
        : undefined,
  );

  const getCode = (airport: PreviewAirport | null) =>
    airport?.iata || airport?.icao || 'N/A';
  const getCity = (airport: PreviewAirport | null) =>
    airport?.municipality || airport?.name || 'Unknown';
</script>

<div
  class="mx-4 mb-4 flex flex-col items-center justify-center gap-6 rounded-lg border border-border px-4 py-10 md:mt-4 md:mx-0 md:mb-0 md:min-h-[500px]"
>
  <!-- Scrolling cards -->
  <div
    class="h-36 w-full max-w-64 overflow-hidden px-4 [mask-image:linear-gradient(transparent,black_10%,black_90%,transparent)]"
  >
    <div class="animate-infinite-scroll-y flex flex-col">
      {#each scrollCards as flight, idx (idx)}
        <div
          class="mt-4 flex items-center gap-3 rounded-lg border border-border bg-card p-3 shadow-[0_4px_12px_0_#0000000D]"
        >
          <div class="flex min-w-0 flex-1 items-center gap-1.5">
            <span class="text-sm font-bold tracking-wide">
              {getCode(flight.from)}
            </span>
            <RouteArrow class="size-[14px] fill-muted-foreground" />
            <span class="text-sm font-bold tracking-wide">
              {getCode(flight.to)}
            </span>
          </div>
          <span class="truncate text-xs text-muted-foreground">
            {getCity(flight.from)}
          </span>
        </div>
      {/each}
    </div>
  </div>

  <!-- Text -->
  <div class="max-w-sm text-pretty text-center">
    <h2 class="text-base font-medium text-foreground">{title}</h2>
    <p class="mt-2 text-pretty text-sm text-muted-foreground">
      {description}
    </p>
  </div>

  <!-- Actions -->
  <div class="flex items-center gap-2">
    {#if (kind === 'none' || (kind === 'time-view' && viewing === 'upcoming')) && onAddFlight}
      <Button class="gap-2" onclick={onAddFlight}>
        <Plus size={16} />
        Tambah penerbangan
      </Button>
    {/if}
    {#if showAll}
      <Button variant="outline" class="gap-2" onclick={showAll}>
        <PlaneTakeoff size={16} />
        Tampilkan semua penerbangan
      </Button>
    {/if}
  </div>
</div>
