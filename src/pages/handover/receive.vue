<template>
  <view class="page">
    <!-- 自定义导航栏：标题在 iOS/Android 均完整显示 -->
    <CustomNavBar title="接班确认与签名" />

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
          v-for="item in pagedPending"
          :key="item.id"
          class="p-card"
          :class="{ done: item.status === 'CONFIRMED' }"
          @tap="openDetail(item.id)"
        >
          <view class="p-top">
            <text class="p-title">{{ item.shiftDate }} · {{ splitShiftLabel(item.shiftTypeLabel).name }}</text>
            <text
              class="p-badge"
              :class="item.status === 'CONFIRMED' ? 'done' : item.canSign ? 'todo' : 'waiting'"
            >
              {{ item.status === 'CONFIRMED' ? '已确认' : item.canSign ? '待我签名' : '待对方签名' }}
            </text>
          </view>
          <view class="p-tags-row">
            <text class="p-ward-tag">{{ item.wardName || '病区' }}</text>
            <text class="p-time-tag" v-if="splitShiftLabel(item.shiftTypeLabel).time">
              {{ splitShiftLabel(item.shiftTypeLabel).time }}
            </text>
            <text class="p-count-txt">在院 {{ item.patientCount || 0 }} 人</text>
          </view>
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

        <!-- 待接班列表分页器（默认 5 条/页，支持切换 5 / 10 / 20） -->
        <view class="rx-pagination" v-if="pending.length > 0">
          <view class="rx-size-group">
            <text class="rx-label">每页:</text>
            <text :class="['rx-chip', pendingPageSize === 5 ? 'active' : '']" @tap="setPendingPageSize(5)">5</text>
            <text :class="['rx-chip', pendingPageSize === 10 ? 'active' : '']" @tap="setPendingPageSize(10)">10</text>
            <text :class="['rx-chip', pendingPageSize === 20 ? 'active' : '']" @tap="setPendingPageSize(20)">20</text>
          </view>
          <view class="rx-nav-group">
            <button class="rx-nav-btn" :disabled="pendingCurrentPage <= 1" @tap="changePendingPage(-1)">上一页</button>
            <text class="rx-indicator">{{ pendingCurrentPage }} / {{ pendingTotalPages }}</text>
            <button class="rx-nav-btn" :disabled="pendingCurrentPage >= pendingTotalPages" @tap="changePendingPage(1)">下一页</button>
          </view>
        </view>
      </view>
    </block>

    <!-- ===================== 详情态：核对 + 签名 ===================== -->
    <block v-else>
      <!-- 班次摘要 -->
      <view class="summary-card">
        <view class="s-row">
          <view class="s-head-main">
            <text class="s-title">{{ current.shiftDate }} · {{ splitShiftLabel(current.shiftTypeLabel).name }}</text>
            <view class="s-ward-wrap">
              <text class="s-ward">{{ current.wardName || '病区' }}</text>
              <text class="s-shift-time" v-if="splitShiftLabel(current.shiftTypeLabel).time">
                {{ splitShiftLabel(current.shiftTypeLabel).time }}
              </text>
            </view>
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

      <!-- 交班报告（结构化高亮排版：重点床位与红字/待办/警示置顶突出，常规床位可折叠） -->
      <view class="card" v-if="current.reportText">
        <view class="card-title">
          <text class="dot blue"></text>
          <text>交班报告</text>
          <text class="report-badge" v-if="parsedReport.structured && parsedReport.highlightBeds.length > 0">
            重点 {{ parsedReport.highlightBeds.length }} 床
          </text>
        </view>

        <template v-if="parsedReport.structured">
          <!-- 1. 病区概况 -->
          <view class="rp-section" v-if="parsedReport.summaryItems.length">
            <view class="rp-sec-title">一、病区概况</view>
            <view class="rp-summary-list">
              <view class="rp-summary-row" v-for="(s, idx) in parsedReport.summaryItems" :key="'sum-' + idx">
                <text class="rp-sum-label" v-if="s.label">{{ s.label }}</text>
                <text class="rp-sum-val">{{ s.value }}</text>
              </view>
            </view>
          </view>

          <!-- 2. 重点关注床位（有警示 / 重点 / 待办 / 标星，高亮置顶，支持分页） -->
          <view class="rp-section" v-if="parsedReport.highlightBeds.length">
            <view class="rp-sec-title highlight-title">
              二、重点交接床位（{{ parsedReport.highlightBeds.length }}床）
            </view>
            <view class="rp-bed-list">
              <view
                class="rp-bed-card"
                :class="{ star: b.isStar }"
                v-for="(b, idx) in pagedHighlightBeds"
                :key="'hb-' + idx"
              >
                <view class="rp-bed-head">
                  <text v-if="b.isStar" class="rp-star">★</text>
                  <text class="rp-bed-no">{{ b.bedNo }}</text>
                  <text class="rp-bed-name">{{ b.patientName }}</text>
                </view>
                <!-- 警示 / 重点 / 待办高亮条 -->
                <view class="rp-highlights" v-if="b.alerts.length || b.reds.length || b.todos.length">
                  <view class="rp-hl-line alert" v-for="(a, ai) in b.alerts" :key="'a-' + ai">
                    <text class="rp-pill red">警示</text>
                    <text class="rp-hl-txt">{{ a }}</text>
                  </view>
                  <view class="rp-hl-line red" v-for="(r, ri) in b.reds" :key="'r-' + ri">
                    <text class="rp-pill red-outline">重点</text>
                    <text class="rp-hl-txt red">{{ r }}</text>
                  </view>
                  <view class="rp-hl-line todo" v-for="(t, ti) in b.todos" :key="'t-' + ti">
                    <text class="rp-pill orange">待办</text>
                    <text class="rp-hl-txt orange">{{ t }}</text>
                  </view>
                </view>
                <!-- 常规底稿信息 -->
                <view class="rp-base-line" v-if="b.baseText">{{ b.baseText }}</view>
              </view>
            </view>

            <!-- 重点床位分页器（默认 5 床/页，超过 5 床时展示） -->
            <view class="rx-pagination compact" v-if="parsedReport.highlightBeds.length > 5">
              <view class="rx-size-group">
                <text class="rx-label">每页:</text>
                <text :class="['rx-chip', hlPageSize === 5 ? 'active' : '']" @tap="setHlPageSize(5)">5</text>
                <text :class="['rx-chip', hlPageSize === 10 ? 'active' : '']" @tap="setHlPageSize(10)">10</text>
                <text :class="['rx-chip', hlPageSize === 20 ? 'active' : '']" @tap="setHlPageSize(20)">20</text>
              </view>
              <view class="rx-nav-group">
                <button class="rx-nav-btn" :disabled="hlCurrentPage <= 1" @tap="changeHlPage(-1)">上一页</button>
                <text class="rx-indicator">{{ hlCurrentPage }} / {{ hlTotalPages }}</text>
                <button class="rx-nav-btn" :disabled="hlCurrentPage >= hlTotalPages" @tap="changeHlPage(1)">下一页</button>
              </view>
            </view>
          </view>

          <!-- 3. 其余常规床位（默认折叠，点开可逐床核对） -->
          <view class="rp-section" v-if="parsedReport.normalBeds.length">
            <view class="rp-normal-toggle" @tap="showNormalBeds = !showNormalBeds">
              <text>其余常规床位（{{ parsedReport.normalBeds.length }}床）</text>
              <text class="rp-toggle-arrow">{{ showNormalBeds ? '收起 ▲' : '展开查看 ▼' }}</text>
            </view>
            <view class="rp-normal-list" v-if="showNormalBeds">
              <view class="rp-normal-row" v-for="(b, idx) in parsedReport.normalBeds" :key="'nb-' + idx">
                <text class="rp-nb-head">{{ b.bedNo }} {{ b.patientName }}</text>
                <text class="rp-nb-body">{{ b.baseText || '常规护理' }}</text>
              </view>
            </view>
          </view>

          <!-- 4. 特殊事项补充 -->
          <view class="rp-section" v-if="parsedReport.specialText">
            <view class="rp-sec-title">三、特殊事项登记簿补充</view>
            <view class="rp-special-box">{{ parsedReport.specialText }}</view>
          </view>
        </template>

        <!-- 非标准格式回退 -->
        <text v-else class="pre-text">{{ current.reportText }}</text>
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
import CustomNavBar from '../../components/CustomNavBar.vue'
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
const showNormalBeds = ref(false)

// 列表态分页（默认 5 条/页）
const pendingPageSize = ref(5)
const pendingCurrentPage = ref(1)
const pendingTotalPages = computed(() => Math.max(1, Math.ceil(pending.value.length / pendingPageSize.value)))
const pagedPending = computed(() => {
  const safe = Math.min(pendingCurrentPage.value, pendingTotalPages.value)
  const start = (safe - 1) * pendingPageSize.value
  return pending.value.slice(start, start + pendingPageSize.value)
})
function setPendingPageSize(size) {
  if (pendingPageSize.value === size) return
  pendingPageSize.value = size
  pendingCurrentPage.value = 1
}
function changePendingPage(delta) {
  const target = pendingCurrentPage.value + delta
  if (target >= 1 && target <= pendingTotalPages.value) {
    pendingCurrentPage.value = target
    uni.pageScrollTo({ scrollTop: 0, duration: 200 })
  }
}

// 详情态重点床位分页（默认 5 床/页）
const hlPageSize = ref(5)
const hlCurrentPage = ref(1)
const hlTotalPages = computed(() => Math.max(1, Math.ceil((parsedReport.value.highlightBeds || []).length / hlPageSize.value)))
const pagedHighlightBeds = computed(() => {
  const list = parsedReport.value.highlightBeds || []
  const safe = Math.min(hlCurrentPage.value, hlTotalPages.value)
  const start = (safe - 1) * hlPageSize.value
  return list.slice(start, start + hlPageSize.value)
})
function setHlPageSize(size) {
  if (hlPageSize.value === size) return
  hlPageSize.value = size
  hlCurrentPage.value = 1
}
function changeHlPage(delta) {
  const target = hlCurrentPage.value + delta
  if (target >= 1 && target <= hlTotalPages.value) {
    hlCurrentPage.value = target
  }
}

/**
 * 将后端汇总的交班报告文本解析为结构化区块：
 * - 重点床位（含【警示】/【重点】/【待办】/★）置顶高亮；
 * - 常规床位可折叠，突出接班核心信息。
 */
const parsedReport = computed(() => {
  const raw = current.value?.reportText || ''
  if (!raw || !raw.includes('逐床交班重点')) {
    return { structured: false, summaryItems: [], highlightBeds: [], normalBeds: [], specialText: '' }
  }
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const summaryItems = []
  const highlightBeds = []
  const normalBeds = []
  const specialLines = []
  let section = ''

  for (const line of lines) {
    if (line.startsWith('一、病区概况')) {
      section = 'summary'
      continue
    }
    if (line.startsWith('二、逐床交班重点')) {
      section = 'beds'
      continue
    }
    if (line.startsWith('三、特殊事项')) {
      section = 'special'
      continue
    }

    if (section === 'summary') {
      const cleanLine = line.replace(/。$/, '')
      const parts = cleanLine.split('；').map((s) => s.trim()).filter(Boolean)
      for (const p of parts) {
        const idx = p.indexOf('：')
        if (idx > 0) {
          summaryItems.push({ label: p.slice(0, idx), value: p.slice(idx + 1) })
        } else {
          summaryItems.push({ label: '', value: p })
        }
      }
    } else if (section === 'beds') {
      if (line.startsWith('（暂无')) continue
      const isStar = line.startsWith('★')
      const bodyLine = isStar ? line.replace(/^★\s*/, '') : line
      const colonIdx = bodyLine.indexOf('：')
      if (colonIdx <= 0) continue
      const header = bodyLine.slice(0, colonIdx).trim()
      const content = bodyLine.slice(colonIdx + 1).trim()
      const hParts = header.split(/\s+/)
      const bedNo = hParts[0] || header
      const patientName = hParts.slice(1).join(' ')

      const segs = content.split('；').map((s) => s.trim()).filter(Boolean)
      const alerts = []
      const reds = []
      const todos = []
      const bases = []

      for (const seg of segs) {
        if (seg.startsWith('【警示】')) {
          alerts.push(seg.replace(/^【警示】/, '').trim())
        } else if (seg.startsWith('【重点】')) {
          reds.push(seg.replace(/^【重点】/, '').trim())
        } else if (seg.startsWith('★')) {
          reds.push(seg.replace(/^★\s*/, '').trim())
        } else if (seg.startsWith('【待办】')) {
          todos.push(seg.replace(/^【待办】/, '').trim())
        } else {
          bases.push(seg)
        }
      }

      const bedObj = {
        isStar,
        bedNo,
        patientName,
        alerts,
        reds,
        todos,
        baseText: bases.join(' · ')
      }
      if (isStar || alerts.length || reds.length || todos.length) {
        highlightBeds.push(bedObj)
      } else {
        normalBeds.push(bedObj)
      }
    } else if (section === 'special') {
      specialLines.push(line)
    }
  }

  return {
    structured: true,
    summaryItems,
    highlightBeds,
    normalBeds,
    specialText: specialLines.join('\n')
  }
})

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

const splitShiftLabel = (label) => {
  const raw = String(label || '').trim()
  const m = raw.match(/^(.+?)\s*[（(]([^）)]+)[）)]$/)
  if (m) {
    return { name: m[1].trim(), time: m[2].trim() }
  }
  return { name: raw, time: '' }
}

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
    hlCurrentPage.value = 1
    showNormalBeds.value = false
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
    const bedNos = data && data.handoverBedNos ? `（${data.handoverBedNos}）` : ''
    const msg = bedCount > 0
      ? `已完成手写签名接班，已自动移交 ${bedCount} 张床位${bedNos}。`
      : '已完成手写签名接班，签名已归档留痕。'
    uni.showModal({
      title: '接班完成',
      content: msg,
      showCancel: false,
      confirmText: '返回首页',
      success: () => {
        uni.switchTab({ url: '/pages/index/index' })
      }
    })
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
  gap: 16rpx;
}
.p-title {
  flex: 1;
  min-width: 0;
  font-size: 31rpx;
  font-weight: 700;
  color: #111827;
}
.p-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  white-space: nowrap;
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1.2;
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
}
.p-tags-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 12rpx;
}
.p-ward-tag {
  display: inline-flex;
  align-items: center;
  padding: 4rpx 14rpx;
  border-radius: 10rpx;
  background: #eff6ff;
  border: 1rpx solid #dbeafe;
  color: #1677ff;
  font-size: 23rpx;
  font-weight: 600;
}
.p-time-tag {
  display: inline-flex;
  align-items: center;
  padding: 4rpx 12rpx;
  border-radius: 10rpx;
  background: #f1f5f9;
  color: #475569;
  font-size: 22rpx;
  font-weight: 500;
}
.p-count-txt {
  font-size: 23rpx;
  color: #64748b;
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
  gap: 16rpx;
}
.s-head-main {
  flex: 1;
  min-width: 0;
}
.s-title {
  display: block;
  font-size: 33rpx;
  font-weight: 700;
  line-height: 1.35;
}
.s-ward-wrap {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 12rpx;
}
.s-ward {
  display: inline-flex;
  align-items: center;
  padding: 6rpx 18rpx;
  border-radius: 24rpx;
  background: rgba(255, 255, 255, 0.94);
  color: #0958d9;
  font-size: 24rpx;
  font-weight: 700;
  line-height: 1.25;
  box-shadow: 0 2rpx 8rpx rgba(9, 88, 217, 0.18);
}
.s-shift-time {
  display: inline-flex;
  align-items: center;
  padding: 6rpx 16rpx;
  border-radius: 24rpx;
  background: rgba(255, 255, 255, 0.18);
  border: 1rpx solid rgba(255, 255, 255, 0.3);
  color: #ffffff;
  font-size: 22rpx;
  font-weight: 500;
  line-height: 1.25;
  white-space: nowrap;
}
.s-status {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  white-space: nowrap;
  font-size: 23rpx;
  font-weight: 600;
  line-height: 1.2;
  padding: 8rpx 18rpx;
  border-radius: 24rpx;
  background: rgba(255, 255, 255, 0.22);
  border: 1rpx solid rgba(255, 255, 255, 0.35);
  color: #ffffff;
}
.s-status.ok {
  background: #ffffff;
  border-color: #ffffff;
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

/* ---------- 结构化交班报告排版 ---------- */
.report-badge {
  margin-left: auto;
  font-size: 22rpx;
  font-weight: 600;
  color: #dc2626;
  background: #fef2f2;
  border: 1rpx solid #fecaca;
  padding: 4rpx 14rpx;
  border-radius: 20rpx;
}
.rp-section {
  margin-top: 18rpx;
}
.rp-section:first-child {
  margin-top: 0;
}
.rp-sec-title {
  font-size: 26rpx;
  font-weight: 700;
  color: #1e293b;
  margin-bottom: 12rpx;
}
.rp-sec-title.highlight-title {
  color: #b91c1c;
}
.rp-summary-list {
  background: #f8fafc;
  border-radius: 14rpx;
  padding: 14rpx 18rpx;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.rp-summary-row {
  display: flex;
  align-items: flex-start;
  gap: 10rpx;
  font-size: 24rpx;
  line-height: 1.5;
}
.rp-sum-label {
  flex-shrink: 0;
  font-size: 21rpx;
  font-weight: 600;
  color: #1d4ed8;
  background: #eff6ff;
  padding: 2rpx 12rpx;
  border-radius: 8rpx;
}
.rp-sum-val {
  flex: 1;
  color: #334155;
}
.rp-bed-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}
.rp-bed-card {
  background: #ffffff;
  border: 1rpx solid #e2e8f0;
  border-left: 8rpx solid #f97316;
  border-radius: 14rpx;
  padding: 16rpx 18rpx;
}
.rp-bed-card.star {
  border-left-color: #dc2626;
  background: #fffafa;
}
.rp-bed-head {
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin-bottom: 10rpx;
}
.rp-star {
  color: #dc2626;
  font-size: 28rpx;
}
.rp-bed-no {
  font-size: 26rpx;
  font-weight: 700;
  color: #1677ff;
  background: #edf4ff;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
}
.rp-bed-name {
  font-size: 29rpx;
  font-weight: 700;
  color: #111827;
}
.rp-highlights {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  margin-bottom: 8rpx;
}
.rp-hl-line {
  display: flex;
  align-items: flex-start;
  gap: 10rpx;
  padding: 8rpx 12rpx;
  border-radius: 10rpx;
  font-size: 24rpx;
  line-height: 1.45;
}
.rp-hl-line.alert,
.rp-hl-line.red {
  background: #fef2f2;
}
.rp-hl-line.todo {
  background: #fffbeb;
}
.rp-pill {
  flex-shrink: 0;
  font-size: 20rpx;
  font-weight: 700;
  padding: 2rpx 10rpx;
  border-radius: 6rpx;
  line-height: 1.4;
}
.rp-pill.red {
  background: #dc2626;
  color: #ffffff;
}
.rp-pill.red-outline {
  background: #fee2e2;
  color: #b91c1c;
}
.rp-pill.orange {
  background: #fef3c7;
  color: #b45309;
}
.rp-hl-txt {
  flex: 1;
  color: #991b1b;
  font-weight: 600;
}
.rp-hl-txt.orange {
  color: #92400e;
  font-weight: 500;
}
.rp-base-line {
  font-size: 23rpx;
  color: #64748b;
  line-height: 1.5;
  padding-top: 6rpx;
  border-top: 1rpx dashed #f1f5f9;
}
.rp-normal-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #f8fafc;
  border: 1rpx solid #e2e8f0;
  border-radius: 12rpx;
  padding: 16rpx 20rpx;
  font-size: 25rpx;
  color: #475569;
  font-weight: 500;
}
.rp-toggle-arrow {
  font-size: 23rpx;
  color: #1677ff;
}
.rp-normal-list {
  margin-top: 10rpx;
  background: #f8fafc;
  border-radius: 12rpx;
  padding: 8rpx 16rpx;
}
.rp-normal-row {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
  padding: 12rpx 0;
  border-bottom: 1rpx solid #eef2f6;
  font-size: 24rpx;
  line-height: 1.45;
}
.rp-normal-row:last-child {
  border-bottom: none;
}
.rp-nb-head {
  flex-shrink: 0;
  font-weight: 600;
  color: #1e293b;
  min-width: 140rpx;
}
.rp-nb-body {
  flex: 1;
  color: #64748b;
}
.rp-special-box {
  background: #fffbeb;
  border: 1rpx solid #fde68a;
  border-radius: 12rpx;
  padding: 14rpx 18rpx;
  font-size: 25rpx;
  color: #78350f;
  line-height: 1.6;
  white-space: pre-wrap;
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

/* ---------- 通用分页器 ---------- */
.rx-pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #ffffff;
  border-radius: 16rpx;
  padding: 16rpx 20rpx;
  margin-top: 12rpx;
  box-shadow: 0 4rpx 14rpx rgba(15, 23, 42, 0.04);
}
.rx-pagination.compact {
  background: #f8fafc;
  border: 1rpx solid #eef2f6;
  box-shadow: none;
  padding: 12rpx 16rpx;
  margin-top: 14rpx;
}
.rx-size-group {
  display: flex;
  align-items: center;
  gap: 8rpx;
}
.rx-label {
  font-size: 22rpx;
  color: #64748b;
}
.rx-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 22rpx;
  line-height: 1.2;
  color: #475569;
  background: #f1f5f9;
  padding: 8rpx 16rpx;
  border-radius: 20rpx;
  font-weight: 500;
}
.rx-chip.active {
  background: #1677ff;
  color: #ffffff;
  font-weight: 600;
}
.rx-nav-group {
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.rx-nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  margin: 0;
  padding: 0 20rpx;
  height: 52rpx;
  line-height: 1;
  font-size: 22rpx;
  color: #334155;
  background: #ffffff;
  border: 1rpx solid #e2e8f0;
  border-radius: 26rpx;
  white-space: nowrap;
}
.rx-nav-btn::after {
  border: none;
}
.rx-nav-btn[disabled] {
  color: #cbd5e1;
  background: #f8fafc;
}
.rx-indicator {
  font-size: 22rpx;
  color: #475569;
  font-weight: 600;
  min-width: 60rpx;
  text-align: center;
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
