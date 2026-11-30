<script setup lang="ts">
// The page's route name is a class on the container (`index`, `economic-development-programs`, …): the Sass keys page
// treatments off it. It replaces the Vuex store's `page`, set by the old `pages` middleware.
const route = useRoute()
const page = computed(() => String(route.name ?? ''))

const menuOpen = ref(false)
</script>

<template>
  <div class="container" :class="page">
    <LayoutPageHeader :class="{ home: page === 'index' }" />
    <div id="page-container" class="page-container">
      <slot />
      <LayoutPageFooter />
    </div>

    <LayoutMobileNav v-model:open="menuOpen" />
    <!-- Under 1024px: the floating toolbar (Home, News, Initiatives, Search, Menu). -->
    <LayoutMobileToolbar v-model:menu-open="menuOpen" />
    <LayoutResourceRequestDialog />
    <LayoutSearchDialog />
  </div>
</template>

