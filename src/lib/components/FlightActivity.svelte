<script lang="ts">
  import { ArrowRight, ChevronRight, Plane } from '@o7/icon/lucide';
  import { page } from '$app/state';
  import type { NavigateFlights } from '#lib/flight-navigation.ts';
  import { formatSimpleFlight, type FlightData } from '#lib/utils/data/data.ts';
  import {
    formatFlightDate,
    getPreferences,
  } from '#lib/utils/preferences/index.ts';

  let {
    flights,
    loading,
    unavailable,
    emptyJournal,
    onNavigate,
    onOpenLog,
    retry,
  }: {
    flights: FlightData[];
    loading: boolean;
    unavailable: boolean;
    emptyJournal: boolean;
    onNavigate: NavigateFlights;
    onOpenLog: () => void;
    retry: () => void;
  } = $props();

  const preferences = $derived(getPreferences(page.data.user));
  const visible = $derived(
    flights.map((flight) => ({
      ...formatSimpleFlight(flight),
      dateLabel: flight.date
        ? formatFlightDate(
            flight.date,
            flight.datePrecision ?? 'day',
            preferences,
          )
        : null,
    })),
  );
</script>

<section class="flight-activity" aria-labelledby="flight-activity-heading">
  <header>
    <h2 id="flight-activity-heading">Aktivitas penerbangan</h2>
    <p>Penerbangan pada tampilan peta saat ini</p>
  </header>

  {#if loading}
    <p class="activity-status" role="status">Memuat penerbangan…</p>
  {:else if unavailable}
    <div class="activity-status">
      <p>Data penerbangan tidak dapat dimuat.</p>
      <button type="button" class="activity-link" onclick={retry}>
        Coba lagi
      </button>
    </div>
  {:else if visible.length === 0}
    <div class="activity-status">
      <Plane size={24} aria-hidden="true" />
      <p>
        {emptyJournal
          ? 'Jurnal penerbangan Anda masih kosong.'
          : 'Tidak ada penerbangan pada tampilan ini.'}
      </p>
    </div>
  {:else}
    <ul class="activity-list">
      {#each visible as flight (flight.id)}
        <li>
          <button
            type="button"
            class="activity-flight"
            aria-label={`${flight.fromCode} ke ${flight.toCode}${flight.dateLabel ? `, ${flight.dateLabel}` : ''}${flight.raw.flightNumber ? `, ${flight.raw.flightNumber}` : ''}`}
            onclick={() =>
              onNavigate({
                destination: 'map',
                focus: { type: 'flight', flightId: flight.id },
              })}
          >
            <span class="activity-route" aria-hidden="true">
              {flight.fromCode}<ArrowRight size={15} />{flight.toCode}
            </span>
            <span class="activity-meta" aria-hidden="true">
              <span>
                {flight.raw.flightNumber ||
                  flight.airline?.name ||
                  'Catatan penerbangan'}
              </span>
              {#if flight.dateLabel}<span>{flight.dateLabel}</span>{/if}
            </span>
            <ChevronRight class="activity-arrow" size={15} aria-hidden="true" />
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  <button class="activity-link" type="button" onclick={onOpenLog}>
    Buka riwayat penerbangan <ArrowRight size={15} aria-hidden="true" />
  </button>
</section>
