<template>
  <view
    class="app-btn"
    :class="[
      `app-btn--${type}`,
      `app-btn--${size}`,
      {
        'app-btn--block': block,
        'app-btn--round': round,
        'app-btn--disabled': disabled || loading
      }
    ]"
    @tap="handleTap"
  >
    <AppIcon
      v-if="icon && !loading"
      :name="icon"
      :size="iconSize"
      class="app-btn__icon"
    />
    <text class="app-btn__text">
      <slot />
    </text>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'

const props = defineProps({
  type: { type: String, default: 'primary' }, // primary | secondary | outline | text | danger
  size: { type: String, default: 'md' }, // sm | md | lg
  block: { type: Boolean, default: false },
  round: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  icon: { type: String, default: '' }
})

const emit = defineEmits(['tap'])

const iconSize = computed(() => {
  if (props.size === 'sm') return 28
  if (props.size === 'lg') return 36
  return 32
})

function handleTap(e) {
  if (props.disabled || props.loading) return
  emit('tap', e)
}
</script>

<style lang="scss" scoped>
.app-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  font-weight: 500;
  border-radius: 12rpx;
  box-sizing: border-box;
  transition: opacity 0.15s ease;

  &:active {
    opacity: 0.82;
  }

  &--block {
    display: flex;
    width: 100%;
  }

  &--round {
    border-radius: 999rpx;
  }

  &--sm {
    height: 60rpx;
    padding: 0 22rpx;
    font-size: 24rpx;
  }

  &--md {
    height: 76rpx;
    padding: 0 32rpx;
    font-size: 28rpx;
  }

  &--lg {
    height: 88rpx;
    padding: 0 40rpx;
    font-size: 30rpx;
  }

  &--primary {
    background-color: #2B6DE5;
    color: #FFFFFF;
  }

  &--secondary {
    background-color: #F5F7FA;
    color: #1A1A1A;
    border: 1rpx solid #E5E6EB;
  }

  &--outline {
    background-color: #FFFFFF;
    color: #2B6DE5;
    border: 1rpx solid #2B6DE5;
  }

  &--text {
    background-color: transparent;
    color: #2B6DE5;
    padding: 0 12rpx;
  }

  &--danger {
    background-color: #FFFFFF;
    color: #FA5151;
    border: 1rpx solid #FFCCC7;
  }

  &--disabled {
    opacity: 0.45;
    pointer-events: none;
  }

  &__text {
    line-height: 1.2;
  }
}
</style>
