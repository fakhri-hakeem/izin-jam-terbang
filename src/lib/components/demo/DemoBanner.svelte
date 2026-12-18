<script lang="ts">
  import { Check, ChevronDown } from '@o7/icon/lucide';
  import { onMount } from 'svelte';

  import { page } from '$app/state';
  import * as Popover from '#lib/components/ui/popover/index.ts';
  import { cn } from '#lib/utils/index.ts';

  const PROJECT_URL = 'https://github.com/fakhri-hakeem/izin-jam-terbang';

  let {
    demo,
  }: {
    demo: {
      endsAt: string | null;
      accounts: {
        key: string;
        username: string;
        displayName: string;
        description: string;
      }[];
    };
  } = $props();

  const current = $derived(
    demo.accounts.find(({ username }) => username === page.data.user?.username),
  );

  let now = $state(Date.now());
  onMount(() => {
    if (!demo.endsAt) return;
    const timer = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(timer);
  });

  const timeLeft = $derived.by(() => {
    if (!demo.endsAt) return null;
    const seconds = Math.max(
      0,
      Math.floor((Date.parse(demo.endsAt) - now) / 1000),
    );
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
  });

  let open = $state(false);
</script>

<div
  class="flex min-h-9 shrink-0 flex-wrap items-center justify-center gap-x-2 border-b bg-muted px-3 text-xs"
>
  <span class="text-muted-foreground">Demonstrasi · hanya baca</span>
  {#if timeLeft}
    <span
      class="text-muted-foreground tabular-nums"
      title="Waktu tersisa sebelum demonstrasi diatur ulang"
    >
      · {timeLeft}
    </span>
  {/if}

  {#if !page.data.demo?.readOnly}
    <Popover.Root bind:open>
      <Popover.Trigger
        class="flex min-h-8 items-center gap-1 rounded-md px-2 font-medium hover:bg-accent"
      >
        {current?.displayName ?? page.data.user?.displayName}
        <ChevronDown size={14} class="text-muted-foreground" />
      </Popover.Trigger>
      <Popover.Content class="w-72 p-1" align="center">
        <p class="px-2 pt-1.5 pb-1 text-xs text-muted-foreground">
          Jelajahi sebagai
        </p>
        {#each demo.accounts as account (account.key)}
          <a
            href="/demo?as={account.key}"
            data-sveltekit-reload
            class={cn(
              'flex items-start gap-2 rounded-md px-2 py-1.5 hover:bg-accent',
              { 'pointer-events-none': account.key === current?.key },
            )}
          >
            <div class="flex-1">
              <div class="font-medium">{account.displayName}</div>
              <div class="text-xs text-muted-foreground">
                {account.description}
              </div>
            </div>
            {#if account.key === current?.key}
              <Check size={16} class="mt-0.5 text-muted-foreground" />
            {/if}
          </a>
        {/each}
      </Popover.Content>
    </Popover.Root>
  {/if}

  <a
    href={PROJECT_URL}
    target="_blank"
    rel="noreferrer"
    class="inline-flex min-h-8 items-center px-2 text-muted-foreground underline underline-offset-4 hover:text-foreground"
  >
    Dokumentasi proyek
  </a>
</div>
