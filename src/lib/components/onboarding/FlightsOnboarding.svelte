<script lang="ts">
  import { PlaneTakeoff, Upload } from '@o7/icon/lucide';
  import { onMount } from 'svelte';

  import { page } from '$app/state';
  import { Button } from '#lib/components/ui/button/index.ts';
  import { Card } from '#lib/components/ui/card/index.ts';
  import { Modal } from '#lib/components/ui/modal/index.ts';
  import { platforms } from '#lib/import/platforms.ts';
  import { openModalsState } from '#lib/state.svelte.ts';

  let { flightsCount = 0 }: { flightsCount?: number } = $props();

  const isAutomation = navigator.webdriver;

  const importSources = $derived(
    platforms
      .map((platform) => platform.name)
      .filter((name) => !name.startsWith('AirTrail'))
      .map((name) => name.replace(' (ICS)', ''))
      .join(', '),
  );

  let open = $state(false);

  onMount(() => {
    // By default, onboarding is disabled when E2E tests are running as to not disturb unrelated tests.
    // Tests can explicitly enable it by adding ?onboarding to the URL.
    const allowAutomation = page.url.searchParams.has('onboarding');
    open = flightsCount === 0 && (!isAutomation || allowAutomation);
  });

  const startImport = () => {
    open = false;
    openModalsState.settingsTab = 'import';
    openModalsState.settings = true;
  };

  const addFirstFlight = () => {
    open = false;
    openModalsState.addFlight = true;
  };

  const skip = () => {
    open = false;
  };
</script>

<Modal
  label="Mulai jurnal penerbangan Anda"
  bind:open
  dismissal="dialog"
  class="max-w-2xl"
  closeButton={false}
  closeOnOutsideClick={false}
  handleBackButton={false}
  dialogNoPadding
>
  <div class="p-6 md:p-8 space-y-6">
    <div class="space-y-2">
      <p
        class="text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase"
      >
        Penerbangan pertama
      </p>
      <h2 class="text-2xl font-bold tracking-tight">
        Mulai jurnal penerbangan Anda
      </h2>
      <p class="text-muted-foreground text-sm">
        Impor riwayat atau tambahkan satu penerbangan untuk mulai mengisi peta
        Anda.
      </p>
    </div>
    <div class="grid gap-4 md:grid-cols-2">
      <Card class="p-4 flex flex-col gap-4">
        <div class="flex items-start gap-3">
          <div
            class="size-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0"
          >
            <Upload size={18} />
          </div>
          <div>
            <p class="font-semibold">Impor penerbangan</p>
            <p class="text-xs text-muted-foreground">
              {importSources}.
            </p>
          </div>
        </div>
        <Button onclick={startImport} class="w-full mt-auto">
          Mulai impor
        </Button>
      </Card>
      <Card class="p-4 flex flex-col gap-4">
        <div class="flex items-start gap-3">
          <div
            class="size-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0"
          >
            <PlaneTakeoff size={18} />
          </div>
          <div>
            <p class="font-semibold">Tambahkan penerbangan pertama</p>
            <p class="text-xs text-muted-foreground">
              Tambahkan satu penerbangan secara manual.
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          onclick={addFirstFlight}
          class="w-full mt-auto"
        >
          Tambah penerbangan
        </Button>
      </Card>
    </div>
    <div
      class="flex items-center justify-between text-xs text-muted-foreground"
    >
      <span>
        Anda dapat mengimpor riwayat nanti melalui Pengaturan > Impor.
      </span>
      <Button variant="ghost" size="sm" onclick={skip}>Nanti saja</Button>
    </div>
  </div>
</Modal>
