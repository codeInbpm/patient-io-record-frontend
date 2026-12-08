<template>
  <view v-if="visible" class="app-sheet-mask" @tap="onCancel" @touchmove.stop.prevent>
    <view class="app-sheet" @tap.stop>
      <view v-if="title || subtitle" class="app-sheet__header">
        <text v-if="title" class="app-sheet__title">{{ title }}</text>
        <text v-if="subtitle" class="app-sheet__sub">{{ subtitle }}</text>
      </view>

      <view class="app-sheet__list">
        <view
          v-for="(item, idx) in actions"
          :key="idx"
          class="app-sheet__item"
          :class="{
            'app-sheet__item--danger': item.type === 'danger',
            'app-sheet__item--primary': item.type === 'primary'
          }"
          @tap="onSelect(item, idx)"
        >
          <AppIcon
            v-if="item.icon"
            :name="item.icon"
            :size="36"
            class="app-sheet__item-icon"
          />
          <view class="app-sheet__item-body">
            <text class="app-sheet__item-text">{{ item.text }}</text>
            <text v-if="item.subtext" class="app-sheet__item-sub">{{ item.subtext }}</text>
          </view>
        </view>
      </view>

      <view class="app-sheet__gap"></view>
      <view class="app-sheet__cancel" @tap="onCancel">
        <text class="app-sheet__cancel-text">{{ cancelText }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import AppIcon from './AppIcon.vue'

defineProps({
  visible: { type: Boolean, default: false },
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  actions: { type: Array, default: () => [] },
  cancelText: { type: String, default: '取消' }
})

const emit = defineEmits(['update:visible', 'select', 'cancel'])

function onSelect(item, index) {
  emit('select', { item, index })
  emit('update:visible', false)
}

function onCancel() {
  emit('cancel')
  emit('update:visible', false)
}
</script>

<style lang="scss" scoped>
.app-sheet-mask {
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.45);
  z-index: 1200;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.app-sheet {
  background-color: #FFFFFF;
  border-top-left-radius: 20rpx;
  border-top-right-radius: 20rpx;
  overflow: hidden;
  padding-bottom: env(safe-area-inset-bottom);

  &__header {
    padding: 24rpx 32rpx 20rpx;
    border-bottom: 1rpx solid #EBEDF0;
    text-align: center;
  }

  &__title {
    display: block;
    font-size: 28rpx;
    font-weight: 600;
    color: #1A1A1A;
  }

  &__sub {
    display: block;
    margin-top: 6rpx;
    font-size: 24rpx;
    color: #999999;
  }

  &__list {
    padding: 0 24rpx;
  }

  &__item {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14rpx;
    min-height: 100rpx;
    padding: 16rpx 12rpx;
    border-bottom: 1rpx solid #EBEDF0;
    color: #1A1A1A;

    &:last-child {
      border-bottom: none;
    }

    &:active {
      background-color: #F5F7FA;
    }

    &--primary {
      color: #2B6DE5;
    }

    &--danger {
      color: #FA5151;
    }
  }

  &__item-body {
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  &__item-text {
    font-size: 30rpx;
    font-weight: 500;
  }

  &__item-sub {
    font-size: 22rpx;
    color: #999999;
    margin-top: 4rpx;
  }

  &__gap {
    height: 16rpx;
    background-color: #F5F7FA;
  }

  &__cancel {
    height: 104rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: #FFFFFF;

    &:active {
      background-color: #F5F7FA;
    }
  }

  &__cancel-text {
    font-size: 30rpx;
    font-weight: 500;
    color: #666666;
  }
}
</style>
