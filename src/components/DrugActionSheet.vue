<template>
  <view v-if="visible" class="das-root">
    <view class="das-mask" @tap="onClose"></view>
    <view class="das-sheet">
      <!-- 上下文：药品名 + 规格/状态 -->
      <view class="das-context">
        <view class="das-title-row">
          <text class="das-title">{{ title }}</text>
          <text v-if="highAlert" class="das-alert-tag">高警示</text>
        </view>
        <text class="das-subtitle">{{ subtitle }}</text>
      </view>

      <!-- 操作项：图标用纯 CSS 绘制，兼容小程序（不支持内联 svg） -->
      <view class="das-actions">
        <view
          v-for="(act, idx) in actions"
          :key="act.key"
          :class="['das-action', act.tone === 'danger' ? 'das-action-danger' : '']"
          hover-class="das-action-hover"
          @tap="onSelect(act, idx)"
        >
          <view class="das-icon-wrap">
            <view v-if="act.icon === 'edit'" class="das-ico-edit"></view>
            <view v-else-if="act.icon === 'pause'" class="das-ico-pause"></view>
            <view v-else-if="act.icon === 'play'" class="das-ico-play"></view>
            <view v-else-if="act.icon === 'delete'" class="das-ico-delete"></view>
          </view>
          <text class="das-action-label">{{ act.label }}</text>
        </view>
      </view>

      <!-- 取消：独立灰底，防误触 -->
      <view class="das-cancel" hover-class="das-cancel-hover" @tap="onClose">
        <text class="das-cancel-text">取消</text>
      </view>
    </view>
  </view>
</template>

<script setup>
const props = defineProps({
  visible: { type: Boolean, default: false },
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  highAlert: { type: Boolean, default: false },
  actions: {
    type: Array,
    default: () => []
  }
})

const emit = defineEmits(['select', 'close'])

function onSelect(act, idx) {
  emit('select', { key: act.key, index: idx, action: act })
}

function onClose() {
  emit('close')
}
</script>

<style scoped>
.das-root {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 100;
}

.das-mask {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.45);
}

.das-sheet {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  background: #ffffff;
  border-radius: 20rpx 20rpx 0 0;
  padding: 28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom));
}

.das-context {
  padding: 0 8rpx 20rpx;
  border-bottom: 1rpx solid #e8edf3;
}

.das-title-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  flex-wrap: wrap;
}

.das-title {
  font-size: 30rpx;
  font-weight: 500;
  color: #1f2937;
  line-height: 1.3;
}

.das-alert-tag {
  font-size: 20rpx;
  font-weight: 500;
  color: #ffffff;
  background: #cf1322;
  border-radius: 8rpx;
  padding: 3rpx 10rpx;
  line-height: 1.2;
}

.das-subtitle {
  display: block;
  font-size: 22rpx;
  font-weight: 400;
  color: #64748b;
  margin-top: 8rpx;
}

.das-actions {
  padding: 8rpx 0 4rpx;
}

.das-action {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 20rpx 8rpx;
  border-bottom: 1rpx solid #e8edf3;
  color: #1f2937;
}

.das-action:last-child {
  border-bottom: none;
}

.das-action-hover {
  background: #f8fafc;
}

.das-action-danger {
  color: #cf1322;
}

.das-icon-wrap {
  width: 44rpx;
  height: 44rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.das-action-label {
  font-size: 26rpx;
  font-weight: 400;
}

/* 编辑：文档轮廓 + 右下笔尖 */
.das-ico-edit {
  position: relative;
  width: 24rpx;
  height: 28rpx;
  border: 2rpx solid currentColor;
  border-radius: 2rpx;
}
.das-ico-edit::after {
  content: '';
  position: absolute;
  right: -7rpx;
  bottom: -2rpx;
  width: 12rpx;
  height: 12rpx;
  border-right: 2rpx solid currentColor;
  border-bottom: 2rpx solid currentColor;
  transform: rotate(45deg);
}

/* 停用：圆圈 + 双竖线 */
.das-ico-pause {
  position: relative;
  width: 28rpx;
  height: 28rpx;
  border: 2rpx solid currentColor;
  border-radius: 50%;
}
.das-ico-pause::before,
.das-ico-pause::after {
  content: '';
  position: absolute;
  top: 7rpx;
  width: 2rpx;
  height: 10rpx;
  background: currentColor;
}
.das-ico-pause::before { left: 9rpx; }
.das-ico-pause::after { right: 9rpx; }

/* 启用：圆圈 + 三角 */
.das-ico-play {
  position: relative;
  width: 28rpx;
  height: 28rpx;
  border: 2rpx solid currentColor;
  border-radius: 50%;
}
.das-ico-play::after {
  content: '';
  position: absolute;
  top: 7rpx;
  left: 10rpx;
  width: 0;
  height: 0;
  border-left: 10rpx solid currentColor;
  border-top: 6rpx solid transparent;
  border-bottom: 6rpx solid transparent;
}

/* 删除：垃圾桶 */
.das-ico-delete {
  position: relative;
  width: 22rpx;
  height: 24rpx;
  margin-top: 4rpx;
  border: 2rpx solid currentColor;
  border-radius: 2rpx;
}
.das-ico-delete::before {
  content: '';
  position: absolute;
  top: -7rpx;
  left: 4rpx;
  right: 4rpx;
  height: 2rpx;
  background: currentColor;
}

.das-cancel {
  margin-top: 12rpx;
  height: 84rpx;
  border-radius: 16rpx;
  background: #f5f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
}

.das-cancel-hover {
  background: #e8e8ee;
}

.das-cancel-text {
  font-size: 26rpx;
  font-weight: 500;
  color: #64748b;
}
</style>
