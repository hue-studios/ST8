<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
</script>

<template>
  <div id="error" class="container flex h-screen justify-center items-center">
    <div class="flex flex-col justify-center items-center mb-20">
      <h1 v-if="props.error.statusCode === 404">Uh oh...page not found.</h1>
      <h1 v-else>Uh oh...an error occurred.</h1>
      <St8LinkArrow to="/" class="uppercase mt-8 text-center tracking-widest bold" @click="clearError()">
        Home page</St8LinkArrow>
    </div>
  </div>
</template>

<style>
@import '~/assets/css/layout/mobileNav.css' layer(legacy);

@layer legacy {
  #error {
    .link-icon {
      transform: scale(0.8);
    }
  }
}
</style>
