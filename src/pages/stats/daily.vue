<template>
  <view class="container">
    <!-- 1. 未登录提示卡片 -->
    <view class="state-card" v-if="!userStore.token">
      <view class="state-icon">🔒</view>
      <text class="state-title">您尚未登录微信账号</text>
      <text class="state-desc">登录后即可查看病患出入量统计分析与明细流水。</text>
      <button class="state-btn" type="primary" @tap="goToLogin">前往微信登录</button>
    </view>

    <!-- 2. 未绑定身份提示卡片 -->
    <view class="state-card" v-else-if="!userStore.isBound">
      <view class="state-icon">🏥</view>
      <text class="state-title">未绑定临床身份</text>
      <text class="state-desc">请先完成医护工号或病患床位核验绑定，方可查看出入量分析。</text>
      <button class="state-btn" type="primary" @tap="goToBind">立即去绑定身份</button>
    </view>

    <!-- 3. 已登录且已绑定：多病患多维度出入量查询看板 -->
    <view v-else>
      <!-- 顶部多维筛选条件卡片 -->
      <view class="filter-panel">
        <view class="panel-header">
          <text class="panel-title">出入量多维综合查询</text>
          <view class="filter-toggle-btn" @tap="showFilterMore = !showFilterMore">
            <text>{{ showFilterMore ? '收起筛选' : '更多筛选' }}</text>
            <image
              :class="['toggle-chevron', showFilterMore ? 'up' : '']"
              src="/static/icons/chevron-down.svg"
              mode="aspectFit"
            />
          </view>
        </view>

        <!-- 1) 病患范围选择（支持多选/全选） -->
        <view class="filter-row" v-if="!userStore.isPatient">
          <text class="filter-label">查询病患：</text>
          <view class="patient-select-box" @tap="openPatientModal">
            <text class="patient-select-text">{{ selectedPatientsDisplayText }}</text>
            <view class="patient-select-arrow">
              <image class="inline-svg-icon" src="/static/icons/checkbox-gray.svg" mode="aspectFit" />
              <text>勾选病患</text>
            </view>
          </view>
        </view>

        <!-- 护士默认只看「我负责」，避免一进来就是全病区几十人 -->
        <view class="scope-row" v-if="!userStore.isPatient && !userStore.isHeadNurse">
          <text
            :class="['scope-chip', scopeMode === 'my' ? 'active' : '']"
            @tap="setScope('my')"
          >我负责 ({{ myPatientCount }})</text>
          <text
            :class="['scope-chip', scopeMode === 'all' ? 'active' : '']"
            @tap="setScope('all')"
          >全病区 ({{ patientCandidates.length }})</text>
        </view>

        <!-- 2) 时间周期快捷与范围选择 -->
        <view class="time-section">
          <view class="segmented-control">
            <view 
              :class="['seg-item', activeDateRange === 'today' ? 'active' : '']" 
              @tap="setDateRangePreset('today')"
            >今日</view>
            <view 
              :class="['seg-item', activeDateRange === '3days' ? 'active' : '']" 
              @tap="setDateRangePreset('3days')"
            >近3天</view>
            <view 
              :class="['seg-item', activeDateRange === '7days' ? 'active' : '']" 
              @tap="setDateRangePreset('7days')"
            >近7天</view>
            <view 
              :class="['seg-item', activeDateRange === '30days' ? 'active' : '']" 
              @tap="setDateRangePreset('30days')"
            >近30天</view>
            <view 
              :class="['seg-item', activeDateRange === 'custom' ? 'active' : '']" 
              @tap="switchToCustomDate"
            >自定义</view>
          </view>

          <!-- 自定义日期起止选择 -->
          <view class="custom-date-container" v-if="activeDateRange === 'custom'">
            <picker mode="date" :value="startDate" @change="onStartDateChange">
              <view class="picker-pill">
                <text class="p-tip">开始:</text>
                <text class="p-date">{{ startDate }}</text>
                <text class="p-icon">📅</text>
              </view>
            </picker>
            <text class="range-arrow">→</text>
            <picker mode="date" :value="endDate" @change="onEndDateChange">
              <view class="picker-pill">
                <text class="p-tip">结束:</text>
                <text class="p-date">{{ endDate }}</text>
                <text class="p-icon">📅</text>
              </view>
            </picker>
          </view>
        </view>

        <!-- 3) 展开更多筛选条件 -->
        <view class="extra-filters" v-if="showFilterMore">
          <!-- 出入分类 -->
          <view class="filter-row">
            <text class="filter-label">出入类型：</text>
            <view class="option-chips">
              <text 
                :class="['opt-chip', filterCategory === 'ALL' ? 'active' : '']"
                @tap="filterCategory = 'ALL'"
              >全部</text>
              <text 
                :class="['opt-chip', filterCategory === 'INTAKE' ? 'active' : '']"
                @tap="filterCategory = 'INTAKE'"
              >仅入量</text>
              <text 
                :class="['opt-chip', filterCategory === 'OUTPUT' ? 'active' : '']"
                @tap="filterCategory = 'OUTPUT'"
              >仅出量</text>
            </view>
          </view>

          <!-- 录入人身份筛选 -->
          <view class="filter-row">
            <text class="filter-label">录入身份：</text>
            <view class="option-chips">
              <text 
                :class="['opt-chip', filterRecorderRole === 'ALL' ? 'active' : '']"
                @tap="filterRecorderRole = 'ALL'"
              >全部</text>
              <text 
                :class="['opt-chip', filterRecorderRole === 'NURSE' ? 'active' : '']"
                @tap="filterRecorderRole = 'NURSE'"
              >护士录入</text>
              <text 
                :class="['opt-chip', filterRecorderRole === 'PATIENT' ? 'active' : '']"
                @tap="filterRecorderRole = 'PATIENT'"
              >患者自录</text>
            </view>
          </view>

          <!-- 预警状态快速筛选 -->
          <view class="filter-row filter-row-top">
            <text class="filter-label">预警异常：</text>
            <view class="option-chips">
              <text 
                :class="['opt-chip', filterAlertStatus === 'ALL' ? 'active' : '']"
                @tap="filterAlertStatus = 'ALL'"
              >全部</text>
              <text 
                :class="['opt-chip', filterAlertStatus === 'ABNORMAL' ? 'active alert-chip' : '']"
                @tap="filterAlertStatus = 'ABNORMAL'"
              >仅看异常</text>
              <text 
                :class="['opt-chip', filterAlertStatus === 'URINE' ? 'active alert-chip' : '']"
                @tap="filterAlertStatus = 'URINE'"
              >少尿(＜400)</text>
              <text 
                :class="['opt-chip', filterAlertStatus === 'BALANCE' ? 'active alert-chip' : '']"
                @tap="filterAlertStatus = 'BALANCE'"
              >差值高(＞1000)</text>
            </view>
          </view>

          <!-- 搜索关键词 -->
          <view class="filter-row filter-row-last">
            <text class="filter-label">关键词：</text>
            <input 
              class="keyword-input" 
              v-model="keyword" 
              placeholder="搜索患者姓名/床号/品名/护士" 
              placeholder-class="keyword-ph"
              confirm-type="search"
              @confirm="handleSearch"
            />
          </view>
        </view>

        <!-- 4) 操作按钮栏：查询、重置、导出Excel（配色分层 + 1.8px 线性 SVG 图标） -->
        <view class="action-btn-row">
          <view class="btn btn-reset" @tap="handleReset">
            <text>重置</text>
          </view>
          <view class="btn btn-search" @tap="handleSearch">
            <image class="btn-svg-icon" src="/static/icons/search-white.svg" mode="aspectFit" />
            <text>{{ loading ? '查询中...' : '立即查询' }}</text>
          </view>
          <view class="btn btn-export" @tap="handleExportExcel">
            <image class="btn-svg-icon" src="/static/icons/file-download-green.svg" mode="aspectFit" />
            <text>导出Excel</text>
          </view>
        </view>

        <!-- 5) 预警图例说明条（SVG 线性三角警告 + 左侧圆点） -->
        <view class="legend-bar">
          <view class="l-title">
            <image class="inline-svg-icon" src="/static/icons/alert-triangle-amber.svg" mode="aspectFit" />
            <text>预警提示：</text>
          </view>
          <view class="l-tag tag-red">
            <text class="l-dot dot-red"></text>
            <text>24h少尿(＜400ml)</text>
          </view>
          <view class="l-tag tag-red">
            <text class="l-dot dot-red"></text>
            <text>差值 ＞1000ml</text>
          </view>
          <view class="l-tag tag-yellow">
            <text class="l-dot dot-amber"></text>
            <text>输液 ＞3000ml</text>
          </view>
        </view>
      </view>

      <StateView
        v-if="loading && !queryResult"
        state="loading"
        :skeleton-rows="3"
      />
      <StateView
        v-else-if="queryError && !queryResult"
        state="error"
        title="统计数据加载失败"
        desc="可能是网络不稳或查询超时，请重试"
        @retry="handleSearch"
      />

      <!-- 核心指标统计卡片 -->
      <view class="stat-card" v-if="queryResult">
        <view class="card-top-title">
          <view class="t-title-row">
            <text class="t-main">出入平衡看板</text>
            <text class="t-badge">{{ filteredPatientSummaries.length }} 位病患 · {{ queryResult.recordCount }} 笔流水</text>
          </view>
          <text class="t-sub-date">统计周期：{{ startDate }} 至 {{ endDate }}</text>
        </view>

        <view class="balance-grid">
          <view class="grid-cell in">
            <text class="c-num">{{ queryResult.totalIntake || 0 }}</text>
            <text class="c-sub">总入量 (ml)</text>
          </view>
          <view class="grid-cell out">
            <text class="c-num">{{ queryResult.totalOutput || 0 }}</text>
            <text class="c-sub">总出量 (ml)</text>
          </view>
          <!-- 规则2: 入量-出量差值>1000ml 标红 -->
          <view :class="['grid-cell', 'net', (queryResult.netBalance || 0) > 1000 ? 'bg-alert-red' : '']">
            <text :class="['c-num', (queryResult.netBalance || 0) > 1000 ? 'alert-red-text' : ((queryResult.netBalance || 0) >= 0 ? 'pos' : 'neg')]">
              {{ (queryResult.netBalance || 0) > 0 ? '+' : '' }}{{ queryResult.netBalance || 0 }}
            </text>
            <text class="c-sub">净差值 (ml)</text>
            <text v-if="(queryResult.netBalance || 0) > 1000" class="mini-alert-pill">差值＞1000ml</text>
          </view>
        </view>

        <!-- 平衡比例可视化条 -->
        <view class="bar-progress-wrap">
          <view class="bar-labels">
            <text class="l-in">入量占比 ({{ intakePercent }}%)</text>
            <text class="l-out">出量占比 ({{ 100 - intakePercent }}%)</text>
          </view>
          <view class="bar-track">
            <view class="bar-fill-in" :style="{ width: intakePercent + '%' }"></view>
            <view class="bar-fill-out" :style="{ width: (100 - intakePercent) + '%' }"></view>
          </view>
        </view>
      </view>

      <!-- 多病患出入量汇总对比卡片（多于0个患者时展示） -->
      <view class="patient-sum-card" v-if="queryResult && queryResult.patientSummaries && queryResult.patientSummaries.length > 0">
        <view class="sum-card-header">
          <view class="sum-card-header-top">
            <view class="card-title-group">
              <text class="card-title">各病患出入量平衡汇总</text>
              <text class="badge-count">({{ filteredPatientSummaries.length }}人)</text>
            </view>
            <text class="filter-hint" v-if="filterAlertStatus !== 'ALL'">已过滤异常病患</text>
          </view>

          <!-- 1) 病患快捷模糊筛选框（可输入床号/姓名过滤） -->
          <view class="card-search-box">
            <text class="search-icon">🔍</text>
            <input 
              class="search-input" 
              v-model="summaryPatientKeyword" 
              placeholder="输入病患姓名/床号快速筛选"
              confirm-type="search"
              @input="onSummaryKeywordInput"
            />
            <text v-if="summaryPatientKeyword" class="search-clear-btn" @tap="clearSummaryKeyword">✕</text>
          </view>
        </view>

        <!-- 病患汇总：一屏一行，床号姓名 + 三个数字 + 状态，手机上不挤 -->
        <view class="sum-cards">
          <view
            class="sum-item"
            v-for="p in pagedPatientSummaries"
            :key="p.patientId"
            @tap="goToPatientDetail(p.patientId)"
          >
            <view class="si-top">
              <text class="bed-tag">{{ p.bedNo }}</text>
              <text class="si-name">{{ p.patientName }}</text>
              <text :class="['si-status', statusClass(p)]">{{ statusText(p) }}</text>
            </view>
            <view class="si-nums">
              <view class="si-num si-in">
                <text class="si-label">入</text>
                <text class="si-val in">{{ p.totalIntake }}</text>
              </view>
              <view class="si-num si-out">
                <text class="si-label">出</text>
                <text class="si-val out">{{ p.totalOutput }}</text>
              </view>
              <view :class="['si-num', p.netBalance >= 0 ? 'si-pos' : 'si-neg']">
                <text class="si-label">净</text>
                <text :class="['si-val', p.netBalance >= 0 ? 'pos' : 'neg']">
                  {{ p.netBalance > 0 ? '+' : '' }}{{ p.netBalance }}
                </text>
              </view>
            </view>
            <view class="si-alert" v-if="statusText(p) !== '正常'">
              {{ alertReason(p) }}
            </view>
          </view>

          <view class="sum-empty" v-if="pagedPatientSummaries.length === 0">
            未找到匹配的病患汇总数据
          </view>
        </view>

        <!-- 病患汇总分页器（默认 5 条/页，支持切换 5 / 10 / 20） -->
        <view class="pagination-container" v-if="filteredPatientSummaries.length > 0">
          <view class="page-size-selector">
            <text class="page-size-label">每页:</text>
            <text
              :class="['page-size-chip', summaryPageSize === 5 ? 'active' : '']"
              @tap="setSummaryPageSize(5)"
            >5</text>
            <text
              :class="['page-size-chip', summaryPageSize === 10 ? 'active' : '']"
              @tap="setSummaryPageSize(10)"
            >10</text>
            <text
              :class="['page-size-chip', summaryPageSize === 20 ? 'active' : '']"
              @tap="setSummaryPageSize(20)"
            >20</text>
          </view>
          <view class="page-nav-group">
            <button
              class="page-nav-btn"
              size="mini"
              :disabled="summaryCurrentPage <= 1"
              @tap="changeSummaryPage(-1)"
            >上一页</button>
            <text class="page-indicator">{{ summaryCurrentPage }} / {{ summaryTotalPages }}</text>
            <button
              class="page-nav-btn"
              size="mini"
              :disabled="summaryCurrentPage >= summaryTotalPages"
              @tap="changeSummaryPage(1)"
            >下一页</button>
          </view>
        </view>
      </view>

      <!-- 出入量详细流水列表 -->
      <view class="records-card" v-if="queryResult">
        <view class="records-header">
          <view class="records-header-top">
            <view class="card-title-group">
              <text class="card-title">出入量明细流水</text>
              <text class="badge-count">({{ filteredRecords.length }}条)</text>
            </view>
            <text class="hint-text">点击任一条可进入该患者详情</text>
          </view>

          <!-- 2) 明细流水快捷模糊筛选框（病患姓名/床号/品名/录入人） -->
          <view class="card-search-box">
            <text class="search-icon">🔍</text>
            <input 
              class="search-input" 
              v-model="recordFilterKeyword" 
              placeholder="搜索流水病患/床号/品名/录入人"
              confirm-type="search"
              @input="onRecordKeywordInput"
            />
            <text v-if="recordFilterKeyword" class="search-clear-btn" @tap="clearRecordKeyword">✕</text>
          </view>
        </view>

        <view class="records-list">
          <view 
            :class="['record-item', item.alertLevel === 'red' ? 'item-alert-red' : (item.alertLevel === 'yellow' ? 'item-alert-yellow' : '')]" 
            v-for="item in pagedRecords" 
            :key="item.category + item.id"
            @tap="item.patientId && goToPatientDetail(item.patientId)"
          >
            <!-- 左侧满高彩色标识条 -->
            <view :class="['r-left', item.category.toLowerCase()]">
              <text class="r-cat-big">{{ item.category === 'INTAKE' ? '入' : '出' }}</text>
              <text class="r-cat-small">{{ item.category === 'INTAKE' ? '入量' : '出量' }}</text>
            </view>

            <!-- 中间核心数据区 -->
            <view class="r-main">
              <view class="r-top">
                <view class="patient-meta">
                  <text class="r-bed">{{ item.bedNo }}</text>
                  <text class="r-pname">{{ item.patientName }}</text>
                  <text class="r-type-text">{{ item.itemName }}</text>
                  <!-- 预警徽章 -->
                  <text v-if="item.alertTag" :class="['alert-tag-badge', item.alertLevel === 'red' ? 'badge-red' : 'badge-yellow']">
                    {{ item.alertTag }}
                  </text>
                </view>
                <view :class="['r-amount', item.category.toLowerCase()]">
                  <text class="r-amount-num">{{ item.category === 'INTAKE' ? '' : '-' }}{{ item.amount }}</text>
                  <text class="r-amount-unit">ml</text>
                </view>
              </view>

              <view class="r-sub">
                <text class="r-time">{{ item.recordTime ? item.recordTime.substring(0, 16) : '' }}</text>
                <!-- 具体录入人高亮展示 -->
                <text :class="['r-recorder', item.recorderRole === 'PATIENT' ? 'patient' : 'nurse']">
                  {{ item.recorderText || (item.recorderRole === 'PATIENT' ? '患者本人录入' : (item.recorderName ? item.recorderName + '录入' : '护士录入')) }}
                </text>
                <text class="r-nature" v-if="item.natureOrColor">性状：{{ item.natureOrColor }}</text>
              </view>

              <view class="r-remark" v-if="item.remark">备注：{{ item.remark }}</view>
            </view>
          </view>

          <view class="empty-box" v-if="pagedRecords.length === 0">
            <text class="empty-icon">📋</text>
            <text class="empty-text">当前筛选条件下暂无出入量流水记录</text>
          </view>
        </view>

        <!-- 出入量明细分页器 -->
        <view class="pagination-container" v-if="filteredRecords.length > 0">
          <view class="page-size-selector">
            <text class="page-size-label">每页:</text>
            <text 
              :class="['page-size-chip', recordPageSize === 10 ? 'active' : '']" 
              @tap="setRecordPageSize(10)"
            >10</text>
            <text 
              :class="['page-size-chip', recordPageSize === 20 ? 'active' : '']" 
              @tap="setRecordPageSize(20)"
            >20</text>
          </view>

          <view class="page-nav-group">
            <button 
              class="page-nav-btn" 
              size="mini" 
              :disabled="recordCurrentPage <= 1"
              @tap="changeRecordPage(-1)"
            >上一页</button>
            <text class="page-indicator">{{ recordCurrentPage }} / {{ recordTotalPages }}</text>
            <button 
              class="page-nav-btn" 
              size="mini" 
              :disabled="recordCurrentPage >= recordTotalPages"
              @tap="changeRecordPage(1)"
            >下一页</button>
          </view>
        </view>
      </view>
    </view>

    <!-- 4. 病患多选弹窗 Modal -->
    <view class="modal-mask" v-if="showPatientModal" @tap="showPatientModal = false">
      <view class="modal-box" @tap.stop>
        <view class="modal-header">
          <text class="modal-title">选择查询病患（可多选）</text>
          <text class="modal-close" @tap="showPatientModal = false">✕</text>
        </view>

        <!-- 3) 弹窗内病患模糊搜索框 -->
        <view class="modal-search-box">
          <text class="search-icon">🔍</text>
          <input 
            class="modal-search-input" 
            v-model="modalPatientSearch" 
            placeholder="输入床号、姓名或住院号模糊搜索..." 
            @input="modalPatientPage = 1"
          />
          <text v-if="modalPatientSearch" class="search-clear-btn" @tap="clearModalPatientSearch">✕</text>
        </view>

        <!-- 快捷操作栏 -->
        <view class="modal-tools">
          <button class="tool-btn" @tap="selectAllFilteredPatients">
            {{ modalPatientSearch ? `全选搜索(${modalFilteredPatients.length})` : `全选全部(${patientCandidates.length})` }}
          </button>
          <button class="tool-btn" @tap="clearFilteredPatients">
            {{ modalPatientSearch ? '清空搜索勾选' : '清空勾选' }}
          </button>
          <button class="tool-btn" @tap="selectMyPatients">我负责的</button>
        </view>

        <!-- 病患勾选列表（分页展示） -->
        <scroll-view class="modal-scroll" scroll-y>
          <view 
            class="patient-check-item" 
            v-for="p in modalPagedPatients" 
            :key="p.id"
            @tap="togglePatientCheck(p.id)"
          >
            <view class="check-box" :class="{ checked: tempSelectedPatientIds.includes(p.id) }">
              {{ tempSelectedPatientIds.includes(p.id) ? '✓' : '' }}
            </view>
            <view class="p-info">
              <view class="p-row1">
                <text class="bed-pill">{{ p.bedNo }}</text>
                <text class="p-name-bold">{{ p.patientName }}</text>
                <text class="hosp-no">住院号: {{ p.hospitalNo }}</text>
              </view>
              <view class="p-row2">
                <text class="n-name" v-if="p.assignedNurseName">责任护士: {{ p.assignedNurseName }}</text>
                <text class="n-name none" v-else>未分责任护士</text>
              </view>
            </view>
          </view>

          <!-- 搜索未搜到病患 -->
          <view class="modal-empty-box" v-if="modalFilteredPatients.length === 0">
            <text class="modal-empty-text">未搜到匹配的病患，请尝试输入其他床号或姓名</text>
          </view>
        </scroll-view>

        <!-- 弹窗分页栏 -->
        <view class="modal-pager-bar" v-if="modalFilteredPatients.length > 0">
          <view class="modal-size-picker" @tap="chooseModalPatientPageSize">
            <text class="modal-size-num">{{ modalPatientPageSize }}</text>
            <text class="modal-size-unit">条/页 ▾</text>
          </view>
          <text class="modal-pager-info">第 <text class="modal-pager-cur">{{ modalPatientPage }}</text>/{{ modalTotalPages }} 页</text>
          <view class="modal-pager-actions">
            <view
              :class="['modal-pager-btn', modalPatientPage <= 1 ? 'disabled' : '']"
              @tap="goModalPatientPage(modalPatientPage - 1)"
            >上一页</view>
            <view
              :class="['modal-pager-btn', modalPatientPage >= modalTotalPages ? 'disabled' : '']"
              @tap="goModalPatientPage(modalPatientPage + 1)"
            >下一页</view>
          </view>
        </view>

        <view class="modal-footer">
          <text class="selected-count">已勾选 {{ tempSelectedPatientIds.length }} 位病患</text>
          <button class="confirm-btn" type="primary" @tap="confirmPatientSelection">确定选择</button>
        </view>
      </view>
    </view>

    <!-- 底部角色定制导航栏 -->
    <CustomTabBar current="stats" />
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useUserStore } from '../../stores/user'
import { getPatientsByWardApi, getMyBoundPatientApi } from '../../api/patient'
import { queryFluidRecordsApi, exportFluidRecordsExcel } from '../../api/record'
import { formatDate } from '../../utils/date'
import { syncRoleTabBar } from '../../utils/tabbar'
import CustomTabBar from '../../components/CustomTabBar.vue'
import StateView from '../../components/StateView.vue'

const userStore = useUserStore()

// 筛选状态
const activeDateRange = ref('today') // 默认今日，首屏更快、更贴合交班场景
const startDate = ref(formatDate())
const endDate = ref(formatDate())
const filterCategory = ref('ALL') // ALL, INTAKE, OUTPUT
const filterRecorderRole = ref('ALL') // ALL, NURSE, PATIENT
const filterAlertStatus = ref('ALL') // ALL, ABNORMAL, URINE, BALANCE
const keyword = ref('')
const appliedKeyword = ref('')
const showFilterMore = ref(false)

// 病患选择状态
const patientCandidates = ref([])
const selectedPatientIds = ref([])
const tempSelectedPatientIds = ref([])
const showPatientModal = ref(false)

// 查询结果与加载
const loading = ref(false)
const queryResult = ref(null)
const queryError = ref(false)
const scopeMode = ref('my') // my-我负责, all-全病区

const myPatientCount = computed(() => {
  return patientCandidates.value.filter(p => p.isMyDuty).length
})

// 平衡汇总快捷搜索与分页
const summaryPatientKeyword = ref('')
const summaryPageSize = ref(5) // 默认 5 条/页，支持切换 5 / 10 / 20
const summaryCurrentPage = ref(1)

// 出入量明细快捷搜索与分页
const recordFilterKeyword = ref('')
const recordPageSize = ref(10) // 默认每页10条流水
const recordCurrentPage = ref(1)

// 弹窗病患模糊搜索
const modalPatientSearch = ref('')
const modalPatientPage = ref(1)
const modalPatientPageSize = ref(10)
const MODAL_PATIENT_SIZE_OPTIONS = [10, 20, 50]

const selectedPatientsDisplayText = computed(() => {
  if (selectedPatientIds.value.length === 0) {
    return `全部病患 (共 ${patientCandidates.value.length} 人)`
  }
  if (selectedPatientIds.value.length === patientCandidates.value.length && patientCandidates.value.length > 0) {
    return `全部病患 (共 ${patientCandidates.value.length} 人)`
  }
  const names = patientCandidates.value
    .filter(p => selectedPatientIds.value.includes(p.id))
    .map(p => `${p.bedNo} ${p.patientName}`)
  if (names.length <= 2) {
    return names.join('、')
  }
  return `${names.slice(0, 2).join('、')} 等 ${names.length} 人`
})

const intakePercent = computed(() => {
  if (!queryResult.value) return 50
  const tin = Number(queryResult.value.totalIntake || 0)
  const tout = Number(queryResult.value.totalOutput || 0)
  const sum = tin + tout
  if (sum === 0) return 50
  return Math.round((tin / sum) * 100)
})

const filteredPatientSummaries = computed(() => {
  if (!queryResult.value || !queryResult.value.patientSummaries) return []
  let list = queryResult.value.patientSummaries
  if (filterAlertStatus.value === 'ABNORMAL') {
    list = list.filter(p => p.isUrineAlert || p.isBalanceAlert || p.isIvAlert)
  } else if (filterAlertStatus.value === 'URINE') {
    list = list.filter(p => p.isUrineAlert)
  } else if (filterAlertStatus.value === 'BALANCE') {
    list = list.filter(p => p.isBalanceAlert)
  }

  if (appliedKeyword.value) {
    const topKw = appliedKeyword.value.toLowerCase()
    const matchedRecordPatientIds = new Set(
      (queryResult.value.records || []).map(r => r.patientId).filter(Boolean)
    )
    list = list.filter(p =>
      (p.patientName && p.patientName.toLowerCase().includes(topKw)) ||
      (p.bedNo && p.bedNo.toLowerCase().includes(topKw)) ||
      (p.hospitalNo && p.hospitalNo.toLowerCase().includes(topKw)) ||
      (p.assignedNurseName && p.assignedNurseName.toLowerCase().includes(topKw)) ||
      matchedRecordPatientIds.has(p.patientId)
    )
  }

  if (summaryPatientKeyword.value.trim()) {
    const kw = summaryPatientKeyword.value.trim().toLowerCase()
    list = list.filter(p => 
      (p.patientName && p.patientName.toLowerCase().includes(kw)) ||
      (p.bedNo && p.bedNo.toLowerCase().includes(kw)) ||
      (p.hospitalNo && p.hospitalNo.toLowerCase().includes(kw))
    )
  }
  return list
})

const summaryTotalPages = computed(() => {
  return Math.ceil(filteredPatientSummaries.value.length / summaryPageSize.value) || 1
})

// 标准分页展示（默认 5 条/页，支持切页与调整每页条数）
const pagedPatientSummaries = computed(() => {
  const start = (summaryCurrentPage.value - 1) * summaryPageSize.value
  return filteredPatientSummaries.value.slice(start, start + summaryPageSize.value)
})

function statusText(p) {
  if (p.isUrineAlert) return '少尿'
  if (p.isBalanceAlert) return '差值高'
  if (p.isIvAlert) return '输液高'
  return '正常'
}

function statusClass(p) {
  if (p.isUrineAlert || p.isBalanceAlert) return 'st-red'
  if (p.isIvAlert) return 'st-yellow'
  return 'st-normal'
}

function alertReason(p) {
  const list = []
  if (p.isUrineAlert) list.push('24h 尿量 ＜400ml')
  if (p.isBalanceAlert) list.push('净差值 ＞1000ml')
  if (p.isIvAlert) list.push('静脉输液 ＞3000ml')
  return list.join(' · ')
}

const filteredRecords = computed(() => {
  if (!queryResult.value || !queryResult.value.records) return []
  const list = queryResult.value.records
  if (!recordFilterKeyword.value.trim()) return list
  const kw = recordFilterKeyword.value.trim().toLowerCase()
  return list.filter(r => 
    (r.patientName && r.patientName.toLowerCase().includes(kw)) ||
    (r.bedNo && r.bedNo.toLowerCase().includes(kw)) ||
    (r.itemName && r.itemName.toLowerCase().includes(kw)) ||
    (r.recorderText && r.recorderText.toLowerCase().includes(kw)) ||
    (r.recorderName && r.recorderName.toLowerCase().includes(kw)) ||
    (r.remark && r.remark.toLowerCase().includes(kw)) ||
    (r.natureOrColor && r.natureOrColor.toLowerCase().includes(kw))
  )
})

const recordTotalPages = computed(() => {
  return Math.ceil(filteredRecords.value.length / recordPageSize.value) || 1
})

const pagedRecords = computed(() => {
  const start = (recordCurrentPage.value - 1) * recordPageSize.value
  return filteredRecords.value.slice(start, start + recordPageSize.value)
})

const modalFilteredPatients = computed(() => {
  if (!modalPatientSearch.value.trim()) {
    return patientCandidates.value
  }
  const kw = modalPatientSearch.value.trim().toLowerCase()
  return patientCandidates.value.filter(p =>
    (p.patientName && p.patientName.toLowerCase().includes(kw)) ||
    (p.bedNo && p.bedNo.toLowerCase().includes(kw)) ||
    (p.hospitalNo && p.hospitalNo.toLowerCase().includes(kw))
  )
})

const modalTotalPages = computed(() => {
  return Math.ceil(modalFilteredPatients.value.length / modalPatientPageSize.value) || 1
})

const modalPagedPatients = computed(() => {
  const start = (modalPatientPage.value - 1) * modalPatientPageSize.value
  return modalFilteredPatients.value.slice(start, start + modalPatientPageSize.value)
})

function goToLogin() {
  uni.navigateTo({ url: '/pages/auth/login' })
}

function goToBind() {
  uni.navigateTo({ url: '/pages/auth/bind' })
}

function goToPatientDetail(patientId) {
  uni.navigateTo({
    url: `/pages/patient/detail?patientId=${patientId}`
  })
}

function setDateRangePreset(preset) {
  if (activeDateRange.value === preset) return
  activeDateRange.value = preset
  const now = new Date()
  endDate.value = formatDate(now)

  if (preset === 'today') {
    startDate.value = formatDate(now)
  } else if (preset === '3days') {
    const d3 = new Date(now.getTime() - 2 * 24 * 3600 * 1000)
    startDate.value = formatDate(d3)
  } else if (preset === '7days') {
    const d7 = new Date(now.getTime() - 6 * 24 * 3600 * 1000)
    startDate.value = formatDate(d7)
  } else if (preset === '30days') {
    const d30 = new Date(now.getTime() - 29 * 24 * 3600 * 1000)
    startDate.value = formatDate(d30)
  }
  handleSearch()
}

function switchToCustomDate() {
  activeDateRange.value = 'custom'
}

function onStartDateChange(e) {
  const val = e.detail.value
  startDate.value = val
  if (endDate.value && val > endDate.value) {
    endDate.value = val
    uni.showToast({ title: '开始日期不能晚于结束日期，已自动同步结束日期', icon: 'none' })
  }
  handleSearch()
}

function onEndDateChange(e) {
  const val = e.detail.value
  endDate.value = val
  if (startDate.value && val < startDate.value) {
    startDate.value = val
    uni.showToast({ title: '结束日期不能早于开始日期，已自动同步开始日期', icon: 'none' })
  }
  handleSearch()
}

// 汇总分页与快捷筛选方法
function onSummaryKeywordInput() {
  summaryCurrentPage.value = 1
}

function clearSummaryKeyword() {
  summaryPatientKeyword.value = ''
  summaryCurrentPage.value = 1
}

function setSummaryPageSize(size) {
  if (summaryPageSize.value === size) return
  summaryPageSize.value = size
  summaryCurrentPage.value = 1
}

function changeSummaryPage(delta) {
  const target = summaryCurrentPage.value + delta
  if (target >= 1 && target <= summaryTotalPages.value) {
    summaryCurrentPage.value = target
  }
}

// 明细分页与快捷筛选方法
function onRecordKeywordInput() {
  recordCurrentPage.value = 1
}

function clearRecordKeyword() {
  recordFilterKeyword.value = ''
  recordCurrentPage.value = 1
}

function setRecordPageSize(size) {
  if (recordPageSize.value === size) return
  recordPageSize.value = size
  recordCurrentPage.value = 1
}

function changeRecordPage(delta) {
  const target = recordCurrentPage.value + delta
  if (target >= 1 && target <= recordTotalPages.value) {
    recordCurrentPage.value = target
  }
}

function openPatientModal() {
  modalPatientSearch.value = ''
  modalPatientPage.value = 1
  tempSelectedPatientIds.value = selectedPatientIds.value.length > 0 
    ? [...selectedPatientIds.value] 
    : patientCandidates.value.map(p => p.id)
  showPatientModal.value = true
}

function clearModalPatientSearch() {
  modalPatientSearch.value = ''
  modalPatientPage.value = 1
}

function goModalPatientPage(p) {
  if (p < 1 || p > modalTotalPages.value || p === modalPatientPage.value) return
  modalPatientPage.value = p
}

function chooseModalPatientPageSize() {
  uni.showActionSheet({
    itemList: MODAL_PATIENT_SIZE_OPTIONS.map(n => `${n} 条/页`),
    success: (res) => {
      const next = MODAL_PATIENT_SIZE_OPTIONS[res.tapIndex]
      if (!next || next === modalPatientPageSize.value) return
      modalPatientPageSize.value = next
      modalPatientPage.value = 1
    }
  })
}

function togglePatientCheck(id) {
  const idx = tempSelectedPatientIds.value.indexOf(id)
  if (idx > -1) {
    tempSelectedPatientIds.value.splice(idx, 1)
  } else {
    tempSelectedPatientIds.value.push(id)
  }
}

function selectAllPatients() {
  tempSelectedPatientIds.value = patientCandidates.value.map(p => p.id)
}

function clearSelectedPatients() {
  tempSelectedPatientIds.value = []
}

function selectAllFilteredPatients() {
  const idsToAdd = modalFilteredPatients.value.map(p => p.id)
  const set = new Set([...tempSelectedPatientIds.value, ...idsToAdd])
  tempSelectedPatientIds.value = Array.from(set)
}

function clearFilteredPatients() {
  if (!modalPatientSearch.value.trim()) {
    tempSelectedPatientIds.value = []
  } else {
    const idsToRemove = new Set(modalFilteredPatients.value.map(p => p.id))
    tempSelectedPatientIds.value = tempSelectedPatientIds.value.filter(id => !idsToRemove.has(id))
  }
}

function selectMyPatients() {
  const currentUserName = userStore.userInfo?.realName
  if (!currentUserName) {
    selectAllPatients()
    return
  }
  const myIds = patientCandidates.value
    .filter(p => p.assignedNurseName && p.assignedNurseName.includes(currentUserName))
    .map(p => p.id)
  if (myIds.length > 0) {
    tempSelectedPatientIds.value = myIds
  } else {
    uni.showToast({ title: '未查找到您负责的病患', icon: 'none' })
  }
}

function confirmPatientSelection() {
  if (tempSelectedPatientIds.value.length === 0) {
    uni.showToast({ title: '请至少勾选一位病患', icon: 'none' })
    return
  }
  selectedPatientIds.value = [...tempSelectedPatientIds.value]
  showPatientModal.value = false
  handleSearch()
}

function setScope(mode) {
  scopeMode.value = mode
  if (mode === 'my') {
    selectedPatientIds.value = patientCandidates.value.filter(p => p.isMyDuty).map(p => p.id)
  } else {
    selectedPatientIds.value = []
  }
  summaryCurrentPage.value = 1
  handleSearch()
}

async function handleSearch() {
  if (!userStore.token || !userStore.isBound) return

  loading.value = true
  queryError.value = false
  appliedKeyword.value = keyword.value.trim()
  try {
    const params = {
      startDate: startDate.value,
      endDate: endDate.value,
      category: filterCategory.value,
      recorderRole: filterRecorderRole.value,
      keyword: keyword.value.trim()
    }

    if (!userStore.isPatient) {
      if (selectedPatientIds.value.length > 0 && selectedPatientIds.value.length < patientCandidates.value.length) {
        params.patientIds = selectedPatientIds.value
      }
    }

    const res = await queryFluidRecordsApi(params)
    queryResult.value = res
    queryError.value = false
    summaryCurrentPage.value = 1
    recordCurrentPage.value = 1
  } catch (e) {
    console.error('查询出入量失败', e)
    if (!queryResult.value) {
      queryError.value = true
    }
  } finally {
    loading.value = false
  }
}

function handleReset() {
  setDateRangePreset('today')
  filterCategory.value = 'ALL'
  filterRecorderRole.value = 'ALL'
  filterAlertStatus.value = 'ALL'
  keyword.value = ''
  appliedKeyword.value = ''
  summaryPatientKeyword.value = ''
  recordFilterKeyword.value = ''
  modalPatientSearch.value = ''
  selectedPatientIds.value = []
  summaryCurrentPage.value = 1
  recordCurrentPage.value = 1
  handleSearch()
}

function handleExportExcel() {
  const params = {
    startDate: startDate.value,
    endDate: endDate.value,
    category: filterCategory.value,
    recorderRole: filterRecorderRole.value,
    keyword: keyword.value.trim()
  }

  if (!userStore.isPatient) {
    if (selectedPatientIds.value.length > 0 && selectedPatientIds.value.length < patientCandidates.value.length) {
      params.patientIds = selectedPatientIds.value
    }
  }

  exportFluidRecordsExcel(params)
}

async function initPage() {
  if (!userStore.token || !userStore.isBound) return

  if (userStore.isPatient) {
    const my = await getMyBoundPatientApi()
    if (my) {
      patientCandidates.value = [my]
      selectedPatientIds.value = [my.id]
    }
  } else {
    // 护士长或护士：不做限制，获取全部病区病患
    const pts = await getPatientsByWardApi(null, false)
    patientCandidates.value = pts || []
    if (userStore.isHeadNurse) {
      scopeMode.value = 'all'
    } else {
      const mine = patientCandidates.value.filter(p => p.isMyDuty).map(p => p.id)
      scopeMode.value = mine.length > 0 ? 'my' : 'all'
      selectedPatientIds.value = mine
    }
  }
  handleSearch()
}

onMounted(() => {
  initPage()
})

onShow(() => {
  syncRoleTabBar()
  if (userStore.isPatient) {
    uni.switchTab({ url: '/pages/patient-view/home' })
    return
  }
  if (userStore.token && userStore.isBound) {
    if (patientCandidates.value.length === 0) {
      initPage()
    }
  }
})
</script>

<style>
.container {
  padding: 24rpx;
  padding-bottom: 80rpx;
  background-color: #f5f7fa;
  min-height: 100vh;
}

/* 状态提示卡片 */
.state-card {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 60rpx 40rpx;
  text-align: center;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.05);
  margin-top: 60rpx;
}

.state-icon {
  font-size: 72rpx;
  margin-bottom: 24rpx;
}

.state-title {
  font-size: 34rpx;
  font-weight: bold;
  color: #1f2937;
  display: block;
  margin-bottom: 16rpx;
}

.state-desc {
  font-size: 26rpx;
  color: #6b7280;
  display: block;
  line-height: 1.5;
  margin-bottom: 40rpx;
}

.state-btn {
  background: #1677ff;
  border-radius: 40rpx;
  font-size: 28rpx;
  width: 60%;
}

/* 筛选面板 */
.filter-panel {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
  margin-bottom: 24rpx;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #f0f0f0;
  padding-bottom: 16rpx;
  margin-bottom: 16rpx;
}

.panel-title {
  font-size: 30rpx;
  font-weight: bold;
  color: #1a1a1a;
}

.filter-toggle-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  white-space: nowrap;
  flex-shrink: 0;
  font-size: 24rpx;
  color: #475569;
  background: #ffffff;
  border: 1rpx solid #e2e8f0;
  border-radius: 28rpx;
  margin: 0;
  padding: 0 22rpx;
  height: 54rpx;
  line-height: 1;
}

.toggle-chevron {
  display: block;
  width: 24rpx;
  height: 24rpx;
  transition: transform 0.2s ease;
}

.toggle-chevron.up {
  transform: rotate(180deg);
}

.inline-svg-icon {
  display: block;
  width: 26rpx;
  height: 26rpx;
  flex-shrink: 0;
}

.filter-row {
  display: flex;
  align-items: center;
  margin-bottom: 16rpx;
}

.filter-label {
  font-size: 26rpx;
  color: #4b5563;
  width: 140rpx;
  flex-shrink: 0;
  white-space: nowrap;
}

.patient-select-box {
  flex: 1;
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  padding: 12rpx 20rpx;
  border-radius: 12rpx;
}

.patient-select-text {
  font-size: 26rpx;
  color: #1f2937;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.patient-select-arrow {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  font-size: 24rpx;
  line-height: 1;
  color: #64748b;
  flex-shrink: 0;
  margin-left: 12rpx;
}

.patient-select-arrow text {
  line-height: 1;
}

/* 时间选择分段器 */
.time-section {
  margin-bottom: 16rpx;
}

.segmented-control {
  display: flex;
  background: #f1f5f9;
  border-radius: 14rpx;
  padding: 6rpx;
  width: 100%;
  box-sizing: border-box;
}

.seg-item {
  flex: 1;
  text-align: center;
  font-size: 24rpx;
  color: #64748b;
  height: 56rpx;
  line-height: 56rpx;
  border-radius: 10rpx;
  box-sizing: border-box;
}

.seg-item.active {
  background: #ffffff;
  color: #1677ff;
  font-weight: bold;
  box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.08);
}

.custom-date-container {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-top: 14rpx;
  background: #f8fafc;
  padding: 12rpx 14rpx;
  border-radius: 12rpx;
  border: 1px dashed #cbd5e1;
}

.picker-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  background: #ffffff;
  border: 1px solid #d1d5db;
  padding: 10rpx 16rpx;
  border-radius: 10rpx;
  font-size: 24rpx;
  white-space: nowrap;
}

.p-tip {
  color: #94a3b8;
  font-size: 22rpx;
  white-space: nowrap;
}

.p-date {
  color: #1e293b;
  font-weight: 600;
  font-size: 24rpx;
  white-space: nowrap;
}

.p-icon {
  font-size: 22rpx;
}

.range-arrow {
  font-size: 24rpx;
  color: #94a3b8;
  font-weight: bold;
  flex-shrink: 0;
}

.extra-filters {
  background: #f9fafb;
  padding: 18rpx 16rpx;
  border-radius: 12rpx;
  margin-bottom: 16rpx;
}

.filter-row-top {
  align-items: flex-start;
}

.filter-row-top .filter-label {
  height: 52rpx;
  line-height: 52rpx;
}

.filter-row-last {
  margin-bottom: 0;
}

.option-chips {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.opt-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
  font-size: 24rpx;
  color: #4b5563;
  background: #e5e7eb;
  height: 52rpx;
  padding: 0 22rpx;
  border-radius: 26rpx;
  line-height: 1;
  box-sizing: border-box;
}

.opt-chip.active {
  background: #1677ff;
  color: #ffffff;
  font-weight: 500;
}

.keyword-input {
  flex: 1;
  height: 64rpx;
  min-height: 64rpx;
  line-height: 64rpx;
  background: #ffffff;
  border: 1rpx solid #d1d5db;
  border-radius: 10rpx;
  padding: 0 20rpx;
  font-size: 24rpx;
  color: #1f2937;
  box-sizing: border-box;
}

.keyword-ph {
  color: #9ca3af;
  font-size: 24rpx;
}

.action-btn-row {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-top: 16rpx;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  font-size: 27rpx;
  font-weight: 600;
  border-radius: 38rpx;
  margin: 0;
  height: 76rpx;
  line-height: 1;
  text-align: center;
  box-sizing: border-box;
  white-space: nowrap;
}

.btn-svg-icon {
  display: block;
  width: 30rpx;
  height: 30rpx;
  flex-shrink: 0;
}

.btn-reset {
  background: #ffffff;
  color: #4b5563;
  border: 1rpx solid #e5e7eb;
  padding: 0 32rpx;
  flex-shrink: 0;
}

.btn-search {
  flex: 1.15;
  background: linear-gradient(135deg, #4b6bfb 0%, #2f6bff 100%);
  color: #ffffff;
  border: none;
  box-shadow: 0 6rpx 16rpx rgba(47, 107, 255, 0.25);
}

.btn-export {
  flex: 1;
  background: #ffffff;
  color: #111827;
  border: 1rpx solid #e5e7eb;
}

/* 核心看板卡片 */
.stat-card {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
  margin-bottom: 24rpx;
}

.card-top-title {
  margin-bottom: 20rpx;
}

.t-title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6rpx;
}

.t-main {
  font-size: 30rpx;
  font-weight: bold;
  color: #111827;
}

.t-badge {
  font-size: 22rpx;
  color: #1677ff;
  background: #eff6ff;
  padding: 4rpx 12rpx;
  border-radius: 20rpx;
  font-weight: 500;
}

.t-sub-date {
  font-size: 22rpx;
  color: #6b7280;
  display: block;
}

.balance-grid {
  display: flex;
  justify-content: space-between;
  background: #fafafa;
  border-radius: 12rpx;
  padding: 20rpx 10rpx;
  margin-bottom: 20rpx;
}

.grid-cell {
  flex: 1;
  text-align: center;
}

.grid-cell.in .c-num { color: #52c41a; }
.grid-cell.out .c-num { color: #fa8c16; }

.c-num {
  font-size: 40rpx;
  font-weight: bold;
  display: block;
}

.c-num.pos { color: #1677ff; }
.c-num.neg { color: #ff4d4f; }

.c-sub {
  font-size: 22rpx;
  color: #8c8c8c;
  margin-top: 4rpx;
  display: block;
}

.bar-progress-wrap {
  margin-top: 10rpx;
}

.bar-labels {
  display: flex;
  justify-content: space-between;
  font-size: 22rpx;
  margin-bottom: 8rpx;
}

.l-in { color: #52c41a; font-weight: 500; }
.l-out { color: #fa8c16; font-weight: 500; }

.bar-track {
  height: 16rpx;
  border-radius: 8rpx;
  background: #e5e7eb;
  overflow: hidden;
  display: flex;
}

.bar-fill-in {
  background: #52c41a;
  height: 100%;
}

.bar-fill-out {
  background: #fa8c16;
  height: 100%;
}

/* 多病患汇总卡片 */
.patient-sum-card {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
  margin-bottom: 24rpx;
}

.sum-card-header {
  margin-bottom: 16rpx;
}

.sum-card-header-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12rpx;
}

.card-title-group {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.badge-count {
  font-size: 24rpx;
  color: #1677ff;
  font-weight: 600;
}

.card-search-box {
  display: flex;
  align-items: center;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 28rpx;
  padding: 6rpx 20rpx;
  gap: 12rpx;
}

.search-icon {
  font-size: 24rpx;
  color: #94a3b8;
}

.search-input {
  flex: 1;
  font-size: 24rpx;
  color: #1e293b;
  height: 48rpx;
}

.search-clear-btn {
  font-size: 26rpx;
  color: #94a3b8;
  padding: 4rpx 10rpx;
}

.table-empty-row {
  padding: 36rpx 0;
  text-align: center;
}

.table-empty-text {
  font-size: 24rpx;
  color: #9ca3af;
}

.card-title {
  font-size: 28rpx;
  font-weight: bold;
  color: #1a1a1a;
}

.sum-cards {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.sum-item {
  background: #fafbfc;
  border: 1rpx solid #eef0f4;
  border-radius: 14rpx;
  padding: 20rpx 22rpx;
}

.si-top {
  display: flex;
  align-items: center;
  margin-bottom: 12rpx;
}

.si-name {
  font-size: 30rpx;
  font-weight: bold;
  color: #1f2329;
  flex: 1;
}

.si-status {
  font-size: 22rpx;
  padding: 4rpx 14rpx;
  border-radius: 20rpx;
  font-weight: 500;
}

.si-status.st-normal {
  background: #f6ffed;
  color: #389e0d;
}

.si-status.st-red {
  background: #fff1f0;
  color: #cf1322;
}

.si-status.st-yellow {
  background: #fffbe6;
  color: #ad6800;
}

.si-nums {
  display: flex;
  gap: 12rpx;
}

.si-num {
  flex: 1;
  display: flex;
  align-items: baseline;
  background: #ffffff;
  border-radius: 12rpx;
  padding: 12rpx 16rpx;
  box-sizing: border-box;
}

.si-num.si-in {
  background: #f4fbf0;
  border: 1rpx solid #dff3d3;
}

.si-num.si-out {
  background: #fff9ef;
  border: 1rpx solid #ffeacc;
}

.si-num.si-pos {
  background: #f0f7ff;
  border: 1rpx solid #d8e9ff;
}

.si-num.si-neg {
  background: #fff3f8;
  border: 1rpx solid #ffd9e8;
}

.si-label {
  font-size: 24rpx;
  color: #8c8c8c;
  margin-right: 8rpx;
}

.si-val {
  font-size: 32rpx;
  font-weight: bold;
  color: #1f2329;
}

.si-val.in { color: #389e0d; }
.si-val.out { color: #d46b08; }
.si-val.pos { color: #1677ff; }
.si-val.neg { color: #eb2f96; }

.si-alert {
  margin-top: 10rpx;
  font-size: 24rpx;
  color: #cf1322;
  background: #fff1f0;
  border-radius: 8rpx;
  padding: 8rpx 14rpx;
}

.sum-empty {
  padding: 60rpx 0;
  text-align: center;
  font-size: 26rpx;
  color: #bfbfbf;
}

.scope-row {
  display: flex;
  gap: 12rpx;
  margin: -6rpx 0 18rpx 0;
}

.scope-chip {
  font-size: 26rpx;
  color: #595959;
  background: #f5f7fa;
  border: 1rpx solid #e5e9f0;
  border-radius: 30rpx;
  padding: 10rpx 26rpx;
}

.scope-chip.active {
  background: #1677ff;
  border-color: #1677ff;
  color: #ffffff;
  font-weight: bold;
}

.load-more {
  margin-top: 20rpx;
  text-align: center;
  font-size: 28rpx;
  color: #1677ff;
  background: #f0f7ff;
  border-radius: 40rpx;
  padding: 18rpx 0;
}

.load-end {
  margin-top: 20rpx;
  text-align: center;
  font-size: 24rpx;
  color: #bfbfbf;
}

.sum-table {
  border: 1px solid #f0f0f0;
  border-radius: 8rpx;
  overflow: hidden;
}

.sum-th-row {
  display: flex;
  background: #fafafa;
  padding: 14rpx 10rpx;
  font-size: 22rpx;
  color: #8c8c8c;
  font-weight: bold;
}

.sum-tr-row {
  display: flex;
  padding: 16rpx 10rpx;
  font-size: 24rpx;
  border-top: 1px solid #f0f0f0;
  align-items: center;
}

.col-p { flex: 2; display: flex; align-items: center; gap: 8rpx; }
.col-in { flex: 1.5; text-align: center; }
.col-out { flex: 1.5; text-align: center; }
.col-net { flex: 1.5; text-align: right; padding-right: 8rpx; font-weight: bold; }

.bed-tag {
  background: #e6f4ff;
  color: #1677ff;
  font-size: 20rpx;
  padding: 2rpx 8rpx;
  border-radius: 4rpx;
  font-weight: bold;
}

.p-name {
  color: #262626;
  font-weight: 500;
}

.in-num { color: #52c41a; }
.out-num { color: #fa8c16; }
.pos { color: #1677ff; }
.neg { color: #ff4d4f; }

/* 流水明细卡片 */
.records-card {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.records-header {
  margin-bottom: 20rpx;
}

.records-header-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12rpx;
}

/* 分页器通用容器 */
.pagination-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 20rpx;
  padding-top: 16rpx;
  border-top: 1px solid #f1f5f9;
}

.page-size-selector {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.page-size-label {
  font-size: 22rpx;
  color: #64748b;
}

.page-size-chip {
  font-size: 22rpx;
  color: #64748b;
  background: #f1f5f9;
  padding: 4rpx 14rpx;
  border-radius: 16rpx;
  border: 1px solid #e2e8f0;
}

.page-size-chip.active {
  background: #1677ff;
  color: #ffffff;
  border-color: #1677ff;
  font-weight: 500;
}

.page-nav-group {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.page-nav-btn {
  font-size: 22rpx !important;
  color: #1677ff !important;
  background: #f0f5ff !important;
  border: 1px solid #adc6ff !important;
  border-radius: 24rpx !important;
  margin: 0 !important;
  padding: 0 18rpx !important;
  height: 48rpx !important;
  line-height: 46rpx !important;
}

.page-nav-btn[disabled] {
  color: #9ca3af !important;
  background: #f3f4f6 !important;
  border-color: #e5e7eb !important;
  opacity: 0.6;
}

.page-indicator {
  font-size: 24rpx;
  color: #334155;
  font-weight: 600;
  min-width: 80rpx;
  text-align: center;
}

.hint-text {
  font-size: 20rpx;
  color: #9ca3af;
}

.records-list {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.record-item {
  display: flex;
  align-items: stretch;
  background: #ffffff;
  border: 1rpx solid #edf2f7;
  border-radius: 20rpx;
  overflow: hidden;
  box-shadow: 0 2rpx 10rpx rgba(15, 23, 42, 0.03);
}

.r-left {
  width: 96rpx;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4rpx;
  padding: 18rpx 0;
}

.r-left.intake {
  background: linear-gradient(180deg, #5b7bf9 0%, #4263eb 100%);
  color: #ffffff;
}

.r-left.output {
  background: linear-gradient(180deg, #d25252 0%, #c04343 100%);
  color: #ffffff;
}

.r-cat-big {
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1.1;
}

.r-cat-small {
  font-size: 20rpx;
  opacity: 0.9;
  line-height: 1.2;
}

.r-main {
  flex: 1;
  min-width: 0;
  padding: 20rpx 22rpx;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.r-top {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12rpx;
  margin-bottom: 10rpx;
}

.patient-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8rpx;
}

.r-bed {
  background: #edf4ff;
  color: #1677ff;
  font-size: 21rpx;
  font-weight: 700;
  padding: 3rpx 10rpx;
  border-radius: 6rpx;
  white-space: nowrap;
}

.r-pname {
  font-size: 28rpx;
  font-weight: 700;
  color: #111827;
  white-space: nowrap;
}

.r-type-text {
  font-size: 28rpx;
  font-weight: 700;
  color: #111827;
}

.r-amount {
  display: inline-flex;
  align-items: baseline;
  gap: 4rpx;
  flex-shrink: 0;
}

.r-amount-num {
  font-size: 34rpx;
  font-weight: 700;
  line-height: 1;
}

.r-amount-unit {
  font-size: 22rpx;
  font-weight: 600;
  opacity: 0.85;
}

.r-amount.intake { color: #4c6ef5; }
.r-amount.output { color: #c94a4a; }

.r-sub {
  font-size: 23rpx;
  color: #64748b;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
}

.r-time {
  color: #94a3b8;
}

.r-recorder.nurse {
  color: #4f6ef7;
  font-weight: 500;
  background: #eef2ff;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  font-size: 22rpx;
  line-height: 1.2;
}

.r-recorder.patient {
  color: #15803d;
  font-weight: 500;
  background: #ecfdf3;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  font-size: 22rpx;
  line-height: 1.2;
}

.r-nature {
  color: #4b5563;
}

.r-remark {
  font-size: 23rpx;
  color: #64748b;
  margin-top: 8rpx;
  line-height: 1.4;
}

.empty-box {
  padding: 60rpx 0;
  text-align: center;
}

.empty-icon {
  font-size: 64rpx;
  display: block;
  margin-bottom: 12rpx;
}

.empty-text {
  font-size: 24rpx;
  color: #9ca3af;
}

/* 弹窗样式 */
.modal-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: flex-end;
  z-index: 1100;
}

.modal-box {
  background: #ffffff;
  width: 100%;
  border-radius: 24rpx 24rpx 0 0;
  padding: 24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom));
  box-sizing: border-box;
  max-height: 82vh;
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 16rpx;
  border-bottom: 1px solid #f0f0f0;
}

.modal-title {
  font-size: 30rpx;
  font-weight: bold;
  color: #111827;
}

.modal-close {
  font-size: 36rpx;
  color: #9ca3af;
  padding: 0 10rpx;
}

.modal-search-box {
  display: flex;
  align-items: center;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 28rpx;
  padding: 6rpx 20rpx;
  gap: 12rpx;
  margin-top: 14rpx;
  margin-bottom: 6rpx;
}

.modal-search-input {
  flex: 1;
  font-size: 24rpx;
  color: #1e293b;
  height: 48rpx;
}

.modal-empty-box {
  padding: 50rpx 20rpx;
  text-align: center;
}

.modal-empty-text {
  font-size: 24rpx;
  color: #9ca3af;
}

.modal-tools {
  display: flex;
  gap: 12rpx;
  padding: 16rpx 0;
}

.tool-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 52rpx;
  line-height: 1;
  padding: 0 20rpx;
  font-size: 22rpx;
  font-weight: 500;
  color: #1677ff;
  background: #e6f4ff;
  border: 1px solid #adc6ff;
  border-radius: 26rpx;
  margin: 0;
  box-sizing: border-box;
}

.tool-btn::after {
  border: none;
}

.modal-scroll {
  flex: 1;
  min-height: 0;
  max-height: 44vh;
  margin: 8rpx 0;
}

.patient-check-item {
  display: flex;
  align-items: center;
  padding: 18rpx 0;
  border-bottom: 1px solid #f3f4f6;
}

.check-box {
  width: 40rpx;
  height: 40rpx;
  border-radius: 8rpx;
  border: 2rpx solid #d1d5db;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26rpx;
  color: #ffffff;
  margin-right: 20rpx;
  flex-shrink: 0;
}

.check-box.checked {
  background: #1677ff;
  border-color: #1677ff;
}

.p-info {
  flex: 1;
}

.p-row1 {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 6rpx;
}

.bed-pill {
  background: #e6f4ff;
  color: #1677ff;
  font-size: 22rpx;
  font-weight: bold;
  padding: 2rpx 10rpx;
  border-radius: 4rpx;
}

.p-name-bold {
  font-size: 28rpx;
  font-weight: bold;
  color: #111827;
}

.hosp-no {
  font-size: 22rpx;
  color: #9ca3af;
}

.p-row2 {
  font-size: 22rpx;
}

.n-name {
  color: #4b5563;
}

.n-name.none {
  color: #d97706;
}

.modal-pager-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10rpx;
  padding: 12rpx 0;
  border-top: 1rpx solid #f1f5f9;
  flex-shrink: 0;
}

.modal-size-picker {
  display: inline-flex;
  align-items: center;
  gap: 4rpx;
  height: 46rpx;
  padding: 0 14rpx;
  border-radius: 23rpx;
  background: #f1f5f9;
  font-size: 21rpx;
  color: #475569;
  flex-shrink: 0;
}

.modal-size-num {
  font-weight: 700;
  color: #1677ff;
}

.modal-size-unit {
  font-weight: 500;
}

.modal-pager-info {
  font-size: 22rpx;
  color: #64748b;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.modal-pager-cur {
  font-weight: 700;
  color: #1e293b;
}

.modal-pager-actions {
  display: flex;
  align-items: center;
  gap: 10rpx;
  flex-shrink: 0;
}

.modal-pager-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 48rpx;
  line-height: 1;
  padding: 0 18rpx;
  font-size: 22rpx;
  font-weight: 600;
  color: #1677ff;
  background: #eff6ff;
  border: 1rpx solid #bfdbfe;
  border-radius: 24rpx;
  box-sizing: border-box;
  white-space: nowrap;
}

.modal-pager-btn.disabled {
  color: #cbd5e1;
  background: #f8fafc;
  border-color: #e2e8f0;
}

.modal-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 16rpx;
  border-top: 1px solid #f0f0f0;
  flex-shrink: 0;
}

.selected-count {
  font-size: 25rpx;
  font-weight: 500;
  color: #475569;
}

.confirm-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 68rpx;
  line-height: 1;
  font-size: 26rpx;
  font-weight: 600;
  color: #ffffff;
  background: linear-gradient(135deg, #2b85ff, #1677ff);
  border-radius: 34rpx;
  padding: 0 40rpx;
  margin: 0;
  box-shadow: 0 4rpx 12rpx rgba(22, 119, 255, 0.24);
}

.confirm-btn::after {
  border: none;
}

/* 临床智能预警高亮样式 (红底 / 黄底) */
.legend-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 20rpx;
  padding-top: 16rpx;
  border-top: 1rpx dashed #e5e7eb;
}
.l-title {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  font-size: 23rpx;
  font-weight: 500;
  color: #64748b;
}
.l-tag {
  display: inline-flex;
  align-items: center;
  gap: 8rpx;
  font-size: 22rpx;
  padding: 6rpx 16rpx;
  border-radius: 10rpx;
  font-weight: 600;
  line-height: 1.2;
}
.l-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  flex-shrink: 0;
}
.dot-red {
  background: #ef4444;
}
.dot-amber {
  background: #eab308;
}
.tag-red {
  background-color: #fef2f2;
  color: #b91c1c;
  border: 1rpx solid #fecaca;
}
.tag-yellow {
  background-color: #fffbeb;
  color: #b45309;
  border: 1rpx solid #fde68a;
}

/* 背景染色 */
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

.mini-alert-pill {
  font-size: 18rpx;
  background-color: #f56c6c;
  color: #ffffff;
  padding: 2rpx 8rpx;
  border-radius: 10rpx;
  margin-top: 4rpx;
}

.badge-mini-red {
  font-size: 18rpx;
  background-color: #f56c6c;
  color: #ffffff;
  padding: 2rpx 8rpx;
  border-radius: 8rpx;
  margin-left: 6rpx;
}
.badge-mini-yellow {
  font-size: 18rpx;
  background-color: #e6a23c;
  color: #ffffff;
  padding: 2rpx 8rpx;
  border-radius: 8rpx;
  margin-left: 6rpx;
}

.col-warn {
  width: 90rpx;
  text-align: center;
}
.alert-pill {
  font-size: 20rpx;
  padding: 2rpx 8rpx;
  border-radius: 6rpx;
  font-weight: bold;
}
.pill-red {
  background-color: #fef0f0;
  color: #f56c6c;
  border: 1px solid #fde2e2;
}
.pill-yellow {
  background-color: #fdf6ec;
  color: #e6a23c;
  border: 1px solid #faecd8;
}
.pill-normal {
  background-color: #f0fdf4;
  color: #16a34a;
}

.item-alert-red {
  background-color: #fef0f0 !important;
  border-left: 6rpx solid #f56c6c !important;
}
.item-alert-yellow {
  background-color: #fdf6ec !important;
  border-left: 6rpx solid #e6a23c !important;
}

.alert-tag-badge {
  font-size: 20rpx;
  padding: 2rpx 8rpx;
  border-radius: 6rpx;
  font-weight: bold;
  margin-left: 8rpx;
}
.badge-red {
  background-color: #f56c6c;
  color: #ffffff;
}
.badge-yellow {
  background-color: #e6a23c;
  color: #ffffff;
}
</style>
