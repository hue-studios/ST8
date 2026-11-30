<script setup lang="ts">
// The static dot that marks the start and end of a page's story timeline. It replaces the pulsing marker: nothing on
// the site should look live when it isn't. Position comes from the page's own styles through the id and class passed in.
</script>

<template>
  <span class="inline-flex size-[41px] items-center justify-center" aria-hidden="true">
    <span class="size-[14px] rounded-full border-2 border-brand bg-brand" />
  </span>
</template>
