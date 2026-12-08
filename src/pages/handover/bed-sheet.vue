<template>
  <view class="sheet-page">
    <!-- 自定义导航栏：标题在 iOS/Android 均完整显示 -->
    <CustomNavBar title="电子活页交班本" />

    <!-- 顶部栏：日期 + 6班次切换 -->
    <view class="top-card">
      <view class="top-row">
        <picker mode="date" :value="dateStr" @change="onDateChange">
          <view class="date-pill">📅 {{ dateStr }} ▾</view>
        </picker>
        <view class="ward-tag">{{ wardName }}</view>
      </view>

      <scroll-view scroll-x class="shift-scroll" :show-scrollbar="false">
        <view class="shift-bar">
          <view
            v-for="s in shiftOptions"
            :key="s.code"
            class="shift-chip"
            :class="{ active: shiftCode === s.code }"
            @tap="switchShift(s.code)"
          >
            {{ s.label }}
          </view>
        </view>
      </scroll-view>

      <!-- 排班交接人联动 -->
      <view class="roster-row" v-if="sheet && sheet.roster">
        <text class="r-item">交班：{{ rosterNames(sheet.roster.currentDuty) }}</text>
        <text class="r-sep">→</text>
        <text class="r-item">接班：{{ rosterNames(sheet.roster.nextDuty) }}</text>
      </view>
    </view>

    <!-- 全病区速览（指标数字卡 + 可折叠床位分布，避免大段床号平铺糊屏） -->
    <view class="sum-card" v-if="sheet && sheet.summary">
      <view class="sum-kpi-grid">
        <view class="kpi-cell">
          <text class="kpi-num">{{ sheet.summary.totalPatients || 0 }}</text>
          <text class="kpi-label">在院人数</text>
        </view>
        <view class="kpi-cell">
          <text class="kpi-num red">{{ sheet.summary.pendingTodoCount || 0 }}</text>
          <text class="kpi-label">未完待办</text>
        </view>
        <view class="kpi-cell">
          <text class="kpi-num purple">{{ (sheet.summary.level1Beds || []).length }}</text>
          <text class="kpi-label">I级护理</text>
        </view>
        <view class="kpi-cell">
          <text class="kpi-num teal">{{ (sheet.summary.ioBeds || []).length }}</text>
          <text class="kpi-label">记出入量</text>
        </view>
      </view>

      <!-- 折叠明细：点击展开查看具体床号 -->
      <view class="sum-detail-list" v-if="summaryExpanded">
        <view class="sum-detail-row" v-if="(sheet.summary.newBeds || []).length">
          <text class="sd-badge blue">新入</text>
          <text class="sd-beds">{{ sheet.summary.newBeds.join('、') }}</text>
        </view>
        <view class="sum-detail-row" v-if="(sheet.summary.level1Beds || []).length">
          <text class="sd-badge purple">I级</text>
          <text class="sd-beds">{{ sheet.summary.level1Beds.join('、') }}</text>
        </view>
        <view class="sum-detail-row" v-if="(sheet.summary.ioBeds || []).length">
          <text class="sd-badge teal">出入量</text>
          <text class="sd-beds">{{ sheet.summary.ioBeds.join('、') }}</text>
        </view>
      </view>

      <view class="sum-foot-row">
        <view
          class="sum-toggle-btn"
          v-if="(sheet.summary.newBeds || []).length || (sheet.summary.level1Beds || []).length || (sheet.summary.ioBeds || []).length"
          @tap="summaryExpanded = !summaryExpanded"
        >
          <text>{{ summaryExpanded ? '收起床位明细 ▲' : '查看床位分布明细 ▼' }}</text>
        </view>
        <view v-else></view>
        <view class="sp-link" @tap="goSpecial">联动《每日特殊事项簿》 ›</view>
      </view>
    </view>

    <!-- 责任组过滤 + 仅看红字 -->
    <view class="filter-bar">
      <scroll-view scroll-x class="group-scroll" :show-scrollbar="false">
        <view class="group-tabs">
          <view class="g-tab" :class="{ active: !selectedGroupId }" @tap="selectGroup(null)">全部</view>
          <view
            v-for="g in dutyGroups"
            :key="g.id"
            class="g-tab"
            :class="{ active: selectedGroupId === g.id }"
            @tap="selectGroup(g.id)"
          >
            {{ g.groupName }}({{ g.bedRangeDesc }})
          </view>
        </view>
      </scroll-view>
      <view class="hl-btn" :class="{ on: onlyHighlight }" @tap="toggleOnlyHighlight">
        {{ onlyHighlight ? '● 仅红字/待办' : '○ 仅红字/待办' }}
      </view>
    </view>

    <!-- 逐床活页卡片（支持分页） -->
    <view class="bed-list" v-if="pagedBeds.length > 0">
      <view
        v-for="b in pagedBeds"
        :key="b.patientId"
        class="bed-card"
        :class="{ star: b.hasStar, warn: !b.hasStar && b.hasRedHighlight }"
      >
        <view class="card-head">
          <view class="head-left">
            <text v-if="b.hasStar" class="star-icon">★</text>
            <text class="bed-no">{{ b.bedNo }}</text>
            <text class="p-name">{{ b.patientName }}</text>
            <text v-if="b.isNew" class="new-badge">New</text>
          </view>
          <text class="diag-text">{{ b.diagnosis || '暂无诊断' }}</text>
        </view>

        <!-- 黑字底稿层 -->
        <view class="base-section">
          <text v-for="(t, i) in b.autoBaseTags" :key="'ab-' + i" class="base-chip">{{ t }}</text>
          <view v-for="n in b.baseNotes" :key="'bn-' + n.id" class="base-chip manual">
            <text>{{ n.content }}</text>
            <text class="chip-del" @tap.stop="handleDelete(n.id)">×</text>
          </view>
          <text v-if="b.autoBaseTags.length === 0 && b.baseNotes.length === 0" class="muted">常规护理</text>
        </view>

        <!-- 红字重点层（仅展示系统警示与手工红字） -->
        <view class="red-section" v-if="b.autoRedAlerts.length || b.redNotes.length">
          <view class="alert-row" v-if="b.autoRedAlerts.length">
            <text v-for="(a, i) in b.autoRedAlerts" :key="'al-' + i" class="alert-chip">{{ a }}</text>
          </view>

          <view v-for="n in b.redNotes" :key="'rn-' + n.id" class="red-line">
            <text class="star-tap" :class="{ on: n.isStar }" @tap.stop="handleToggleStar(n.id)">★</text>
            <text class="red-tag">红字</text>
            <text class="red-txt">{{ n.content }}</text>
            <view class="del-btn" @tap.stop="handleDelete(n.id)">×</view>
          </view>
        </view>

        <!-- 跨班待办层（独立暖橙分区，与红字明确区分） -->
        <view class="todo-section" v-if="b.todos.length">
          <view
            v-for="t in b.todos"
            :key="'td-' + t.id"
            class="todo-line"
            :class="{ done: t.status === 'DONE' }"
            @tap="handleToggleDone(t.id)"
          >
            <text class="chk">{{ t.status === 'DONE' ? '☑' : '☐' }}</text>
            <text class="todo-tag">待办</text>
            <text class="todo-txt">{{ t.content }}</text>
            <text class="done-by" v-if="t.status === 'DONE'">{{ t.doneByName }}</text>
            <view class="del-btn" @tap.stop="handleDelete(t.id)">×</view>
          </view>
        </view>

        <!-- 快捷操作 -->
        <view class="card-foot">
          <view class="f-btn red" @tap="openAdd(b, 'RED')">+ 记红字</view>
          <view class="f-btn orange" @tap="openAdd(b, 'TODO')">+ 加待办</view>
          <view class="f-btn gray" @tap="openAdd(b, 'BASE')">+ 底稿</view>
        </view>
      </view>

      <!-- 逐床列表分页器（默认 5 条/页，支持切换 5 / 10 / 20） -->
      <view class="bed-pagination" v-if="filteredBeds.length > 0">
        <view class="bp-size-group">
          <text class="bp-label">每页:</text>
          <text :class="['bp-chip', bedPageSize === 5 ? 'active' : '']" @tap="setBedPageSize(5)">5</text>
          <text :class="['bp-chip', bedPageSize === 10 ? 'active' : '']" @tap="setBedPageSize(10)">10</text>
          <text :class="['bp-chip', bedPageSize === 20 ? 'active' : '']" @tap="setBedPageSize(20)">20</text>
        </view>
        <view class="bp-nav-group">
          <button class="bp-nav-btn" size="mini" :disabled="bedCurrentPage <= 1" @tap="changeBedPage(-1)">上一页</button>
          <text class="bp-indicator">{{ bedCurrentPage }} / {{ bedTotalPages }}</text>
          <button class="bp-nav-btn" size="mini" :disabled="bedCurrentPage >= bedTotalPages" @tap="changeBedPage(1)">下一页</button>
        </view>
      </view>
    </view>

    <view class="empty-box" v-else>
      <text class="empty-txt">当前筛选条件下暂无在院病床记录</text>
    </view>

    <!-- 快捷录入弹窗 -->
    <view class="mask" v-if="showAddModal" @tap="showAddModal = false">
      <view class="modal-panel" @tap.stop>
        <view class="m-head">
          <text class="m-title">{{ addTarget.bedNo }} {{ addTarget.patientName }} · 记一条</text>
          <text class="m-close" @tap="showAddModal = false">✕</text>
        </view>

        <view class="type-row">
          <view class="t-btn" :class="{ active: addForm.noteType === 'RED' }" @tap="addForm.noteType = 'RED'">红字重点</view>
          <view class="t-btn" :class="{ active: addForm.noteType === 'TODO' }" @tap="addForm.noteType = 'TODO'">跨班待办</view>
          <view class="t-btn" :class="{ active: addForm.noteType === 'BASE' }" @tap="addForm.noteType = 'BASE'">黑字底稿</view>
        </view>

        <view class="quick-wrap">
          <text
            v-for="tag in activeQuickTags"
            :key="tag"
            class="q-tag"
            @tap="appendTag(tag)"
          >+ {{ tag }}</text>
        </view>

        <textarea
          v-if="!submitting"
          class="note-input"
          v-model="addForm.content"
          placeholder="点击上方快捷词，或手工输入交班速记..."
          maxlength="300"
          :fixed="true"
          :show-confirm-bar="false"
        />
        <view v-else class="note-input-static">{{ addForm.content || '正在保存…' }}</view>

        <view class="star-row" v-if="addForm.noteType !== 'BASE'" @tap="addForm.isStar = addForm.isStar ? 0 : 1">
          <text>{{ addForm.isStar ? '★ 已标为重点关注床位' : '☆ 标为重点关注床位（可选）' }}</text>
        </view>

        <view class="m-actions">
          <button class="btn-cancel" :disabled="submitting" @tap="showAddModal = false">取消</button>
          <button class="btn-ok" :disabled="submitting" @tap="submitAdd">
            {{ submitting ? '保存中…' : '保存' }}
          </button>
        </view>
      </view>
    </view>

    <!-- 底部常驻：责任护士直接提交本班交班 -->
    <view class="submit-footer">
      <button class="submit-handover-btn" @tap="openHandoverSubmitModal">
        提交本班交班（选接班护士）
      </button>
    </view>

    <!-- 弹窗：提交本班交班（自动关联排班下一班，支持单选/多选接班护士） -->
    <view class="mask" v-if="showSubmitModal" @tap="showSubmitModal = false">
      <view class="modal-panel" @tap.stop>
        <view class="m-head">
          <text class="m-title">提交本班交班</text>
          <text class="m-close" @tap="showSubmitModal = false">✕</text>
        </view>
        <view class="submit-meta-tip">
          班次：{{ currentShiftLabel }} · {{ dateStr }}（提交时自动汇总本页全部逐床活页记录）
        </view>

        <view class="sub-label">
          选择下一班接班护士（可多选，已按排班表自动预选）*
        </view>
        <view class="nurse-pick-grid" v-if="wardNurses.length > 0">
          <view
            v-for="n in wardNurses"
            :key="n.id"
            :class="['nurse-pick-chip', selectedReceiverIds.includes(n.id) ? 'active' : '']"
            @tap="toggleReceiver(n.id)"
          >
            <text>{{ n.realName }}</text>
            <text v-if="recommendedNextIds.includes(n.id)" class="rec-tag">排班</text>
          </view>
        </view>
        <view v-else class="muted" style="margin-bottom: 16rpx;">正在加载本病区在岗护士…</view>

        <view class="sub-label">给接班护士的重点叮嘱（选填）</view>
        <textarea
          v-if="!handoverSubmitting"
          class="note-input"
          v-model="handoverMemo"
          placeholder="例如：12床夜间密切关注尿量；7床明晨空腹采血…"
          maxlength="500"
          :fixed="true"
          :show-confirm-bar="false"
        />
        <view v-else class="note-input-static">{{ handoverMemo || '正在汇总活页交班本并提交…' }}</view>

        <view class="m-actions">
          <button class="btn-cancel" :disabled="handoverSubmitting" @tap="showSubmitModal = false">取消</button>
          <button class="btn-ok" :disabled="handoverSubmitting" @tap="confirmNurseSubmit">
            {{ handoverSubmitting ? '提交中…' : '确认提交交班' }}
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { onLoad, onShow, onPullDownRefresh } from '@dcloudio/uni-app'
import { useUserStore } from '../../stores/user'
import CustomNavBar from '../../components/CustomNavBar.vue'
import {
  getBedHandoverSheetApi,
  addBedHandoverNoteApi,
  toggleBedHandoverDoneApi,
  toggleBedHandoverStarApi,
  deleteBedHandoverNoteApi,
  nurseSubmitHandoverApi
} from '../../api/handover'
import { getNurseOptionsApi } from '../../api/nurse'

const userStore = useUserStore()

const shiftOptions = [
  { code: 'DAY_7', label: '日七班' },
  { code: 'NIGHT', label: '夜班' },
  { code: 'DAY', label: '日班' },
  { code: 'SPLIT', label: '两头班' },
  { code: 'MORNING', label: '早班' },
  { code: 'ELEVEN_7', label: '十一七' }
]

function todayStr() {
  const d = new Date()
  const p = (n) => (n < 10 ? '0' + n : '' + n)
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

const wardId = ref(userStore.userInfo?.wardId || 36)
const wardName = ref(userStore.userInfo?.wardName || '7#19B消化内科三病区')
const dateStr = ref(todayStr())
const shiftCode = ref('NIGHT')
const selectedGroupId = ref(null)
const onlyHighlight = ref(false)
const summaryExpanded = ref(false)
const sheet = ref(null)

// 逐床活页分页状态（默认 5 条/页，支持切换）
const bedPageSize = ref(5)
const bedCurrentPage = ref(1)

const dutyGroups = computed(() => sheet.value?.dutyGroups || [])
const currentShiftLabel = computed(() => {
  const hit = shiftOptions.find((s) => s.code === shiftCode.value)
  return hit ? hit.label : shiftCode.value
})

// 责任护士直接提交交班弹窗状态
const showSubmitModal = ref(false)
const handoverSubmitting = ref(false)
const wardNurses = ref([])
const selectedReceiverIds = ref([])
const handoverMemo = ref('')

const recommendedNextIds = computed(() => {
  const nextDuty = sheet.value?.roster?.nextDuty || []
  return nextDuty.map((n) => Number(n.nurseId || n.id)).filter((id) => id > 0)
})

async function openHandoverSubmitModal() {
  handoverMemo.value = ''
  showSubmitModal.value = true
  try {
    const res = await getNurseOptionsApi(wardId.value)
    const list = Array.isArray(res) ? res : []
    const myNurseId = Number(userStore.userInfo?.nurseId || userStore.userInfo?.bindRefId || 0)
    const myName = (userStore.userInfo?.realName || '').trim()
    // 排除当前交班人本人，避免误选自己给自己交班
    const others = list.filter((n) => {
      if (myNurseId && Number(n.id) === myNurseId) return false
      if (!myNurseId && myName && (n.realName || '').trim() === myName) return false
      return true
    })
    wardNurses.value = others.length > 0 ? others : list
  } catch (e) {
    wardNurses.value = []
  }
  const availableIds = new Set(wardNurses.value.map((n) => Number(n.id)))
  // 自动预选排班表里的下一班接班护士（排除本人）
  selectedReceiverIds.value = recommendedNextIds.value.filter((id) => availableIds.has(Number(id)))
}

function toggleReceiver(id) {
  const idx = selectedReceiverIds.value.indexOf(id)
  if (idx >= 0) {
    selectedReceiverIds.value.splice(idx, 1)
  } else {
    selectedReceiverIds.value.push(id)
  }
}

async function confirmNurseSubmit() {
  if (handoverSubmitting.value) return
  if (selectedReceiverIds.value.length === 0) {
    uni.showToast({ title: '请至少选择一位接班护士', icon: 'none' })
    return
  }
  handoverSubmitting.value = true
  uni.showLoading({ title: '正在提交交班…', mask: true })
  try {
    const res = await nurseSubmitHandoverApi({
      wardId: wardId.value,
      shiftDate: dateStr.value,
      shiftType: shiftCode.value,
      memo: handoverMemo.value.trim(),
      targetReceiverIds: selectedReceiverIds.value,
      useBedSheet: true
    })
    uni.hideLoading()
    showSubmitModal.value = false
    const names = res?.targetReceiverNames || '接班护士'
    uni.showModal({
      title: '交班提交成功',
      content: `已提交本班交班，等待「${names}」手写签名确认。`,
      showCancel: false,
      confirmText: '返回首页',
      success: () => {
        uni.switchTab({ url: '/pages/index/index' })
      }
    })
  } catch (e) {
    uni.hideLoading()
    uni.showToast({ title: e?.message || '提交交班失败', icon: 'none' })
  } finally {
    handoverSubmitting.value = false
  }
}
const filteredBeds = computed(() => {
  const list = sheet.value?.beds || []
  return onlyHighlight.value ? list.filter((b) => b.hasRedHighlight) : list
})

const bedTotalPages = computed(() => {
  return Math.max(1, Math.ceil(filteredBeds.value.length / bedPageSize.value))
})

const pagedBeds = computed(() => {
  const safePage = Math.min(bedCurrentPage.value, bedTotalPages.value)
  const start = (safePage - 1) * bedPageSize.value
  return filteredBeds.value.slice(start, start + bedPageSize.value)
})

function setBedPageSize(size) {
  if (bedPageSize.value === size) return
  bedPageSize.value = size
  bedCurrentPage.value = 1
}

function changeBedPage(delta) {
  const target = bedCurrentPage.value + delta
  if (target >= 1 && target <= bedTotalPages.value) {
    bedCurrentPage.value = target
    uni.pageScrollTo({ scrollTop: 0, duration: 200 })
  }
}

function toggleOnlyHighlight() {
  onlyHighlight.value = !onlyHighlight.value
  bedCurrentPage.value = 1
}

const rosterNames = (arr) => {
  if (!arr || arr.length === 0) return '未排班'
  return arr.map((n) => n.realName).join('、')
}

async function loadSheet() {
  if (!wardId.value) return
  try {
    sheet.value = await getBedHandoverSheetApi(
      wardId.value,
      dateStr.value,
      shiftCode.value,
      selectedGroupId.value
    )
  } finally {
    uni.stopPullDownRefresh()
  }
}

function onDateChange(e) {
  dateStr.value = e.detail.value
  bedCurrentPage.value = 1
  loadSheet()
}

function switchShift(code) {
  shiftCode.value = code
  bedCurrentPage.value = 1
  loadSheet()
}

function selectGroup(gid) {
  selectedGroupId.value = gid
  bedCurrentPage.value = 1
  loadSheet()
}

function goSpecial() {
  uni.navigateTo({ url: `/pages/handover/special-record?wardId=${wardId.value}&date=${dateStr.value}` })
}

// ===== 录入弹窗 =====
const showAddModal = ref(false)
const submitting = ref(false)
const addTarget = reactive({ patientId: 0, bedNo: '', patientName: '' })
const addForm = reactive({ noteType: 'RED', content: '', isStar: 0 })

const activeQuickTags = computed(() => {
  if (addForm.noteType === 'BASE') return sheet.value?.quickBaseTags || []
  return sheet.value?.quickRedTags || []
})

function openAdd(bed, type) {
  addTarget.patientId = bed.patientId
  addTarget.bedNo = bed.bedNo
  addTarget.patientName = bed.patientName
  addForm.noteType = type
  addForm.content = ''
  addForm.isStar = 0
  showAddModal.value = true
}

function appendTag(tag) {
  addForm.content = addForm.content ? `${addForm.content}，${tag}` : tag
}

async function submitAdd() {
  if (!addForm.content.trim()) {
    uni.showToast({ title: '请输入或点选内容', icon: 'none' })
    return
  }
  submitting.value = true
  try {
    await addBedHandoverNoteApi({
      wardId: wardId.value,
      patientId: addTarget.patientId,
      noteType: addForm.noteType,
      content: addForm.content.trim(),
      isStar: addForm.isStar,
      shiftDate: dateStr.value,
      shiftCode: shiftCode.value
    })
    showAddModal.value = false
    uni.showToast({ title: '已记录', icon: 'success' })
    loadSheet()
  } finally {
    submitting.value = false
  }
}

async function handleToggleDone(id) {
  await toggleBedHandoverDoneApi(id)
  loadSheet()
}

async function handleToggleStar(id) {
  await toggleBedHandoverStarApi(id)
  loadSheet()
}

function handleDelete(id) {
  if (!id) return
  uni.showModal({
    title: '删除确认',
    content: '确定删除这条交班记录吗？',
    success: async (res) => {
      if (res.confirm) {
        try {
          await deleteBedHandoverNoteApi(id)
          uni.showToast({ title: '已删除', icon: 'success' })
          await loadSheet()
        } catch (e) {
          uni.showToast({ title: e?.message || '删除失败，请重试', icon: 'none' })
        }
      }
    }
  })
}

onLoad((opts) => {
  if (opts?.wardId) wardId.value = Number(opts.wardId)
  if (opts?.date) dateStr.value = opts.date
})

onShow(() => {
  if (userStore.userInfo?.wardId) {
    wardId.value = userStore.userInfo.wardId
    wardName.value = userStore.userInfo.wardName || wardName.value
  }
  loadSheet()
})

onPullDownRefresh(() => {
  loadSheet()
})
</script>

<style scoped>
.sheet-page {
  min-height: 100vh;
  background: #f4f6fa;
  padding: 20rpx;
  box-sizing: border-box;
  padding-bottom: 160rpx;
}
.top-card {
  background: #fff;
  border-radius: 16rpx;
  padding: 20rpx;
  margin-bottom: 16rpx;
}
.top-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16rpx;
}
.date-pill {
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 26rpx;
  font-weight: 600;
  padding: 8rpx 20rpx;
  border-radius: 28rpx;
}
.ward-tag {
  font-size: 24rpx;
  color: #475569;
  font-weight: 500;
}
.shift-scroll {
  white-space: nowrap;
}
.shift-bar {
  display: inline-flex;
  gap: 12rpx;
}
.shift-chip {
  padding: 8rpx 22rpx;
  font-size: 24rpx;
  border-radius: 24rpx;
  background: #f1f5f9;
  color: #334155;
}
.shift-chip.active {
  background: #1677ff;
  color: #fff;
  font-weight: 600;
}
.roster-row {
  margin-top: 14rpx;
  padding-top: 12rpx;
  border-top: 1px dashed #e2e8f0;
  font-size: 23rpx;
  color: #475569;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
}
.r-sep {
  color: #1677ff;
  font-weight: 700;
}
.sum-card {
  background: #fff;
  border-radius: 18rpx;
  padding: 20rpx;
  margin-bottom: 16rpx;
  box-shadow: 0 2rpx 10rpx rgba(15, 23, 42, 0.04);
}
.sum-kpi-grid {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #f8fafc;
  border-radius: 14rpx;
  padding: 16rpx 8rpx;
}
.kpi-cell {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  position: relative;
}
.kpi-cell + .kpi-cell::before {
  content: '';
  position: absolute;
  left: 0;
  top: 16%;
  height: 68%;
  width: 1rpx;
  background: #e2e8f0;
}
.kpi-num {
  font-size: 34rpx;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.2;
}
.kpi-num.red { color: #dc2626; }
.kpi-num.purple { color: #7c3aed; }
.kpi-num.teal { color: #0d9488; }
.kpi-label {
  font-size: 21rpx;
  color: #64748b;
  margin-top: 6rpx;
}
.sum-detail-list {
  margin-top: 14rpx;
  padding-top: 12rpx;
  border-top: 1rpx dashed #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}
.sum-detail-row {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
}
.sd-badge {
  flex-shrink: 0;
  font-size: 20rpx;
  font-weight: 600;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  line-height: 1.3;
  min-width: 72rpx;
  text-align: center;
  box-sizing: border-box;
}
.sd-badge.blue { background: #dbeafe; color: #1d4ed8; }
.sd-badge.purple { background: #ede9fe; color: #6d28d9; }
.sd-badge.teal { background: #ccfbf1; color: #0f766e; }
.sd-beds {
  flex: 1;
  font-size: 23rpx;
  color: #334155;
  line-height: 1.5;
}
.sum-foot-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 14rpx;
  padding-top: 12rpx;
  border-top: 1rpx solid #f1f5f9;
}
.sum-toggle-btn {
  font-size: 22rpx;
  color: #64748b;
  background: #f1f5f9;
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
}
.sp-link {
  font-size: 23rpx;
  color: #1677ff;
  font-weight: 500;
}
.bed-pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #ffffff;
  border-radius: 16rpx;
  padding: 16rpx 20rpx;
  margin-top: 4rpx;
  box-shadow: 0 2rpx 10rpx rgba(15, 23, 42, 0.04);
}
.bp-size-group {
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.bp-label {
  font-size: 23rpx;
  color: #64748b;
}
.bp-chip {
  font-size: 22rpx;
  color: #475569;
  background: #f1f5f9;
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
  font-weight: 500;
}
.bp-chip.active {
  background: #1677ff;
  color: #ffffff;
  font-weight: 600;
}
.bp-nav-group {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.bp-nav-btn {
  margin: 0;
  padding: 0 18rpx;
  height: 52rpx;
  line-height: 52rpx;
  font-size: 22rpx;
  color: #334155;
  background: #f8fafc;
  border: 1rpx solid #e2e8f0;
  border-radius: 26rpx;
}
.bp-nav-btn::after {
  border: none;
}
.bp-nav-btn[disabled] {
  color: #cbd5e1;
  background: #f8fafc;
}
.bp-indicator {
  font-size: 23rpx;
  color: #475569;
  font-weight: 600;
  min-width: 64rpx;
  text-align: center;
}
.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 16rpx;
}
.group-scroll {
  flex: 1;
  width: 0;
  min-width: 0;
  white-space: nowrap;
}
.group-tabs {
  display: inline-flex;
  gap: 10rpx;
  padding-right: 12rpx;
}
.g-tab {
  display: inline-block;
  flex-shrink: 0;
  padding: 8rpx 18rpx;
  font-size: 23rpx;
  background: #fff;
  border-radius: 24rpx;
  color: #475569;
  white-space: nowrap;
}
.g-tab.active {
  background: #0f172a;
  color: #fff;
  font-weight: 600;
}
.hl-btn {
  font-size: 22rpx;
  padding: 8rpx 16rpx;
  border-radius: 24rpx;
  background: #fff;
  color: #64748b;
  flex-shrink: 0;
}
.hl-btn.on {
  background: #fef2f2;
  color: #dc2626;
  font-weight: 600;
}
.bed-list {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.bed-card {
  background: #fff;
  border-radius: 14rpx;
  padding: 20rpx;
  border-left: 8rpx solid #cbd5e1;
}
.bed-card.warn {
  border-left-color: #f97316;
}
.bed-card.star {
  border-left-color: #dc2626;
  background: #fffafa;
}
.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12rpx;
}
.head-left {
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.star-icon {
  color: #dc2626;
  font-size: 30rpx;
}
.bed-no {
  font-size: 30rpx;
  font-weight: 700;
  color: #0f172a;
}
.p-name {
  font-size: 28rpx;
  font-weight: 600;
  color: #1e293b;
}
.new-badge {
  font-size: 20rpx;
  background: #2563eb;
  color: #fff;
  padding: 2rpx 10rpx;
  border-radius: 6rpx;
}
.diag-text {
  font-size: 23rpx;
  color: #475569;
}
.base-section {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-bottom: 12rpx;
}
.base-chip {
  font-size: 22rpx;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
  background: #f1f5f9;
  color: #0f172a;
}
.base-chip.manual {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  background: #fff;
  border: 1px solid #94a3b8;
}
.chip-del {
  font-size: 26rpx;
  color: #64748b;
  line-height: 1;
  padding: 2rpx 6rpx;
}
.muted {
  font-size: 22rpx;
  color: #94a3b8;
}
.red-section {
  background: #fff5f5;
  border: 1px solid #fecaca;
  border-radius: 10rpx;
  padding: 12rpx 14rpx;
  margin-bottom: 12rpx;
}
.todo-section {
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 10rpx;
  padding: 12rpx 14rpx;
  margin-bottom: 12rpx;
}
.alert-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-bottom: 8rpx;
}
.alert-chip {
  font-size: 22rpx;
  padding: 4rpx 12rpx;
  border-radius: 6rpx;
  background: #fee2e2;
  color: #b91c1c;
  font-weight: 600;
}
.red-line, .todo-line {
  display: flex;
  align-items: center;
  gap: 10rpx;
  font-size: 25rpx;
  padding: 6rpx 0;
}
.star-tap {
  color: #cbd5e1;
  font-size: 28rpx;
}
.star-tap.on {
  color: #dc2626;
}
.red-tag {
  font-size: 20rpx;
  padding: 2rpx 8rpx;
  border-radius: 6rpx;
  background: #fee2e2;
  color: #dc2626;
  flex-shrink: 0;
}
.red-txt {
  flex: 1;
  color: #dc2626;
  font-weight: 600;
}
.del-btn {
  width: 48rpx;
  height: 48rpx;
  border-radius: 50%;
  background: rgba(148, 163, 184, 0.14);
  color: #64748b;
  font-size: 30rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.chk {
  font-size: 28rpx;
  color: #d97706;
}
.todo-tag {
  font-size: 20rpx;
  padding: 2rpx 8rpx;
  border-radius: 6rpx;
  background: #fef3c7;
  color: #b45309;
  flex-shrink: 0;
}
.todo-txt {
  flex: 1;
  color: #92400e;
  font-weight: 500;
}
.todo-line.done .todo-txt {
  text-decoration: line-through;
  color: #94a3b8;
  font-weight: 400;
}
.done-by {
  font-size: 21rpx;
  color: #94a3b8;
}
.card-foot {
  display: flex;
  justify-content: flex-end;
  gap: 14rpx;
}
.f-btn {
  font-size: 23rpx;
  padding: 8rpx 20rpx;
  border-radius: 24rpx;
}
.f-btn.red { background: #fef2f2; color: #dc2626; }
.f-btn.orange { background: #fff7ed; color: #c2410c; }
.f-btn.gray { background: #f1f5f9; color: #334155; }
.empty-box {
  text-align: center;
  padding: 120rpx 40rpx;
}
.empty-txt {
  font-size: 26rpx;
  color: #94a3b8;
}
.mask {
  position: fixed;
  left: 0; top: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: flex-end;
  z-index: 999;
}
.modal-panel {
  width: 100%;
  background: #fff;
  border-radius: 24rpx 24rpx 0 0;
  padding: 28rpx 24rpx 40rpx;
  box-sizing: border-box;
}
.m-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
}
.m-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #0f172a;
}
.m-close {
  font-size: 32rpx;
  color: #94a3b8;
}
.type-row {
  display: flex;
  gap: 12rpx;
  margin-bottom: 18rpx;
}
.t-btn {
  flex: 1;
  text-align: center;
  padding: 12rpx 0;
  font-size: 25rpx;
  border-radius: 10rpx;
  background: #f1f5f9;
  color: #475569;
}
.t-btn.active {
  background: #dc2626;
  color: #fff;
  font-weight: 600;
}
.quick-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-bottom: 18rpx;
  max-height: 220rpx;
  overflow-y: auto;
}
.q-tag {
  font-size: 22rpx;
  padding: 6rpx 14rpx;
  border-radius: 8rpx;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  color: #1e293b;
}
.note-input,
.note-input-static {
  width: 100%;
  height: 160rpx;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12rpx;
  padding: 16rpx;
  font-size: 26rpx;
  box-sizing: border-box;
  margin-bottom: 16rpx;
}
.note-input-static {
  color: #64748b;
  overflow: hidden;
  line-height: 1.5;
}
.star-row {
  font-size: 25rpx;
  color: #dc2626;
  margin-bottom: 20rpx;
}
.m-actions {
  display: flex;
  gap: 16rpx;
}
.btn-cancel {
  flex: 1;
  background: #f1f5f9;
  color: #334155;
  font-size: 28rpx;
}
.btn-ok {
  flex: 1;
  background: #1677ff;
  color: #fff;
  font-size: 28rpx;
}
.sheet-page {
  padding-bottom: calc(130rpx + env(safe-area-inset-bottom));
}
.submit-footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 18rpx 28rpx calc(18rpx + env(safe-area-inset-bottom));
  background: rgba(255, 255, 255, 0.96);
  border-top: 1rpx solid #e2e8f0;
  box-shadow: 0 -6rpx 20rpx rgba(15, 23, 42, 0.06);
  z-index: 90;
}
.submit-handover-btn {
  width: 100%;
  height: 84rpx;
  line-height: 84rpx;
  border-radius: 42rpx;
  background: linear-gradient(135deg, #2563eb, #1d4ed8);
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 600;
}
.submit-meta-tip {
  font-size: 23rpx;
  color: #475569;
  background: #f1f5f9;
  padding: 10rpx 14rpx;
  border-radius: 10rpx;
  margin-bottom: 18rpx;
}
.sub-label {
  font-size: 25rpx;
  font-weight: 600;
  color: #1e293b;
  margin-bottom: 12rpx;
}
.nurse-pick-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-bottom: 20rpx;
  max-height: 240rpx;
  overflow-y: auto;
}
.nurse-pick-chip {
  display: inline-flex;
  align-items: center;
  gap: 6rpx;
  padding: 10rpx 20rpx;
  border-radius: 999rpx;
  font-size: 25rpx;
  background: #f1f5f9;
  color: #334155;
  border: 2rpx solid #e2e8f0;
}
.nurse-pick-chip.active {
  background: #eff6ff;
  color: #1d4ed8;
  border-color: #2563eb;
  font-weight: 600;
}
.rec-tag {
  font-size: 20rpx;
  padding: 2rpx 8rpx;
  border-radius: 6rpx;
  background: #dcfce7;
  color: #15803d;
}
</style>
