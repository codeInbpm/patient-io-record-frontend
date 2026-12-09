import { getSubscribeStatusApi, reportSubscribeApi } from '../api/subscribe'

export const SUBSCRIBE_TEMPLATES = {
  // A: 巡检任务提醒 -> 打针、换药、拔针倒计时通知
  INFUSION: 'Is2-hOKj93vcGLl-cpE4OUpC6OaOTZoidLH8GCrdKWc',
  // B: 陪诊交接确认提醒 -> 次日上班前提醒、交接班提醒
  SCHEDULE: '7uCKEelMq2JBZ0HCvbHCoE6bG2tQlaXhR2aW0vGtvXs',
  // C: 护理记录生成通知 -> 定时提醒记录出入量
  IO_RECORD: 'OrfU47t915cNc9h-QO9fUUpN4eIhd4KimdF3mJucJYo'
}

export const ALL_TEMPLATE_IDS = [
  SUBSCRIBE_TEMPLATES.INFUSION,
  SUBSCRIBE_TEMPLATES.SCHEDULE,
  SUBSCRIBE_TEMPLATES.IO_RECORD
]

const STORAGE_ALWAYS_OK = 'sub_always_accept_ok'
const STORAGE_ALWAYS_IDS = 'sub_always_accept_ids'
const STORAGE_NEED_REPLENISH = 'sub_need_replenish'

let lastSilentTs = 0

/**
 * 异步读取微信当前订阅设置与后端配额状态，写入本地缓存，供点击事件同步判断
 */
export function syncSubscribeCache() {
  // #ifdef MP-WEIXIN
  const token = uni.getStorageSync('token')
  if (!token) return

  uni.getSetting({
    withSubscriptions: true,
    success: (res) => {
      const subSetting = res.subscriptionsSetting || {}
      const mainSwitch = subSetting.mainSwitch !== false
      const itemSettings = subSetting.itemSettings || {}

      const alwaysIds = ALL_TEMPLATE_IDS.filter((id) => itemSettings[id] === 'accept')
      const hasAlways = mainSwitch && alwaysIds.length > 0
      const allAlways = mainSwitch && alwaysIds.length === ALL_TEMPLATE_IDS.length

      console.log('[Subscribe] syncSubscribeCache:', subSetting)
      uni.setStorageSync(STORAGE_ALWAYS_OK, hasAlways)
      uni.setStorageSync(STORAGE_ALWAYS_IDS, alwaysIds)
    }
  })

  getSubscribeStatusApi()
    .then((data) => {
      if (data && typeof data.needReplenish === 'boolean') {
        uni.setStorageSync(STORAGE_NEED_REPLENISH, data.needReplenish)
      }
    })
    .catch(() => {})
  // #endif
}

/**
 * 检查微信端 itemSettings 是否已全部勾选「总是保持以上选择」
 */
export function getWxSubscriptionSetting() {
  return new Promise((resolve) => {
    // #ifdef MP-WEIXIN
    uni.getSetting({
      withSubscriptions: true,
      success: (res) => {
        const subSetting = res.subscriptionsSetting || {}
        const mainSwitch = subSetting.mainSwitch !== false
        const itemSettings = subSetting.itemSettings || {}
        const alwaysIds = ALL_TEMPLATE_IDS.filter((id) => itemSettings[id] === 'accept')
        const hasAlways = mainSwitch && alwaysIds.length > 0
        const allAlways = mainSwitch && alwaysIds.length === ALL_TEMPLATE_IDS.length

        console.log('[Subscribe] getWxSubscriptionSetting:', subSetting)
        uni.setStorageSync(STORAGE_ALWAYS_OK, hasAlways)
        uni.setStorageSync(STORAGE_ALWAYS_IDS, alwaysIds)
        resolve({ mainSwitch, itemSettings, alwaysIds, hasAlways, allAlways })
      },
      fail: () => {
        resolve({ mainSwitch: true, itemSettings: {}, alwaysIds: [], allAlways: false })
      }
    })
    // #endif
    // #ifndef MP-WEIXIN
    resolve({ mainSwitch: true, itemSettings: {}, alwaysIds: [], allAlways: false })
    // #endif
  })
}

/**
 * 静默蓄水入口：必须在用户点击事件（@tap）的同步执行栈中直接调用！
 * 仅当用户已勾选「总是保持以上选择」且蓄水池需要补水时，才静默调用 requestSubscribeMessage，绝不弹窗打扰。
 */
export function trySilentSubscribe() {
  // #ifdef MP-WEIXIN
  const token = uni.getStorageSync('token')
  if (!token) return

  const alwaysOk = uni.getStorageSync(STORAGE_ALWAYS_OK) === true
  if (!alwaysOk) return

  const needReplenish = uni.getStorageSync(STORAGE_NEED_REPLENISH)
  if (needReplenish === false) return

  const now = Date.now()
  if (now - lastSilentTs < 8000) return
  lastSilentTs = now

  const alwaysIds = uni.getStorageSync(STORAGE_ALWAYS_IDS)
  const tmplIds = Array.isArray(alwaysIds) && alwaysIds.length > 0 ? alwaysIds : ALL_TEMPLATE_IDS

  uni.requestSubscribeMessage({
    tmplIds,
    success: (res) => {
      const results = {}
      tmplIds.forEach((id) => {
        if (res[id]) results[id] = res[id]
      })
      reportSubscribeApi({ results, alwaysAcceptTemplates: tmplIds })
        .then((data) => {
          if (data && typeof data.needReplenish === 'boolean') {
            uni.setStorageSync(STORAGE_NEED_REPLENISH, data.needReplenish)
          }
        })
        .catch(() => {})
    },
    fail: () => {
      // 静默模式下失败不做任何打扰
    }
  })
  // #endif
}

/**
 * 登录页等需要与异步登录接口并行的场景：
 * 在 @tap 同步执行栈中立即发起 requestSubscribeMessage，返回 Promise；
 * 待登录接口拿到 token 后，调用 flushCapturedSubscribe(capturedPromise) 上报后端。
 */
export function captureSubscribeOnTap() {
  return new Promise((resolve) => {
    // #ifdef MP-WEIXIN
    uni.requestSubscribeMessage({
      tmplIds: ALL_TEMPLATE_IDS,
      success: (res) => {
        console.log('[Subscribe] captureSubscribeOnTap res:', res)
        const results = {}
        ALL_TEMPLATE_IDS.forEach((id) => {
          if (res[id]) results[id] = res[id]
        })
        resolve(results)
      },
      fail: () => resolve(null)
    })
    // #endif
    // #ifndef MP-WEIXIN
    resolve(null)
    // #endif
  })
}

export async function flushCapturedSubscribe(capturedPromise) {
  try {
    const results = await capturedPromise
    if (!results || Object.keys(results).length === 0) return
    const wxState = await getWxSubscriptionSetting()
    const statusData = await reportSubscribeApi({
      results,
      alwaysAcceptTemplates: wxState.alwaysIds
    })
    if (statusData && typeof statusData.needReplenish === 'boolean') {
      uni.setStorageSync(STORAGE_NEED_REPLENISH, statusData.needReplenish)
    }
  } catch (e) {
    // 不阻塞登录主流程
  }
}

/**
 * 显式触发订阅授权（用于「消息提醒设置」页一键开启/手动补水，必须在 @tap 中同步调用）
 */
export function requestManualSubscribe(onComplete) {
  // #ifdef MP-WEIXIN
  uni.requestSubscribeMessage({
    tmplIds: ALL_TEMPLATE_IDS,
    success: async (res) => {
      console.log('[Subscribe] requestManualSubscribe res:', res)
      const results = {}
      ALL_TEMPLATE_IDS.forEach((id) => {
        if (res[id]) results[id] = res[id]
      })
      const wxState = await getWxSubscriptionSetting()
      try {
        const statusData = await reportSubscribeApi({
          results,
          alwaysAcceptTemplates: wxState.alwaysIds
        })
        if (statusData && typeof statusData.needReplenish === 'boolean') {
          uni.setStorageSync(STORAGE_NEED_REPLENISH, statusData.needReplenish)
        }
        onComplete && onComplete({ ok: true, results, wxState, statusData })
      } catch (e) {
        onComplete && onComplete({ ok: false, error: e })
      }
    },
    fail: (err) => {
      onComplete && onComplete({ ok: false, error: err })
    }
  })
  // #endif
  // #ifndef MP-WEIXIN
  uni.showToast({ title: '请在微信小程序端操作订阅授权', icon: 'none' })
  onComplete && onComplete({ ok: false })
  // #endif
}
