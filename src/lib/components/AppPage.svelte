<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { writable } from 'svelte/store';
  import { toast } from 'svelte-sonner';

  import { page } from '$app/state';
  import { hasClientPermission } from '#lib/authorization/permissions.ts';
  import {
    createDefaultFilters,
    flightMatcher,
  } from '#lib/components/flight-filters/model.ts';
  import {
    createDefaultTempFilters,
    type FlightFilters,
    type TempFilters,
  } from '#lib/components/flight-filters/types.ts';
  import FlightActivity from '#lib/components/FlightActivity.svelte';
  import FlightMapSummary from '#lib/components/FlightMapSummary.svelte';
  import { Map } from '#lib/components/map/index.ts';
  import { MapDetailsPane } from '#lib/components/map-details/index.ts';
  import {
    ListFlightsModal,
    StatisticsModal,
  } from '#lib/components/modals/index.ts';
  import FlightsOnboarding from '#lib/components/onboarding/FlightsOnboarding.svelte';
  import { createFlightNavigator } from '#lib/flight-navigation.ts';
  import { matchesTimeView } from '#lib/flight-time-view.ts';
  import { includeFocusedFlightInList } from '#lib/flight-visibility.ts';
  import { waitForModalHistoryIdle } from '#lib/components/ui/modal/modal-history.ts';
  import {
    closeMapDetails,
    flightScopeState,
    flightTimeViewState,
    focusFlightInList,
    mapDetailsState,
    openAirportDetails,
    openFlightDetails,
    openModalsState,
    scopeSeatUserId,
    setFlightScope,
  } from '#lib/state.svelte.ts';
  import { trpc } from '#lib/trpc/index.ts';
  import { invalidateFlightData } from '#lib/trpc/invalidation.ts';
  import { Card } from '#lib/components/ui/card/index.ts';
  import type { FlightScope } from '#lib/flight-scope.ts';
  import { prepareFlightData } from '#lib/utils/index.ts';
  import {
    orderNewestFirst,
    type MoveDirection,
  } from '#lib/utils/data/flight-order.ts';
  import { readViewFromPath, stripViewPath } from '#lib/view-paths.ts';

  const user = $derived(page.data.user);
  const canReadOwnFlightsAtLoad = hasClientPermission(
    page.data.authorization,
    'flight.read.own',
  );
  const canReadOwnFlights = $derived(
    hasClientPermission(page.data.authorization, 'flight.read.own'),
  );
  const canReadAnyFlights = $derived(
    hasClientPermission(page.data.authorization, 'flight.read.any'),
  );
  const canOnboardFlights = $derived(
    hasClientPermission(page.data.authorization, 'flight.create.own') ||
      hasClientPermission(page.data.authorization, 'flight.import.own'),
  );

  const flightListInput = writable<FlightScope>({ scope: 'mine' });

  $effect(() => {
    let scope = flightScopeState.current;
    if (scope.scope !== 'mine' && !canReadAnyFlights) {
      scope = { scope: 'mine' };
      setFlightScope(scope);
    }
    flightListInput.set(scope);
  });

  const rawFlights = trpc.flight.list.query(flightListInput, {
    enabled: canReadOwnFlightsAtLoad,
  });
  const rawFlightTracks = trpc.flightTrack.list.query(flightListInput, {
    enabled: canReadOwnFlightsAtLoad,
  });
  const rawVisitedCountries = trpc.visitedCountries.list.query(undefined, {
    enabled: canReadOwnFlightsAtLoad,
  });

  const flights = $derived.by(() => {
    const data = $rawFlights.data;
    if (!data || !data.length) return [];

    return prepareFlightData(data);
  });

  $effect(() => {
    const selection = mapDetailsState.selection;
    if ($rawFlights.isLoading || selection?.type !== 'flight') return;
    if (flights.some((flight) => flight.id === selection.flightId)) return;
    closeMapDetails();
  });

  const visitedCountriesData = $derived.by(() => {
    const data = $rawVisitedCountries.data;
    if (!data || !data.length) return [];

    return data;
  });

  const flightTracks = $derived.by(() => {
    const data = $rawFlightTracks.data;
    if (!data || !data.length) return [];

    return data;
  });

  const trackedFlightIds = $derived(
    new Set(flightTracks.map((track) => track.flightId)),
  );

  let mapFrame = $state<HTMLDivElement>();
  let filters: FlightFilters = $state(createDefaultFilters());
  let tempFilters: TempFilters = $state(createDefaultTempFilters());

  const effectiveSeatUserId = $derived(scopeSeatUserId(user?.id));

  const showPassengerDetails = $derived(
    flightScopeState.current.scope !== 'mine',
  );
  const showCountryStats = $derived(flightScopeState.current.scope === 'mine');
  let focusedListFlightId = $state<number | null>(null);

  $effect(() => {
    if (!openModalsState.listFlights) {
      tempFilters = createDefaultTempFilters();
      focusedListFlightId = null;
    }
  });

  const timeView = $derived(flightTimeViewState.current);

  // Taken again whenever the view, the flights or what's on screen changes, so
  // a flight that lands while the page is open moves over without a refetch.
  let returnedToPage = $state(0);
  const timeViewNow = $derived.by(() => {
    void [
      timeView,
      flights,
      openModalsState.listFlights,
      openModalsState.statistics,
      returnedToPage,
    ];
    return new Date();
  });

  const inTimeView = $derived(
    timeView === 'all' ? null : matchesTimeView(timeView, timeViewNow),
  );

  const flightsInTimeView = $derived(
    inTimeView ? flights.filter(inTimeView) : flights,
  );

  const filteredFlights = $derived(
    flightsInTimeView.filter(
      flightMatcher(filters, { seatUserId: effectiveSeatUserId }),
    ),
  );

  const journalOrder = $derived(
    orderNewestFirst(flights, (flight) => flight.raw),
  );
  const activityFlights = $derived.by(() => {
    const inView = new Set(filteredFlights.map(({ id }) => id));
    const visible: typeof flights = [];
    for (const flight of journalOrder) {
      if (!inView.has(flight.id)) continue;
      visible.push(flight);
      if (visible.length === 6) break;
    }
    return visible;
  });

  const filteredDrilldownFlights = $derived(
    flightsInTimeView.filter(
      flightMatcher(filters, { seatUserId: effectiveSeatUserId, tempFilters }),
    ),
  );

  const focusedListResult = $derived.by(() =>
    includeFocusedFlightInList(
      filteredDrilldownFlights,
      flights,
      focusedListFlightId,
    ),
  );
  const drilldownFlights = $derived(focusedListResult.flights);
  const focusedFlightOutsideFilters = $derived(
    focusedListResult.focusedFlightOutsideFilters,
  );

  const invalidator = {
    onSuccess: () => {
      void invalidateFlightData();
    },
  };
  const deleteFlightMutation = trpc.flight.delete.mutation(invalidator);
  const moveFlightMutation = trpc.flight.move.mutation(invalidator);

  const moveFlight = async (id: number, direction: MoveDirection) => {
    try {
      await $moveFlightMutation.mutateAsync({
        id,
        direction,
        scope: flightScopeState.current,
      });
    } catch (error) {
      console.error(error);
      toast.error('Failed to move flight');
    }
  };

  const deleteFlight = async (id: number) => {
    const toastId = toast.loading('Deleting flight...');
    try {
      await $deleteFlightMutation.mutateAsync(id);
      toast.success('Penerbangan berhasil dihapus.', { id: toastId });
    } catch (error) {
      console.error(error);
      toast.error('Failed to delete flight', { id: toastId });
    }
  };

  const navigateFlights = createFlightNavigator({
    getState: () => ({
      tempFilters,
      focusedListFlightId,
      listOpen: openModalsState.listFlights,
      statisticsOpen: openModalsState.statistics,
    }),
    commitState: (next) => {
      tempFilters = next.tempFilters;
      focusedListFlightId = next.focusedListFlightId;
      Object.assign(openModalsState, {
        listFlights: next.listOpen,
        statistics: next.statisticsOpen,
      });
    },
    focusFlightInList,
    waitForModalClose: async () => {
      await tick();
      await waitForModalHistoryIdle();
    },
    openFlightDetails,
    openAirportDetails,
  });

  const restoreViewFromPath = () => {
    const view = readViewFromPath();
    if (view === undefined) return;
    const viewOpen =
      view === 'flights'
        ? openModalsState.listFlights
        : openModalsState.statistics;
    if (viewOpen) return;
    // The view path is present only while a modal history entry exists, so
    // strip it before the modal re-pushes its own entry (this keeps a prior
    // entry for the browser back button to land on).
    stripViewPath();
    // Never flip modal flags when the modals are unmounted -- the map
    // navigator reads them to decide where to route.
    if (!canReadOwnFlights) return;
    if (view === 'flights') {
      openModalsState.listFlights = true;
    } else {
      openModalsState.statistics = true;
    }
  };

  onMount(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') returnedToPage += 1;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', onVisibilityChange);
  });

  onMount(() => {
    restoreViewFromPath();
    // Browser forward can land on the entry of a modal that has since been
    // closed, leaving a view path in the address bar with no modal open.
    const onPopstate = () => {
      void waitForModalHistoryIdle().then(restoreViewFromPath);
    };
    window.addEventListener('popstate', onPopstate);
    return () => window.removeEventListener('popstate', onPopstate);
  });

  const openStatisticsFlight = (flightId: number) => {
    return navigateFlights({
      destination: 'list',
      focus: { type: 'flight', flightId },
    });
  };

  const openStatisticsAirport = (airportId: number) => {
    return navigateFlights({
      destination: 'map',
      focus: { type: 'airport', airportId },
    });
  };
</script>

{#if canReadOwnFlights}
  {#if !$rawFlights.isLoading && canOnboardFlights}
    <FlightsOnboarding flightsCount={flights.length} />
  {/if}
  <ListFlightsModal
    bind:open={openModalsState.listFlights}
    bind:filters
    bind:tempFilters
    {flights}
    filteredFlights={drilldownFlights}
    {timeView}
    referenceTime={timeViewNow}
    {focusedFlightOutsideFilters}
    {deleteFlight}
    {moveFlight}
    seatUserId={effectiveSeatUserId}
    {showPassengerDetails}
    {trackedFlightIds}
    onNavigate={navigateFlights}
  />
  <StatisticsModal
    bind:open={openModalsState.statistics}
    {flights}
    {filteredFlights}
    {timeView}
    inTimeView={inTimeView ?? undefined}
    bind:filters
    visitedCountries={showCountryStats ? visitedCountriesData : []}
    seatUserId={effectiveSeatUserId}
    {showCountryStats}
    onOpenFlight={openStatisticsFlight}
    onOpenAirport={openStatisticsAirport}
  />

  <div class="flight-workspace">
    <FlightMapSummary
      flights={filteredFlights}
      loading={$rawFlights.isLoading}
      unavailable={$rawFlights.isError && !$rawFlights.data}
    />
    <div class="flight-workspace-body">
      <div class="flight-map-frame" bind:this={mapFrame}>
        <Map
          bind:filters
          bind:tempFilters
          {flights}
          {filteredFlights}
          {flightTracks}
          {timeView}
          onNavigate={navigateFlights}
        />
        <MapDetailsPane
          {flights}
          bind:filters
          seatUserId={effectiveSeatUserId}
          {trackedFlightIds}
          onNavigate={navigateFlights}
        />
      </div>
      <FlightActivity
        flights={activityFlights}
        loading={$rawFlights.isLoading}
        unavailable={$rawFlights.isError && !$rawFlights.data}
        emptyJournal={flights.length === 0}
        onNavigate={(intent) => {
          if (mapFrame && mapFrame.getBoundingClientRect().top < 0) {
            mapFrame.scrollIntoView({ block: 'nearest' });
          }
          return navigateFlights(intent);
        }}
        onOpenLog={() => (openModalsState.listFlights = true)}
        retry={() => void $rawFlights.refetch()}
      />
    </div>
  </div>
{:else}
  <Map
    bind:filters
    bind:tempFilters
    flights={[]}
    filteredFlights={[]}
    flightTracks={[]}
    onNavigate={navigateFlights}
  />
  <div
    class="pointer-events-none fixed inset-0 z-10 grid place-items-center p-6"
  >
    <Card level="2" class="max-w-md p-6 text-center shadow-lg">
      <h1 class="text-lg font-semibold">Data penerbangan tidak tersedia</h1>
      <p class="mt-2 text-sm text-muted-foreground">
        Peran Anda belum memiliki izin untuk melihat data penerbangan. Anda
        tetap dapat memakai pengaturan dan perkakas yang diizinkan.
      </p>
    </Card>
  </div>
{/if}
