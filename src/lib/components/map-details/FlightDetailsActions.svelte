<script lang="ts">
  import { Locate, X } from '@o7/icon/lucide';

  import { closeMapDetails, focusMapDetails } from '#lib/state.svelte.ts';

  import DetailsActionButton from './DetailsActionButton.svelte';
  import RouteDisplayToggle from './RouteDisplayToggle.svelte';

  let { hasTrack }: { hasTrack: boolean } = $props();
</script>

<DetailsActionButton
  label="Tampilkan penerbangan di peta"
  shortLabel="Tampilkan di peta"
  icon={Locate}
  onclick={focusMapDetails}
/>
<RouteDisplayToggle {hasTrack} />
<DetailsActionButton
  label="Tutup detail"
  shortLabel="Tutup"
  icon={X}
  onclick={closeMapDetails}
/>
