<template>
  <view class="page">
    <!-- ===================== 列表态：选择待接班的班次 ===================== -->
    <block v-if="!current">
      <view class="page-head">
        <view class="head-title">接班确认</view>
        <view class="head-sub">核对交班内容并手写签名，签完即完成本班交接</view>
      </view>

      <StateView
        v-if="loading || errorMsg || pending.length === 0"
        :state="loading ? 'loading' : errorMsg ? 'error' : 'empty'"
        :title="errorMsg ? '加载失败' : '暂无待接班的交班'"
        :desc="errorMsg || '仅显示近 7 天已提交或已确认的交班记录'"
        icon="🖊️"
        @retry="loadPending"
      />

      <view v-else class="list">
        <view
          v-for="item in pending"
          :key="item.id"
          class="p-card"
          :class="{ done: item.status === 'CONFIRMED' }"
          @tap="openDetail(item.id)"
        >
          <view class="p-top">
            <text class="p-title">{{ item.shiftDate }} · {{ item.shiftTypeLabel }}</text>
            <text
              class="p-badge"
              :class="item.status === 'CONFIRMED' ? 'done' : item.canSign ? 'todo' : 'waiting'"
            >
              {{ item.status === 'CONFIRMED' ? '已确认' : item.canSign ? '待我签名' : '待对方签名' }}
            </text>
          </view>
          <text class="p-sub">{{ item.wardName || '病区' }}（在院 {{ item.patientCount || 0 }} 人）</text>
          <text class="p-sub">
            {{ item.submitByName || '—' }} 提交于 {{ fmtTime(item.submitTime) }}
          </text>
          <text class="p-sub" v-if="item.targetReceiverNames">
            指定接班：{{ item.targetReceiverNames }}
            <text v-if="item.canSign && item.status === 'SUBMITTED'" style="color:#dc2626;font-weight:700;margin-left:8rpx;">[指定给您]</text>
          </text>
          <view class="p-foot" v-if="item.status === 'CONFIRMED'">
            <text class="p-signed">
              ✓ {{ item.receiverName || '接班护士' }} {{ fmtTime(item.receiveTime) }} 已签名接班<template v-if="item.handoverBedCount">（已自动移交 {{ item.handoverBedCount }} 床）</template>
            </text>
          </view>
          <view class="p-foot" v-else-if="item.canSign">
            <text class="p-todo">点击核对并签名 ›</text>
          </view>
          <view class="p-foot" v-else>
            <text class="p-wait">等待 {{ item.targetReceiverNames || '接班护士' }} 签名确认（点击查看） ›</text>
          </view>
        </view>
      </view>
    </block>

    <!-- ===================== 详情态：核对 + 签名 ===================== -->
    <block v-else>
      <!-- 班次摘要 -->
      <view class="summary-card">
        <view class="s-row">
          <view>
            <text class="s-title">{{ current.shiftDate }} · {{ current.shiftTypeLabel }}</text>
            <text class="s-ward">{{ current.wardName || '病区' }}</text>
          </view>
          <text class="s-status" :class="current.status === 'CONFIRMED' ? 'ok' : 'wait'">
            {{ current.statusLabel }}
          </text>
        </view>
        <view class="s-meta">
          <text>交班人 {{ current.submitByName || '—' }}</text>
          <text>提交时间 {{ fmtTime(current.submitTime) }}</text>
        </view>
        <view class="s-meta" v-if="current.targetReceiverNames" style="margin-top: 6rpx;">
          <text>指定接班人：{{ current.targetReceiverNames }}</text>
        </view>

        <view class="s-stats" v-if="statItems.length">
          <view class="stat" v-for="s in statItems" :key="s.label">
            <text class="stat-num">{{ s.value }}</text>
            <text class="stat-label">{{ s.label }}</text>
          </view>
        </view>
      </view>

      <!-- 叮嘱 -->
      <view class="card memo-card" v-if="current.memo">
        <view class="card-title">
          <text class="dot amber"></text>
          <text>护士长叮嘱</text>
        </view>
        <text class="pre-text memo-text">{{ current.memo }}</text>
      </view>

      <!-- 交班报告 -->
      <view class="card" v-if="current.reportText">
        <view class="card-title">
          <text class="dot blue"></text>
          <text>交班报告</text>
        </view>
        <text class="pre-text">{{ current.reportText }}</text>
      </view>

      <!-- 已确认：展示签名留痕 -->
      <view class="card" v-if="current.status === 'CONFIRMED'">
        <view class="card-title">
          <text class="dot green"></text>
          <text>接班留痕</text>
        </view>
        <view class="signed-row">
          <text class="signed-label">接班护士</text>
          <text class="signed-value">{{ current.receiverName || '—' }}</text>
        </view>
        <view class="signed-row">
          <text class="signed-label">确认时间</text>
          <text class="signed-value">{{ fmtTime(current.receiveTime) }}</text>
        </view>
        <view class="signed-row" v-if="current.handoverBedCount > 0">
          <text class="signed-label">自动移交床位</text>
          <text class="signed-value" style="color: #15803d; font-weight: 600;">
            共 {{ current.handoverBedCount }} 床（{{ current.handoverBedNos || '已按排班同步' }}）
          </text>
        </view>
        <view class="sign-img-wrap" v-if="current.signatureUrl" @tap="previewSignature">
          <image class="sign-img" :src="current.signatureUrl" mode="aspectFit" />
          <text class="sign-img-tip">电子签名 · 点击查看大图</text>
        </view>
        <view class="sign-missing" v-else>该记录由旧版本确认，未采集电子签名</view>
      </view>

      <!-- 待签名且当前用户是指定接班人：显示手写画板 -->
      <view class="card" v-else-if="current.canSign">
        <view class="card-title">
          <text class="dot blue"></text>
          <text>接班护士签名</text>
        </view>
        <text class="hint">请先核对上方叮嘱与交班报告，确认无误后在框内手写签名。</text>

        <view class="sign-board">
          <canvas
            type="2d"
            class="sign-canvas"
            canvas-id="signPad"
            id="signPad"
            :disable-scroll="true"
            @touchstart.stop.prevent="onSignStart"
            @touchmove.stop.prevent="onSignMove"
            @touchend.stop.prevent="onSignEnd"
            @touchcancel.stop.prevent="onSignEnd"
          ></canvas>
          <view class="sign-placeholder" v-if="!hasInk">请在此处手写签名</view>
          <view class="sign-clear" v-if="hasInk" @tap.stop="clearSign">重签</view>
        </view>

        <view class="receiver-row">
          <text class="receiver-label">接班护士</text>
          <input
            class="receiver-input"
            v-model="receiverName"
            placeholder="请填写姓名"
            maxlength="20"
            confirm-type="done"
          />
        </view>

        <view class="agree-row" @tap="agreed = !agreed">
          <view class="checkbox" :class="{ on: agreed }">
            <text v-if="agreed">✓</text>
          </view>
          <text class="agree-text">我已逐项核对交班内容，确认接班并承担本班护理责任</text>
        </view>

        <button class="submit-btn" :disabled="submitting" @tap="submitReceive">
          {{ submitting ? '提交中…' : '确认接班' }}
        </button>
        <text class="submit-tip">签名将随交班记录一并归档，确认后不可撤销</text>
      </view>

      <!-- 待签名但当前用户不是指定接班人（如交班人本人查看）：仅展示等待提示，不显示签字框 -->
      <view class="card wait-other-card" v-else>
        <view class="card-title">
          <text class="dot amber"></text>
          <text>等待接班护士签名</text>
        </view>
        <text class="wait-other-text">
          本班交班已由「{{ current.submitByName || '交班护士' }}」提交，指定由「{{ current.targetReceiverNames || '下一班接班护士' }}」接班。需由指定接班人本人登录后手写签名确认，无需交班人签字。
        </text>
      </view>

      <view class="back-row" v-if="pending.length > 0">
        <text class="back-link" @tap="closeDetail">‹ 返回待接班列表</text>
      </view>
    </block>
  </view>
</template>

<script setup>
import { ref, computed, getCurrentInstance, nextTick } from 'vue'
import { onLoad, onReady } from '@dcloudio/uni-app'
import StateView from '../../components/StateView.vue'
import { useUserStore } from '../../stores/user'
import {
  getShiftHandoverPendingApi,
  getShiftHandoverDetailApi,
  receiveShiftHandoverApi,
  uploadSignatureApi
} from '../../api/handover'

const userStore = useUserStore()
const instance = getCurrentInstance()

const loading = ref(true)
const errorMsg = ref('')
const pending = ref([])
const current = ref(null)

const receiverName = ref('')
const agreed = ref(false)
const submitting = ref(false)

/* ---------------- 画板（Canvas 2D 同层渲染，彻底消除旧版原生 canvas 闪屏） ---------------- */
let canvasNode = null
let ctx = null
let is2d = false
let canvasSize = { width: 0, height: 0, left: 0, top: 0 }
let lastPoint = null
let drawing = false
const hasInk = ref(false)
const canvasInited = ref(false)

function initCanvas() {
  const query = uni.createSelectorQuery().in(instance.proxy)
  query
    .select('#signPad')
    .fields({ node: true, size: true, rect: true }, (res) => {
      if (!res || !res.width) return
      canvasSize = { width: res.width, height: res.height, left: res.left || 0, top: res.top || 0 }
      if (res.node && res.node.getContext) {
        const dpr = Math.min(2, uni.getSystemInfoSync().pixelRatio || 2)
        canvasNode = res.node
        canvasNode.width = Math.round(res.width * dpr)
        canvasNode.height = Math.round(res.height * dpr)
        ctx = canvasNode.getContext('2d')
        ctx.scale(dpr, dpr)
        ctx.strokeStyle = '#111827'
        ctx.fillStyle = '#111827'
        ctx.lineWidth = 3.2
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        is2d = true
      } else {
        // H5 或极老基础库回退
        canvasNode = null
        ctx = uni.createCanvasContext('signPad', instance.proxy)
        ctx.setStrokeStyle('#111827')
        ctx.setFillStyle('#111827')
        ctx.setLineWidth(3.2)
        ctx.setLineCap('round')
        ctx.setLineJoin('round')
        is2d = false
      }
      canvasInited.value = true
    })
    .exec()
}

function pointOf(e) {
  const touch = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0])
  if (!touch) return null
  const x = touch.x !== undefined ? touch.x : touch.clientX - canvasSize.left
  const y = touch.y !== undefined ? touch.y : touch.clientY - canvasSize.top
  return { x, y }
}

function onSignStart(e) {
  if (!ctx) {
    initCanvas()
    return
  }
  const p = pointOf(e)
  if (!p) return
  drawing = true
  lastPoint = p
  if (!hasInk.value) hasInk.value = true
  ctx.beginPath()
  ctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2)
  ctx.fill()
  if (!is2d) ctx.draw(true)
}

function onSignMove(e) {
  if (!drawing || !ctx) return
  const p = pointOf(e)
  if (!p) return
  if (!lastPoint) {
    lastPoint = p
    return
  }
  ctx.beginPath()
  ctx.moveTo(lastPoint.x, lastPoint.y)
  ctx.lineTo(p.x, p.y)
  ctx.stroke()
  if (!is2d) ctx.draw(true)
  lastPoint = p
}

function onSignEnd() {
  drawing = false
  lastPoint = null
}

function clearSign() {
  if (!ctx) return
  ctx.clearRect(0, 0, canvasSize.width || 9999, canvasSize.height || 9999)
  if (!is2d) ctx.draw()
  hasInk.value = false
  lastPoint = null
}

function exportSignature() {
  const w = Math.max(1, Math.round(canvasSize.width || 300))
  const h = Math.max(1, Math.round(canvasSize.height || 150))
  return new Promise((resolve, reject) => {
    const opts = is2d && canvasNode
      ? {
          canvas: canvasNode,
          fileType: 'png',
          destWidth: w * 2,
          destHeight: h * 2,
          success: (res) => resolve(res.tempFilePath),
          fail: () => reject(new Error('签名生成失败，请重签后再试'))
        }
      : {
          canvasId: 'signPad',
          fileType: 'png',
          width: w,
          height: h,
          destWidth: w * 2,
          destHeight: h * 2,
          success: (res) => resolve(res.tempFilePath),
          fail: () => reject(new Error('签名生成失败，请重签后再试'))
        }
    uni.canvasToTempFilePath(opts, is2d ? undefined : instance.proxy)
  })
}

/* ---------------- 数据 ---------------- */
const fmtTime = (s) => (s ? String(s).replace('T', ' ').slice(0, 16) : '—')

const statItems = computed(() => {
  const s = current.value && current.value.stats
  if (!s) return []
  return [
    { label: '在院', value: s.patientCount != null ? s.patientCount : current.value.patientCount || 0 },
    { label: '待处理反馈', value: s.pendingFeedback || 0 },
    { label: '失衡异常', value: s.abnormalBalance || 0 },
    { label: '在滴补液', value: s.infusing || 0 }
  ]
})

async function loadPending() {
  loading.value = true
  errorMsg.value = ''
  try {
    const wardId = userStore.userInfo?.wardId || uni.getStorageSync('selected_ward_id') || ''
    const res = await getShiftHandoverPendingApi(wardId)
    pending.value = (res && res.items) || []
  } catch (e) {
    errorMsg.value = e?.message || '网络不稳定，请稍后重试'
  } finally {
    loading.value = false
  }
}

async function openDetail(id) {
  uni.showLoading({ title: '加载中', mask: true })
  try {
    const data = await getShiftHandoverDetailApi(id)
    current.value = data
    if (!receiverName.value) {
      receiverName.value = userStore.userInfo?.realName || ''
    }
    hasInk.value = false
    agreed.value = false
    await nextTick()
    if (data && data.status === 'SUBMITTED' && data.canSign) {
      // 画布是原生组件，要等渲染完成后再取尺寸
      setTimeout(initCanvas, 80)
    }
  } catch (e) {
    uni.showToast({ title: e?.message || '交班详情加载失败', icon: 'none' })
  } finally {
    uni.hideLoading()
  }
}

function closeDetail() {
  current.value = null
  hasInk.value = false
  agreed.value = false
  ctx = null
  canvasInited.value = false
  loadPending()
}

function previewSignature() {
  if (!current.value?.signatureUrl) return
  uni.previewImage({ urls: [current.value.signatureUrl], current: current.value.signatureUrl })
}

function toast(title) {
  uni.showToast({ title, icon: 'none' })
}

async function submitReceive() {
  if (submitting.value) return
  if (!agreed.value) return toast('请先勾选「已核对交班内容」')
  if (!hasInk.value) return toast('请先在框内手写签名')
  if (!receiverName.value.trim()) return toast('请填写接班护士姓名')

  submitting.value = true
  uni.showLoading({ title: '提交中', mask: true })
  try {
    const tempPath = await exportSignature()
    const signatureUrl = await uploadSignatureApi(tempPath)
    const data = await receiveShiftHandoverApi(current.value.id, {
      receiverName: receiverName.value.trim(),
      signatureUrl
    })
    current.value = data
    uni.hideLoading()
    const bedCount = data && data.handoverBedCount ? data.handoverBedCount : 0
    uni.showToast({
      title: bedCount > 0 ? `接班完成，已自动移交 ${bedCount} 床` : '接班确认完成',
      icon: 'success',
      duration: 2500
    })
    loadPending()
  } catch (e) {
    uni.hideLoading()
    uni.showToast({ title: e?.message || '确认失败，请重试', icon: 'none' })
  } finally {
    submitting.value = false
  }
}

onLoad((options) => {
  receiverName.value = userStore.userInfo?.realName || ''
  const id = Number(options?.id || 0)
  loadPending().then(() => {
    if (id) {
      openDetail(id)
      return
    }
    // 只有一个需要当前护士签名的班次时直接进入签名页，少一次点击
    const todos = pending.value.filter((i) => i.status === 'SUBMITTED' && i.canSign)
    if (todos.length === 1) {
      openDetail(todos[0].id)
    }
  })
})

onReady(() => {
  if (current.value && current.value.status === 'SUBMITTED' && current.value.canSign) {
    initCanvas()
  }
})
</script>

<style>
.page {
  min-height: 100vh;
  background: #f4f6fa;
  padding: 24rpx 24rpx calc(40rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
}

/* ---------- 列表 ---------- */
.page-head {
  padding: 8rpx 8rpx 24rpx;
}
.head-title {
  font-size: 38rpx;
  font-weight: 700;
  color: #111827;
}
.head-sub {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: #6b7280;
  line-height: 1.6;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 20rpx;
}

.p-card {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 28rpx;
  box-shadow: 0 6rpx 20rpx rgba(15, 23, 42, 0.06);
  border-left: 8rpx solid #1677ff;
}
.p-card.done {
  border-left-color: #d1d5db;
}
.p-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.p-title {
  font-size: 31rpx;
  font-weight: 700;
  color: #111827;
}
.p-badge {
  font-size: 22rpx;
  padding: 4rpx 14rpx;
  border-radius: 20rpx;
}
.p-badge.todo {
  background: #fff1f0;
  color: #cf1322;
}
.p-badge.waiting {
  background: #fff7e6;
  color: #d46b08;
}
.p-badge.done {
  background: #f0f5ff;
  color: #1d39c4;
}
.p-sub {
  display: block;
  margin-top: 10rpx;
  font-size: 25rpx;
  color: #6b7280;
}
.p-foot {
  margin-top: 16rpx;
  padding-top: 16rpx;
  border-top: 1rpx solid #f1f5f9;
}
.p-todo {
  font-size: 25rpx;
  color: #1677ff;
  font-weight: 600;
}
.p-wait {
  font-size: 24rpx;
  color: #6b7280;
}
.p-signed {
  font-size: 24rpx;
  color: #15803d;
}
.wait-other-card {
  border-left: 8rpx solid #fa8c16;
  background: #fffdf5;
}
.wait-other-text {
  font-size: 25rpx;
  color: #7c2d12;
  line-height: 1.7;
}

/* ---------- 摘要卡 ---------- */
.summary-card {
  background: linear-gradient(135deg, #1677ff 0%, #0958d9 100%);
  border-radius: 22rpx;
  padding: 30rpx;
  color: #ffffff;
  box-shadow: 0 10rpx 26rpx rgba(22, 119, 255, 0.25);
}
.s-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}
.s-title {
  font-size: 34rpx;
  font-weight: 700;
}
.s-ward {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.82);
}
.s-status {
  font-size: 23rpx;
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
  background: rgba(255, 255, 255, 0.2);
  color: #ffffff;
}
.s-status.ok {
  background: #ffffff;
  color: #15803d;
  font-weight: 600;
}
.s-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx 28rpx;
  margin-top: 20rpx;
  font-size: 24rpx;
  color: rgba(255, 255, 255, 0.9);
}
.s-stats {
  display: flex;
  margin-top: 24rpx;
  padding-top: 22rpx;
  border-top: 1rpx solid rgba(255, 255, 255, 0.25);
}
.stat {
  flex: 1;
  text-align: center;
}
.stat-num {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
}
.stat-label {
  display: block;
  margin-top: 4rpx;
  font-size: 21rpx;
  color: rgba(255, 255, 255, 0.8);
}

/* ---------- 内容卡 ---------- */
.card {
  margin-top: 20rpx;
  background: #ffffff;
  border-radius: 20rpx;
  padding: 28rpx;
  box-shadow: 0 6rpx 20rpx rgba(15, 23, 42, 0.05);
}
.card-title {
  display: flex;
  align-items: center;
  font-size: 28rpx;
  font-weight: 700;
  color: #111827;
  margin-bottom: 16rpx;
}
.dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  margin-right: 12rpx;
}
.dot.amber {
  background: #fa8c16;
}
.dot.blue {
  background: #1677ff;
}
.dot.green {
  background: #16a34a;
}
.pre-text {
  font-size: 27rpx;
  line-height: 1.75;
  color: #374151;
  white-space: pre-wrap;
  word-break: break-all;
}
.memo-card {
  border-left: 8rpx solid #fa8c16;
}
.memo-text {
  color: #7c2d12;
}

/* ---------- 签名 ---------- */
.hint {
  display: block;
  font-size: 24rpx;
  color: #6b7280;
  line-height: 1.6;
  margin-bottom: 18rpx;
}
.sign-board {
  position: relative;
  height: 380rpx;
  border-radius: 16rpx;
  border: 2rpx dashed #cbd5e1;
  background: #fbfdff;
  overflow: hidden;
}
.sign-canvas {
  width: 100%;
  height: 380rpx;
}
.sign-placeholder {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  text-align: center;
  font-size: 26rpx;
  color: #cbd5e1;
  pointer-events: none;
}
.sign-clear {
  position: absolute;
  right: 16rpx;
  top: 14rpx;
  padding: 6rpx 18rpx;
  font-size: 23rpx;
  color: #1677ff;
  background: #e6f4ff;
  border-radius: 24rpx;
}
.receiver-row {
  display: flex;
  align-items: center;
  margin-top: 24rpx;
  padding: 18rpx 20rpx;
  background: #f8fafc;
  border-radius: 14rpx;
}
.receiver-label {
  font-size: 26rpx;
  color: #4b5563;
  margin-right: 20rpx;
}
.receiver-input {
  flex: 1;
  font-size: 28rpx;
  color: #111827;
  text-align: right;
}
.agree-row {
  display: flex;
  align-items: flex-start;
  margin-top: 24rpx;
}
.checkbox {
  width: 36rpx;
  height: 36rpx;
  border-radius: 8rpx;
  border: 2rpx solid #cbd5e1;
  margin-right: 14rpx;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 24rpx;
}
.checkbox.on {
  background: #1677ff;
  border-color: #1677ff;
}
.agree-text {
  font-size: 24rpx;
  color: #4b5563;
  line-height: 1.6;
}
.submit-btn {
  margin-top: 30rpx;
  background: #1677ff;
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 600;
  border-radius: 44rpx;
  height: 88rpx;
  line-height: 88rpx;
}
.submit-btn[disabled] {
  background: #93c5fd;
  color: #ffffff;
}
.submit-tip {
  display: block;
  margin-top: 16rpx;
  text-align: center;
  font-size: 22rpx;
  color: #9ca3af;
}

/* ---------- 已签名 ---------- */
.signed-row {
  display: flex;
  justify-content: space-between;
  padding: 12rpx 0;
  font-size: 26rpx;
}
.signed-label {
  color: #6b7280;
}
.signed-value {
  color: #111827;
  font-weight: 600;
}
.sign-img-wrap {
  margin-top: 16rpx;
  padding: 16rpx;
  background: #f8fafc;
  border-radius: 14rpx;
}
.sign-img {
  width: 100%;
  height: 240rpx;
  background: #ffffff;
  border-radius: 8rpx;
}
.sign-img-tip {
  display: block;
  margin-top: 10rpx;
  text-align: center;
  font-size: 22rpx;
  color: #9ca3af;
}
.sign-missing {
  margin-top: 16rpx;
  padding: 20rpx;
  background: #fffbe6;
  border-radius: 12rpx;
  font-size: 24rpx;
  color: #ad6800;
}

.back-row {
  margin-top: 28rpx;
  text-align: center;
}
.back-link {
  font-size: 26rpx;
  color: #1677ff;
}
</style>
