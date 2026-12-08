<template>
  <view class="state-view">
    <!-- 加载：骨架屏，避免白屏闪烁 -->
    <view v-if="state === 'loading'" class="skeleton-wrap">
      <view class="skeleton-card" v-for="i in skeletonRows" :key="i">
        <view class="sk-line sk-line-lg"></view>
        <view class="sk-line sk-line-md"></view>
        <view class="sk-line sk-line-sm"></view>
      </view>
      <text class="state-tip">正在加载…</text>
    </view>

    <!-- 失败：明确告知是网络问题，并给出重试 -->
    <view v-else-if="state === 'error'" class="state-box">
      <view class="state-icon-wrap state-icon-wrap--danger">
        <AppIcon name="alert-triangle" :size="52" color="#FA5151" />
      </view>
      <text class="state-title">{{ title || '加载失败' }}</text>
      <text class="state-desc">{{ desc || '网络不稳定，请检查后重试' }}</text>
      <button class="state-btn" @tap="$emit('retry')">重新加载</button>
    </view>

    <!-- 空：区分「真的没有数据」和「筛选后没有」 -->
    <view v-else class="state-box">
      <view class="state-icon-wrap">
        <AppIcon :name="resolvedIcon" :size="52" color="#2B6DE5" />
      </view>
      <text class="state-title">{{ title || '暂无数据' }}</text>
      <text class="state-desc" v-if="desc">{{ desc }}</text>
      <slot></slot>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import AppIcon from './common/AppIcon.vue'

const props = defineProps({
  state: { type: String, default: 'empty' }, // loading | error | empty
  title: { type: String, default: '' },
  desc: { type: String, default: '' },
  icon: { type: String, default: 'clipboard' },
  skeletonRows: { type: Number, default: 3 }
})

defineEmits(['retry'])

const resolvedIcon = computed(() => {
  if (!props.icon || /[^\x00-\x7F]/.test(props.icon)) {
    return 'clipboard'
  }
  return props.icon
})
</script>

<style scoped>
.state-view {
  padding: 60rpx 24rpx;
}

.skeleton-wrap {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.skeleton-card {
  background: #FFFFFF;
  border-radius: 16rpx;
  padding: 28rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.sk-line {
  height: 24rpx;
  border-radius: 12rpx;
  background: linear-gradient(90deg, #F0F2F5 25%, #E6E9EF 37%, #F0F2F5 63%);
  background-size: 400% 100%;
  animation: sk-shimmer 1.4s ease infinite;
  margin-bottom: 16rpx;
}

.sk-line:last-child {
  margin-bottom: 0;
}

.sk-line-lg { width: 55%; height: 32rpx; }
.sk-line-md { width: 85%; }
.sk-line-sm { width: 40%; }

@keyframes sk-shimmer {
  0% { background-position: 100% 50%; }
  100% { background-position: 0 50%; }
}

.state-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40rpx 24rpx;
}

.state-icon-wrap {
  width: 112rpx;
  height: 112rpx;
  border-radius: 50%;
  background: #E8F0FE;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 24rpx;
}

.state-icon-wrap--danger {
  background: #FFECEC;
}

.state-title {
  font-size: 32rpx;
  font-weight: 600;
  color: #1A1A1A;
  margin-bottom: 12rpx;
  text-align: center;
}

.state-desc {
  font-size: 26rpx;
  color: #666666;
  line-height: 1.5;
  text-align: center;
  margin-bottom: 28rpx;
  max-width: 520rpx;
}

.state-btn {
  background: #2B6DE5;
  color: #FFFFFF;
  font-size: 28rpx;
  font-weight: 500;
  border-radius: 999rpx;
  padding: 0 56rpx;
  height: 76rpx;
  line-height: 76rpx;
  margin: 0;
}

.state-tip {
  text-align: center;
  font-size: 24rpx;
  color: #999999;
}
</style>
