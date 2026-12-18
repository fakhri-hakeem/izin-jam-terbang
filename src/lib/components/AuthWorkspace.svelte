<script lang="ts">
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();
</script>

<div class="auth-workspace">
  <aside class="auth-identity">
    <div class="workspace-brand">
      <img src="/favicon.svg" width="44" height="44" alt="" />
      <span>IZIN JAM TERBANG</span>
    </div>
    <div class="auth-message">
      <strong>Setiap penerbangan punya cerita.</strong>
      <p>WebGIS dan Analisis Penerbangan</p>
    </div>
  </aside>
  <section class="auth-content">
    <div class="auth-form">
      {@render children()}
      <p class="auth-credit">
        KIVD B · Universitas Indonesia<br />Kustomisasi dan deployment oleh
        Fakhri Hakeem.
      </p>
    </div>
  </section>
</div>
