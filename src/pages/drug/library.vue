<template>
  <view class="page">
    <view class="top-header">
      <view class="toolbar">
        <view class="search-box">
          <view class="search-icon"></view>
          <input
            class="search-input"
            v-model="keyword"
            placeholder="搜索药名 / 拼音首字母 / 别名"
            placeholder-class="ph"
            confirm-type="search"
            @input="onInput"
          />
          <text class="clear-btn" v-if="keyword" @tap="clearKw">✕</text>
        </view>
      </view>

      <!-- 筛选标签栏：全部 / 高警示 / 已停用 + 新增 -->
      <view class="filter-row">
        <view
          :class="['filter-chip', filter === 'all' ? 'filter-chip-on' : '']"
          hover-class="filter-chip-hover"
          @tap="setFilter('all')"
        >全部 {{ allCount || total }}</view>
        <view
          :class="['filter-chip', filter === 'alert' ? 'filter-chip-on' : '']"
          hover-class="filter-chip-hover"
          @tap="setFilter('alert')"
        >高警示 {{ alertCount }}</view>
        <view
          :class="['filter-chip', filter === 'disabled' ? 'filter-chip-on' : '']"
          hover-class="filter-chip-hover"
          @tap="setFilter('disabled')"
        >已停用{{ disabledCount > 0 ? ' ' + disabledCount : '' }}</view>
        <view class="add-btn" hover-class="add-btn-hover" @tap="openAdd">＋ 新增</view>
      </view>

      <!-- 统计行：拆两行，主次分明 -->
      <view class="summary">
        <text class="summary-total">共 {{ total }} 种药品</text>
        <text class="summary-hint">点击卡片可编辑</text>
      </view>
    </view>

    <scroll-view scroll-y class="list">
      <view class="list-inner">
        <view
          :class="['item', d.highAlert === 1 ? 'item-high-alert' : '', d.status === 2 ? 'item-disabled' : '']"
          v-for="d in list"
          :key="d.id"
          hover-class="item-hover"
          @tap="openEdit(d)"
        >
          <!-- 左侧药剂视觉徽章 -->
          <view :class="['drug-avatar', d.highAlert === 1 ? 'avatar-danger' : (d.status === 2 ? 'avatar-mute' : '')]">
            <text class="avatar-txt">{{ d.highAlert === 1 ? '危' : 'Rx' }}</text>
          </view>

          <!-- 中间信息主区 -->
          <view class="item-body">
            <view class="line1">
              <text :class="['name', d.status === 2 ? 'name-off' : '']">{{ d.genericName }}</text>
              <text class="tag danger" v-if="d.highAlert === 1">高警示</text>
              <text class="tag warn" v-if="d.pending">待确认</text>
              <text class="tag mute" v-if="d.status === 2">已停用</text>
            </view>

            <view class="spec-row">
              <text :class="['spec-pill', d.highAlert === 1 ? 'spec-pill-danger' : '']">{{ d.spec || '未填规格' }}</text>
              <text class="trade-inline" v-if="d.tradeName">{{ d.tradeName }}</text>
            </view>

            <text :class="['alias', d.highAlert === 1 ? 'alias-danger' : '']" v-if="formatAlias(d)">
              {{ formatAlias(d) }}
            </text>
          </view>

          <!-- 右侧轻量化操作入口 -->
          <view class="more-btn" hover-class="more-btn-hover" @tap.stop="openDrugActions(d)">
            <text class="more-dots">···</text>
          </view>
        </view>

        <view class="empty" v-if="!loading && !list.length">
          <view class="empty-icon"></view>
          <text class="empty-txt">{{ keyword ? '没有匹配的药品' : '药品库还是空的，点右侧新增' }}</text>
        </view>
        <view class="loading" v-if="loading"><text>加载中…</text></view>
      </view>
    </scroll-view>

    <!-- 底部分页栏 -->
    <view class="pager">
      <view class="size-picker" hover-class="size-picker-hover" @tap="choosePageSize">
        <text class="size-num">{{ size }}</text>
        <text class="size-unit">条/页 ▾</text>
      </view>

      <text class="pager-info">第 <text class="pager-cur">{{ page }}</text>/{{ pageCount }} 页</text>

      <view class="pager-actions">
        <view
          :class="['pager-btn', page <= 1 ? 'pager-btn-off' : '']"
          hover-class="pager-btn-hover"
          @tap="goPage(page - 1)"
        >上一页</view>
        <view
          :class="['pager-btn', page >= pageCount ? 'pager-btn-off' : '']"
          hover-class="pager-btn-hover"
          @tap="goPage(page + 1)"
        >下一页</view>
      </view>
    </view>

    <!-- 自定义操作弹层：替代微信原生 showActionSheet -->
    <DrugActionSheet
      :visible="actionVisible"
      :title="activeDrug.genericName || ''"
      :subtitle="actionSubtitle"
      :high-alert="activeDrug.highAlert === 1"
      :actions="actionItems"
      @select="onActionSelect"
      @close="actionVisible = false"
    />

    <!-- 新增 / 编辑 -->
    <view class="mask" v-if="sheetVisible" @tap="sheetVisible = false"></view>
    <view class="sheet" v-if="sheetVisible">
      <view class="sheet-title">{{ form.id ? '编辑药品' : '新增药品' }}</view>
      <view class="sheet-row">
        <text class="label">名称</text>
        <input class="input" v-model="form.genericName" placeholder="通用名，如 氯化钠注射液" />
      </view>
      <view class="sheet-row">
        <text class="label">规格</text>
        <input class="input" v-model="form.spec" placeholder="如 0.9% 250ml:2.25g / 1g" />
      </view>
      <view class="sheet-row">
        <text class="label">别名</text>
        <input class="input" v-model="form.aliasNames" placeholder="选填，逗号分隔，如 生理盐水,NS" />
      </view>
      <view class="sheet-row">
        <text class="label">商品名</text>
        <input class="input" v-model="form.tradeName" placeholder="选填，如 罗氏芬" />
      </view>
      <view class="sheet-row">
        <text class="label">高警示</text>
        <view class="switch-row">
          <switch :checked="form.isHighAlert === 1" color="#cf1322" @change="onAlertChange" />
          <text class="switch-hint">选用时强制二次确认</text>
        </view>
      </view>
      <view class="sheet-actions">
        <text class="btn-cancel" @tap="sheetVisible = false">取消</text>
        <text class="btn-save" @tap="submit">{{ saving ? '保存中…' : '保存' }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getDrugLibraryApi, getDrugStatsApi, saveDrugApi, updateDrugStatusApi, deleteDrugApi } from '../../api/dict'
import DrugActionSheet from '../../components/DrugActionSheet.vue'

const keyword = ref('')
const list = ref([])
const total = ref(0)
const allCount = ref(0)
const alertCount = ref(0)
const disabledCount = ref(0)
const filter = ref('all') // all | alert | disabled
const page = ref(1)
const size = ref(20)
const PAGE_SIZE_OPTIONS = [10, 20, 50]
const loading = ref(false)
const sheetVisible = ref(false)
const saving = ref(false)

// 自定义操作弹层状态
const actionVisible = ref(false)
const activeDrug = ref({})

const actionSubtitle = computed(() => {
  const d = activeDrug.value
  return `${d.spec || '未填规格'}${d.tradeName ? ' · ' + d.tradeName : ''}`
})

const actionItems = computed(() => {
  const d = activeDrug.value
  return [
    { key: 'edit', label: '编辑药品', icon: 'edit', tone: 'default' },
    {
      key: 'toggle',
      label: d.status === 2 ? '启用该药品' : '停用该药品',
      icon: d.status === 2 ? 'play' : 'pause',
      tone: 'default'
    },
    { key: 'delete', label: '删除药品', icon: 'delete', tone: 'danger' }
  ]
})

const pageCount = computed(() => {
  const n = Math.ceil(total.value / size.value)
  return n > 0 ? n : 1
})

const form = reactive({
  id: null,
  genericName: '',
  spec: '',
  aliasNames: '',
  tradeName: '',
  isHighAlert: 0
})

let timer = null

onShow(() => {
  loadStats()
  reload()
})

async function loadStats() {
  try {
    const data = await getDrugStatsApi()
    allCount.value = (data && Number(data.total)) || 0
    alertCount.value = (data && Number(data.alertCount)) || 0
    disabledCount.value = (data && Number(data.disabledCount)) || 0
  } catch (e) {
    // 统计失败不影响列表，计数保持 0
  }
}

function formatAlias(d) {
  const aliases = (d.aliasNames || '').replace(/[,，]/g, ' · ').trim()
  if (d.highAlert === 1) {
    return aliases ? `${aliases} · 需核对剂量与给药途径` : '需核对剂量与给药途径'
  }
  return aliases
}

function setFilter(next) {
  if (next === filter.value) return
  filter.value = next
  reload()
}

function onInput() {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => reload(), 300)
}

function clearKw() {
  keyword.value = ''
  reload()
}

async function fetchPage(p) {
  if (loading.value) return
  const target = p <= 1 ? 1 : Math.min(p, pageCount.value)
  loading.value = true
  try {
    const data = await getDrugLibraryApi({
      kw: keyword.value.trim(),
      page: target,
      size: size.value,
      // 后端 status: 0-待确认 1-启用 2-停用；全部时不传
      status: filter.value === 'disabled' ? 2 : undefined,
      highAlert: filter.value === 'alert' ? 1 : undefined
    })
    let rows = (data && data.list) || []
    let respTotal = (data && data.total) || 0

    // 若后端尚未重启支持 highAlert 参数，返回了非高警示项，则前端自动拉取全库过滤兜底
    if (filter.value === 'alert' && rows.some(d => d.highAlert !== 1)) {
      const allAlerts = await fetchAllFilteredLocally(d => d.highAlert === 1)
      respTotal = allAlerts.length
      const maxPage = Math.ceil(respTotal / size.value) || 1
      const safePage = Math.min(target, maxPage)
      const start = (safePage - 1) * size.value
      rows = allAlerts.slice(start, start + size.value)
      total.value = respTotal
      list.value = rows
      page.value = safePage
      return
    }

    total.value = respTotal
    list.value = rows
    page.value = target
    // 删到本页空了就往前退一页，别让用户停在空白页
    if (!rows.length && target > 1 && total.value > 0) {
      loading.value = false
      return fetchPage(target - 1)
    }
  } catch (e) {
    if (target === 1) list.value = []
  } finally {
    loading.value = false
  }
}

async function fetchAllFilteredLocally(predicate) {
  const kw = keyword.value.trim()
  const collected = []
  let p = 1
  while (true) {
    const res = await getDrugLibraryApi({ kw, page: p, size: 100 })
    const batch = (res && res.list) || []
    const t = (res && res.total) || 0
    collected.push(...batch.filter(predicate))
    if (p * 100 >= t || batch.length === 0) break
    p += 1
  }
  return collected
}

function reload() {
  fetchPage(1)
}

function goPage(p) {
  if (loading.value) return
  if (p < 1 || p > pageCount.value || p === page.value) return
  fetchPage(p)
}

function choosePageSize() {
  uni.showActionSheet({
    itemList: PAGE_SIZE_OPTIONS.map(n => `${n} 条/页`),
    success: (res) => {
      const next = PAGE_SIZE_OPTIONS[res.tapIndex]
      if (!next || next === size.value) return
      size.value = next
      reload()
    }
  })
}

function openDrugActions(d) {
  activeDrug.value = d
  actionVisible.value = true
}

function onActionSelect({ key }) {
  const d = activeDrug.value
  actionVisible.value = false
  if (key === 'edit') {
    openEdit(d)
  } else if (key === 'toggle') {
    toggle(d)
  } else if (key === 'delete') {
    remove(d)
  }
}

function openAdd() {
  form.id = null
  form.genericName = keyword.value.trim()
  form.spec = ''
  form.aliasNames = ''
  form.tradeName = ''
  form.isHighAlert = 0
  sheetVisible.value = true
}

function openEdit(d) {
  form.id = d.id
  form.genericName = d.genericName || ''
  form.spec = d.spec || ''
  form.aliasNames = d.aliasNames || ''
  form.tradeName = d.tradeName || ''
  form.isHighAlert = d.highAlert === 1 ? 1 : 0
  sheetVisible.value = true
}

function onAlertChange(e) {
  form.isHighAlert = e.detail.value ? 1 : 0
}

async function submit() {
  if (saving.value) return
  if (!form.genericName.trim()) {
    uni.showToast({ title: '请填写药品名称', icon: 'none' })
    return
  }
  saving.value = true
  try {
    await saveDrugApi({
      id: form.id,
      genericName: form.genericName.trim(),
      spec: form.spec.trim(),
      aliasNames: form.aliasNames.trim(),
      tradeName: form.tradeName.trim(),
      isHighAlert: form.isHighAlert
    })
    sheetVisible.value = false
    uni.showToast({ title: '已保存', icon: 'none' })
    // 拼音与排序在服务端已更新，重新拉当前页保证顺序正确
    fetchPage(page.value)
    loadStats()
  } catch (e) {
    // request 层已给出提示
  } finally {
    saving.value = false
  }
}

async function toggle(d) {
  const next = d.status === 2 ? 1 : 2
  try {
    await updateDrugStatusApi(d.id, next)
    d.status = next
    d.pending = false
    uni.showToast({ title: next === 2 ? '已停用' : '已启用', icon: 'none' })
    loadStats()
    if (filter.value === 'disabled') {
      fetchPage(page.value)
    }
  } catch (e) {
    // ignore
  }
}

function remove(d) {
  uni.showModal({
    title: '删除药品',
    content: `确定删除「${d.genericName} ${d.spec || ''}」？历史补液记录不受影响。`,
    confirmText: '删除',
    confirmColor: '#cf1322',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await deleteDrugApi(d.id)
        uni.showToast({ title: '已删除', icon: 'none' })
        // 删完重拉当前页，总数与分页同步
        fetchPage(page.value)
        loadStats()
      } catch (e) {
        // ignore
      }
    }
  })
}
</script>

<style scoped lang="scss">
.page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: $ui-bg-page;
}

.top-header {
  background: $ui-surface;
  border-bottom: 1rpx solid $ui-border;
  padding-bottom: 16rpx;
}

.toolbar {
  padding: 18rpx 24rpx 4rpx;
}

.search-box {
  display: flex;
  align-items: center;
  height: 70rpx;
  background: $ui-bg-page;
  border-radius: 35rpx;
  padding: 0 22rpx;
}

/* 纯 CSS 放大镜图标 */
.search-icon {
  width: 22rpx;
  height: 22rpx;
  border: 2rpx solid $ui-text-3;
  border-radius: 50%;
  margin-right: 12rpx;
  flex-shrink: 0;
  position: relative;
}
.search-icon::after {
  content: '';
  position: absolute;
  right: -8rpx;
  bottom: -6rpx;
  width: 10rpx;
  height: 2rpx;
  background: $ui-text-3;
  transform: rotate(45deg);
}

.search-input {
  flex: 1;
  font-size: 26rpx;
  font-weight: 400;
  color: $ui-text-1;
}

.ph {
  color: $ui-text-3;
  font-size: 26rpx;
}

.clear-btn {
  width: 36rpx;
  height: 36rpx;
  border-radius: 50%;
  background: #cbd5e1;
  color: #ffffff;
  font-size: 20rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 筛选标签栏 */
.filter-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 12rpx 24rpx 4rpx;
}

.filter-chip {
  height: 52rpx;
  line-height: 52rpx;
  padding: 0 20rpx;
  border: 1rpx solid $ui-border;
  border-radius: 999rpx;
  font-size: 22rpx;
  font-weight: 400;
  color: $ui-text-2;
  white-space: nowrap;
  flex-shrink: 0;
}

.filter-chip-on {
  background: $ui-primary;
  border-color: $ui-primary;
  color: #ffffff;
  font-weight: 500;
}

.filter-chip-hover {
  opacity: 0.85;
}

.add-btn {
  margin-left: auto;
  height: 52rpx;
  line-height: 52rpx;
  padding: 0 22rpx;
  font-size: 22rpx;
  font-weight: 500;
  color: #ffffff;
  background: $ui-primary;
  border-radius: 999rpx;
  white-space: nowrap;
  flex-shrink: 0;
}

.add-btn-hover {
  background: $ui-primary-press;
}

/* 统计行：两行 */
.summary {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14rpx 24rpx 0;
}

.summary-total {
  font-size: 24rpx;
  font-weight: 500;
  color: $ui-text-1;
}

.summary-hint {
  font-size: 22rpx;
  font-weight: 400;
  color: $ui-text-3;
}

.list {
  flex: 1;
  min-height: 0;
  box-sizing: border-box;
}

.list-inner {
  padding: 16rpx 24rpx 12rpx;
}

.item {
  display: flex;
  align-items: flex-start;
  gap: 18rpx;
  background: $ui-surface;
  border: 1rpx solid $ui-border;
  border-radius: 16rpx;
  padding: 20rpx;
  margin-bottom: 12rpx;
}

.item-hover {
  background: #f8fafc;
}

.item-high-alert {
  background: $ui-danger-50;
  border-color: $ui-danger-200;
  border-left: 6rpx solid $ui-danger;
}

.item-disabled {
  opacity: 0.68;
  background: #f8fafc;
}

.drug-avatar {
  width: 64rpx;
  height: 64rpx;
  border-radius: 16rpx;
  background: $ui-primary-50;
  color: $ui-primary;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.drug-avatar.avatar-danger {
  background: $ui-danger-200;
  color: $ui-danger;
}

.drug-avatar.avatar-mute {
  background: $ui-mute-50;
  color: $ui-text-3;
}

.avatar-txt {
  font-size: 26rpx;
  font-weight: 500;
  letter-spacing: -0.5rpx;
}

.item-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.line1 {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8rpx;
}

.more-btn {
  width: 48rpx;
  height: 48rpx;
  border-radius: 24rpx;
  color: $ui-text-3;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.more-btn-hover {
  background: #f1f5f9;
  color: $ui-text-2;
}

.more-dots {
  font-size: 26rpx;
  font-weight: 400;
  letter-spacing: 2rpx;
  line-height: 1;
}

.name {
  font-size: 30rpx;
  color: $ui-text-1;
  font-weight: 500;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.name-off {
  color: $ui-text-3;
  text-decoration: line-through;
}

.tag {
  font-size: 20rpx;
  font-weight: 500;
  border-radius: 8rpx;
  padding: 3rpx 12rpx;
  line-height: 1.2;
}

.tag.danger {
  color: $ui-danger;
  background: $ui-danger-50;
  border: 1rpx solid $ui-danger-200;
}

.tag.warn {
  color: $ui-warn;
  background: $ui-warn-50;
  border: 1rpx solid $ui-warn-border;
}

.tag.mute {
  color: $ui-mute;
  background: $ui-mute-50;
}

.spec-row {
  margin-top: 10rpx;
  display: flex;
  align-items: center;
  gap: 12rpx;
  min-width: 0;
}

.spec-pill {
  font-size: 24rpx;
  font-weight: 500;
  color: $ui-primary;
  background: $ui-primary-50;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.spec-pill-danger {
  color: $ui-danger;
  background: $ui-danger-200;
}

.trade-inline {
  font-size: 22rpx;
  font-weight: 400;
  color: $ui-text-2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.alias {
  display: block;
  font-size: 22rpx;
  font-weight: 400;
  color: $ui-text-3;
  margin-top: 8rpx;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.alias-danger {
  color: $ui-danger-800;
}

.empty,
.loading {
  min-height: 240rpx;
  padding: 40rpx 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  font-size: 24rpx;
  color: $ui-text-3;
}

/* 纯 CSS 药丸图标 */
.empty-icon {
  width: 48rpx;
  height: 24rpx;
  border: 2rpx solid $ui-text-3;
  border-radius: 999rpx;
  position: relative;
  transform: rotate(-45deg);
}
.empty-icon::after {
  content: '';
  position: absolute;
  left: 50%;
  top: -2rpx;
  bottom: -2rpx;
  width: 2rpx;
  background: $ui-text-3;
}

/* 底部分页栏 */
.pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  padding: 14rpx 24rpx calc(14rpx + env(safe-area-inset-bottom));
  background: $ui-surface;
  border-top: 1rpx solid $ui-border;
}

.size-picker {
  display: inline-flex;
  align-items: center;
  gap: 4rpx;
  height: 52rpx;
  padding: 0 16rpx;
  border-radius: 26rpx;
  background: $ui-mute-50;
  font-size: 22rpx;
  color: $ui-text-2;
  flex-shrink: 0;
}

.size-picker-hover {
  background: #e8e8ee;
}

.size-num {
  font-weight: 500;
  color: $ui-primary;
}

.size-unit {
  font-weight: 400;
}

.pager-info {
  font-size: 24rpx;
  font-weight: 400;
  color: $ui-text-2;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.pager-cur {
  font-weight: 500;
  color: $ui-text-1;
}

.pager-actions {
  display: flex;
  align-items: center;
  gap: 16rpx;
  flex-shrink: 0;
}

.pager-btn {
  font-size: 24rpx;
  font-weight: 500;
  color: $ui-primary;
  padding: 8rpx 4rpx;
  white-space: nowrap;
}

.pager-btn-hover {
  color: $ui-primary-press;
}

.pager-btn-off {
  color: $ui-text-3;
}

/* 新增/编辑表单弹层（沿用现状，本期不重构） */
.mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 10;
}

.sheet {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 11;
  background: $ui-surface;
  border-radius: 20rpx 20rpx 0 0;
  padding: 28rpx 28rpx calc(40rpx + env(safe-area-inset-bottom));
}

.sheet-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #262626;
  margin-bottom: 20rpx;
}

.sheet-row {
  display: flex;
  align-items: center;
  padding: 12rpx 0;
}

.label {
  width: 110rpx;
  font-size: 26rpx;
  color: #595959;
}

.input {
  flex: 1;
  height: 68rpx;
  background: #fafafa;
  border: 1rpx solid #eee;
  border-radius: 8rpx;
  padding: 0 14rpx;
  font-size: 26rpx;
}

.switch-row {
  display: flex;
  align-items: center;
  flex: 1;
}

.switch-hint {
  font-size: 22rpx;
  color: #8c8c8c;
  margin-left: 10rpx;
}

.sheet-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  margin-top: 20rpx;
}

.btn-cancel {
  font-size: 28rpx;
  color: #8c8c8c;
  padding: 16rpx 28rpx;
}

.btn-save {
  font-size: 28rpx;
  color: #ffffff;
  background: #1677ff;
  border-radius: 10rpx;
  padding: 16rpx 36rpx;
}
</style>
