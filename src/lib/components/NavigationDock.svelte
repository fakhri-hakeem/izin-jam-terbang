<script lang="ts">
  import {
    ChartColumn,
    Ellipsis,
    MoonStar,
    PlaneTakeoff,
    Sun,
    LayoutList,
    Map,
    Settings,
  } from '@o7/icon/lucide';

  import { mode, setMode } from 'mode-watcher';

  import { page } from '$app/state';
  import {
    canDeduplicateOwnFlights,
    canFillOwnFlightTimes,
    hasClientPermission,
  } from '#lib/authorization/permissions.ts';
  import * as Popover from '#lib/components/ui/popover/index.ts';
  import { openModalsState } from '#lib/state.svelte.ts';
  import { currentPathname } from '#lib/utils/location-path.svelte.ts';

  const pathname = $derived(currentPathname());

  let menuOpen = $state(false);
  const mapActive = $derived(
    pathname === '/' || pathname === '/flights' || pathname === '/statistics',
  );
  const canRead = $derived(
    hasClientPermission(page.data.authorization, 'flight.read.own'),
  );
  const canAdd = $derived(
    hasClientPermission(page.data.authorization, 'flight.create.own'),
  );

  function openSettings() {
    openModalsState.settingsTab = 'general';
    openModalsState.settings = true;
  }

  const otherItems = $derived.by(() => {
    const items = [];
    if (
      canDeduplicateOwnFlights(page.data.authorization) ||
      canFillOwnFlightTimes(page.data.authorization) ||
      hasClientPermission(page.data.authorization, 'tools.sql.execute')
    ) {
      items.push({ label: 'Perkakas', href: '/tools' });
    }
    if (hasClientPermission(page.data.authorization, 'flight.read.own')) {
      items.push({
        label: 'Negara yang dikunjungi',
        href: '/visited-countries',
      });
    }
    return items;
  });
</script>

<header class="workspace-nav">
  <a href="/" class="workspace-brand" aria-label="Beranda IZIN JAM TERBANG">
    <img src="/favicon.svg" alt="" width="36" height="36" />
    <span class="wordmark">IZIN JAM TERBANG</span>
  </a>

  <nav aria-label="Navigasi utama" class="workspace-views">
    <a
      href="/"
      class:current={mapActive}
      aria-current={mapActive ? 'page' : undefined}
      aria-label="Peta penerbangan"
    >
      <Map size={17} /> <span class="view-label">Peta penerbangan</span>
      <span class="view-label-compact" aria-hidden="true">Peta</span>
    </a>
    {#if mapActive && canRead}
      <button
        type="button"
        data-testid="list-flights-button"
        aria-label="Riwayat penerbangan"
        onclick={() => (openModalsState.listFlights = true)}
      >
        <LayoutList size={17} />
        <span class="view-label">Riwayat penerbangan</span>
        <span class="view-label-compact" aria-hidden="true">Riwayat</span>
      </button>
      <button
        type="button"
        data-testid="statistics-button"
        onclick={() => (openModalsState.statistics = true)}
      >
        <ChartColumn size={17} /> <span>Statistik</span>
      </button>
    {/if}
  </nav>

  <div class="workspace-actions">
    {#if otherItems.length > 0}
      <Popover.Root bind:open={menuOpen}>
        <Popover.Trigger
          class="workspace-icon"
          aria-label="Lainnya"
          title="Lainnya"
        >
          <Ellipsis size={19} />
        </Popover.Trigger>
        <Popover.Content align="end" class="w-48 space-y-1 p-1.5">
          {#each otherItems as item (item.href)}
            <a
              href={item.href}
              onclick={() => (menuOpen = false)}
              class="block rounded-md px-3 py-2 text-sm hover:bg-muted focus-visible:bg-muted"
            >
              {item.label}
            </a>
          {/each}
        </Popover.Content>
      </Popover.Root>
    {/if}
    <button
      type="button"
      class="workspace-icon"
      aria-label={mode.current === 'dark'
        ? 'Gunakan mode terang'
        : 'Gunakan mode gelap'}
      title={mode.current === 'dark'
        ? 'Gunakan mode terang'
        : 'Gunakan mode gelap'}
      onclick={() => setMode(mode.current === 'dark' ? 'light' : 'dark')}
    >
      {#if mode.current === 'dark'}<Sun size={18} />{:else}<MoonStar
          size={18}
        />{/if}
    </button>
    {#if !page.data.demo?.readOnly}
      <button
        type="button"
        id="settings-button"
        class="workspace-icon"
        aria-label="Pengaturan"
        title="Pengaturan"
        onclick={openSettings}
      >
        <Settings size={18} />
      </button>
    {/if}
    {#if canAdd}
      <button
        type="button"
        class="workspace-add"
        data-testid="add-flight-button"
        aria-label="Tambah penerbangan"
        title="Tambah penerbangan"
        onclick={() => (openModalsState.addFlight = true)}
      >
        <PlaneTakeoff size={18} /> <span>Tambah penerbangan</span>
      </button>
    {/if}
  </div>
</header>
