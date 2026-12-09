<template>
  <view class="container">
    <!-- 1. 用户信息卡片（已登录 / 未登录两种状态） -->
    <view class="user-card" v-if="userStore.token">
      <view class="avatar-wrap" :class="roleClass">
        <text class="avatar-text">
          {{ userStore.userInfo?.realName ? userStore.userInfo.realName.substring(0, 1) : (userStore.userInfo?.nickname?.substring(0, 1) || '用') }}
        </text>
      </view>
      <view class="user-info">
        <view class="name-row">
          <text class="nickname">{{ userStore.userInfo?.realName || userStore.userInfo?.nickname || '微信用户' }}</text>
          <text :class="['role-badge', roleClass]">
            {{ roleText }}
          </text>
        </view>
        <view class="sub-info" v-if="userStore.isBound">
          <text v-if="userStore.isHeadNurse || userStore.isNurse">
            工号: {{ userStore.userInfo?.jobNumber }} • {{ userStore.userInfo?.wardName || userStore.userInfo?.department }}
          </text>
          <text v-else-if="userStore.isPatient">
            病床: {{ userStore.userInfo?.department }} {{ userStore.userInfo?.boundBedNo }}
          </text>
        </view>
        <view class="sub-info warn" v-else>
          已连接微信，未绑定临床身份
        </view>
      </view>
    </view>

    <!-- 未登录状态卡片 -->
    <view class="user-card unlogin-card" v-else @tap="goToLogin">
      <view class="avatar-wrap none">
        <AppIcon name="user" :size="48" color="#FFFFFF" />
      </view>
      <view class="user-info">
        <text class="nickname">未登录微信账号</text>
        <view class="unlogin-sub-row">
          <text class="unlogin-sub">点击前往微信一键授权登录</text>
          <AppIcon name="chevron-right" :size="26" color="#999999" />
        </view>
      </view>
    </view>

    <!-- 2. 微信登录按钮区（未登录时展示） -->
    <view class="login-action-card" v-if="!userStore.token">
      <button class="wechat-login-btn" type="primary" @tap="goToLogin">
        前往微信一键授权登录
      </button>
      <text class="login-tip">登录后会同步你的记录，不用重复填写</text>
    </view>

    <!-- 3. 身份核验与绑定状态（已登录时展示） -->
    <view class="menu-group" v-if="userStore.token">
      <view class="menu-title">临床身份管理</view>
      <view class="menu-item" v-if="!userStore.isBound" @tap="goToBind">
        <view class="m-icon-box m-icon-box--warn">
          <AppIcon name="shield-alert" :size="34" color="#FAAD14" />
        </view>
        <text class="m-text highlight-text">前往身份核验与绑定（工号/床位）</text>
        <AppIcon name="chevron-right" :size="28" color="#999999" />
      </view>
      <view class="menu-item" v-else @tap="handleUnbind">
        <view class="m-icon-box">
          <AppIcon name="rich-transfer" :size="40" />
        </view>
        <text class="m-text">解除当前临床身份绑定</text>
        <text class="m-sub">换绑其他工号/病床</text>
        <AppIcon name="chevron-right" :size="28" color="#999999" />
      </view>
    </view>

    <!-- 4. 低频工具与档案入口（高频床旁作业统一收口在首页工作台，避免重复） -->
    <view class="menu-group" v-if="userStore.token && userStore.isBound">
      <view class="menu-title">{{ userStore.isPatient ? '快捷入口' : '护理工具与档案' }}</view>
      
      <view class="menu-item" v-if="userStore.isHeadNurse || userStore.isNurse" @tap="openAddPatientModal">
        <view class="m-icon-box">
          <AppIcon name="rich-archive" :size="40" />
        </view>
        <text class="m-text highlight-blue">录入住院病患档案（新建档案）</text>
        <AppIcon name="chevron-right" :size="28" color="#999999" />
      </view>

      <view class="menu-item" v-if="userStore.isHeadNurse" @tap="goToNurseManage">
        <view class="m-icon-box">
          <AppIcon name="rich-schedule" :size="40" />
        </view>
        <text class="m-text">科室护士名册与排班管理（护士长）</text>
        <AppIcon name="chevron-right" :size="28" color="#999999" />
      </view>

      <view class="menu-item" v-if="userStore.isHeadNurse || userStore.isNurse" @tap="goToHandoverHistory">
        <view class="m-icon-box m-icon-box--warn">
          <AppIcon name="rich-handover" :size="40" />
        </view>
        <text class="m-text">特殊交接班历史清册</text>
        <text class="m-sub m-sub--muted">按病区/个人查阅与归档</text>
        <AppIcon name="chevron-right" :size="28" color="#999999" />
      </view>

      <view class="menu-item" v-if="userStore.isHeadNurse || userStore.isNurse" @tap="goToDrugLibrary">
        <view class="m-icon-box m-icon-box--danger">
          <AppIcon name="rich-pill" :size="40" />
        </view>
        <text class="m-text">药品库</text>
        <text class="m-sub m-sub--muted">补液用药维护 / 规格核对</text>
        <AppIcon name="chevron-right" :size="28" color="#999999" />
      </view>

      <view class="menu-item" v-if="userStore.isPatient" @tap="goToPatientHome">
        <view class="m-icon-box m-icon-box--success">
          <AppIcon name="rich-infusion" :size="40" />
        </view>
        <text class="m-text">我的记录（补记喝水、排尿）</text>
        <AppIcon name="chevron-right" :size="28" color="#999999" />
      </view>
    </view>

    <!-- 5. 规范指南与系统信息 -->
    <view class="menu-group">
      <view class="menu-title">系统与说明</view>
      <view class="menu-item" v-if="userStore.token" @tap="goToSubscribe">
        <view class="m-icon-box">
          <AppIcon name="rich-bell" :size="40" />
        </view>
        <text class="m-text">消息提醒与静默续期</text>
        <text class="m-sub m-sub--muted">拔针 / 上班 / 出入量通知</text>
        <AppIcon name="chevron-right" :size="28" color="#999999" />
      </view>
      <view class="menu-item" @tap="showHelpModal">
        <view class="m-icon-box">
          <AppIcon name="rich-book" :size="40" />
        </view>
        <text class="m-text">临床液体平衡出入量监测规范</text>
        <AppIcon name="chevron-right" :size="28" color="#999999" />
      </view>
      <view class="menu-item" @tap="onVersionTap">
        <view class="m-icon-box m-icon-box--neutral">
          <AppIcon name="info" :size="34" color="#666666" />
        </view>
        <text class="m-text">系统版本</text>
        <text class="m-val">v{{ appVersion }}</text>
      </view>
      <view class="menu-item" v-if="pendingCount > 0" @tap="retrySync">
        <view class="m-icon-box m-icon-box--warn">
          <AppIcon name="clock" :size="34" color="#FAAD14" />
        </view>
        <text class="m-text">待同步记录</text>
        <text class="m-val warn-val">{{ pendingCount }} 条 · 点击重试</text>
      </view>
    </view>

    <!-- 6. 退出登录入口（已登录时展示） -->
    <view class="logout-section" v-if="userStore.token">
      <button class="logout-btn" @tap="handleLogout">
        <AppIcon name="logout" :size="32" color="#FA5151" />
        <text class="logout-btn-text">退出当前微信登录</text>
      </button>
    </view>

    <!-- 临床出入量监测规范说明弹窗（结构化排版 + 重点红线颜色突出） -->
    <view class="modal-mask" v-if="showGuideModal" @tap="showGuideModal = false">
      <view class="guide-modal" @tap.stop>
        <view class="guide-head">
          <view class="guide-head-text">
            <text class="guide-title">临床出入量监测规范</text>
            <text class="guide-sub">24小时护理液体平衡管理标准</text>
          </view>
          <view class="guide-close" @tap="showGuideModal = false">
            <AppIcon name="close" :size="34" color="#999999" />
          </view>
        </view>

        <scroll-view scroll-y class="guide-body">
          <!-- 1. 统计周期 -->
          <view class="guide-block period-block">
            <view class="gb-title">
              <text class="gb-num blue">1</text>
              <text>24小时护理统计周期</text>
            </view>
            <view class="gb-text">
              每日统计严格遵循临床护理周期：<text class="hl-blue">当日 07:00 至 次日 07:00</text>（非自然日 00:00），确保早班交接汇总完整准确。
            </view>
          </view>

          <!-- 2. 异常预警红线 -->
          <view class="guide-block">
            <view class="gb-title">
              <text class="gb-num red">2</text>
              <text>临床异常预警红线</text>
            </view>
            <view class="rule-list">
              <view class="rule-item red">
                <text class="rule-badge red">少尿预警</text>
                <text class="rule-desc">24h 尿量 <text class="hl-red">＜ 400 ml</text>，系统自动标红警示</text>
              </view>
              <view class="rule-item red">
                <text class="rule-badge red">失衡预警</text>
                <text class="rule-desc">24h 净差值 <text class="hl-red">＞ 1000 ml</text>，提示液体负荷异常</text>
              </view>
              <view class="rule-item amber">
                <text class="rule-badge amber">大额输液</text>
                <text class="rule-desc">24h 静脉输液 <text class="hl-amber">＞ 3000 ml</text>，标黄重点关注</text>
              </view>
              <view class="rule-item orange">
                <text class="rule-badge orange">漏记提醒</text>
                <text class="rule-desc">在管监测患者超 <text class="hl-orange">4 小时</text> 未记录，工作台置顶提醒</text>
              </view>
            </view>
          </view>

          <!-- 3. 记录内容与口径 -->
          <view class="guide-block">
            <view class="gb-title">
              <text class="gb-num teal">3</text>
              <text>记录口径与留痕要求</text>
            </view>
            <view class="gb-item">
              <text class="gb-tag in">入量</text>
              <text class="gb-item-txt">含口服（饮水、汤、粥等含水食物）、静脉输液/维持液、鼻饲量，统一折算为 <text class="hl-strong">ml</text>。</text>
            </view>
            <view class="gb-item">
              <text class="gb-tag out">出量</text>
              <text class="gb-item-txt">含尿量、大便（稀便/水样便估量）、胃肠减压及各类引流液，须准确标注 <text class="hl-strong">颜色与性状</text>。</text>
            </view>
          </view>

          <!-- 4. 角色职责与交接闭环 -->
          <view class="guide-block">
            <view class="gb-title">
              <text class="gb-num indigo">4</text>
              <text>角色分工与交班闭环</text>
            </view>
            <view class="role-desc-list">
              <view class="rd-line"><text class="rd-role">护士长：</text>统筹病区床位与排班，全科异常监管与归档核签。</view>
              <view class="rd-line"><text class="rd-role">责任护士：</text>认领当班床位，床旁录入/核对患者自录数据；交班统一在<text class="hl-blue">电子活页交班本</text>提交，由指定接班人<text class="hl-blue">手写签名</text>自动移交床位。</view>
              <view class="rd-line"><text class="rd-role">在院患者：</text>可随时自助补记饮水与排泄，误录可一键反馈护士核对驳回。</view>
            </view>
          </view>
        </scroll-view>

        <view class="guide-foot">
          <button class="guide-ok-btn" @tap="showGuideModal = false">我已了解</button>
        </view>
      </view>
    </view>

    <!-- 服务器地址设置（现场临时切内网用，不影响正式配置） -->
    <view class="modal-mask" v-if="showServerModal" @tap="showServerModal = false">
      <view class="server-modal" @tap.stop>
        <text class="sm-title">服务器地址</text>
        <text class="sm-desc">例如 http://192.168.1.20:8080/api，留空恢复默认</text>
        <input class="sm-input" v-model="serverInput" placeholder="http://IP:8080/api" />
        <view class="sm-actions">
          <button class="sm-btn" @tap="showServerModal = false">取消</button>
          <button class="sm-btn primary" @tap="saveServer">保存</button>
        </view>
      </view>
    </view>

    <!-- 底部角色定制导航栏 -->
    <CustomTabBar current="mine" />

    <!-- 公共建档弹窗组件（T1-09 与工作台复用） -->
    <PatientCreateModal v-model:visible="showAddPatientModal" @saved="onPatientSaved" />
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useUserStore } from '../../stores/user'
import { syncRoleTabBar } from '../../utils/tabbar'
import { APP_VERSION, getBaseUrl, setBaseUrl } from '../../config'
import { queueCount, flushQueue } from '../../utils/offline'
import CustomTabBar from '../../components/CustomTabBar.vue'
import PatientCreateModal from '../../components/PatientCreateModal.vue'
import AppIcon from '../../components/common/AppIcon.vue'

const userStore = useUserStore()

const appVersion = APP_VERSION
const showGuideModal = ref(false)
const showServerModal = ref(false)
const serverInput = ref(getBaseUrl())
const pendingCount = ref(queueCount())
let versionTapCount = 0
let versionTapTimer = null

// T1-06: 隐藏服务器地址设置，连续点击版本号 5 次触发开发者配置
function onVersionTap() {
  versionTapCount += 1
  if (versionTapTimer) clearTimeout(versionTapTimer)
  versionTapTimer = setTimeout(() => { versionTapCount = 0 }, 2000)
  if (versionTapCount >= 5) {
    versionTapCount = 0
    serverInput.value = getBaseUrl()
    showServerModal.value = true
  }
}

function saveServer() {
  const value = serverInput.value.trim()
  if (value && !/^https?:\/\/.+/.test(value)) {
    uni.showToast({ title: '请输入合法的 http:// 或 https:// 地址', icon: 'none' })
    return
  }
  setBaseUrl(value)
  showServerModal.value = false
  uni.showToast({ title: value ? '已切换服务器' : '已恢复默认', icon: 'none' })
}

async function retrySync() {
  uni.showLoading({ title: '正在补传…' })
  await flushQueue({ includeFailed: true })
  uni.hideLoading()
  pendingCount.value = queueCount()
}
const loginLoading = ref(false)
const showAddPatientModal = ref(false)

function openAddPatientModal() {
  showAddPatientModal.value = true
}

function onPatientSaved() {
  uni.showModal({
    title: '建档成功',
    content: '已成功建立住院病患档案，是否立即前往病房工作台查看？',
    confirmText: '去工作台',
    cancelText: '留在本页',
    success: (res) => {
      if (res.confirm) {
        uni.switchTab({ url: '/pages/index/index' })
      }
    }
  })
}

const roleClass = computed(() => {
  if (userStore.isHeadNurse) return 'head'
  if (userStore.isNurse) return 'nurse'
  if (userStore.isPatient) return 'patient'
  return 'none'
})

const roleText = computed(() => {
  if (userStore.isHeadNurse) return '护士长'
  if (userStore.isNurse) return '责任护士'
  if (userStore.isPatient) return '在院患者'
  return '未绑定临床身份'
})

function formatOpenid(openid) {
  if (!openid) return '未获取'
  if (openid.length <= 12) return openid
  return openid.substring(0, 6) + '...' + openid.substring(openid.length - 4)
}

/**
 * 显式微信授权登录
 */
async function handleWechatLogin() {
  loginLoading.value = true
  try {
    const data = await userStore.loginWithWechat()
    uni.showToast({ title: '微信登录成功', icon: 'success' })
    if (!data.isBound) {
      uni.showModal({
        title: '提示',
        content: '微信账号已连接！您尚未绑定临床身份，是否立即前往绑定工号或床位？',
        confirmText: '立即绑定',
        success: (res) => {
          if (res.confirm) {
            uni.navigateTo({ url: '/pages/auth/bind' })
          }
        }
      })
    }
  } catch (e) {
    uni.showToast({ title: e.message || '微信登录失败', icon: 'none' })
  } finally {
    loginLoading.value = false
  }
}

function goToLogin() {
  uni.navigateTo({ url: '/pages/auth/login' })
}

/**
 * 退出当前微信登录
 */
function handleLogout() {
  uni.showModal({
    title: '退出登录确认',
    content: '确定要退出当前微信账号登录吗？退出后将清除本地会话缓存。',
    confirmText: '确认退出',
    confirmColor: '#ff4d4f',
    success: (res) => {
      if (res.confirm) {
        userStore.logout()
        uni.showToast({ title: '已安全退出登录', icon: 'success' })
        setTimeout(() => {
          uni.reLaunch({ url: '/pages/auth/login' })
        }, 500)
      }
    }
  })
}

function goToNurseManage() {
  uni.navigateTo({ url: '/pages/nurse/list' })
}

function goToBind() {
  uni.navigateTo({ url: '/pages/auth/bind' })
}

function goToIndex() {
  uni.switchTab({ url: '/pages/index/index' })
}

function goToStats() {
  uni.switchTab({ url: '/pages/stats/daily' })
}

function goToSchedule() {
  uni.navigateTo({ url: '/pages/schedule/index' })
}

function goToBedSheet() {
  uni.navigateTo({ url: '/pages/handover/bed-sheet' })
}

function goToSpecialHandover() {
  uni.navigateTo({ url: '/pages/handover/special-record' })
}

function goToHandoverHistory() {
  uni.navigateTo({ url: '/pages/handover/history' })
}

function goToShiftReceive() {
  uni.navigateTo({ url: '/pages/handover/receive' })
}

function goToInfusion() {
  uni.navigateTo({ url: '/pages/infusion/list' })
}

function goToDrugLibrary() {
  uni.navigateTo({ url: '/pages/drug/library' })
}

function goToPatientHome() {
  uni.switchTab({ url: '/pages/patient-view/home' })
}

function goToSubscribe() {
  uni.navigateTo({ url: '/pages/mine/subscribe' })
}

function handleUnbind() {
  uni.showModal({
    title: '确认解除绑定',
    content: '解除后需要重新输入工号或床位核验绑定，确定要解绑吗？',
    success: async (res) => {
      if (res.confirm) {
        await userStore.unbind()
        uni.showToast({ title: '已解绑', icon: 'success' })
        setTimeout(() => {
          uni.reLaunch({ url: '/pages/auth/bind' })
        }, 800)
      }
    }
  })
}

function showHelpModal() {
  showGuideModal.value = true
}

onShow(() => {
  syncRoleTabBar()
  pendingCount.value = queueCount()
  if (userStore.token) {
    userStore.refreshUserInfo()
  }
})
</script>

<style>
.modal-mask {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
}

.server-modal {
  width: 84%;
  background: #ffffff;
  border-radius: 20rpx;
  padding: 36rpx 32rpx;
}

.sm-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #1f2329;
  display: block;
  text-align: center;
}

.sm-desc {
  font-size: 24rpx;
  color: #8c8c8c;
  display: block;
  text-align: center;
  margin: 12rpx 0 22rpx;
}

.sm-input {
  height: 88rpx;
  border: 2rpx solid #d9d9d9;
  border-radius: 12rpx;
  padding: 0 20rpx;
  font-size: 28rpx;
}

.sm-actions {
  display: flex;
  gap: 20rpx;
  margin-top: 26rpx;
}

.sm-btn {
  flex: 1;
  height: 80rpx;
  line-height: 80rpx;
  font-size: 28rpx;
  border-radius: 40rpx;
  background: #f5f7fa;
  color: #595959;
  margin: 0;
}

.sm-btn.primary {
  background: #2B6DE5;
  color: #ffffff;
}

.warn-val {
  color: #FAAD14 !important;
}

.container {
  padding: 24rpx;
  padding-bottom: 80rpx;
}

.user-card {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 32rpx 28rpx;
  display: flex;
  align-items: center;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
  margin-bottom: 24rpx;
}

.unlogin-card {
  border: 1rpx dashed #E5E6EB;
}

.avatar-wrap {
  width: 100rpx;
  height: 100rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 24rpx;
  flex-shrink: 0;
}

.avatar-wrap.head { background: #FAAD14; }
.avatar-wrap.nurse { background: #2B6DE5; }
.avatar-wrap.patient { background: #07C160; }
.avatar-wrap.none { background: #C9CDD4; }

.avatar-text {
  color: #ffffff;
  font-size: 40rpx;
  font-weight: 600;
}

.user-info {
  flex: 1;
  min-width: 0;
}

.name-row {
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-bottom: 8rpx;
}

.nickname {
  font-size: 34rpx;
  font-weight: 600;
  color: #1A1A1A;
}

.unlogin-sub-row {
  display: flex;
  align-items: center;
  gap: 6rpx;
  margin-top: 6rpx;
}

.unlogin-sub {
  font-size: 24rpx;
  color: #999999;
}

.role-badge {
  font-size: 22rpx;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
  font-weight: 500;
}

.role-badge.head { background: #FFF7E6; color: #D48806; }
.role-badge.nurse { background: #E8F0FE; color: #2B6DE5; }
.role-badge.patient { background: #E7F8EE; color: #07C160; }
.role-badge.none { background: #FFECEC; color: #FA5151; }

.sub-info {
  font-size: 24rpx;
  color: #666666;
  font-variant-numeric: tabular-nums;
}

.sub-info.warn {
  color: #FAAD14;
  font-weight: 500;
}

.openid-tip {
  font-size: 20rpx;
  color: #bfbfbf;
  margin-top: 6rpx;
}

/* 微信登录卡片 */
.login-action-card {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 30rpx;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.05);
  margin-bottom: 24rpx;
  text-align: center;
}

.wechat-login-btn {
  background: #07c160;
  color: #ffffff;
  border-radius: 44rpx;
  font-size: 30rpx;
  font-weight: bold;
  height: 88rpx;
  line-height: 88rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.wx-icon {
  font-size: 36rpx;
  margin-right: 12rpx;
}

.login-tip {
  font-size: 22rpx;
  color: #8c8c8c;
  display: block;
  margin-top: 14rpx;
}

.menu-group {
  background: #ffffff;
  border-radius: 16rpx;
  margin-bottom: 24rpx;
  overflow: hidden;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.menu-title {
  padding: 22rpx 28rpx 10rpx 28rpx;
  font-size: 24rpx;
  font-weight: 500;
  color: #999999;
}

.menu-item {
  display: flex;
  align-items: center;
  padding: 24rpx 28rpx;
  border-bottom: 1rpx solid #EBEDF0;
}

.menu-item:last-child {
  border-bottom: none;
}

.menu-item:active {
  background-color: #F5F7FA;
}

.m-icon-box {
  width: 60rpx;
  height: 60rpx;
  border-radius: 12rpx;
  background-color: #E8F0FE;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 20rpx;
  flex-shrink: 0;
}

.m-icon-box--warn {
  background-color: #FFF7E6;
}

.m-icon-box--success {
  background-color: #E7F8EE;
}

.m-icon-box--neutral {
  background-color: #F5F7FA;
}

.m-icon-box--danger {
  background-color: #FFECEC;
}

.m-text {
  font-size: 28rpx;
  color: #1A1A1A;
  flex: 1;
}

.highlight-text {
  color: #2B6DE5;
  font-weight: 600;
}

.m-sub {
  font-size: 24rpx;
  color: #FA5151;
  margin-right: 8rpx;
}

.m-sub--muted {
  color: #999999;
}

.m-val {
  font-size: 24rpx;
  color: #999999;
  font-variant-numeric: tabular-nums;
}

.logout-section {
  margin-top: 36rpx;
}

.logout-btn {
  background: #ffffff;
  color: #FA5151;
  border: 1rpx solid #FFCCC7;
  border-radius: 999rpx;
  font-size: 28rpx;
  font-weight: 500;
  height: 88rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}

.logout-btn-text {
  line-height: 1;
}

.highlight-blue {
  color: #2B6DE5;
  font-weight: 500;
}

/* 录入住院病患档案弹窗（防遮挡设计，超高层级+视口自适应） */
.modal-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 99999;
  box-sizing: border-box;
  padding: 30rpx 24rpx;
}

.patient-modal-box {
  width: 100%;
  max-width: 680rpx;
  max-height: 80vh;
  background: #ffffff;
  border-radius: 24rpx;
  padding: 30rpx 30rpx 20rpx 30rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 16rpx 48rpx rgba(0, 0, 0, 0.25);
  position: relative;
}

.patient-modal-header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 20rpx;
  border-bottom: 1px solid #f0f0f0;
}

.patient-modal-title {
  font-size: 32rpx;
  font-weight: bold;
  color: #1f2937;
}

.patient-modal-close {
  font-size: 36rpx;
  color: #9ca3af;
  padding: 0 10rpx;
}

.patient-modal-scroll {
  flex: 1;
  max-height: 52vh;
  min-height: 200rpx;
  margin-top: 16rpx;
  padding-right: 6rpx;
  box-sizing: border-box;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.form-row-2 {
  display: flex;
  align-items: flex-start;
}

.form-group {
  display: flex;
  flex-direction: column;
}

.flex-1 {
  flex: 1;
}

.ml-16 {
  margin-left: 16rpx;
}

.mt-16 {
  margin-top: 20rpx;
}

.form-label {
  font-size: 26rpx;
  color: #374151;
  font-weight: 500;
  margin-bottom: 10rpx;
}

.form-label.required {
  color: #1f2937;
}

.form-input {
  height: 72rpx;
  padding: 0 20rpx;
  border: 1px solid #d9d9d9;
  border-radius: 12rpx;
  font-size: 26rpx;
  color: #1f2937;
  background: #ffffff;
  box-sizing: border-box;
}

.gender-radio-group {
  display: flex;
  gap: 16rpx;
}

.gender-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  height: 72rpx;
  border: 1px solid #d9d9d9;
  border-radius: 12rpx;
  font-size: 26rpx;
  color: #4b5563;
  background: #f9fafb;
}

.gender-btn.active {
  border-color: #1677ff;
  color: #1677ff;
  background: #e6f4ff;
  font-weight: bold;
}

.radio-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: #d1d5db;
}

.gender-btn.active .radio-dot {
  background: #1677ff;
}

.age-stepper {
  display: flex;
  align-items: center;
  height: 72rpx;
  border: 1px solid #d9d9d9;
  border-radius: 12rpx;
  overflow: hidden;
}

.step-btn {
  width: 60rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f3f4f6;
  font-size: 32rpx;
  color: #4b5563;
  font-weight: bold;
}

.age-input {
  flex: 1;
  height: 72rpx;
  text-align: center;
  font-size: 28rpx;
  color: #1f2937;
}

.form-picker-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 72rpx;
  padding: 0 18rpx;
  border: 1px solid #d9d9d9;
  border-radius: 12rpx;
  background: #ffffff;
  font-size: 26rpx;
  color: #1f2937;
}

.picker-arrow {
  font-size: 20rpx;
  color: #9ca3af;
  margin-left: 8rpx;
}

.placeholder-color {
  color: #9ca3af;
}

.ellipsis-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.switch-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  height: 72rpx;
}

.switch-label-text {
  font-size: 24rpx;
  color: #9ca3af;
}

.switch-label-text.active {
  color: #1677ff;
  font-weight: bold;
}

.tubes-checkbox-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.tube-chip {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 10rpx 18rpx;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 10rpx;
}

.tube-chip.active {
  background: #e6f4ff;
  border-color: #91caff;
}

.chip-checkbox {
  width: 24rpx;
  height: 24rpx;
  line-height: 24rpx;
  border-radius: 4rpx;
  font-size: 20rpx;
  text-align: center;
  color: #1677ff;
  font-weight: bold;
}

.chip-text {
  font-size: 24rpx;
  color: #4b5563;
}

.tube-chip.active .chip-text {
  color: #1677ff;
  font-weight: 500;
}

.form-textarea {
  width: 100%;
  height: 120rpx;
  padding: 16rpx;
  box-sizing: border-box;
  border: 1px solid #d9d9d9;
  border-radius: 12rpx;
  font-size: 26rpx;
  color: #1f2937;
}

.patient-modal-footer {
  flex-shrink: 0;
  display: flex;
  gap: 20rpx;
  margin-top: 20rpx;
  padding-top: 18rpx;
  padding-bottom: 10rpx;
  border-top: 1px solid #f0f0f0;
}

.p-btn {
  flex: 1;
  height: 80rpx;
  line-height: 80rpx;
  border-radius: 14rpx;
  font-size: 30rpx;
  font-weight: 500;
}

.p-btn.cancel {
  background: #f3f4f6;
  color: #4b5563;
}

.p-btn.confirm {
  background: #1677ff;
  color: #ffffff;
}

/* 临床出入量监测规范精装弹窗 */
.guide-modal {
  width: 90%;
  max-width: 680rpx;
  max-height: 82vh;
  background: #ffffff;
  border-radius: 24rpx;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 18rpx 48rpx rgba(15, 23, 42, 0.24);
}

.guide-head {
  background: linear-gradient(135deg, #1677ff 0%, #3b82f6 100%);
  padding: 28rpx 28rpx 24rpx;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  color: #ffffff;
}

.guide-head-text {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.guide-title {
  font-size: 34rpx;
  font-weight: 700;
  letter-spacing: 1rpx;
}

.guide-sub {
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.85);
}

.guide-close {
  font-size: 32rpx;
  color: rgba(255, 255, 255, 0.9);
  padding: 4rpx 8rpx;
  line-height: 1;
}

.guide-body {
  flex: 1;
  max-height: 58vh;
  padding: 24rpx;
  box-sizing: border-box;
  background: #f8fafc;
}

.guide-block {
  background: #ffffff;
  border: 1rpx solid #eef2f6;
  border-radius: 18rpx;
  padding: 20rpx 22rpx;
  margin-bottom: 18rpx;
}

.guide-block.period-block {
  background: #eff6ff;
  border-color: #bfdbfe;
}

.gb-title {
  display: flex;
  align-items: center;
  gap: 12rpx;
  font-size: 28rpx;
  font-weight: 700;
  color: #0f172a;
  margin-bottom: 14rpx;
}

.gb-num {
  width: 38rpx;
  height: 38rpx;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 22rpx;
  font-weight: 700;
  color: #ffffff;
  flex-shrink: 0;
}

.gb-num.blue { background: #1677ff; }
.gb-num.red { background: #ef4444; }
.gb-num.teal { background: #0d9488; }
.gb-num.indigo { background: #4f46e5; }

.gb-text {
  font-size: 25rpx;
  color: #334155;
  line-height: 1.6;
}

.hl-blue {
  color: #1d4ed8;
  font-weight: 700;
}

.hl-red {
  color: #dc2626;
  font-weight: 700;
}

.hl-amber {
  color: #b45309;
  font-weight: 700;
}

.hl-orange {
  color: #c2410c;
  font-weight: 700;
}

.hl-strong {
  color: #0f172a;
  font-weight: 700;
}

.rule-list {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.rule-item {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 12rpx 14rpx;
  border-radius: 12rpx;
}

.rule-item.red {
  background: #fef2f2;
  border: 1rpx solid #fecaca;
}

.rule-item.amber {
  background: #fffbeb;
  border: 1rpx solid #fde68a;
}

.rule-item.orange {
  background: #fff7ed;
  border: 1rpx solid #fed7aa;
}

.rule-badge {
  flex-shrink: 0;
  font-size: 21rpx;
  font-weight: 700;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
  color: #ffffff;
}

.rule-badge.red { background: #dc2626; }
.rule-badge.amber { background: #d97706; }
.rule-badge.orange { background: #ea580c; }

.rule-desc {
  flex: 1;
  font-size: 24rpx;
  color: #334155;
  line-height: 1.45;
}

.gb-item {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
  margin-bottom: 12rpx;
}

.gb-item:last-child {
  margin-bottom: 0;
}

.gb-tag {
  flex-shrink: 0;
  font-size: 21rpx;
  font-weight: 700;
  padding: 4rpx 14rpx;
  border-radius: 8rpx;
  margin-top: 2rpx;
}

.gb-tag.in {
  background: #eff6ff;
  color: #2563eb;
}

.gb-tag.out {
  background: #fef2f2;
  color: #c94a4a;
}

.gb-item-txt {
  flex: 1;
  font-size: 24rpx;
  color: #475569;
  line-height: 1.55;
}

.role-desc-list {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.rd-line {
  font-size: 24rpx;
  color: #475569;
  line-height: 1.55;
}

.rd-role {
  color: #0f172a;
  font-weight: 700;
}

.guide-foot {
  padding: 18rpx 28rpx 24rpx;
  background: #ffffff;
  border-top: 1rpx solid #f1f5f9;
}

.guide-ok-btn {
  width: 100%;
  height: 82rpx;
  line-height: 82rpx;
  background: linear-gradient(135deg, #1677ff 0%, #3b82f6 100%);
  color: #ffffff;
  font-size: 30rpx;
  font-weight: 600;
  border-radius: 41rpx;
  border: none;
}

.guide-ok-btn::after {
  border: none;
}
</style>
