<script lang="ts">
  import { Undo2, X } from '@o7/icon/lucide';

  import { Button } from '#lib/components/ui/button/index.ts';
  import { cn } from '#lib/utils/index.ts';

  let {
    showPreviousView = false,
    activeAirportFilter = null,
    activeRouteFilter = null,
    showScopeBanner = false,
    belowTimeView = false,
    alignWithDetails = false,
    onPreviousView,
    onClearAirportFilter,
    onClearRouteFilter,
  }: {
    showPreviousView?: boolean;
    activeAirportFilter?: { id: string; label: string } | null;
    activeRouteFilter?: { id: string; label: string } | null;
    showScopeBanner?: boolean;
    /** On narrow screens, the Upcoming/Past tabs take the top of the map. */
    belowTimeView?: boolean;
    alignWithDetails?: boolean;
    onPreviousView?: () => void;
    onClearAirportFilter?: () => void;
    onClearRouteFilter?: () => void;
  } = $props();

  const visible = $derived(
    showPreviousView || !!activeAirportFilter || !!activeRouteFilter,
  );
</script>

{#if visible}
  <div
    class={cn(
      'pointer-events-none absolute left-1/2 z-10 flex -translate-x-1/2 flex-wrap justify-center gap-2 px-3 transition-[top,left] duration-200',
      showScopeBanner ? 'top-[4.5rem]' : 'top-3',
      belowTimeView &&
        (showScopeBanner ? 'max-lg:top-[8.5rem]' : 'max-lg:top-16'),
      alignWithDetails ? 'md:left-[calc(50%+12rem)]' : '',
    )}
    aria-label="Status peta"
  >
    {#if showPreviousView && onPreviousView}
      <Button
        variant="outline"
        size="sm"
        class="pointer-events-auto h-8 border-border/70 bg-background/90 px-2.5 text-xs shadow-xs backdrop-blur-md"
        onclick={onPreviousView}
      >
        <Undo2 size={14} />
        Kembali ke tampilan sebelumnya
      </Button>
    {/if}

    {#if activeAirportFilter && onClearAirportFilter}
      <Button
        variant="outline"
        size="sm"
        class="pointer-events-auto h-8 border-border/70 bg-background/90 px-2.5 text-xs shadow-xs backdrop-blur-md"
        onclick={onClearAirportFilter}
        aria-label="Hapus penyaring bandara"
      >
        <span>Disaring: {activeAirportFilter.label}</span>
        <X size={13} />
      </Button>
    {/if}

    {#if activeRouteFilter && onClearRouteFilter}
      <Button
        variant="outline"
        size="sm"
        class="pointer-events-auto h-8 border-border/70 bg-background/90 px-2.5 text-xs shadow-xs backdrop-blur-md"
        onclick={onClearRouteFilter}
        aria-label="Hapus penyaring rute"
      >
        <span>Disaring: {activeRouteFilter.label}</span>
        <X size={13} />
      </Button>
    {/if}
  </div>
{/if}
