<script>
import { useUserStore } from './stores/user'
import { syncRoleTabBar } from './utils/tabbar'
import { initOfflineSync } from './utils/offline'
import { syncSubscribeCache } from './utils/subscribe'

export default {
  onLaunch: async function () {
    const userStore = useUserStore()

    // 弱网离线队列：网络恢复 / 回到前台时自动补传
    initOfflineSync()

    // 1. 合规要求：未登录时不强制跳转授权页，允许用户先进入首页浏览功能介绍与监测规范
    if (!userStore.token) {
      syncRoleTabBar()
      return
    }

    // 2. 如果本地有 Token，校验当前有效性与绑定状态
    try {
      const data = await userStore.refreshUserInfo()
      if (!data) {
        userStore.logout()
        syncRoleTabBar()
        return
      }

      // 调整 TabBar
      syncRoleTabBar()

      if (data.isBound && data.role === 'PATIENT') {
        // 已绑定患者 -> 进入患者端
        uni.switchTab({ url: '/pages/patient-view/home' })
      } else if (data.isBound) {
        // 已绑定护士长或护士 -> 进入工作台
        uni.switchTab({ url: '/pages/index/index' })
      }
    } catch (e) {
      userStore.logout()
      syncRoleTabBar()
    }
  },
  onShow: function () {
    syncRoleTabBar()
    syncSubscribeCache()
  },
  onHide: function () {}
}
</script>

<style lang="scss">
@import './styles/common.scss';
@import './styles/icons.scss';

/* 全局基础样式 */
page {
  background-color: #F5F7FA;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
  color: #1A1A1A;
  box-sizing: border-box;
  /* 适配 iPhone 底部横条 */
  padding-bottom: env(safe-area-inset-bottom);
}

view, text, button, input, textarea {
  box-sizing: border-box;
}

/* 移动端可读性：正文不小于 26rpx（约 13px），关键信息 28rpx+ */
.u-text-base {
  font-size: 28rpx;
  color: #1f2329;
}

.u-text-sub {
  font-size: 26rpx;
  color: #6b7280;
}

/* 触控区不小于 88rpx（约 44px） */
.u-tap-area {
  min-height: 88rpx;
  display: flex;
  align-items: center;
}

/* 底部固定操作栏统一安全区 */
.u-bottom-bar {
  padding-bottom: calc(16rpx + env(safe-area-inset-bottom));
}

button::after {
  border: none;
}
</style>
