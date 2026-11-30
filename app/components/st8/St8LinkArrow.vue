<script setup lang="ts">
import { computed, resolveComponent, useAttrs } from 'vue'

// ST8's link with the green circle arrow. With `to` it is a NuxtLink, with `href` a plain link, and the whole thing is
// the hit area. With neither it renders only the arrow, as decoration inside a link or card that is already clickable.
defineOptions({ inheritAttrs: false })
const props = defineProps<{ to?: string, href?: string }>()
const attrs = useAttrs()

const tag = computed(() => (props.to ? resolveComponent('NuxtLink') : props.href ? 'a' : 'span'))
const target = computed(() => (props.to ? { to: props.to } : props.href ? { href: props.href } : {}))
const isLink = computed(() => Boolean(props.to || props.href))
</script>

<template>
  <component :is="tag" v-bind="{ ...target, ...attrs }" class="group" :aria-hidden="isLink ? undefined : 'true'">
    <slot />
    <span
      aria-hidden="true"
      class="inline-flex size-[30px] items-center justify-center rounded-full bg-brand text-white align-middle -mt-[3px] transition-transform group-hover:translate-x-0.5"
      :class="[$slots.default ? 'ml-2' : '', isLink ? '' : 'inline-flex']"
    >
      <Icon name="lucide:arrow-right" size="20" />
    </span>
  </component>
</template>
