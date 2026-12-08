<template>
  <view class="app-search">
    <view class="app-search__box">
      <AppIcon name="search" :size="32" color="#999999" class="app-search__icon" />
      <input
        class="app-search__input"
        type="text"
        :value="modelValue"
        :placeholder="placeholder"
        placeholder-class="app-search__placeholder"
        confirm-type="search"
        @input="onInput"
        @confirm="$emit('search', modelValue)"
      />
      <view v-if="clearable && modelValue" class="app-search__clear" @tap="onClear">
        <AppIcon name="close" :size="26" color="#999999" />
      </view>
    </view>
    <view v-if="$slots.right || rightText" class="app-search__right">
      <slot name="right">
        <text class="app-search__right-text">{{ rightText }}</text>
      </slot>
    </view>
  </view>
</template>

<script setup>
import AppIcon from './AppIcon.vue'

defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: '请输入关键词搜索' },
  rightText: { type: String, default: '' },
  clearable: { type: Boolean, default: true }
})

const emit = defineEmits(['update:modelValue', 'search', 'clear'])

function onInput(e) {
  emit('update:modelValue', e.detail.value)
}

function onClear() {
  emit('update:modelValue', '')
  emit('clear')
}
</script>

<style lang="scss" scoped>
.app-search {
  display: flex;
  align-items: center;
  gap: 16rpx;
  width: 100%;

  &__box {
    flex: 1;
    min-width: 0;
    height: 72rpx;
    background-color: #F5F7FA;
    border: 1rpx solid #E5E6EB;
    border-radius: 12rpx;
    padding: 0 20rpx;
    display: flex;
    align-items: center;
    gap: 12rpx;
  }

  &__icon {
    flex-shrink: 0;
  }

  &__input {
    flex: 1;
    min-width: 0;
    font-size: 26rpx;
    color: #1A1A1A;
    height: 100%;
  }

  &__placeholder {
    color: #999999;
    font-size: 26rpx;
  }

  &__clear {
    width: 44rpx;
    height: 44rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  &__right {
    flex-shrink: 0;
  }

  &__right-text {
    font-size: 24rpx;
    color: #666666;
    white-space: nowrap;
  }
}
</style>
