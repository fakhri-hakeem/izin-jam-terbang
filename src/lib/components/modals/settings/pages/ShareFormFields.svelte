<script lang="ts">
  import type { Infer, SuperForm } from 'sveltekit-superforms';

  import DateField from '#lib/components/form-fields/DateField.svelte';
  import DateRangeField from '#lib/components/form-fields/DateRangeField.svelte';
  import { Button } from '#lib/components/ui/button/index.ts';
  import { Checkbox } from '#lib/components/ui/checkbox/index.ts';
  import * as Form from '#lib/components/ui/form/index.ts';
  import { Input } from '#lib/components/ui/input/index.ts';
  import { Label } from '#lib/components/ui/label/index.ts';
  import * as Select from '#lib/components/ui/select/index.ts';
  import { HelpTooltip } from '#lib/components/ui/tooltip/index.ts';
  import { generateRandomString } from '#lib/utils/string.ts';
  import type { shareSchema } from '#lib/zod/share.ts';

  const { form }: { form: SuperForm<Infer<typeof shareSchema>> } = $props();

  const { form: formData } = form;

  const durationOptions = [
    { value: 'never', label: 'Never expires' },
    { value: '1day', label: '1 day' },
    { value: '1week', label: '1 week' },
    { value: '1month', label: '1 month' },
    { value: '3months', label: '3 months' },
    { value: 'custom', label: 'Custom date' },
  ];

  const getCurrentDurationLabel = (value: string) => {
    const option = durationOptions.find((opt) => opt.value === value);
    return option?.label || 'Select duration';
  };

  const flightSelectionOptions = [
    { value: 'all', label: 'Semua penerbangan' },
    { value: 'past', label: 'Penerbangan lampau' },
    { value: 'upcoming', label: 'Penerbangan mendatang' },
    { value: 'custom', label: 'Rentang tanggal khusus' },
  ];

  function generateNewSlug() {
    $formData.slug = generateRandomString(12);
  }

  $effect(() => {
    if (!$formData.showMap) {
      $formData.showTracks = false;
    }
  });

  $effect(() => {
    if (!$formData.showDates) {
      $formData.showTimes = false;
    }
  });
</script>

<!-- URL berbagi -->
<Form.Field {form} name="slug" class="flex flex-col">
  <Form.Control>
    {#snippet children({ props })}
      <Form.Label>URL berbagi *</Form.Label>
      <div class="flex gap-2">
        <div class="flex-1 flex min-w-0">
          <span
            class="inline-flex items-center px-3 text-sm bg-muted border border-r-0 rounded-l-md whitespace-nowrap"
          >
            /share/
          </span>
          <Input
            bind:value={$formData.slug}
            {...props}
            placeholder="custom-url-slug"
            class="rounded-l-none min-w-0 flex-1"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          onclick={generateNewSlug}
          class="shrink-0"
        >
          Buat otomatis
        </Button>
      </div>
    {/snippet}
  </Form.Control>
  <Form.FieldErrors />
</Form.Field>

<!-- Expiry -->
<Form.Field {form} name="expiryOption" class="flex flex-col">
  <Form.Control>
    {#snippet children({ props })}
      <Form.Label>Masa berlaku tautan</Form.Label>
      <Select.Root type="single" bind:value={$formData.expiryOption}>
        <Select.Trigger {...props}>
          {getCurrentDurationLabel($formData.expiryOption)}
        </Select.Trigger>
        <Select.Content>
          {#each durationOptions as option (option.value)}
            <Select.Item value={option.value} label={option.label} />
          {/each}
        </Select.Content>
      </Select.Root>
      <input name={props.name} type="hidden" value={$formData.expiryOption} />
    {/snippet}
  </Form.Control>
  <Form.FieldErrors />
</Form.Field>

{#if $formData.expiryOption === 'custom'}
  <DateField {form} name="expiresAt" label="Kedaluwarsa" />
{/if}

<!-- Content Visibility -->
<div class="flex flex-col gap-2">
  <Label class="text-sm font-medium">Konten yang ditampilkan</Label>
  <div class="flex flex-col gap-2">
    <Form.Field {form} name="showMap" class="flex flex-row items-center">
      <Form.Control>
        {#snippet children({ props })}
          <Checkbox bind:checked={$formData.showMap} {...props} />
          <Form.Label class="text-sm font-normal">Tampilkan peta</Form.Label>
        {/snippet}
      </Form.Control>
    </Form.Field>

    <Form.Field {form} name="showTracks" class="flex flex-row items-center">
      <Form.Control>
        {#snippet children({ props })}
          <Checkbox
            bind:checked={$formData.showTracks}
            {...props}
            disabled={!$formData.showMap}
          />
          <Form.Label class="flex items-center gap-1.5 text-sm font-normal">
            Tampilkan track GPS
            <HelpTooltip
              text="Tampilkan jejak penerbangan dari berkas GPX, KML, atau CSV pada peta berbagi. Jika nonaktif, peta tetap menampilkan garis rute antarbandara."
            />
          </Form.Label>
        {/snippet}
      </Form.Control>
    </Form.Field>

    <Form.Field {form} name="showStats" class="flex flex-row items-center">
      <Form.Control>
        {#snippet children({ props })}
          <Checkbox bind:checked={$formData.showStats} {...props} />
          <Form.Label class="text-sm font-normal">
            Tampilkan statistik
          </Form.Label>
        {/snippet}
      </Form.Control>
    </Form.Field>

    <Form.Field {form} name="showFlightList" class="flex flex-row items-center">
      <Form.Control>
        {#snippet children({ props })}
          <Checkbox bind:checked={$formData.showFlightList} {...props} />
          <Form.Label class="text-sm font-normal">
            Tampilkan daftar penerbangan
          </Form.Label>
        {/snippet}
      </Form.Control>
    </Form.Field>
  </div>
</div>

<!-- Flights Included -->
<Form.Field {form} name="flightSelection" class="flex flex-col">
  <Form.Control>
    {#snippet children({ props })}
      <Form.Label class="flex items-center gap-1.5">
        Penerbangan yang disertakan
        <HelpTooltip
          text="Status lampau atau mendatang ditentukan saat tautan dibuka. Penerbangan menjadi lampau setelah mendarat."
        />
      </Form.Label>
      <Select.Root type="single" bind:value={$formData.flightSelection}>
        <Select.Trigger {...props}>
          {flightSelectionOptions.find(
            (option) => option.value === $formData.flightSelection,
          )?.label}
        </Select.Trigger>
        <Select.Content>
          {#each flightSelectionOptions as option (option.value)}
            <Select.Item value={option.value} label={option.label} />
          {/each}
        </Select.Content>
      </Select.Root>
      <input
        name={props.name}
        type="hidden"
        value={$formData.flightSelection}
      />
    {/snippet}
  </Form.Control>
  <Form.FieldErrors />
</Form.Field>

{#if $formData.flightSelection === 'custom'}
  <DateRangeField
    {form}
    startName="dateFrom"
    endName="dateTo"
    label="Rentang tanggal"
  />
{/if}

<!-- Data Privacy -->
<div class="flex flex-col gap-2">
  <Label class="text-sm font-medium">Privasi data</Label>
  <div class="flex flex-col gap-2">
    <Form.Field
      {form}
      name="showFlightNumbers"
      class="flex flex-row items-center"
    >
      <Form.Control>
        {#snippet children({ props })}
          <Checkbox bind:checked={$formData.showFlightNumbers} {...props} />
          <Form.Label class="text-sm font-normal">
            Tampilkan nomor penerbangan
          </Form.Label>
        {/snippet}
      </Form.Control>
    </Form.Field>

    <Form.Field {form} name="showAirlines" class="flex flex-row items-center">
      <Form.Control>
        {#snippet children({ props })}
          <Checkbox bind:checked={$formData.showAirlines} {...props} />
          <Form.Label class="text-sm font-normal">
            Tampilkan maskapai
          </Form.Label>
        {/snippet}
      </Form.Control>
    </Form.Field>

    <Form.Field {form} name="showAircraft" class="flex flex-row items-center">
      <Form.Control>
        {#snippet children({ props })}
          <Checkbox bind:checked={$formData.showAircraft} {...props} />
          <Form.Label class="text-sm font-normal">
            Tampilkan tipe pesawat dan nomor registrasi
          </Form.Label>
        {/snippet}
      </Form.Control>
    </Form.Field>

    <Form.Field {form} name="showTimes" class="flex flex-row items-center">
      <Form.Control>
        {#snippet children({ props })}
          <Checkbox
            bind:checked={$formData.showTimes}
            {...props}
            disabled={!$formData.showDates}
          />
          <Form.Label class="flex items-center gap-1.5 text-sm font-normal">
            Tampilkan waktu penerbangan
            <HelpTooltip
              text="Waktu mencakup tanggal, jadi hanya ditampilkan jika tanggal penerbangan juga ditampilkan."
            />
          </Form.Label>
        {/snippet}
      </Form.Control>
    </Form.Field>

    <Form.Field {form} name="showDates" class="flex flex-row items-center">
      <Form.Control>
        {#snippet children({ props })}
          <Checkbox bind:checked={$formData.showDates} {...props} />
          <Form.Label class="text-sm font-normal">
            Tampilkan tanggal penerbangan
          </Form.Label>
        {/snippet}
      </Form.Control>
    </Form.Field>

    <Form.Field {form} name="showSeat" class="flex flex-row items-center">
      <Form.Control>
        {#snippet children({ props })}
          <Checkbox bind:checked={$formData.showSeat} {...props} />
          <Form.Label class="text-sm font-normal">
            Tampilkan nomor kursi
          </Form.Label>
        {/snippet}
      </Form.Control>
    </Form.Field>
  </div>
</div>
