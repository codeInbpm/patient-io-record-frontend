<template>
  <view class="container">
    <!-- 顶部状态卡片 -->
    <view class="status-card" :class="wxState.hasAlways ? 'is-active' : 'is-pending'">
      <view class="status-top">
        <view class="status-badge">
          <text class="dot" :class="wxState.hasAlways ? 'dot-green' : 'dot-amber'"></text>
          <text class="status-label">{{ statusTitle }}</text>
        </view>
        <text class="status-tag" v-if="wxState.hasAlways">
          {{ wxState.allAlways ? '无感自动续期中' : `部分已开启(${wxState.alwaysIds.length}/3)` }}
        </text>
        <text class="status-tag warn" v-else>建议开启总是保持</text>
      </view>
      <text class="status-desc">{{ statusDesc }}</text>

      <view class="action-row">
        <button class="primary-btn" @tap="onManualAction">
          {{ wxState.allAlways ? '手动补充提醒次数 (+1)' : '开启提醒并勾选「总是保持」' }}
        </button>
        <button v-if="!wxState.mainSwitch" class="setting-btn" @tap="openWxSetting">
          去微信设置打开总开关
        </button>
      </view>
    </view>

    <!-- 蓄水池详情列表 -->
    <view class="section-card">
      <view class="section-header">
        <text class="section-title">提醒蓄水池明细</text>
        <text class="section-sub">上限 {{ maxQuota }} 次/项</text>
      </view>

      <view class="tpl-item" v-for="item in items" :key="item.templateKey">
        <view class="tpl-main">
          <view class="tpl-title-row">
            <text class="tpl-title">{{ item.title }}</text>
            <text class="tpl-pill" :class="item.remainCount > 0 ? 'pill-ok' : 'pill-empty'">
              剩余 {{ item.remainCount }} 次
            </text>
            <text class="tpl-pill pill-warn" v-if="wxState.itemSettings && wxState.itemSettings[item.templateId] === 'reject'">
              微信已拒收
            </text>
          </view>
          <text class="tpl-desc">{{ getDesc(item.templateKey) }}</text>
        </view>
        <switch
          :checked="item.remindEnabled"
          color="#2B6DE5"
          @change="(e) => onToggle(item, e.detail.value)"
        />
      </view>
    </view>

    <!-- 静默蓄水原理说明 -->
    <view class="tips-card">
      <text class="tips-title">为什么不会频繁弹窗打扰？</text>
      <text class="tips-line">1. 首次授权时勾选「总是保持以上选择，不再询问」并点击允许；</text>
      <text class="tips-line">2. 之后您在记录出入量、登记/拔针输液、确认排班交接时，系统会自动为您静默补充提醒次数（不弹窗）；</text>
      <text class="tips-line">3. 这样即使您休息或未打开小程序，次日上班提醒、拔针倒计时也能准时送达微信服务通知。</text>
    </view>

    <!-- 防漏勾引导弹窗 -->
    <view class="modal-mask" v-if="showGuideModal" @tap="showGuideModal = false">
      <view class="guide-box" @tap.stop>
        <text class="guide-title">开启智能提醒通知</text>
        <text class="guide-text">为了准时给您发送【拔针倒计时】【上班提醒】【出入量记录提醒】，请在接下来的微信弹窗中：</text>
        <view class="guide-steps">
          <text class="step-line">1. 点击右下角「允许」</text>
          <text class="step-line highlight">2. 务必勾选「总是保持以上选择，不再询问」</text>
          <text class="step-sub">勾选后日常保存记录会自动续期，不再重复弹窗打扰您。</text>
        </view>
        <view class="guide-actions">
          <button class="cancel-btn" @tap="showGuideModal = false">暂不开启</button>
          <button class="confirm-btn" @tap="confirmFromGuide">我知道了，去开启</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { getSubscribeStatusApi, toggleSubscribeApi } from '../../api/subscribe'
import { getWxSubscriptionSetting, requestManualSubscribe } from '../../utils/subscribe'

const maxQuota = ref(30)
const items = ref([
  { templateKey: 'INFUSION', title: '打针/换药/拔针提醒', remainCount: 0, remindEnabled: true },
  { templateKey: 'SCHEDULE', title: '上班/交接班提醒', remainCount: 0, remindEnabled: true },
  { templateKey: 'IO_RECORD', title: '出入量定时记录提醒', remainCount: 0, remindEnabled: true }
])
const wxState = ref({
  mainSwitch: true,
  hasAlways: false,
  allAlways: false,
  alwaysIds: [],
  itemSettings: {}
})
const showGuideModal = ref(false)

const statusTitle = ref('待开启静默自动续期')
const statusDesc = ref('开启并勾选「总是保持以上选择」后，日常记录出入量、操作输液将自动静默补充提醒次数。')

function updateStatusCopy() {
  if (!wxState.value.mainSwitch) {
    statusTitle.value = '微信通知总开关已关闭'
    statusDesc.value = '您曾在微信设置中关闭了接收订阅消息，请点击下方按钮前往微信设置重新打开。'
  } else if (wxState.value.allAlways) {
    statusTitle.value = '已开启静默自动续期'
    statusDesc.value = '您已勾选「总是保持」，日常操作会自动无感补充提醒额度，无需重复弹窗确认。'
  } else if (wxState.value.hasAlways) {
    statusTitle.value = '已开启部分静默自动续期'
    statusDesc.value = '部分模板已勾选「总是保持」可无感续期；如需全部生效，请再点一次开启并全选。'
  } else {
    statusTitle.value = '待开启静默自动续期'
    statusDesc.value = '点击下方按钮并勾选「总是保持以上选择，不再询问」，即可享受无感自动续期。'
  }
}

function getDesc(key) {
  if (key === 'INFUSION') return '输液即将滴完（前10分钟）及超时未拔针告警'
  if (key === 'SCHEDULE') return '常规班次上班前3小时 / 早班前晚21:00提醒'
  return '每日 09:00、15:00、21:00 出入量记录关怀提醒'
}

async function loadData() {
  wxState.value = await getWxSubscriptionSetting()
  updateStatusCopy()
  try {
    const res = await getSubscribeStatusApi()
    if (res) {
      maxQuota.value = res.maxQuota || 30
      if (Array.isArray(res.items) && res.items.length > 0) {
        items.value = res.items
      }
    }
  } catch (e) {
    uni.showToast({
      title: e?.message || '订阅服务连接失败，请确认后端已更新部署',
      icon: 'none',
      duration: 2800
    })
  }
}

function onManualAction() {
  if (!wxState.value.allAlways) {
    showGuideModal.value = true
    return
  }
  doRequestSubscribe()
}

function confirmFromGuide() {
  showGuideModal.value = false
  doRequestSubscribe()
}

function doRequestSubscribe() {
  requestManualSubscribe(async (res) => {
    if (res.ok) {
      if (res.wxState) {
        wxState.value = res.wxState
        updateStatusCopy()
      }
      if (res.statusData && Array.isArray(res.statusData.items)) {
        items.value = res.statusData.items
      } else {
        await loadData()
      }
      const values = Object.values(res.results || {})
      const acceptCount = values.filter((v) => v === 'accept').length
      const rejectCount = values.filter((v) => v === 'reject' || v === 'ban').length
      if (acceptCount > 0 && rejectCount === 0) {
        uni.showToast({
          title: res.wxState?.allAlways ? '全部已开启静默续期' : `已补充 ${acceptCount} 项提醒`,
          icon: 'success'
        })
      } else if (acceptCount > 0 && rejectCount > 0) {
        uni.showToast({
          title: `${acceptCount}项已允许，${rejectCount}项未允许(可在右上角设置中开启)`,
          icon: 'none',
          duration: 3000
        })
      } else {
        uni.showToast({ title: '未允许接收提醒，请勾选后点允许', icon: 'none' })
      }
    } else if (res.error) {
      uni.showToast({
        title: res.error?.message || res.error?.errMsg || '上报订阅状态失败，请检查后端服务',
        icon: 'none',
        duration: 2800
      })
    }
  })
}

async function onToggle(item, val) {
  const prev = item.remindEnabled
  item.remindEnabled = val
  try {
    await toggleSubscribeApi({ templateKey: item.templateKey, enabled: val })
    uni.showToast({ title: val ? '已开启提醒' : '已关闭提醒', icon: 'none' })
  } catch (e) {
    item.remindEnabled = prev
  }
}

function openWxSetting() {
  uni.openSetting({
    withSubscriptions: true,
    complete: () => {
      loadData()
    }
  })
}

onShow(() => {
  loadData()
})
</script>

<style lang="scss" scoped>
.container {
  padding: 24rpx;
  min-height: 100vh;
  background-color: #f5f7fa;
}

.status-card {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 28rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
  border-left: 8rpx solid #faad14;

  &.is-active {
    border-left-color: #07c160;
  }
}

.status-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12rpx;
}

.status-badge {
  display: flex;
  align-items: center;
}

.dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  margin-right: 12rpx;

  &.dot-green {
    background-color: #07c160;
  }
  &.dot-amber {
    background-color: #faad14;
  }
}

.status-label {
  font-size: 32rpx;
  font-weight: 600;
  color: #1a1a1a;
}

.status-tag {
  font-size: 22rpx;
  padding: 6rpx 14rpx;
  border-radius: 999rpx;
  background: #e8f8f0;
  color: #07c160;

  &.warn {
    background: #fff7e6;
    color: #d48806;
  }
}

.status-desc {
  display: block;
  font-size: 26rpx;
  color: #666666;
  line-height: 1.5;
  margin-bottom: 24rpx;
}

.action-row {
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}

.primary-btn {
  background: #2b6de5;
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 500;
  border-radius: 14rpx;
  height: 84rpx;
  line-height: 84rpx;
  border: none;
}

.setting-btn {
  background: #f0f4ff;
  color: #2b6de5;
  font-size: 26rpx;
  border-radius: 14rpx;
  height: 76rpx;
  line-height: 76rpx;
  border: none;
}

.section-card {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 24rpx 28rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 16rpx;
  border-bottom: 1rpx solid #f0f2f5;
}

.section-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #1a1a1a;
}

.section-sub {
  font-size: 24rpx;
  color: #999999;
}

.tpl-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24rpx 0;
  border-bottom: 1rpx solid #f5f7fa;

  &:last-child {
    border-bottom: none;
    padding-bottom: 8rpx;
  }
}

.tpl-main {
  flex: 1;
  padding-right: 20rpx;
}

.tpl-title-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 8rpx;
}

.tpl-title {
  font-size: 28rpx;
  font-weight: 500;
  color: #1a1a1a;
}

.tpl-pill {
  font-size: 22rpx;
  padding: 2rpx 12rpx;
  border-radius: 999rpx;

  &.pill-ok {
    background: #eef4ff;
    color: #2b6de5;
  }
  &.pill-empty {
    background: #fff1f0;
    color: #f5222d;
  }
  &.pill-warn {
    background: #fff7e6;
    color: #d48806;
  }
}

.tpl-desc {
  font-size: 24rpx;
  color: #8c8c8c;
  line-height: 1.4;
}

.tips-card {
  background: #ffffff;
  border-radius: 20rpx;
  padding: 24rpx 28rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.tips-title {
  display: block;
  font-size: 28rpx;
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 12rpx;
}

.tips-line {
  display: block;
  font-size: 24rpx;
  color: #666666;
  line-height: 1.6;
  margin-bottom: 6rpx;
}

.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
  padding: 40rpx;
}

.guide-box {
  width: 100%;
  background: #ffffff;
  border-radius: 24rpx;
  padding: 36rpx 32rpx;
}

.guide-title {
  display: block;
  font-size: 34rpx;
  font-weight: 600;
  color: #1a1a1a;
  text-align: center;
  margin-bottom: 16rpx;
}

.guide-text {
  display: block;
  font-size: 26rpx;
  color: #555555;
  line-height: 1.5;
  margin-bottom: 20rpx;
}

.guide-steps {
  background: #f5f8ff;
  border-radius: 16rpx;
  padding: 20rpx;
  margin-bottom: 28rpx;
}

.step-line {
  display: block;
  font-size: 26rpx;
  color: #333333;
  line-height: 1.6;

  &.highlight {
    color: #e65100;
    font-weight: 600;
    margin-top: 6rpx;
  }
}

.step-sub {
  display: block;
  font-size: 22rpx;
  color: #888888;
  margin-top: 8rpx;
}

.guide-actions {
  display: flex;
  gap: 20rpx;
}

.cancel-btn {
  flex: 1;
  background: #f5f7fa;
  color: #666666;
  font-size: 28rpx;
  height: 80rpx;
  line-height: 80rpx;
  border-radius: 14rpx;
}

.confirm-btn {
  flex: 1.4;
  background: #2b6de5;
  color: #ffffff;
  font-size: 28rpx;
  font-weight: 500;
  height: 80rpx;
  line-height: 80rpx;
  border-radius: 14rpx;
}
</style>
