<template>
  <view class="custom-nav">
    <!-- 占位块：把页面内容顶到导航栏下方，避免被固定栏遮挡 -->
    <view class="custom-nav__placeholder" :style="{ height: totalHeight + 'px' }"></view>

    <!-- 固定导航栏 -->
    <view
      class="custom-nav__bar"
      :style="{
        height: totalHeight + 'px',
        paddingTop: statusBarHeight + 'px',
        backgroundColor: background,
        color: color
      }"
    >
      <view class="custom-nav__row" :style="{ height: navRowHeight + 'px' }">
        <!-- 返回按钮：原生导航栏隐藏后需自行提供 -->
        <view class="custom-nav__back" @tap="handleBack">
          <view
            class="custom-nav__arrow"
            :style="{ borderLeftColor: color, borderBottomColor: color }"
          ></view>
        </view>

        <!-- 标题区：右侧预留胶囊按钮宽度，标题在剩余区域居中 -->
        <view
          class="custom-nav__title-wrap"
          :style="{ marginRight: rightReserve + 'px' }"
        >
          <text class="custom-nav__title">{{ title }}</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  title: { type: String, default: '' },
  background: { type: String, default: '#1677ff' },
  color: { type: String, default: '#ffffff' }
})

const statusBarHeight = ref(20)
const navRowHeight = ref(44)
const totalHeight = ref(64)
const rightReserve = ref(100)

function initNavMetrics() {
  let info = {}
  try {
    info = uni.getSystemInfoSync() || {}
  } catch (e) {}

  const statusH = Number(info.statusBarHeight) || 20
  const windowWidth = Number(info.windowWidth) || 375

  let capsule = null
  // #ifdef MP-WEIXIN
  try {
    if (typeof wx !== 'undefined' && wx.getMenuButtonBoundingClientRect) {
      capsule = wx.getMenuButtonBoundingClientRect()
    }
  } catch (e) {}
  // #endif

  let rowH = 44
  let reserve = 100
  if (capsule && capsule.top && capsule.height) {
    // 标准算法：胶囊上下间距相等，反推导航栏内容区高度
    rowH = Math.round((capsule.top - statusH) * 2 + capsule.height)
    // 胶囊左侧边界到屏幕右边缘的距离，即标题区右侧需要预留的宽度
    reserve = Math.max(0, Math.round(windowWidth - capsule.left))
  }

  statusBarHeight.value = statusH
  navRowHeight.value = rowH
  totalHeight.value = statusH + rowH
  rightReserve.value = reserve
}

initNavMetrics()

function handleBack() {
  try {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      uni.navigateBack()
      return
    }
  } catch (e) {}
  // 页面栈为空时回到工作台，避免出现"点了没反应"
  uni.switchTab({
    url: '/pages/index/index',
    fail: () => {
      uni.reLaunch({ url: '/pages/index/index' })
    }
  })
}
</script>

<style scoped>
.custom-nav {
  position: relative;
  z-index: 999;
}

.custom-nav__placeholder {
  width: 100%;
  flex-shrink: 0;
}

.custom-nav__bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 1000;
  box-sizing: border-box;
}

.custom-nav__row {
  position: relative;
  display: flex;
  align-items: center;
  box-sizing: border-box;
}

.custom-nav__back {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 88rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.custom-nav__arrow {
  width: 18rpx;
  height: 18rpx;
  border-left: 4rpx solid transparent;
  border-bottom: 4rpx solid transparent;
  transform: rotate(45deg);
  margin-top: -4rpx;
}

.custom-nav__title-wrap {
  margin-left: 88rpx;
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.custom-nav__title {
  font-size: 17px;
  font-weight: 500;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
