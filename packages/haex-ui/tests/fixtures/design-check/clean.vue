<script setup lang="ts">
// Mentions of pull requests (#1214) and private fields (this.#add) are not colours.
const id = 'clip'
</script>
<template>
  <div class="bg-black/50 bg-primary text-muted-foreground hover:bg-hover text-[14px] bg-[color:var(--primary)]">
    <svg><clipPath :id="id" /><rect clip-path="url(#clip)" fill="hsl(var(--primary))" /></svg>
    <a href="#top" class="bg-secondary">top</a>
  </div>
</template>
<style>
.a { background: color-mix(in oklab, var(--primary) 40%, transparent); }
</style>
