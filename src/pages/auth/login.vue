<template>
  <view class="login-container">
    <!-- 顶部柔和医疗蓝氛围装饰背景 -->
    <view class="bg-orb orb-1"></view>
    <view class="bg-orb orb-2"></view>

    <!-- 顶部品牌展示区域 -->
    <view class="brand-section">
      <view class="logo-halo">
        <view class="logo-box">
          <text class="logo-emoji">💧</text>
        </view>
      </view>
      <text class="brand-title">夜婷护记</text>
      <view class="brand-pill">临床护理数字化工作台</view>
      <text class="brand-subtitle">住院病患液体平衡监测与 24h 出入量记录平台</text>

      <!-- 核心能力亮点卡片 -->
      <view class="feature-strip">
        <view class="f-card">
          <text class="f-badge blue">24h</text>
          <text class="f-title">液体平衡</text>
          <text class="f-desc">出入量智能预警</text>
        </view>
        <view class="f-card">
          <text class="f-badge teal">Rx</text>
          <text class="f-title">补液监护</text>
          <text class="f-desc">药库检索防差错</text>
        </view>
        <view class="f-card">
          <text class="f-badge indigo">签</text>
          <text class="f-title">活页交班</text>
          <text class="f-desc">手写签名全留痕</text>
        </view>
      </view>
    </view>

    <!-- 底部操作与授权区域 -->
    <view class="action-section">
      <!-- 微信一键授权登录大按钮 -->
      <button 
        class="wx-login-btn" 
        :loading="loading" 
        :disabled="loading"
        @tap="handleLogin"
      >
        <text class="wx-icon">💬</text>
        <text class="btn-text">微信一键授权登录</text>
      </button>

      <!-- 微信审核合规：允许用户暂不登录先浏览基础内容 -->
      <button class="guest-browse-btn" @tap="goBackHome">
        暂不登录，先浏览功能
      </button>

      <!-- 隐私与服务协议 -->
      <view class="protocol-box" @tap="toggleAgreement">
        <text class="checkbox" :class="{ checked: isAgreed }">{{ isAgreed ? '✓' : '' }}</text>
        <text class="protocol-text">
          已阅读并同意
          <text class="protocol-link" @tap.stop="showProtocol">《临床出入量记录服务协议与隐私政策》</text>
        </text>
      </view>
    </view>

    <!-- 用户与临床服务规范弹窗 -->
    <view class="protocol-mask" v-if="showProtocolModal" @tap="showProtocolModal = false">
      <view class="protocol-card" @tap.stop>
        <view class="protocol-header">
          <view class="protocol-header-left">
            <view class="protocol-badge">📋</view>
            <view>
              <view class="protocol-title">用户与临床服务规范</view>
              <view class="protocol-sub">临床出入量记录系统 · 数据安全与隐私说明</view>
            </view>
          </view>
          <view class="protocol-close" @tap="showProtocolModal = false">✕</view>
        </view>

        <view class="protocol-body">
          <view class="protocol-item">
            <text class="protocol-num">1</text>
            <text class="protocol-item-desc">本系统严格遵循临床出入量记录规范与医疗数据安全要求。</text>
          </view>
          <view class="protocol-item">
            <text class="protocol-num">2</text>
            <text class="protocol-item-desc">医护人员需使用医院分配的医护工号进行身份核验与绑定。</text>
          </view>
          <view class="protocol-item">
            <text class="protocol-num">3</text>
            <text class="protocol-item-desc">住院患者凭真实姓名、病区、床位号及住院号进行精确匹配绑定。</text>
          </view>
          <view class="protocol-item">
            <text class="protocol-num">4</text>
            <text class="protocol-item-desc">授权微信仅用于系统安全会话凭证同步与身份识别。</text>
          </view>
        </view>

        <view class="protocol-footer">
          <button class="protocol-btn protocol-btn-cancel" @tap="showProtocolModal = false">关闭</button>
          <button class="protocol-btn protocol-btn-agree" @tap="agreeAndCloseProtocol">我已阅读并同意</button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { useUserStore } from '../../stores/user'
import { syncRoleTabBar } from '../../utils/tabbar'

const userStore = useUserStore()
const loading = ref(false)
// 合规要求：协议需由用户主动勾选确认
const isAgreed = ref(false)
const showProtocolModal = ref(false)

function toggleAgreement() {
  isAgreed.value = !isAgreed.value
}

async function handleLogin() {
  if (!isAgreed.value) {
    uni.showToast({
      title: '请先勾选同意服务协议与隐私政策',
      icon: 'none'
    })
    return
  }

  loading.value = true
  try {
    // 1. 调用微信原生登录并向后端换取 OpenID 与登录态
    const data = await userStore.loginWithWechat()

    // 2. 核心业务分流：微信登陆后，先验证是否已经绑定
    if (!data.isBound) {
      // 未绑定 -> 弹出提示并跳转到绑定界面（图3）
      uni.showToast({ 
        title: '微信授权成功，请核验身份', 
        icon: 'none', 
        duration: 1500 
      })
      setTimeout(() => {
        uni.reLaunch({ url: '/pages/auth/bind' })
      }, 800)
    } else {
      // 已绑定 -> 根据临床角色分流至对应工作台
      uni.showToast({ 
        title: '登录成功', 
        icon: 'success',
        duration: 1200
      })
      setTimeout(() => {
        syncRoleTabBar()
        if (data.role === 'PATIENT') {
          uni.switchTab({ url: '/pages/patient-view/home' })
        } else {
          uni.switchTab({ url: '/pages/index/index' })
        }
      }, 600)
    }
  } catch (e) {
    uni.showToast({
      title: e.message || '微信授权登录失败，请重试',
      icon: 'none',
      duration: 2500
    })
  } finally {
    loading.value = false
  }
}

function goBackHome() {
  uni.switchTab({ url: '/pages/index/index' })
}

function showProtocol() {
  showProtocolModal.value = true
}

function agreeAndCloseProtocol() {
  isAgreed.value = true
  showProtocolModal.value = false
}
</script>

<style>
.login-container {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: center;
  min-height: 100vh;
  padding: 120rpx 44rpx 88rpx 44rpx;
  background: linear-gradient(180deg, #edf4ff 0%, #f8fbff 42%, #ffffff 100%);
  box-sizing: border-box;
}

.bg-orb {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.orb-1 {
  width: 460rpx;
  height: 460rpx;
  top: -160rpx;
  right: -120rpx;
  background: radial-gradient(circle, rgba(22, 119, 255, 0.14) 0%, rgba(22, 119, 255, 0) 72%);
}

.orb-2 {
  width: 380rpx;
  height: 380rpx;
  top: 180rpx;
  left: -140rpx;
  background: radial-gradient(circle, rgba(56, 189, 248, 0.12) 0%, rgba(56, 189, 248, 0) 72%);
}

.brand-section {
  position: relative;
  z-index: 1;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 48rpx;
}

.logo-halo {
  padding: 18rpx;
  border-radius: 52rpx;
  background: rgba(22, 119, 255, 0.08);
  margin-bottom: 34rpx;
}

.logo-box {
  width: 176rpx;
  height: 176rpx;
  background: linear-gradient(135deg, #2563eb 0%, #1677ff 55%, #0ea5e9 100%);
  border-radius: 42rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 18rpx 38rpx rgba(22, 119, 255, 0.3);
}

.logo-emoji {
  font-size: 92rpx;
}

.brand-title {
  font-size: 54rpx;
  font-weight: 700;
  color: #0f172a;
  letter-spacing: 4rpx;
  margin-bottom: 14rpx;
}

.brand-pill {
  font-size: 22rpx;
  font-weight: 600;
  color: #1677ff;
  background: #e6f4ff;
  border: 1rpx solid #bae0ff;
  padding: 6rpx 22rpx;
  border-radius: 24rpx;
  margin-bottom: 18rpx;
}

.brand-subtitle {
  font-size: 26rpx;
  color: #64748b;
  text-align: center;
  line-height: 1.5;
  margin-bottom: 48rpx;
}

.feature-strip {
  width: 100%;
  display: flex;
  gap: 16rpx;
}

.f-card {
  flex: 1;
  background: rgba(255, 255, 255, 0.92);
  border: 1rpx solid #e8f0fe;
  border-radius: 20rpx;
  padding: 22rpx 12rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  box-shadow: 0 6rpx 20rpx rgba(15, 23, 42, 0.04);
}

.f-badge {
  width: 60rpx;
  height: 60rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
  font-weight: 700;
  margin-bottom: 12rpx;
}

.f-badge.blue {
  background: #eff6ff;
  color: #1d4ed8;
}

.f-badge.teal {
  background: #f0fdfa;
  color: #0f766e;
}

.f-badge.indigo {
  background: #eef2ff;
  color: #4338ca;
}

.f-title {
  font-size: 26rpx;
  font-weight: 700;
  color: #1e293b;
  margin-bottom: 6rpx;
}

.f-desc {
  font-size: 20rpx;
  color: #64748b;
  line-height: 1.3;
}

.action-section {
  position: relative;
  z-index: 1;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 40rpx;
}

.wx-login-btn {
  width: 100%;
  height: 100rpx;
  line-height: 100rpx;
  background: linear-gradient(135deg, #10b981 0%, #07c160 100%);
  border-radius: 50rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  box-shadow: 0 14rpx 32rpx rgba(7, 193, 96, 0.3);
  margin-bottom: 28rpx;
}

.wx-login-btn::after,
.guest-browse-btn::after {
  border: none;
}

.wx-login-btn:active {
  opacity: 0.9;
}

.guest-browse-btn {
  width: 100%;
  height: 86rpx;
  line-height: 86rpx;
  background-color: #ffffff;
  color: #475569;
  font-size: 28rpx;
  font-weight: 500;
  border: 1rpx solid #e2e8f0;
  border-radius: 48rpx;
  margin-bottom: 32rpx;
}

.guest-browse-btn:active {
  background-color: #e8ecf2;
}

.wx-icon {
  font-size: 44rpx;
  margin-right: 16rpx;
  line-height: 1;
}

.btn-text {
  color: #ffffff;
  font-size: 34rpx;
  font-weight: 600;
  letter-spacing: 1rpx;
}

.protocol-box {
  display: flex;
  align-items: center;
  justify-content: center;
}

.checkbox {
  width: 32rpx;
  height: 32rpx;
  border: 2rpx solid #bfbfbf;
  border-radius: 6rpx;
  margin-right: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22rpx;
  color: #ffffff;
  transition: all 0.2s;
}

.checkbox.checked {
  background-color: #07c160;
  border-color: #07c160;
}

.protocol-text {
  font-size: 24rpx;
  color: #8c8c8c;
  line-height: 1.4;
}

.protocol-link {
  color: #1677ff;
}

/* ===== 用户与临床服务规范弹窗 ===== */
.protocol-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(15, 23, 42, 0.56);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32rpx;
  box-sizing: border-box;
  z-index: 999;
}

.protocol-card {
  width: 100%;
  max-width: 640rpx;
  max-height: 82vh;
  background: #ffffff;
  border-radius: 28rpx;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20rpx 56rpx rgba(15, 23, 42, 0.22);
}

.protocol-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx 28rpx 22rpx;
  background: linear-gradient(180deg, #eef5ff 0%, #ffffff 100%);
  border-bottom: 1rpx solid #eef2f6;
}

.protocol-header-left {
  display: flex;
  align-items: center;
  gap: 16rpx;
  flex: 1;
  min-width: 0;
}

.protocol-badge {
  width: 64rpx;
  height: 64rpx;
  border-radius: 18rpx;
  background: linear-gradient(135deg, #2b85ff, #1677ff);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32rpx;
  flex-shrink: 0;
  box-shadow: 0 6rpx 14rpx rgba(22, 119, 255, 0.24);
}

.protocol-title {
  font-size: 31rpx;
  font-weight: 700;
  color: #1e293b;
  line-height: 1.3;
}

.protocol-sub {
  font-size: 21rpx;
  color: #64748b;
  margin-top: 4rpx;
}

.protocol-close {
  width: 52rpx;
  height: 52rpx;
  border-radius: 26rpx;
  background: #f1f5f9;
  color: #64748b;
  font-size: 26rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-left: 12rpx;
}

.protocol-body {
  padding: 20rpx 26rpx;
  box-sizing: border-box;
}

.protocol-item {
  display: flex;
  align-items: flex-start;
  gap: 14rpx;
  padding: 14rpx 18rpx;
  background: #f8fafc;
  border: 1rpx solid #eef2f6;
  border-radius: 14rpx;
  margin-bottom: 12rpx;
}

.protocol-item:last-child {
  margin-bottom: 0;
}

.protocol-num {
  width: 38rpx;
  height: 38rpx;
  border-radius: 50%;
  background: #e6f4ff;
  color: #1677ff;
  font-size: 22rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 4rpx;
}

.protocol-item-desc {
  flex: 1;
  min-width: 0;
  font-size: 25rpx;
  color: #334155;
  line-height: 1.55;
  text-align: left;
}

.protocol-footer {
  display: flex;
  align-items: center;
  gap: 18rpx;
  padding: 20rpx 28rpx 26rpx;
  border-top: 1rpx solid #f1f5f9;
  background: #ffffff;
}

.protocol-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  margin: 0;
  padding: 0 24rpx;
  height: 78rpx;
  line-height: 1;
  font-size: 27rpx;
  font-weight: 600;
  border-radius: 39rpx;
  white-space: nowrap;
}

.protocol-btn::after {
  border: none;
}

.protocol-btn-cancel {
  flex: 0.75;
  background: #f1f5f9;
  color: #475569;
}

.protocol-btn-agree {
  flex: 1.65;
  background: linear-gradient(135deg, #2b85ff, #1677ff);
  color: #ffffff;
  box-shadow: 0 6rpx 16rpx rgba(22, 119, 255, 0.25);
}
</style>
