<template>
  <view class="btc-mask" v-if="visible">
    <view class="btc-backdrop" @tap="handleClose"></view>
    <view class="btc-modal" @tap.stop>
      <view class="btc-header">
        <view class="btc-title-wrap">
          <text class="btc-title">确认转科接收</text>
          <text class="btc-subtitle" v-if="transferItem">
            {{ transferItem.patientName }} · 住院号 {{ transferItem.hospitalNo }}
          </text>
        </view>
        <view class="btc-close" @tap="handleClose">
          <AppIcon name="close" :size="32" color="#999999" />
        </view>
      </view>

      <scroll-view scroll-y class="btc-body" v-if="transferItem">
        <view class="btc-summary-card">
          <view class="btc-sum-row">
            <text class="btc-sum-label">来源科室</text>
            <text class="btc-sum-val">{{ transferItem.fromWardName }} · {{ transferItem.fromBedNo }}</text>
          </view>
          <view class="btc-sum-row">
            <text class="btc-sum-label">申请目标</text>
            <text class="btc-sum-val highlight">{{ transferItem.toWardName }} · {{ transferItem.toBedNo }}</text>
          </view>
          <view class="btc-sum-row">
            <text class="btc-sum-label">申请原因</text>
            <text class="btc-sum-val">{{ transferItem.reasonText }}</text>
          </view>
        </view>

        <view class="btc-field">
          <text class="btc-label">请选择处理方式</text>
          <view class="btc-mode-col">
            <view
              :class="['btc-mode-card', actionMode === 'MOVE_OCCUPANT' ? 'active' : '']"
              @tap="actionMode = 'MOVE_OCCUPANT'"
            >
              <text class="btc-mc-title">方式一：移走原床患者，接收至 {{ transferItem.toBedNo }}</text>
              <text class="btc-mc-desc">将 {{ transferItem.toBedNo }} 原在床患者调至本病区其他空床</text>
            </view>
            <view
              :class="['btc-mode-card', actionMode === 'REASSIGN_TARGET' ? 'active' : '']"
              @tap="actionMode = 'REASSIGN_TARGET'"
            >
              <text class="btc-mc-title">方式二：原床不动，转科病人改派其他空床</text>
              <text class="btc-mc-desc">保留 {{ transferItem.toBedNo }} 原在床患者，为新病人另选空床</text>
            </view>
          </view>
        </view>

        <view class="btc-field">
          <text class="btc-label">
            {{ actionMode === 'MOVE_OCCUPANT' ? '选择原床患者移往的新空床' : '选择转科病人接收的新空床' }}
            <text class="btc-req">*</text>
          </text>
          <view class="btc-search-bar">
            <input
              class="btc-search-input"
              v-model="bedKeyword"
              placeholder="输入床号模糊筛选空床"
              confirm-type="search"
            />
            <text class="btc-search-clear" v-if="bedKeyword" @tap="bedKeyword = ''">清空</text>
          </view>
          <view v-if="loadingBeds" class="btc-loading">加载空闲床位中...</view>
          <view v-else-if="filteredEmptyBeds.length > 0" class="btc-bed-grid">
            <view
              v-for="b in filteredEmptyBeds"
              :key="b.id"
              :class="['btc-bed-chip', selectedEmptyBedId === b.id ? 'selected' : '']"
              @tap="selectedEmptyBedId = b.id"
            >
              <text class="btc-bed-no">{{ b.bedNo }}</text>
              <text class="btc-bed-state">空闲</text>
            </view>
          </view>
          <view v-else class="btc-empty">当前病区暂无可用空闲床位</view>
        </view>
      </scroll-view>

      <view class="btc-footer">
        <button class="btc-btn cancel" @tap="handleClose">取消</button>
        <button
          class="btc-btn confirm"
          type="primary"
          :loading="submitting"
          :disabled="!selectedEmptyBedId"
          @tap="handleConfirm"
        >
          确认接收并落床
        </button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { getBedsByWardApi, confirmBedTransferApi } from '../api/bed'
import { compareBedNo } from '../utils/bedSort'
import AppIcon from './common/AppIcon.vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  transferItem: { type: Object, default: null }
})

const emit = defineEmits(['close', 'success'])

const actionMode = ref('MOVE_OCCUPANT')
const emptyBeds = ref([])
const loadingBeds = ref(false)
const selectedEmptyBedId = ref(null)
const bedKeyword = ref('')
const submitting = ref(false)

watch(
  () => [props.visible, props.transferItem?.id],
  async ([vis, tid]) => {
    if (vis && tid && props.transferItem?.toWardId) {
      actionMode.value = 'MOVE_OCCUPANT'
      selectedEmptyBedId.value = null
      bedKeyword.value = ''
      await loadEmptyBeds(props.transferItem.toWardId)
    }
  }
)

async function loadEmptyBeds(wardId) {
  loadingBeds.value = true
  try {
    const beds = await getBedsByWardApi(wardId)
    emptyBeds.value = (beds || [])
      .filter(b => (b.status === 0 || b.status == null) && (b.enabled === 1 || b.enabled == null))
      .sort((a, b) => compareBedNo(a.bedNo, b.bedNo))
  } catch (e) {
    emptyBeds.value = []
    uni.showToast({ title: '加载病区空床失败', icon: 'none' })
  } finally {
    loadingBeds.value = false
  }
}

const filteredEmptyBeds = computed(() => {
  const kw = bedKeyword.value.trim().toLowerCase()
  if (!kw) return emptyBeds.value
  return emptyBeds.value.filter(b => String(b.bedNo || '').toLowerCase().includes(kw))
})

function handleClose() {
  if (submitting.value) return
  emit('close')
}

async function handleConfirm() {
  if (!selectedEmptyBedId.value) {
    uni.showToast({ title: '请选择空闲床位', icon: 'none' })
    return
  }
  submitting.value = true
  try {
    const payload = {
      actionMode: actionMode.value,
      moveOccupantToBedId: actionMode.value === 'MOVE_OCCUPANT' ? selectedEmptyBedId.value : null,
      reassignToBedId: actionMode.value === 'REASSIGN_TARGET' ? selectedEmptyBedId.value : null
    }
    const res = await confirmBedTransferApi(props.transferItem.id, payload)
    emit('success', res)
  } catch (e) {
    uni.showToast({ title: e?.message || '确认接收失败', icon: 'none' })
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.btc-mask {
  position: fixed;
  inset: 0;
  z-index: 1010;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 28rpx;
}

.btc-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  z-index: 1;
}

.btc-modal {
  position: relative;
  z-index: 2;
  width: 100%;
  max-width: 680rpx;
  max-height: 86vh;
  background: #ffffff;
  border-radius: 24rpx;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 20rpx 50rpx rgba(15, 23, 42, 0.22);
}

.btc-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx 32rpx 20rpx;
  border-bottom: 1rpx solid #eef2f7;
}

.btc-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.btc-title {
  font-size: 34rpx;
  font-weight: 700;
  color: #0f172a;
}

.btc-subtitle {
  font-size: 24rpx;
  color: #64748b;
}

.btc-close {
  font-size: 34rpx;
  color: #94a3b8;
  padding: 8rpx;
}

.btc-body {
  padding: 24rpx 32rpx;
  max-height: 62vh;
  box-sizing: border-box;
}

.btc-summary-card {
  background: #f8fafc;
  border: 1rpx solid #e2e8f0;
  border-radius: 14rpx;
  padding: 18rpx 22rpx;
  margin-bottom: 22rpx;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.btc-sum-row {
  display: flex;
  justify-content: space-between;
  font-size: 25rpx;
  gap: 16rpx;
}

.btc-sum-label {
  color: #64748b;
  flex-shrink: 0;
}

.btc-sum-val {
  color: #0f172a;
  font-weight: 500;
  text-align: right;
}

.btc-sum-val.highlight {
  color: #0284c7;
  font-weight: 700;
}

.btc-field {
  margin-bottom: 22rpx;
}

.btc-label {
  display: block;
  font-size: 26rpx;
  font-weight: 600;
  color: #334155;
  margin-bottom: 12rpx;
}

.btc-req {
  color: #ef4444;
}

.btc-mode-col {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.btc-mode-card {
  padding: 18rpx 20rpx;
  border-radius: 12rpx;
  border: 1rpx solid #cbd5e1;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}

.btc-mode-card.active {
  border-color: #0284c7;
  background: #f0f9ff;
}

.btc-mc-title {
  font-size: 26rpx;
  font-weight: 600;
  color: #0f172a;
}

.btc-mc-desc {
  font-size: 22rpx;
  color: #64748b;
}

.btc-search-bar {
  display: flex;
  align-items: center;
  background: #f8fafc;
  border: 1rpx solid #cbd5e1;
  border-radius: 10rpx;
  padding: 10rpx 16rpx;
  margin-bottom: 12rpx;
}

.btc-search-input {
  flex: 1;
  font-size: 25rpx;
  height: 44rpx;
}

.btc-search-clear {
  font-size: 22rpx;
  color: #0284c7;
  padding-left: 12rpx;
}

.btc-bed-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12rpx;
}

.btc-bed-chip {
  border-radius: 12rpx;
  padding: 16rpx 10rpx;
  border: 1rpx solid #bae6fd;
  background: #f0f9ff;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4rpx;
}

.btc-bed-chip.selected {
  border-color: #0284c7;
  background: #0284c7;
}

.btc-bed-no {
  font-size: 26rpx;
  font-weight: 700;
  color: #0f172a;
}

.btc-bed-state {
  font-size: 20rpx;
  color: #0369a1;
}

.btc-bed-chip.selected .btc-bed-no,
.btc-bed-chip.selected .btc-bed-state {
  color: #ffffff;
}

.btc-loading,
.btc-empty {
  text-align: center;
  padding: 32rpx 0;
  color: #94a3b8;
  font-size: 25rpx;
}

.btc-footer {
  display: flex;
  gap: 16rpx;
  padding: 20rpx 32rpx 28rpx;
  border-top: 1rpx solid #eef2f7;
}

.btc-btn {
  flex: 1;
  height: 80rpx;
  line-height: 80rpx;
  border-radius: 14rpx;
  font-size: 28rpx;
  font-weight: 600;
}

.btc-btn.cancel {
  background: #f1f5f9;
  color: #475569;
}

.btc-btn.confirm {
  background: #0284c7;
  color: #ffffff;
}
</style>
