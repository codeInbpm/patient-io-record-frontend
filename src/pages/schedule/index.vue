<template>
  <view class="schedule-page">
    <!-- 顶部蓝卡：身份、视图切换、周切换 -->
    <view class="hero-card">
      <view class="hero-top">
        <view class="nurse-meta">
          <text class="ward-name">{{ nurseInfo?.wardName || '所属病区' }}</text>
          <text class="nurse-sub" v-if="nurseInfo">
            {{ nurseInfo.realName }} · 工号 {{ nurseInfo.jobNumber }}
          </text>
        </view>
        <view class="view-switch">
          <view
            :class="['switch-btn', activeTab === 'my' ? 'active' : '']"
            @tap="switchTab('my')"
          >
            我的排班
          </view>
          <view
            :class="['switch-btn', activeTab === 'ward' ? 'active' : '']"
            @tap="switchTab('ward')"
          >
            病区排班
          </view>
        </view>
      </view>

      <view class="week-nav">
        <view class="nav-arrow" @tap="shiftWeek(-7)">‹ 上周</view>
        <view class="week-range" @tap="backToThisWeek">
          <text class="range-text">{{ weekRangeText }}</text>
          <text class="today-chip" v-if="!isCurrentWeek">回本周</text>
        </view>
        <view class="nav-arrow" @tap="shiftWeek(7)">下周 ›</view>
      </view>
    </view>

    <!-- 加载/错误态 -->
    <view class="state-box" v-if="loading && !days.length">
      <text class="state-text">正在同步后台排班数据...</text>
    </view>
    <view class="state-box" v-else-if="loadError">
      <text class="state-text error">{{ loadError }}</text>
      <button class="retry-btn" size="mini" @tap="loadData">重新加载</button>
    </view>

    <!-- ==================== 视图一：我的排班 ==================== -->
    <view class="my-view" v-else-if="activeTab === 'my'">
      <!-- 1. 本周 7 天条 -->
      <view class="week-strip">
        <view
          v-for="d in days"
          :key="d.date"
          :class="[
            'day-pill',
            selectedDate === d.date ? 'selected' : '',
            d.isToday ? 'today' : ''
          ]"
          @tap="selectDay(d.date)"
        >
          <text class="day-week">{{ d.weekLabel.replace('周', '') }}</text>
          <text class="day-num">{{ d.dayNum }}</text>
          <view
            class="day-shift-tag"
            v-if="d.myShift"
            :style="{
              backgroundColor: d.myShift.isWorkShift
                ? (d.myShift.color || '#1677ff')
                : '#eef1f6',
              color: d.myShift.isWorkShift ? '#ffffff' : '#64748b'
            }"
          >
            {{ d.myShift.shortName || d.myShift.shiftName }}
          </view>
          <view class="day-shift-tag empty" v-else>—</view>
        </view>
      </view>

      <!-- 2. 选中日期的我的班次卡 -->
      <view class="card shift-detail-card">
        <view class="card-header">
          <text class="card-title">{{ selectedDateTitle }}</text>
          <text class="sync-badge">已同步后台排班</text>
        </view>

        <view v-if="selectedShift && selectedShift.isWorkShift" class="work-shift-body">
          <view class="shift-main-row">
            <view
              class="shift-badge-lg"
              :style="{ backgroundColor: selectedShift.color || '#1677ff' }"
            >
              {{ selectedShift.shiftName }}
            </view>
            <view class="shift-time-block">
              <text class="shift-time">{{ selectedShift.timeDesc || '按排班时段' }}</text>
              <view class="shift-tags">
                <text class="mini-tag group" v-if="selectedShift.dutyGroupName">
                  {{ selectedShift.dutyGroupName }}
                </text>
                <text class="mini-tag bed" v-if="selectedShift.bedRange">
                  {{ selectedShift.bedRange }}床
                </text>
                <text class="mini-tag leader" v-if="selectedShift.isLeader">★ 当班负责人</text>
                <text class="mini-tag backup" v-if="selectedShift.isBackup">▲ 备班</text>
              </view>
            </view>
          </view>

          <view class="remark-line" v-if="selectedShift.remark">
            <text class="remark-label">排班备注：</text>
            <text class="remark-val">{{ selectedShift.remark }}</text>
          </view>

          <!-- 微信提醒预告条 -->
          <view class="remind-bar" v-if="selectedShift.remindAt">
            <text class="remind-icon">🔔</text>
            <text class="remind-text">
              微信提醒：{{ selectedShift.remindAt }}
              {{ selectedShift.earlyShiftAdjusted ? '（早班特殊优化：前晚提醒，避免凌晨打扰）' : `（上班前 ${remindHoursBefore} 小时自动推送）` }}
            </text>
          </view>
        </view>

        <view v-else class="rest-shift-body">
          <text class="rest-icon">{{ selectedShift ? '🌿' : '🗓️' }}</text>
          <view class="rest-info">
            <text class="rest-title">
              {{ selectedShift ? `当日${selectedShift.shiftName || '休假'}` : '当日暂未安排班次' }}
            </text>
            <text class="rest-desc">
              {{ selectedShift ? '无需交接班，好好休息' : '护士长排班后将自动同步到此处' }}
            </text>
          </view>
        </view>
      </view>

      <!-- 休息日展示最近一次上班预告 -->
      <view
        class="card next-work-card"
        v-if="(!selectedShift || !selectedShift.isWorkShift) && nextWorkShift"
        @tap="jumpToDate(nextWorkShift.scheduleDate)"
      >
        <view class="next-work-left">
          <text class="next-work-label">下一次上班预告</text>
          <text class="next-work-val">
            {{ nextWorkShift.scheduleDate }} · {{ nextWorkShift.shiftName }}（{{ nextWorkShift.timeDesc }}）
          </text>
          <text class="next-work-sub" v-if="nextWorkShift.remindAt">
            🔔 预计 {{ nextWorkShift.remindAt }} 微信提醒
          </text>
        </view>
        <text class="next-work-arrow">查看 ›</text>
      </view>

      <!-- 3. 核心：上一班 / 下一班交接人 -->
      <view class="handover-section" v-if="handover">
        <!-- 上一班 -->
        <view class="card neighbor-card prev">
          <view class="neighbor-header">
            <view class="neighbor-title-wrap">
              <text class="dir-pill prev">上一班</text>
              <text class="neighbor-title">交班给我的人</text>
            </view>
            <text class="neighbor-date">{{ handover.prevDate }}</text>
          </view>
          <text class="neighbor-rule">{{ handover.prevRule }}</text>

          <view class="nurse-list" v-if="handover.prevNurses && handover.prevNurses.length">
            <view
              class="nurse-row"
              v-for="n in handover.prevNurses"
              :key="`prev-${n.nurseId}-${n.shiftCode}`"
            >
              <view class="nurse-left">
                <view class="name-line">
                  <text class="n-name">{{ n.realName }}</text>
                  <text class="same-group-tag" v-if="n.sameGroup">同责任组</text>
                  <text class="leader-tag" v-if="n.isLeader">★负责人</text>
                </view>
                <text class="n-sub">
                  {{ n.shiftName }}{{ n.dutyGroupName ? ` · ${n.dutyGroupName}` : '' }}{{ n.bedRange ? ` (${n.bedRange}床)` : '' }}
                </text>
              </view>
              <view class="call-btn" v-if="n.phone" @tap="callNurse(n.phone)">
                📞 联系
              </view>
            </view>
          </view>
          <view class="empty-neighbor" v-else>
            <text>后台暂未录入上一班排班人员</text>
          </view>
        </view>

        <!-- 下一班 -->
        <view class="card neighbor-card next">
          <view class="neighbor-header">
            <view class="neighbor-title-wrap">
              <text class="dir-pill next">下一班</text>
              <text class="neighbor-title">我要交班给谁</text>
            </view>
            <text class="neighbor-date">{{ handover.nextDate }}</text>
          </view>
          <text class="neighbor-rule">{{ handover.nextRule }}</text>

          <view class="nurse-list" v-if="handover.nextNurses && handover.nextNurses.length">
            <view
              class="nurse-row"
              v-for="n in handover.nextNurses"
              :key="`next-${n.nurseId}-${n.shiftCode}`"
            >
              <view class="nurse-left">
                <view class="name-line">
                  <text class="n-name">{{ n.realName }}</text>
                  <text class="same-group-tag" v-if="n.sameGroup">同责任组</text>
                  <text class="leader-tag" v-if="n.isLeader">★负责人</text>
                </view>
                <text class="n-sub">
                  {{ n.shiftName }}{{ n.dutyGroupName ? ` · ${n.dutyGroupName}` : '' }}{{ n.bedRange ? ` (${n.bedRange}床)` : '' }}
                </text>
              </view>
              <view class="call-btn" v-if="n.phone" @tap="callNurse(n.phone)">
                📞 联系
              </view>
            </view>
          </view>
          <view class="empty-neighbor" v-else>
            <text>后台暂未录入下一班排班人员</text>
          </view>
        </view>

        <!-- 同班搭档 -->
        <view class="card neighbor-card peers" v-if="handover.peers && handover.peers.length">
          <view class="neighbor-header">
            <view class="neighbor-title-wrap">
              <text class="dir-pill peer">同班</text>
              <text class="neighbor-title">当班同事（{{ handover.peers.length }}人）</text>
            </view>
          </view>
          <view class="peer-chips">
            <view
              class="peer-chip"
              v-for="p in handover.peers"
              :key="`peer-${p.nurseId}`"
              @tap="p.phone && callNurse(p.phone)"
            >
              <text class="peer-name">{{ p.realName }}</text>
              <text class="peer-group" v-if="p.dutyGroupName">{{ p.dutyGroupName }}</text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- ==================== 视图二：病区整周排班 ==================== -->
    <view class="ward-view" v-else>
      <view class="card matrix-card">
        <view class="card-header">
          <text class="card-title">{{ wardMatrix?.wardName || '本病区' }} 排班总览</text>
          <text class="sync-badge">左右滑动查看全周</text>
        </view>

        <scroll-view scroll-x class="matrix-scroll" v-if="wardMatrix && wardMatrix.rows && wardMatrix.rows.length">
          <view class="matrix-table">
            <!-- 表头 -->
            <view class="m-row m-head">
              <view class="m-cell name-col">姓名</view>
              <view
                class="m-cell day-col"
                v-for="d in wardMatrix.days"
                :key="d.date"
                :class="{ 'is-today': d.isToday }"
              >
                <text class="mh-week">{{ d.weekLabel }}</text>
                <text class="mh-date">{{ d.shortDate }}</text>
              </view>
            </view>

            <!-- 护士行 -->
            <view
              class="m-row"
              v-for="row in wardMatrix.rows"
              :key="row.nurseId"
              :class="{ 'is-me': row.nurseId === wardMatrix.myNurseId }"
            >
              <view class="m-cell name-col">
                <text class="rn-name">{{ row.realName }}</text>
                <text class="me-tag" v-if="row.nurseId === wardMatrix.myNurseId">我</text>
              </view>
              <view
                class="m-cell day-col"
                v-for="d in wardMatrix.days"
                :key="`${row.nurseId}-${d.date}`"
                :class="{ 'is-today': d.isToday }"
              >
                <view
                  v-if="row.cells && row.cells[d.date]"
                  class="shift-pill-sm"
                  :style="{
                    backgroundColor: row.cells[d.date].isWorkShift
                      ? (row.cells[d.date].color || '#1677ff')
                      : '#f1f5f9',
                    color: row.cells[d.date].isWorkShift ? '#ffffff' : '#64748b'
                  }"
                >
                  <text class="sp-main">{{ row.cells[d.date].shortName || row.cells[d.date].shiftName }}</text>
                  <text class="sp-group" v-if="row.cells[d.date].dutyGroupName">
                    {{ row.cells[d.date].dutyGroupName }}
                  </text>
                </view>
                <text v-else class="sp-empty">-</text>
              </view>
            </view>
          </view>
        </scroll-view>
        <view class="empty-neighbor" v-else>
          <text>本周暂无排班数据</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onLoad, onPullDownRefresh } from '@dcloudio/uni-app'
import { getMyWeekScheduleApi, getWardWeekScheduleApi } from '../../api/schedule'

const activeTab = ref('my')
const loading = ref(false)
const loadError = ref('')

const weekStart = ref('')
const weekEnd = ref('')
const selectedDate = ref(formatLocalDate(new Date()))
const wardIdParam = ref(null)

const nurseInfo = ref(null)
const days = ref([])
const selectedShift = ref(null)
const handover = ref(null)
const nextWorkShift = ref(null)
const remindHoursBefore = ref(3)

const wardMatrix = ref(null)

function formatLocalDate(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function addDays(dateStr, delta) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + delta)
  return formatLocalDate(dt)
}

function getMondayOf(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  const dow = dt.getDay() || 7
  dt.setDate(dt.getDate() - (dow - 1))
  return formatLocalDate(dt)
}

const currentWeekMonday = getMondayOf(formatLocalDate(new Date()))

const isCurrentWeek = computed(() => {
  return !weekStart.value || weekStart.value === currentWeekMonday
})

const weekRangeText = computed(() => {
  if (!weekStart.value || !weekEnd.value) return '本周排班'
  return `${weekStart.value.slice(5)} 至 ${weekEnd.value.slice(5)}`
})

const selectedDateTitle = computed(() => {
  const today = formatLocalDate(new Date())
  const found = days.value.find(d => d.date === selectedDate.value)
  const wk = found ? ` ${found.weekLabel}` : ''
  if (selectedDate.value === today) {
    return `今日排班（${selectedDate.value.slice(5)}${wk}）`
  }
  return `${selectedDate.value.slice(5)}${wk} 排班`
})

async function loadMyWeek() {
  loading.value = true
  loadError.value = ''
  try {
    const params = { date: selectedDate.value }
    if (weekStart.value) params.weekStart = weekStart.value
    if (wardIdParam.value) params.wardId = wardIdParam.value
    const data = await getMyWeekScheduleApi(params)
    nurseInfo.value = data.nurse || null
    weekStart.value = data.weekStart || ''
    weekEnd.value = data.weekEnd || ''
    selectedDate.value = data.selectedDate || selectedDate.value
    selectedShift.value = data.selectedShift || null
    handover.value = data.handover || null
    nextWorkShift.value = data.nextWorkShift || null
    days.value = data.days || []
    if (data.remindHoursBefore) remindHoursBefore.value = data.remindHoursBefore
  } catch (e) {
    loadError.value = e?.message || '排班数据加载失败'
  } finally {
    loading.value = false
  }
}

async function loadWardWeek() {
  loading.value = true
  loadError.value = ''
  try {
    const params = {}
    if (weekStart.value) params.weekStart = weekStart.value
    if (wardIdParam.value) params.wardId = wardIdParam.value
    const data = await getWardWeekScheduleApi(params)
    wardMatrix.value = data
    if (data.weekStart) weekStart.value = data.weekStart
    if (data.weekEnd) weekEnd.value = data.weekEnd
  } catch (e) {
    loadError.value = e?.message || '病区排班加载失败'
  } finally {
    loading.value = false
  }
}

async function loadData() {
  if (activeTab.value === 'my') {
    await loadMyWeek()
  } else {
    await loadWardWeek()
  }
}

function switchTab(tab) {
  if (activeTab.value === tab) return
  activeTab.value = tab
  loadData()
}

function selectDay(dateStr) {
  if (selectedDate.value === dateStr) return
  selectedDate.value = dateStr
  loadMyWeek()
}

function shiftWeek(deltaDays) {
  const baseMonday = weekStart.value || currentWeekMonday
  const nextMonday = addDays(baseMonday, deltaDays)
  weekStart.value = nextMonday
  selectedDate.value = nextMonday === currentWeekMonday ? formatLocalDate(new Date()) : nextMonday
  loadData()
}

function backToThisWeek() {
  const today = formatLocalDate(new Date())
  weekStart.value = currentWeekMonday
  selectedDate.value = today
  loadData()
}

function jumpToDate(dateStr) {
  if (!dateStr) return
  selectedDate.value = dateStr
  weekStart.value = getMondayOf(dateStr)
  loadMyWeek()
}

function callNurse(phone) {
  if (!phone) return
  uni.makePhoneCall({ phoneNumber: String(phone) })
}

onLoad((opts) => {
  if (opts?.wardId) {
    wardIdParam.value = Number(opts.wardId)
  }
  loadMyWeek()
})

onPullDownRefresh(async () => {
  await loadData()
  uni.stopPullDownRefresh()
})
</script>

<style scoped>
.schedule-page {
  min-height: 100vh;
  background: #f4f6fa;
  padding: 20rpx 24rpx 48rpx;
  box-sizing: border-box;
}

.hero-card {
  background: linear-gradient(135deg, #1677ff 0%, #0958d9 100%);
  border-radius: 24rpx;
  padding: 28rpx 28rpx 22rpx;
  color: #ffffff;
  box-shadow: 0 10rpx 28rpx rgba(22, 119, 255, 0.22);
}

.hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.nurse-meta {
  display: flex;
  flex-direction: column;
}

.ward-name {
  font-size: 34rpx;
  font-weight: 700;
}

.nurse-sub {
  font-size: 24rpx;
  opacity: 0.88;
  margin-top: 6rpx;
}

.view-switch {
  display: flex;
  background: rgba(255, 255, 255, 0.18);
  border-radius: 36rpx;
  padding: 4rpx;
}

.switch-btn {
  padding: 10rpx 22rpx;
  font-size: 24rpx;
  border-radius: 32rpx;
  color: rgba(255, 255, 255, 0.9);
}

.switch-btn.active {
  background: #ffffff;
  color: #1677ff;
  font-weight: 600;
}

.week-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 24rpx;
  padding-top: 18rpx;
  border-top: 1rpx solid rgba(255, 255, 255, 0.2);
}

.nav-arrow {
  font-size: 26rpx;
  padding: 6rpx 16rpx;
  background: rgba(255, 255, 255, 0.16);
  border-radius: 24rpx;
}

.week-range {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.range-text {
  font-size: 28rpx;
  font-weight: 600;
}

.today-chip {
  font-size: 20rpx;
  padding: 4rpx 12rpx;
  border-radius: 20rpx;
  background: #faad14;
  color: #ffffff;
}

.state-box {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 80rpx 32rpx;
  margin-top: 24rpx;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20rpx;
}

.state-text {
  font-size: 28rpx;
  color: #64748b;
}

.state-text.error {
  color: #ef4444;
}

.retry-btn {
  background: #1677ff;
  color: #ffffff;
  border-radius: 32rpx;
}

/* 7 天条 */
.week-strip {
  display: flex;
  gap: 10rpx;
  margin-top: 22rpx;
  background: #ffffff;
  border-radius: 20rpx;
  padding: 16rpx 12rpx;
  box-shadow: 0 4rpx 16rpx rgba(15, 23, 42, 0.04);
}

.day-pill {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12rpx 4rpx;
  border-radius: 16rpx;
  border: 2rpx solid transparent;
}

.day-pill.today {
  background: #f0f7ff;
}

.day-pill.selected {
  border-color: #1677ff;
  background: #e6f4ff;
}

.day-week {
  font-size: 22rpx;
  color: #64748b;
}

.day-num {
  font-size: 30rpx;
  font-weight: 700;
  color: #1e293b;
  margin: 6rpx 0 8rpx;
}

.day-shift-tag {
  min-width: 52rpx;
  text-align: center;
  font-size: 20rpx;
  padding: 4rpx 8rpx;
  border-radius: 10rpx;
  font-weight: 600;
}

.day-shift-tag.empty {
  background: transparent;
  color: #cbd5e1;
}

/* 通用卡片 */
.card {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 26rpx;
  margin-top: 20rpx;
  box-shadow: 0 4rpx 16rpx rgba(15, 23, 42, 0.04);
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20rpx;
}

.card-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #0f172a;
}

.sync-badge {
  font-size: 22rpx;
  color: #1677ff;
  background: #e6f4ff;
  padding: 4rpx 14rpx;
  border-radius: 20rpx;
}

.shift-main-row {
  display: flex;
  align-items: center;
  gap: 22rpx;
}

.shift-badge-lg {
  min-width: 132rpx;
  height: 96rpx;
  border-radius: 18rpx;
  color: #ffffff;
  font-size: 32rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 18rpx;
}

.shift-time-block {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.shift-time {
  font-size: 28rpx;
  font-weight: 600;
  color: #1e293b;
}

.shift-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.mini-tag {
  font-size: 22rpx;
  padding: 4rpx 12rpx;
  border-radius: 10rpx;
}

.mini-tag.group {
  background: #e6f4ff;
  color: #1677ff;
  font-weight: 600;
}

.mini-tag.bed {
  background: #f0fdf4;
  color: #16a34a;
}

.mini-tag.leader {
  background: #fff7e6;
  color: #d46b08;
}

.mini-tag.backup {
  background: #f5f3ff;
  color: #7c3aed;
}

.remark-line {
  margin-top: 16rpx;
  font-size: 24rpx;
  color: #475569;
}

.remind-bar {
  margin-top: 18rpx;
  padding: 14rpx 18rpx;
  background: #fffbe6;
  border: 1rpx solid #ffe58f;
  border-radius: 14rpx;
  display: flex;
  align-items: flex-start;
  gap: 10rpx;
}

.remind-icon {
  font-size: 26rpx;
}

.remind-text {
  font-size: 23rpx;
  color: #8c6200;
  line-height: 1.5;
  flex: 1;
}

.rest-shift-body {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 12rpx 0;
}

.rest-icon {
  font-size: 54rpx;
}

.rest-info {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.rest-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #334155;
}

.rest-desc {
  font-size: 24rpx;
  color: #64748b;
}

.next-work-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: linear-gradient(90deg, #f0f7ff 0%, #ffffff 100%);
  border: 1rpx solid #bae0ff;
}

.next-work-left {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.next-work-label {
  font-size: 22rpx;
  color: #1677ff;
  font-weight: 600;
}

.next-work-val {
  font-size: 27rpx;
  font-weight: 600;
  color: #0f172a;
}

.next-work-sub {
  font-size: 22rpx;
  color: #64748b;
}

.next-work-arrow {
  font-size: 26rpx;
  color: #1677ff;
  font-weight: 600;
}

/* 上一班 / 下一班卡片 */
.neighbor-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10rpx;
}

.neighbor-title-wrap {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.dir-pill {
  font-size: 22rpx;
  font-weight: 700;
  padding: 4rpx 14rpx;
  border-radius: 20rpx;
  color: #ffffff;
}

.dir-pill.prev {
  background: #fa8c16;
}

.dir-pill.next {
  background: #16a34a;
}

.dir-pill.peer {
  background: #6366f1;
}

.neighbor-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #0f172a;
}

.neighbor-date {
  font-size: 24rpx;
  color: #64748b;
}

.neighbor-rule {
  display: block;
  font-size: 24rpx;
  color: #64748b;
  margin-bottom: 18rpx;
}

.nurse-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.nurse-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18rpx 20rpx;
  background: #f8fafc;
  border-radius: 14rpx;
  border: 1rpx solid #eef2f6;
}

.nurse-left {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.name-line {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.n-name {
  font-size: 30rpx;
  font-weight: 700;
  color: #0f172a;
}

.same-group-tag {
  font-size: 20rpx;
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
  background: #e6f4ff;
  color: #1677ff;
  font-weight: 600;
}

.leader-tag {
  font-size: 20rpx;
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
  background: #fff7e6;
  color: #d46b08;
}

.n-sub {
  font-size: 24rpx;
  color: #64748b;
}

.call-btn {
  font-size: 24rpx;
  color: #1677ff;
  background: #e6f4ff;
  padding: 10rpx 20rpx;
  border-radius: 28rpx;
  font-weight: 600;
}

.empty-neighbor {
  padding: 28rpx 0;
  text-align: center;
  font-size: 25rpx;
  color: #94a3b8;
}

.peer-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 10rpx;
}

.peer-chip {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 10rpx 18rpx;
  background: #f1f5f9;
  border-radius: 24rpx;
}

.peer-name {
  font-size: 25rpx;
  font-weight: 600;
  color: #1e293b;
}

.peer-group {
  font-size: 21rpx;
  color: #64748b;
}

/* 病区矩阵 */
.matrix-scroll {
  width: 100%;
}

.matrix-table {
  display: inline-block;
  min-width: 100%;
}

.m-row {
  display: flex;
  border-bottom: 1rpx solid #f1f5f9;
}

.m-row.m-head {
  background: #f8fafc;
  border-top: 1rpx solid #e2e8f0;
  border-bottom: 1rpx solid #e2e8f0;
}

.m-row.is-me {
  background: #f0f7ff;
}

.m-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 14rpx 6rpx;
  box-sizing: border-box;
}

.m-cell.name-col {
  width: 130rpx;
  flex-shrink: 0;
  border-right: 1rpx solid #f1f5f9;
  flex-direction: row;
  gap: 6rpx;
}

.m-cell.day-col {
  width: 112rpx;
  flex-shrink: 0;
}

.m-cell.day-col.is-today {
  background: rgba(22, 119, 255, 0.06);
}

.mh-week {
  font-size: 22rpx;
  font-weight: 600;
  color: #334155;
}

.mh-date {
  font-size: 20rpx;
  color: #94a3b8;
  margin-top: 2rpx;
}

.rn-name {
  font-size: 24rpx;
  font-weight: 600;
  color: #1e293b;
}

.me-tag {
  font-size: 18rpx;
  padding: 2rpx 6rpx;
  border-radius: 6rpx;
  background: #1677ff;
  color: #ffffff;
}

.shift-pill-sm {
  min-width: 86rpx;
  padding: 6rpx 8rpx;
  border-radius: 10rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.sp-main {
  font-size: 22rpx;
  font-weight: 600;
}

.sp-group {
  font-size: 18rpx;
  opacity: 0.9;
}

.sp-empty {
  color: #cbd5e1;
  font-size: 24rpx;
}
</style>
