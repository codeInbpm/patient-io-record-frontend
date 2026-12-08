<template>
  <view class="container">
    <!-- 自定义导航栏：标题在 iOS/Android 均完整显示 -->
    <CustomNavBar title="病人出入量详情" />

    <!-- 病患基本信息卡 -->
    <view class="patient-header" v-if="patient">
      <view class="title-row">
        <view class="title-left">
          <view class="bed-tag">{{ patient.bedNo }}</view>
          <view class="patient-identity">
            <text class="name">{{ patient.patientName }}</text>
            <text class="hospital-no">住院号 {{ patient.hospitalNo || '-' }}</text>
          </view>
        </view>
        <view class="header-duty-tag readonly" v-if="isArchiveReadonly">
          <text class="duty-dot"></text>
          <text>出区只读</text>
        </view>
        <view class="header-duty-tag duty" v-else-if="patient.isMyDuty">
          <text class="duty-dot"></text>
          <text>在管责任</text>
        </view>
        <view class="header-duty-tag readonly" v-else-if="userStore.isNurse && !userStore.isHeadNurse">
          <text class="duty-dot"></text>
          <text>仅查阅</text>
        </view>
      </view>
      <view class="detail-row">
        <text>科室病区：{{ patient.wardName }}</text>
        <text>责任护士：{{ patient.assignedNurseName || '暂未分配' }}</text>
      </view>
      <view class="diag-text">诊断：{{ patient.diagnosis || '暂无诊断' }}</view>

      <!-- 护理级别与一级护理附加状态：建档时录入，床边操作前先在这里确认 -->
      <view class="care-tags" v-if="careTags.length > 0">
        <text v-for="t in careTags" :key="t.key" :class="['care-tag', t.tone]">{{ t.label }}</text>
      </view>

      <view :class="['pulse-line', patient.isMissed ? 'warn' : '']">
        <text class="pulse-dot"></text>
        <text class="pulse-text">{{ lastRecordText }} · 今日已记录 {{ patient.todayRecordCount || 0 }} 笔</text>
      </view>
    </view>

    <StateView
      v-if="loadState === 'loading' && !patient"
      state="loading"
      :skeleton-rows="2"
    />
    <StateView
      v-else-if="loadState === 'error' && !patient"
      state="error"
      title="患者信息加载失败"
      desc="请检查网络后重试"
      @retry="loadData"
    />

    <!-- 从「患者说记错了」过来：把要改的那条摆在最前面，护士不用在流水里翻 -->
    <view class="correction-focus" v-if="focusItem">
      <view class="cf-head">
        <text class="cf-tag">患者反馈</text>
        <text class="cf-text">
          {{ formatTime(focusItem.recordTime) }} · {{ focusItem.itemName }} {{ focusItem.amount }}ml
        </text>
      </view>
      <text class="cf-reason">患者说：{{ focusReason || '这条记错了' }}</text>
      <view class="cf-actions">
        <text class="cf-btn danger" @tap="rejectCorrection(focusItem)">驳回，让患者重记</text>
        <text class="cf-btn primary" @tap="confirmCorrectionOk()">确认无误</text>
      </view>
    </view>

    <!-- 日期选择与导航 -->
    <view class="date-bar">
      <button class="date-nav-btn" size="mini" @tap="changeDate(-1)">前一天</button>
      <picker mode="date" :value="currentDate" :end="todayStr" @change="onDatePick">
        <view class="current-date-picker">
          <AppIcon name="calendar" :size="28" color="#2B6DE5" />
          <text class="date-text">{{ currentDate }}</text>
          <text class="today-tag" v-if="isToday">（当前周期）</text>
        </view>
      </picker>
      <button class="date-nav-btn" :class="{ disabled: isToday }" :disabled="isToday" size="mini" @tap="changeDate(1)">后一天</button>
    </view>
    <view class="period-bar" v-if="dailyData?.periodLabel">
      <text class="period-text">24小时统计周期：{{ dailyData.periodLabel }}</text>
    </view>

    <!-- 当日出入平衡大卡片 -->
    <view class="balance-card" v-if="dailyData">
      <view class="balance-overview">
        <view class="b-item in">
          <text class="b-label">总入量 (ml)</text>
          <text class="b-val">{{ dailyData.totalIntake || 0 }}</text>
        </view>
        <view class="b-item out">
          <text class="b-label">总出量 (ml)</text>
          <text class="b-val">{{ dailyData.totalOutput || 0 }}</text>
        </view>
        <!-- 规则2: 入量-出量差值>1000ml 标红 -->
        <view :class="['b-item', 'net', dailyData.isBalanceAlert ? 'bg-alert-red' : '']">
          <text class="b-label">净差值 (ml)</text>
          <text :class="['b-val', dailyData.isBalanceAlert ? 'alert-red-text' : ((dailyData.netBalance || 0) >= 0 ? 'pos' : 'neg')]">
            {{ (dailyData.netBalance || 0) > 0 ? '+' : '' }}{{ dailyData.netBalance || 0 }}
          </text>
          <text v-if="dailyData.isBalanceAlert" class="badge-tag-red">差值＞1000ml</text>
        </view>
      </view>

      <!-- 异常警示条 -->
      <view class="abnormal-banner" v-if="dailyData.isAbnormal">
        <AppIcon name="alert-triangle" :size="28" color="#FA5151" class="warn-icon-svg" />
        <text class="warn-msg">{{ dailyData.abnormalReason || '出入量异常预警' }}</text>
      </view>

      <!-- 分项折叠汇总 -->
      <view class="sub-breakdown">
        <view class="sub-row">
          <text class="sub-cell">口服: {{ dailyData.oralIntake || 0 }}ml</text>
          <!-- 规则3: 静脉输液>3000ml 标黄 -->
          <view :class="['sub-cell', dailyData.isIvAlert ? 'bg-alert-yellow text-warn' : '']">
            <text>输液: {{ dailyData.ivIntake || 0 }}ml</text>
            <text v-if="dailyData.isIvAlert" class="tag-warn-pill">＞3000</text>
          </view>
          <text class="sub-cell">鼻饲: {{ dailyData.nasogastricIntake || 0 }}ml</text>
        </view>
        <view class="sub-row">
          <!-- 规则1: 24h尿量<400ml 标红 -->
          <view :class="['sub-cell', dailyData.isUrineAlert ? 'bg-alert-red text-danger' : '']">
            <text>尿量: {{ dailyData.urineOutput || 0 }}ml</text>
            <text v-if="dailyData.isUrineAlert" class="tag-danger-pill">少尿</text>
          </view>
          <text class="sub-cell">大便: {{ dailyData.stoolOutput || 0 }}ml</text>
          <text class="sub-cell">减压/引流: {{ dailyData.drainageOutput || 0 }}ml</text>
        </view>
      </view>
    </view>

    <!-- 近 7 天趋势：让「平衡」从一个数字变成走向 -->
    <view class="trend-wrap">
      <TrendBars :data="trendData" />
    </view>

    <!-- 当日流水明细 -->
    <view class="timeline-section">
      <view class="timeline-header">
        <view class="section-title-wrap">
          <text class="section-title">当日出入记录流水</text>
          <text class="section-count">({{ timelineItems.length }}条)</text>
        </view>
        <view class="export-btn" @tap="handleExportExcel">
          <AppIcon name="download" :size="26" color="#07C160" />
          <text>导出Excel</text>
        </view>
      </view>

      <view class="timeline-list">
        <view 
          :id="'rec-' + item.category + '-' + item.id"
          :class="['timeline-card', item.alertLevel === 'red' ? 'item-alert-red' : (item.alertLevel === 'yellow' ? 'item-alert-yellow' : ''), isFocusItem(item) ? 'item-focus' : '']" 
          v-for="item in timelineItems" 
          :key="item.id + item.category"
        >
          <!-- 左侧满高彩色标识条 -->
          <view :class="['t-line-left', item.category.toLowerCase()]">
            <text class="cat-big">{{ item.category === 'INTAKE' ? '入' : '出' }}</text>
            <text class="cat-small">{{ item.category === 'INTAKE' ? '入量' : '出量' }}</text>
          </view>

          <!-- 中间核心数据区 -->
          <view class="t-line-main">
            <view class="t-line-title">
              <text class="item-name">{{ item.itemName }}</text>
              <view :class="['item-amount', item.category.toLowerCase()]">
                <text class="amount-num">{{ item.category === 'INTAKE' ? '' : '-' }}{{ item.amount }}</text>
                <text class="amount-unit">ml</text>
              </view>
            </view>
            <view class="t-line-sub">
              <text class="t-time">{{ formatTime(item.recordTime) }}</text>
              <text :class="['t-recorder', item.recorderRole === 'PATIENT' ? 'patient' : 'nurse']">
                {{ item.recorderText || (item.recorderRole === 'PATIENT' ? '患者本人录入' : (item.recorderName ? item.recorderName + '录入' : '护士录入')) }}
              </text>
              <text class="t-nature" v-if="item.natureOrColor">性状：{{ item.natureOrColor }}</text>
              <text class="t-reported" v-if="item.correctionStatus === 'PENDING'" @tap.stop="handleReportedTap(item)">患者说记错了 ›</text>
            </view>
            <view class="t-remark" v-if="item.remark">备注：{{ item.remark }}</view>
          </view>

          <!-- 右侧上下分栏 改 / 删 -->
          <view class="t-line-action" v-if="canRecord">
            <view class="edit-btn" @tap.stop="openEdit(item)">改</view>
            <view class="del-btn" @tap.stop="handleDelete(item)">删</view>
          </view>
        </view>

        <view class="empty-timeline" v-if="timelineItems.length === 0">
          <text>当日尚无出入量记录，请点击底部按钮录入</text>
        </view>
      </view>
    </view>

    <!-- 原子修订记录：支持改量、时间、性状与备注，并留存修订审计 -->
    <view class="modal-mask" v-if="showEditModal" @tap="showEditModal = false">
      <view class="edit-modal" @tap.stop>
        <text class="em-title">修订记录</text>
        <text class="em-sub">{{ editItem?.itemName }} · 原 {{ editItem?.amount }} ml</text>
        <view class="em-field">
          <text class="em-label">正确量 (ml) *</text>
          <input class="em-input" type="digit" v-model="editForm.amount" placeholder="输入正确量 (ml)" />
        </view>
        <view class="em-field">
          <text class="em-label">记录时间 *</text>
          <view class="em-time-row">
            <picker mode="date" :value="editForm.datePart" :end="todayStr" @change="editForm.datePart = $event.detail.value">
              <view class="em-picker">{{ editForm.datePart }}</view>
            </picker>
            <picker mode="time" :value="editForm.timePart" @change="editForm.timePart = $event.detail.value">
              <view class="em-picker">{{ editForm.timePart }}</view>
            </picker>
          </view>
        </view>
        <view class="em-field" v-if="editItem?.category === 'OUTPUT'">
          <text class="em-label">性状 / 颜色</text>
          <input class="em-input-sm" v-model="editForm.natureOrColor" placeholder="如：淡黄色清亮" />
        </view>
        <view class="em-field">
          <text class="em-label">备注</text>
          <input class="em-input-sm" v-model="editForm.remark" placeholder="选填" />
        </view>
        <view class="em-field">
          <text class="em-label">修订原因</text>
          <input class="em-input-sm" v-model="editForm.editReason" placeholder="如：称量核对修正、时间补正" />
        </view>
        <text class="em-hint">原位原子修订，自动刷新统计并留存修改前后审计记录</text>
        <view class="em-actions">
          <button class="em-btn cancel" @tap="showEditModal = false">取消</button>
          <button class="em-btn confirm" :loading="editing" @tap="submitEdit">确认修订</button>
        </view>
      </view>
    </view>

    <!-- 底部悬浮录入按钮 -->
    <view class="bottom-bar">
      <view class="readonly-tip-bar" v-if="isArchiveReadonly">
        <AppIcon name="shield-alert" :size="26" color="#999999" />
        <text>{{ archiveStatusText || '已出区归档' }} · 仅可查阅本科室历史记录，禁止后续操作</text>
      </view>
      <view class="readonly-tip-bar" v-else-if="userStore.isNurse && !userStore.isHeadNurse && !patient?.isMyDuty">
        <AppIcon name="info" :size="26" color="#2B6DE5" />
        <text>当前非您管辖负责床位，仅可查阅流水，无法录入</text>
      </view>
      <view class="btn-group-row" v-if="!isArchiveReadonly">
        <view 
          :class="['footer-btn', 'in-btn', canRecord ? '' : 'btn-disabled']" 
          @tap="handleGoRecord('intake')"
        >
          <view class="fb-main-row">
            <AppIcon name="plus" :size="28" color="#FFFFFF" />
            <text class="fb-main">记入量</text>
          </view>
          <text class="fb-sub">口服 / 输液 / 鼻饲</text>
        </view>
        <view 
          :class="['footer-btn', 'out-btn', canRecord ? '' : 'btn-disabled']" 
          @tap="handleGoRecord('output')"
        >
          <view class="fb-main-row">
            <AppIcon name="plus" :size="28" color="#FFFFFF" />
            <text class="fb-main">记出量</text>
          </view>
          <text class="fb-sub">尿量 / 大便 / 引流</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, nextTick } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { useUserStore } from '../../stores/user'
import CustomNavBar from '../../components/CustomNavBar.vue'
import { getPatientDetailApi } from '../../api/patient'
import {
  getDailyBalanceApi,
  deleteIntakeApi,
  deleteOutputApi,
  exportFluidRecordsExcel,
  getHistorySummariesApi,
  updateIntakeApi,
  updateOutputApi,
  handleCorrectionRequestApi,
  rejectCorrectionRequestApi
} from '../../api/record'
import { formatDate, formatTimeOnly, formatSinceLastRecord } from '../../utils/date'
import TrendBars from '../../components/TrendBars.vue'
import StateView from '../../components/StateView.vue'
import AppIcon from '../../components/common/AppIcon.vue'

const userStore = useUserStore()
const patientId = ref(null)
const patient = ref(null)
const currentDate = ref(formatDate())
const dailyData = ref(null)
const loadState = ref('loading')
const trendData = ref([])

const todayStr = computed(() => formatDate())
// 修正记录
const showEditModal = ref(false)
const editItem = ref(null)
const editForm = ref({
  amount: '',
  datePart: formatDate(),
  timePart: '08:00',
  natureOrColor: '',
  remark: '',
  editReason: ''
})
const editing = ref(false)

// 护理级别 + 一级护理附加状态（建档时录入，详情页只读展示）
const NURSING_LEVEL_TEXT = { SPECIAL: '特级护理', LEVEL_1: '一级护理', LEVEL_2: '二级护理', LEVEL_3: '三级护理' }
const careTags = computed(() => {
  const p = patient.value
  if (!p) return []
  const tags = []
  if (p.nursingLevel) {
    tags.push({ key: 'level', label: NURSING_LEVEL_TEXT[p.nursingLevel] || '护理级别', tone: 'level' })
  }
  if (p.nursingLevel === 'LEVEL_1') {
    if (p.ecgMonitoring === 1) tags.push({ key: 'ecg', label: '心电监测', tone: 'ecg' })
    if (p.criticallyIll === 1) tags.push({ key: 'critical', label: '告病危', tone: 'critical' })
    else if (p.seriouslyIll === 1) tags.push({ key: 'serious', label: '告病重', tone: 'serious' })
  }
  return tags
})

const lastRecordText = computed(() => {
  if (!patient.value) return ''
  return formatSinceLastRecord(patient.value.lastRecordTime, patient.value.hoursSinceLastRecord)
})

// 从「患者说记错了」跳进来时带着的那条记录
const focusRecordId = ref(null)
const focusCategory = ref('')
const focusReason = ref('')
const focusCorrectionId = ref(null)
const focusApplied = ref(false)

const focusItem = computed(() => {
  if (!focusRecordId.value) return null
  return timelineItems.value.find(
    it => String(it.id) === String(focusRecordId.value) && it.category === focusCategory.value
  ) || null
})

function isFocusItem(item) {
  return Boolean(focusItem.value) && String(item.id) === String(focusItem.value.id) && item.category === focusItem.value.category
}

// 滚到那条记录上，让护士一眼看到要改哪条
function applyFocus() {
  if (focusApplied.value || !focusRecordId.value) return
  const target = focusItem.value
  if (!target) {
    focusApplied.value = true
    uni.showToast({ title: '这条记录已被修改或撤销', icon: 'none' })
    return
  }
  focusApplied.value = true
  nextTick(() => {
    uni.pageScrollTo({
      selector: `#rec-${target.category}-${target.id}`,
      duration: 300,
      offsetTop: -100,
      fail: () => {}
    })
  })
}

// 护士看完认为记录本身没问题：直接把这条待核对请求关掉，不用回首页再点一遍
async function confirmCorrectionOk(requestId) {
  const id = typeof requestId === 'number' ? requestId : focusCorrectionId.value
  if (!id) {
    uni.showToast({ title: '没有待处理的核对请求', icon: 'none' })
    return
  }
  try {
    await handleCorrectionRequestApi(id)
    uni.showToast({ title: '已标记确认无误', icon: 'success' })
    focusRecordId.value = null
    focusCorrectionId.value = null
    focusReason.value = ''
    loadData()
  } catch (e) {
    console.error('标记核对失败', e)
  }
}

// 不走首页弹窗、直接进详情时，点流水上的「患者说记错了」也能就地判断
function handleReportedTap(item) {
  if (!canRecord.value) {
    uni.showToast({ title: '仅管辖护士可处理', icon: 'none' })
    return
  }
  uni.showActionSheet({
    itemList: ['记录没错，标记已核对', '驳回，让患者重新记'],
    success: (res) => {
      if (res.tapIndex === 0) {
        confirmCorrectionOk(item.correctionRequestId)
      } else {
        rejectCorrection(item)
      }
    }
  })
}

// 驳回：这条从当天出入量中移除，患者重新记。护士不代改，避免「谁录的谁负责」断掉
async function rejectCorrection(item) {
  const requestId = item?.correctionRequestId || focusCorrectionId.value
  if (!requestId) {
    uni.showToast({ title: '没有待处理的核对请求', icon: 'none' })
    return
  }
  const confirmed = await new Promise((resolve) => {
    uni.showModal({
      title: '驳回这条记录？',
      content: `【${item.itemName} ${item.amount}ml】会从出入量里移除，患者需要重新记一次。\n\n驳回后不可撤回。`,
      confirmText: '驳回',
      confirmColor: '#ff4d4f',
      success: (res) => resolve(res.confirm),
      fail: () => resolve(false)
    })
  })
  if (!confirmed) return
  try {
    await rejectCorrectionRequestApi(requestId)
    uni.showToast({ title: '已驳回，等患者重记', icon: 'none' })
    focusRecordId.value = null
    focusCorrectionId.value = null
    focusReason.value = ''
    loadData()
    loadTrend()
  } catch (e) {
    console.error('驳回失败', e)
    uni.showToast({ title: '驳回失败，请重试', icon: 'none' })
  }
}

const archiveReadonlyParam = ref(false)
const archiveWardId = ref(null)
const archiveStatusText = ref('')

const isArchiveReadonly = computed(() => {
  return archiveReadonlyParam.value || patient.value?.status === 2
})

const canRecord = computed(() => {
  if (isArchiveReadonly.value) return false
  if (userStore.isHeadNurse || userStore.isPatient) return true
  return Boolean(patient.value?.isMyDuty)
})

function handleGoRecord(type) {
  if (!canRecord.value) {
    uni.showToast({
      title: '您当前未管辖该床位，仅支持查询流水',
      icon: 'none'
    })
    return
  }
  goToRecord(type)
}

const isToday = computed(() => {
  return currentDate.value >= todayStr.value
})

const timelineItems = computed(() => {
  return dailyData.value?.items || []
})

function formatTime(str) {
  return formatTimeOnly(str)
}

async function loadData() {
  if (!patientId.value) return
  if (!patient.value) {
    loadState.value = 'loading'
  }
  try {
    const p = await getPatientDetailApi(patientId.value)
    patient.value = p

    const balance = await getDailyBalanceApi(patientId.value, currentDate.value, archiveWardId.value)
    dailyData.value = balance
    loadState.value = 'ready'
    applyFocus()
  } catch (e) {
    console.error(e)
    if (!patient.value) {
      loadState.value = 'error'
    }
  }
}

async function loadTrend() {
  if (!patientId.value) return
  try {
    const list = await getHistorySummariesApi(patientId.value, 7)
    trendData.value = (list || []).map(d => ({
      date: d.recordDate,
      intake: Number(d.totalIntake || 0),
      output: Number(d.totalOutput || 0)
    }))
  } catch (e) {
    console.error('加载趋势失败', e)
    trendData.value = []
  }
}

function onDatePick(e) {
  const picked = e.detail.value
  if (picked > todayStr.value) {
    uni.showToast({ title: '不能切换到未来日期', icon: 'none' })
    return
  }
  currentDate.value = picked
  loadData()
}

function changeDate(deltaDays) {
  const parts = String(currentDate.value).split('-').map(Number)
  const d = new Date(parts[0], parts[1] - 1, parts[2])
  d.setDate(d.getDate() + deltaDays)
  const nextDate = formatDate(d)
  if (nextDate > todayStr.value) {
    return
  }
  currentDate.value = nextDate
  loadData()
}

function goToRecord(type) {
  uni.navigateTo({
    url: `/pages/record/${type}?patientId=${patientId.value}`
  })
}

function handleExportExcel() {
  if (!patientId.value) return
  uni.showActionSheet({
    itemList: [
      `导出当日记录 (${currentDate.value})`,
      '导出近7天记录',
      '导出近30天记录'
    ],
    success: (res) => {
      let start = currentDate.value
      let end = currentDate.value
      const today = new Date(currentDate.value)
      if (res.tapIndex === 1) {
        const d7 = new Date(today)
        d7.setDate(d7.getDate() - 6)
        start = formatDate(d7)
      } else if (res.tapIndex === 2) {
        const d30 = new Date(today)
        d30.setDate(d30.getDate() - 29)
        start = formatDate(d30)
      }
      exportFluidRecordsExcel({
        patientIds: [patientId.value],
        startDate: start,
        endDate: end
      })
    }
  })
}

// 删除必须选原因，便于护士长事后追溯；非管辖床位严禁删除
function handleDelete(item) {
  if (!canRecord.value) {
    uni.showToast({ title: '仅管辖护士或护士长可删除记录', icon: 'none' })
    return
  }
  const reasons = ['录入错误（患者/时间不对）', '数量填错', '重复录入', '医生要求删除']
  uni.showActionSheet({
    itemList: reasons,
    success: (sheetRes) => {
      const reason = reasons[sheetRes.tapIndex]
      uni.showModal({
        title: '确认删除',
        content: `将删除【${item.itemName} ${item.amount}ml】\n删除原因：${reason}\n删除后会记录操作人与原因。`,
        confirmColor: '#ff4d4f',
        confirmText: '确认删除',
        success: async (res) => {
          if (!res.confirm) return
          try {
            if (item.category === 'INTAKE') {
              await deleteIntakeApi(item.id, reason)
            } else {
              await deleteOutputApi(item.id, reason)
            }
            uni.showToast({ title: '已删除并留痕', icon: 'none' })
            loadData()
            loadTrend()
          } catch (e) {
            console.error('删除失败', e)
          }
        }
      })
    }
  })
}

function openEdit(item) {
  if (!canRecord.value) {
    uni.showToast({ title: '仅管辖护士可修正记录', icon: 'none' })
    return
  }
  editItem.value = item
  const apiTime = toApiTime(item.recordTime)
  editForm.value = {
    amount: String(item.amount || ''),
    datePart: apiTime ? apiTime.substring(0, 10) : currentDate.value,
    timePart: apiTime ? apiTime.substring(11, 16) : formatTimeOnly(new Date()),
    natureOrColor: item.natureOrColor || '',
    remark: item.remark || '',
    editReason: ''
  }
  showEditModal.value = true
}

function toApiTime(value) {
  if (!value) return ''
  return String(value).replace('T', ' ').substring(0, 19)
}

async function submitEdit() {
  if (!editItem.value) return
  const amount = Number(editForm.value.amount)
  if (!amount || amount <= 0 || amount > 10000) {
    uni.showToast({ title: '请输入合理的量 (0~10000ml)', icon: 'none' })
    return
  }
  if (editForm.value.datePart > todayStr.value) {
    uni.showToast({ title: '记录日期不能晚于今天', icon: 'none' })
    return
  }

  editing.value = true
  const item = editItem.value
  const recordTime = `${editForm.value.datePart} ${editForm.value.timePart}:00`
  try {
    if (item.category === 'INTAKE') {
      await updateIntakeApi(item.id, {
        patientId: Number(patientId.value),
        intakeType: item.type || 'ORAL',
        subType: item.subType || item.type || 'CUSTOM',
        itemName: item.itemName,
        amount,
        recordTime,
        remark: editForm.value.remark || '',
        editReason: editForm.value.editReason || '护士核对修订'
      })
    } else {
      await updateOutputApi(item.id, {
        patientId: Number(patientId.value),
        outputType: item.type || 'URINE',
        amount,
        natureOrColor: editForm.value.natureOrColor || '',
        recordTime,
        remark: editForm.value.remark || '',
        editReason: editForm.value.editReason || '护士核对修订'
      })
    }
    uni.showToast({ title: '已原子修订并留痕', icon: 'success' })
    showEditModal.value = false
    loadData()
    loadTrend()
  } catch (e) {
    console.error('修订失败', e)
  } finally {
    editing.value = false
  }
}

onLoad((options) => {
  if (options.patientId) {
    patientId.value = options.patientId
  }
  if (options.readonly === '1') {
    archiveReadonlyParam.value = true
  }
  if (options.wardId) {
    archiveWardId.value = Number(options.wardId)
  }
  if (options.dischargeStatus) {
    archiveStatusText.value = decodeURIComponent(options.dischargeStatus)
  }
  // 带着患者反馈进来：定位到那条记录，日期也切到它所在的那天（可能是昨天）
  if (options.recordId) {
    focusRecordId.value = options.recordId
    focusCategory.value = options.category || 'INTAKE'
    focusReason.value = options.reason ? decodeURIComponent(options.reason) : ''
    focusCorrectionId.value = options.correctionId ? Number(options.correctionId) : null
  }
  if (options.date) {
    currentDate.value = options.date
  }
})

onShow(() => {
  loadData()
  if (trendData.value.length === 0) {
    loadTrend()
  }
})
</script>

<style>
.container {
  padding: 24rpx;
  padding-bottom: calc(200rpx + env(safe-area-inset-bottom));
}

.patient-header {
  background: #ffffff;
  border-radius: 22rpx;
  padding: 28rpx;
  box-shadow: 0 6rpx 20rpx rgba(15, 23, 42, 0.05);
  margin-bottom: 20rpx;
}

.title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  margin-bottom: 18rpx;
}

.title-left {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: stretch;
  gap: 18rpx;
}

.bed-tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: stretch;
  min-width: 96rpx;
  min-height: 84rpx;
  background: #edf4ff;
  color: #1677ff;
  font-weight: 700;
  padding: 0 18rpx;
  border-radius: 16rpx;
  font-size: 30rpx;
  line-height: 1;
  white-space: nowrap;
  flex-shrink: 0;
  box-sizing: border-box;
}

.patient-identity {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6rpx;
}

.name {
  font-size: 36rpx;
  font-weight: 700;
  color: #111827;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hospital-no {
  font-size: 25rpx;
  color: #64748b;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.header-duty-tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  flex-shrink: 0;
  white-space: nowrap;
  height: 48rpx;
  padding: 0 18rpx;
  border-radius: 12rpx;
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1;
}

.header-duty-tag .duty-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  flex-shrink: 0;
}

.header-duty-tag.duty {
  background: #ecfdf3;
  color: #15803d;
  border: 1rpx solid #d1fae5;
}

.header-duty-tag.duty .duty-dot {
  background: #22c55e;
}

.header-duty-tag.readonly {
  background: #f3f4f6;
  color: #6b7280;
  border: 1rpx solid #e5e7eb;
}

.header-duty-tag.readonly .duty-dot {
  background: #9ca3af;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  font-size: 25rpx;
  color: #4b5563;
  margin-bottom: 8rpx;
}

.fb-main {
  font-size: 28rpx;
  font-weight: 700;
  line-height: 1.25;
}

.fb-sub {
  font-size: 20rpx;
  opacity: 0.9;
  line-height: 1.2;
  margin-top: 2rpx;
}

.code {
  font-weight: bold;
  color: #1677ff;
  letter-spacing: 2rpx;
}

.diag-text {
  font-size: 24rpx;
  color: #8c8c8c;
}

/* 护理级别 / 附加状态标签 */
.care-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 14rpx;
}
.care-tag {
  font-size: 22rpx;
  font-weight: 600;
  line-height: 1;
  padding: 9rpx 16rpx;
  border-radius: 8rpx;
  border: 1rpx solid transparent;
}
.care-tag.level {
  background: #f2f4f7;
  border-color: #e4e7ec;
  color: #475467;
}
.care-tag.ecg {
  background: #e8f1ff;
  border-color: #c7ddfa;
  color: #1677ff;
}
.care-tag.serious {
  background: #fff4e6;
  border-color: #ffd591;
  color: #d46b08;
}
.care-tag.critical {
  background: #fff1f0;
  border-color: #ffb3b3;
  color: #cf1322;
  font-weight: 700;
}

.date-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
  background: #ffffff;
  border-radius: 12rpx;
  padding: 12rpx 20rpx;
}

.current-date-picker {
  display: flex;
  align-items: center;
  gap: 8rpx;
  font-size: 28rpx;
  font-weight: 600;
  color: #2B6DE5;
}

.date-text {
  margin: 0 4rpx;
  font-variant-numeric: tabular-nums;
}

.today-tag {
  font-size: 22rpx;
  color: #07C160;
}

.balance-card {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 28rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
  margin-bottom: 24rpx;
}

.balance-overview {
  display: flex;
  justify-content: space-around;
  text-align: center;
  border-bottom: 1rpx solid #EBEDF0;
  padding-bottom: 24rpx;
}

.b-label {
  font-size: 24rpx;
  color: #666666;
  display: block;
  margin-bottom: 8rpx;
}

.b-val {
  font-size: 40rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.b-item.in .b-val { color: #07C160; }
.b-item.out .b-val { color: #FAAD14; }
.b-val.pos { color: #2B6DE5; }
.b-val.neg { color: #FA5151; }

.abnormal-banner {
  background: #FFECEC;
  border: 1rpx solid #FFCCC7;
  color: #FA5151;
  border-radius: 8rpx;
  padding: 12rpx 18rpx;
  margin-top: 20rpx;
  font-size: 24rpx;
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.warn-icon-svg {
  flex-shrink: 0;
}

.fb-main-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
}

.sub-breakdown {
  margin-top: 20rpx;
  font-size: 24rpx;
  color: #595959;
}

.sub-row {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8rpx;
}

.timeline-section {
  background: #ffffff;
  border-radius: 22rpx;
  padding: 26rpx 24rpx;
  box-shadow: 0 4rpx 18rpx rgba(15, 23, 42, 0.04);
}

.timeline-header {
  margin-bottom: 22rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.section-title-wrap {
  display: flex;
  align-items: baseline;
  gap: 10rpx;
}

.section-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #111827;
}

.section-count {
  font-size: 25rpx;
  color: #94a3b8;
  font-weight: 500;
}

.export-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  background: #ffffff;
  color: #111827;
  border: 1rpx solid #e2e8f0;
  border-radius: 30rpx;
  font-size: 24rpx;
  font-weight: 600;
  padding: 0 22rpx;
  height: 58rpx;
  line-height: 1;
  margin: 0;
  white-space: nowrap;
}

.export-svg-icon {
  display: block;
  width: 26rpx;
  height: 26rpx;
  flex-shrink: 0;
}

.timeline-list {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.timeline-card {
  display: flex;
  align-items: stretch;
  background: #ffffff;
  border: 1rpx solid #edf2f7;
  border-radius: 20rpx;
  overflow: hidden;
  box-shadow: 0 2rpx 10rpx rgba(15, 23, 42, 0.03);
}

.t-line-left {
  width: 100rpx;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  padding: 18rpx 0;
}

.t-line-left.intake {
  background: linear-gradient(180deg, #5b7bf9 0%, #4263eb 100%);
  color: #ffffff;
}

.t-line-left.output {
  background: linear-gradient(180deg, #d25252 0%, #c04343 100%);
  color: #ffffff;
}

.cat-big {
  font-size: 38rpx;
  font-weight: 700;
  line-height: 1.1;
}

.cat-small {
  font-size: 20rpx;
  opacity: 0.9;
  line-height: 1.2;
}

.t-line-main {
  flex: 1;
  min-width: 0;
  padding: 20rpx 22rpx;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.t-line-title {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12rpx;
  margin-bottom: 10rpx;
}

.item-name {
  font-size: 31rpx;
  font-weight: 700;
  color: #111827;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-amount {
  display: inline-flex;
  align-items: baseline;
  gap: 4rpx;
  flex-shrink: 0;
}

.amount-num {
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1;
}

.amount-unit {
  font-size: 22rpx;
  font-weight: 600;
  opacity: 0.85;
}

.item-amount.intake { color: #4c6ef5; }
.item-amount.output { color: #c94a4a; }

.t-line-sub {
  font-size: 23rpx;
  color: #64748b;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
}

.t-time {
  color: #94a3b8;
}

.t-recorder.nurse {
  color: #4f6ef7;
  font-weight: 500;
  background: #eef2ff;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  font-size: 22rpx;
  line-height: 1.2;
}

.t-recorder.patient {
  color: #15803d;
  font-weight: 500;
  background: #ecfdf3;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  font-size: 22rpx;
  line-height: 1.2;
}

.t-nature {
  color: #4b5563;
}

.t-remark {
  font-size: 23rpx;
  color: #64748b;
  margin-top: 8rpx;
  line-height: 1.4;
}

.t-line-action {
  width: 84rpx;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  border-left: 1rpx solid #f1f5f9;
  background: #fafbfc;
}

.edit-btn,
.del-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26rpx;
  font-weight: 600;
  min-height: 62rpx;
}

.edit-btn {
  color: #374151;
  border-bottom: 1rpx solid #f1f5f9;
}

.del-btn {
  color: #c94a4a;
}

.pulse-line {
  display: flex;
  align-items: center;
  margin-top: 12rpx;
  background: #f7f9fc;
  border-radius: 10rpx;
  padding: 10rpx 16rpx;
}

.pulse-line.warn {
  background: #fff7e6;
  border: 1rpx solid #ffe58f;
}

.pulse-dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  background: #52c41a;
  margin-right: 10rpx;
}

.pulse-line.warn .pulse-dot {
  background: #fa8c16;
}

.pulse-text {
  font-size: 26rpx;
  color: #595959;
}

.trend-wrap {
  margin-bottom: 20rpx;
}

.modal-mask {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
}

.edit-modal {
  width: 84%;
  background: #ffffff;
  border-radius: 20rpx;
  padding: 36rpx 32rpx;
  display: flex;
  flex-direction: column;
}

.em-title {
  font-size: 34rpx;
  font-weight: bold;
  color: #1f2329;
  text-align: center;
}

.em-sub {
  font-size: 26rpx;
  color: #8c8c8c;
  text-align: center;
  margin: 12rpx 0 24rpx;
}

.em-input {
  height: 96rpx;
  border: 2rpx solid #d9d9d9;
  border-radius: 12rpx;
  padding: 0 24rpx;
  font-size: 40rpx;
  font-weight: bold;
  text-align: center;
  color: #1677ff;
}

.em-hint {
  font-size: 24rpx;
  color: #bfbfbf;
  margin-top: 14rpx;
  line-height: 1.5;
}

.em-actions {
  display: flex;
  gap: 20rpx;
  margin-top: 30rpx;
}

.em-btn {
  flex: 1;
  height: 84rpx;
  line-height: 84rpx;
  font-size: 30rpx;
  border-radius: 42rpx;
  margin: 0;
}

.em-btn.cancel {
  background: #f5f7fa;
  color: #595959;
}

.em-btn.confirm {
  background: #1677ff;
  color: #ffffff;
}

.empty-timeline {
  text-align: center;
  color: #8c8c8c;
  font-size: 26rpx;
  padding: 50rpx 0;
}

.bottom-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: #ffffff;
  padding: 16rpx 30rpx;
  padding-bottom: calc(20rpx + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  box-shadow: 0 -4rpx 16rpx rgba(0, 0, 0, 0.08);
}

.readonly-tip-bar {
  text-align: center;
  font-size: 22rpx;
  color: #fa8c16;
}

.btn-group-row {
  display: flex;
  gap: 20rpx;
}

.footer-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 14rpx 16rpx;
  border-radius: 44rpx;
  text-align: center;
  box-sizing: border-box;
}

.footer-btn.btn-disabled {
  background: #f5f5f5 !important;
  color: #bfbfbf !important;
  border: 1px solid #d9d9d9 !important;
}

.in-btn {
  background: #52c41a;
  color: #ffffff;
}

.out-btn {
  background: #fa8c16;
  color: #ffffff;
}

/* 临床智能预警高亮样式 (红底 / 黄底) */
.bg-alert-red {
  background-color: #fef0f0 !important;
}
.bg-alert-yellow {
  background-color: #fdf6ec !important;
}
.alert-red-text {
  color: #f56c6c !important;
  font-weight: bold;
}
.text-danger {
  color: #f56c6c !important;
  font-weight: bold;
}
.text-warn {
  color: #e6a23c !important;
  font-weight: bold;
}

.badge-tag-red {
  font-size: 18rpx;
  background-color: #f56c6c;
  color: #ffffff;
  padding: 2rpx 8rpx;
  border-radius: 8rpx;
  margin-top: 4rpx;
  display: inline-block;
}

.tag-warn-pill {
  font-size: 18rpx;
  background-color: #e6a23c;
  color: #ffffff;
  padding: 2rpx 6rpx;
  border-radius: 6rpx;
  margin-left: 6rpx;
}
.tag-danger-pill {
  font-size: 18rpx;
  background-color: #f56c6c;
  color: #ffffff;
  padding: 2rpx 6rpx;
  border-radius: 6rpx;
  margin-left: 6rpx;
}

.item-alert-red {
  background-color: #fef0f0 !important;
  border-left: 6rpx solid #f56c6c !important;
}
.item-alert-yellow {
  background-color: #fdf6ec !important;
  border-left: 6rpx solid #e6a23c !important;
}

/* 患者反馈了「记错了」：这条记录要先被看见、被处理 */
.correction-focus {
  background: #fffbe6;
  border: 2rpx solid #ffd591;
  border-radius: 16rpx;
  padding: 20rpx 24rpx;
  margin-bottom: 20rpx;
}
.cf-head {
  display: flex;
  align-items: center;
  margin-bottom: 10rpx;
}
.cf-tag {
  background: #fa8c16;
  color: #ffffff;
  font-size: 22rpx;
  padding: 2rpx 10rpx;
  border-radius: 6rpx;
  margin-right: 12rpx;
}
.cf-text {
  font-size: 28rpx;
  font-weight: bold;
  color: #262626;
}
.cf-reason {
  font-size: 26rpx;
  color: #d46b08;
  display: block;
  margin-bottom: 16rpx;
}
.cf-actions {
  display: flex;
}
.cf-btn {
  flex: 1;
  text-align: center;
  font-size: 26rpx;
  height: 76rpx;
  line-height: 76rpx;
  border-radius: 12rpx;
  box-sizing: border-box;
}
.cf-btn.ghost {
  background: #ffffff;
  color: #595959;
  border: 1rpx solid #d9d9d9;
  margin-right: 16rpx;
}
.cf-btn.danger {
  background: #fff1f0;
  color: #cf1322;
  border: 1rpx solid #ffccc7;
  margin-right: 16rpx;
}
.cf-btn.primary {
  background: #1677ff;
  color: #ffffff;
}

/* 高亮被反馈的那条流水 */
.item-focus {
  background-color: #fffdf5 !important;
  box-shadow: 0 0 0 3rpx #fa8c16;
  border-radius: 12rpx;
}

.t-reported {
  font-size: 22rpx;
  color: #d46b08;
  background: #fff7e6;
  padding: 2rpx 10rpx;
  border-radius: 6rpx;
  margin-left: 10rpx;
}

.period-bar {
  text-align: center;
  margin: -10rpx 0 18rpx;
}
.period-text {
  font-size: 22rpx;
  color: #595959;
  background: #f0f5ff;
  border: 1rpx solid #d6e4ff;
  padding: 6rpx 18rpx;
  border-radius: 20rpx;
}
.date-nav-btn.disabled {
  opacity: 0.45;
}
.em-field {
  margin-bottom: 18rpx;
  text-align: left;
}
.em-label {
  display: block;
  font-size: 24rpx;
  color: #595959;
  margin-bottom: 8rpx;
}
.em-time-row {
  display: flex;
  gap: 16rpx;
}
.em-picker {
  background: #fafafa;
  border: 1rpx solid #d9d9d9;
  border-radius: 10rpx;
  padding: 14rpx 22rpx;
  font-size: 26rpx;
  color: #262626;
}
.em-input-sm {
  width: 100%;
  height: 76rpx;
  line-height: 76rpx;
  background: #fafafa;
  border: 1rpx solid #d9d9d9;
  border-radius: 10rpx;
  padding: 0 20rpx;
  font-size: 26rpx;
  box-sizing: border-box;
}
</style>
