<script lang="ts">
  import type { FlightData } from '#lib/utils/index.ts';

  let {
    flights,
    loading,
    unavailable,
  }: { flights: FlightData[]; loading: boolean; unavailable: boolean } =
    $props();

  const coverage = $derived.by(() => {
    const airports = new Set<number>();
    const pairs = new Set<string>();

    for (const { from, to } of flights) {
      if (from) airports.add(from.id);
      if (to) airports.add(to.id);
      if (from && to) {
        const start = Math.min(from.id, to.id);
        const end = Math.max(from.id, to.id);
        pairs.add(`${start}:${end}`);
      }
    }

    return { airports: airports.size, pairs: pairs.size };
  });

  const metrics = $derived([
    { label: 'Penerbangan', value: flights.length },
    { label: 'Pasangan rute', value: coverage.pairs },
    { label: 'Bandara', value: coverage.airports },
  ]);
  const formatCount = new Intl.NumberFormat('id-ID');
</script>

<header class="map-summary">
  <h1>Peta penerbangan</h1>
  <dl aria-label="Ringkasan peta penerbangan" aria-busy={loading}>
    {#each metrics as metric (metric.label)}
      <div>
        <dt>{metric.label}</dt>
        <dd>
          {loading || unavailable ? '—' : formatCount.format(metric.value)}
        </dd>
      </div>
    {/each}
  </dl>
</header>
