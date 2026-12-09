<template>
  <view class="sub-banner" v-if="visible" @tap="onEnable">
    <view class="sub-left">
      <text class="sub-icon">🔔</text>
      <view class="sub-text-box">
        <text class="sub-title">开启拔针 / 上班 / 出入量提醒</text>
        <text class="sub-desc">点此允许并勾选「总是保持」，后续操作自动续期不弹窗</text>
      </view>
    </view>
    <view class="sub-right">
      <text class="sub-btn">去开启</text>
      <text class="sub-close" @tap.stop="onDismiss">✕</text>
    </view>
  </view>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getWxSubscriptionSetting, requestManualSubscribe } from '../utils/subscribe'

const visible = ref(false)
let dismissedInSession = false

async function refreshVisibility() {
  // #ifdef MP-WEIXIN
  const token = uni.getStorageSync('token')
  if (!token || dismissedInSession) {
    visible.value = false
    return
  }
  const wxState = await getWxSubscriptionSetting()
  visible.value = !wxState.hasAlways
  // #endif
}

function onEnable() {
  requestManualSubscribe((res) => {
    if (res.ok) {
      const anyAccept = Object.values(res.results || {}).includes('accept')
      if (anyAccept) {
        uni.showToast({
          title: res.wxState?.hasAlways ? '已开启静默自动续期' : '已允许提醒，可到「我的」开启总是保持',
          icon: 'none',
          duration: 2400
        })
      }
      if (res.wxState?.hasAlways) {
        visible.value = false
      }
    }
  })
}

function onDismiss() {
  dismissedInSession = true
  visible.value = false
}

onMounted(() => refreshVisibility())
onShow(() => refreshVisibility())
</script>

<style lang="scss" scoped>
.sub-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: linear-gradient(90deg, #eef4ff 0%, #f5f9ff 100%);
  border: 1rpx solid #c8dcff;
  border-radius: 16rpx;
  padding: 16rpx 20rpx;
  margin-bottom: 16rpx;
}

.sub-left {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
}

.sub-icon {
  font-size: 32rpx;
  margin-right: 12rpx;
}

.sub-text-box {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.sub-title {
  font-size: 26rpx;
  font-weight: 600;
  color: #1f3b70;
}

.sub-desc {
  font-size: 22rpx;
  color: #5b76a8;
  margin-top: 2rpx;
}

.sub-right {
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-left: 12rpx;
  flex-shrink: 0;
}

.sub-btn {
  font-size: 24rpx;
  font-weight: 600;
  color: #ffffff;
  background: #2b6de5;
  padding: 8rpx 18rpx;
  border-radius: 999rpx;
}

.sub-close {
  font-size: 26rpx;
  color: #8c9bb3;
  padding: 4rpx 6rpx;
}
</style>
