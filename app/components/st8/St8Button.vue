<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Button } from '~/components/ui/button'

// ST8's button. Pages never import ui/button directly. `brand` is the green call-to-action used across the site;
// `outline` is the navy secondary action; `cta` is the 44px section-ending size (the touch minimum).
// The other variants pass through to shadcn-vue's.
const props = withDefaults(defineProps<{
  variant?: 'brand' | 'default' | 'outline' | 'secondary' | 'ghost' | 'link' | 'destructive'
  size?: 'default' | 'xs' | 'sm' | 'lg' | 'cta' | 'icon' | 'icon-sm' | 'icon-lg'
  class?: HTMLAttributes['class']
  as?: string
  asChild?: boolean
}>(), { variant: 'brand', size: 'default', as: 'button' })

const variantClass: Record<string, string> = {
  brand: 'bg-brand text-white hover:bg-brand/85',
  outline: 'border-navy text-navy bg-transparent hover:bg-navy hover:text-white dark:bg-transparent dark:border-navy dark:hover:bg-navy',
}

const sizeClass: Record<string, string> = {
  cta: 'h-11 px-8',
}
</script>

<template>
  <Button
    :variant="props.variant === 'brand' ? 'default' : props.variant"
    :size="props.size === 'cta' ? 'lg' : props.size"
    :as="props.as"
    :as-child="props.asChild"
    :class="cn('uppercase tracking-widest', variantClass[props.variant], sizeClass[props.size], props.class)"
  >
    <slot />
  </Button>
</template>
