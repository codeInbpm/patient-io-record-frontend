<template>
  <view
    class="app-tag"
    :class="[
      `app-tag--${type}`,
      `app-tag--${variant}`,
      `app-tag--${size}`,
      { 'app-tag--round': round }
    ]"
  >
    <view v-if="dot" class="app-tag__dot"></view>
    <text class="app-tag__text"><slot /></text>
  </view>
</template>

<script setup>
defineProps({
  type: { type: String, default: 'primary' }, // primary | success | warning | danger | neutral
  variant: { type: String, default: 'light' }, // light | solid | outline
  size: { type: String, default: 'md' }, // sm | md
  round: { type: Boolean, default: false },
  dot: { type: Boolean, default: false }
})
</script>

<style lang="scss" scoped>
.app-tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  border-radius: 8rpx;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;

  &--sm {
    padding: 4rpx 12rpx;
    font-size: 22rpx;
  }

  &--md {
    padding: 6rpx 16rpx;
    font-size: 24rpx;
  }

  &--round {
    border-radius: 999rpx;
  }

  &__dot {
    width: 10rpx;
    height: 10rpx;
    border-radius: 50%;
    background-color: currentColor;
  }

  &--primary.app-tag--light { background-color: #E8F0FE; color: #2B6DE5; }
  &--primary.app-tag--solid { background-color: #2B6DE5; color: #FFFFFF; }
  &--primary.app-tag--outline { background-color: #FFFFFF; color: #2B6DE5; border: 1rpx solid #2B6DE5; }

  &--success.app-tag--light { background-color: #E7F8EE; color: #07C160; }
  &--success.app-tag--solid { background-color: #07C160; color: #FFFFFF; }

  &--warning.app-tag--light { background-color: #FFF7E6; color: #D48806; }
  &--warning.app-tag--solid { background-color: #FAAD14; color: #FFFFFF; }

  &--danger.app-tag--light { background-color: #FFECEC; color: #FA5151; }
  &--danger.app-tag--solid { background-color: #FA5151; color: #FFFFFF; }

  &--neutral.app-tag--light { background-color: #F5F7FA; color: #666666; }
  &--neutral.app-tag--outline { background-color: #FFFFFF; color: #666666; border: 1rpx solid #E5E6EB; }
}
</style>
