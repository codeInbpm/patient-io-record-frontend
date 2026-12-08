<template>
  <view
    class="app-card"
    :class="[
      `app-card--shadow-${shadow}`,
      `app-card--radius-${radius}`,
      { 'app-card--bordered': bordered }
    ]"
    :style="cardStyle"
    @tap="$emit('tap', $event)"
  >
    <slot />
  </view>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  padding: { type: String, default: '24rpx' },
  radius: { type: String, default: 'lg' }, // md | lg | xl
  shadow: { type: String, default: 'sm' }, // none | sm | md
  bordered: { type: Boolean, default: false },
  bg: { type: String, default: '#FFFFFF' }
})

defineEmits(['tap'])

const cardStyle = computed(() => ({
  padding: props.padding,
  backgroundColor: props.bg
}))
</script>

<style lang="scss" scoped>
.app-card {
  box-sizing: border-box;
  overflow: hidden;

  &--radius-md { border-radius: 12rpx; }
  &--radius-lg { border-radius: 16rpx; }
  &--radius-xl { border-radius: 20rpx; }

  &--shadow-none { box-shadow: none; }
  &--shadow-sm { box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04); }
  &--shadow-md { box-shadow: 0 8rpx 24rpx rgba(43, 109, 229, 0.08); }

  &--bordered { border: 1rpx solid #E5E6EB; }
}
</style>
